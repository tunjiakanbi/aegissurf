import { useAegisStore } from '../store/useAegisStore';
import { telemetryBus } from '../store/telemetryBus';
import { LocalSimulationEngine } from './localEngine';
import type { ClearanceRole, ViewMode } from '@aegissurf/sdk';

class AegisWsClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private lastDeltaUiSync = 0;
  private localMode = false;
  private localEngine: LocalSimulationEngine | null = null;
  private localControls: { updateStress: (nodeCount: number, streamHz: number) => void } | null = null;

  private activateLocalSimulation() {
    if (this.localMode) return;
    this.localMode = true;
    const engine = new LocalSimulationEngine();
    this.localEngine = engine;
    const boot = engine.getBootstrap();

    const st = useAegisStore.getState();
    st.setBootstrap(boot);
    st.setWsConnected(true, engine.clientId);
    telemetryBus.seed(boot.replay.map((r) => r.featured));

    this.localControls = engine.start({
      onTick: (featured, deltas) => {
        telemetryBus.push(featured);
        const now = performance.now();
        const cur = useAegisStore.getState();
        const throttleMs = cur.stress.transientStore ? 350 : 0;
        if (now - this.lastDeltaUiSync >= throttleMs) {
          this.lastDeltaUiSync = now;
          cur.applyNodeDeltas(deltas);
        }
      },
      onPresence: (list) => useAegisStore.getState().setCollaborators(list),
      onAnnotation: (ann) => useAegisStore.getState().addAnnotation(ann),
      onTopology: (nodes, edges) => useAegisStore.getState().setTopology(nodes, edges),
    });
  }

  async connect() {
    // On static hosts (e.g. GitHub Pages), boot client-side simulation immediately with zero delay
    const isStaticHost =
      window.location.hostname.endsWith('github.io') || window.location.hostname.endsWith('vercel.app');
    if (isStaticHost) {
      this.activateLocalSimulation();
      return;
    }

    // 1. Attempt REST bootstrap against Express backend with short timeout
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 1400);
      const res = await fetch('/api/bootstrap', { signal: controller.signal });
      window.clearTimeout(timeout);
      if (!res.ok) throw new Error('Backend unavailable');
      const data = await res.json();
      useAegisStore.getState().setBootstrap(data);
      if (Array.isArray(data.replay)) {
        telemetryBus.seed(data.replay.map((r: { featured: unknown }) => r.featured));
      }
    } catch {
      this.activateLocalSimulation();
      return;
    }

    // 2. Open WebSocket stream to Express backend
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${protocol}://${window.location.host}/ws`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      const st = useAegisStore.getState();
      st.setWsConnected(true);
      this.send({
        type: 'collab:join',
        name: st.operatorName,
        initials: 'TA',
        role: st.clearanceRole,
        color: 'cyan',
      });
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string);
        const st = useAegisStore.getState();

        switch (msg.type) {
          case 'session:welcome':
            st.setWsConnected(true, msg.clientId);
            if (msg.collaborators) st.setCollaborators(msg.collaborators);
            break;

          case 'telemetry:tick': {
            telemetryBus.push(msg.featured);
            const now = performance.now();
            const throttleMs = st.stress.transientStore ? 350 : 0;
            if (now - this.lastDeltaUiSync >= throttleMs) {
              this.lastDeltaUiSync = now;
              st.applyNodeDeltas(msg.nodeDeltas);
            }
            break;
          }

          case 'topology:full':
            st.setTopology(msg.nodes, msg.edges);
            break;

          case 'collab:presence':
            st.setCollaborators(msg.collaborators);
            break;

          case 'collab:annotation':
            st.addAnnotation(msg.annotation);
            break;

          case 'audit:entry':
            st.prependAudit(msg.entry);
            break;
        }
      } catch {
        // Ignore malformed messages
      }
    };

    this.ws.onclose = () => {
      if (this.localMode) return;
      useAegisStore.getState().setWsConnected(false);
      if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = window.setTimeout(() => this.connect(), 2000);
    };
  }

  send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  sendCursor(x: number, y: number, view: ViewMode, selectedNodeId: string, replayTs: number | null = null) {
    if (this.localMode) {
      this.localEngine?.broadcastCursor(x, y, view, selectedNodeId);
      return;
    }
    this.send({ type: 'collab:cursor', x, y, view, selectedNodeId, replayTs });
  }

  sendAnnotation(nodeId: string, ts: number, body: string) {
    if (this.localMode && this.localEngine) {
      const st = useAegisStore.getState();
      const { ann, entry } = this.localEngine.addAnnotation(nodeId, ts, body, st.clearanceRole, st.operatorName);
      st.addAnnotation(ann);
      st.prependAudit(entry);
      return;
    }
    this.send({ type: 'collab:annotate', nodeId, ts, body });
  }

  sendStress(nodeCount: number, streamHz: number) {
    if (this.localMode) {
      this.localControls?.updateStress(nodeCount, streamHz);
      return;
    }
    this.send({ type: 'sim:stress', nodeCount, streamHz });
  }

  async executeCommand(
    action: 'ISOLATE_BUS' | 'REROUTE_LOAD' | 'SIM_CASCADE' | 'LOAD_PLUGIN' | 'SYNC_REPLAY',
    targetNodeId: string,
    role: ClearanceRole,
    operator: string,
  ) {
    if (this.localMode && this.localEngine) {
      const res = this.localEngine.executeCommand(action, targetNodeId, role, operator);
      useAegisStore.getState().prependAudit(res.entry);
      if (!res.ok) {
        useAegisStore.getState().showToast(res.error ?? `Command ${action} denied`, 'rose');
        return false;
      }
      useAegisStore.getState().showToast(`Executed ${action} on ${targetNodeId} (${res.entry.hash})`, 'emerald');
      return true;
    }

    try {
      const res = await fetch('/api/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, targetNodeId, role, operator }),
      });
      const json = await res.json();
      if (!res.ok) {
        useAegisStore.getState().showToast(json.error ?? `Command ${action} denied`, 'rose');
        return false;
      }
      useAegisStore.getState().showToast(`Executed ${action} on ${targetNodeId} (${json.entry.hash})`, 'emerald');
      return true;
    } catch {
      useAegisStore.getState().showToast('Command dispatch failed — server offline', 'rose');
      return false;
    }
  }
}

export const wsClient = new AegisWsClient();
