import { useAegisStore } from '../store/useAegisStore';
import { telemetryBus } from '../store/telemetryBus';
import type { ClearanceRole, ViewMode } from '@aegissurf/sdk';

class AegisWsClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private lastDeltaUiSync = 0;

  async connect() {
    // 1. Fetch initial bootstrap state via REST
    try {
      const res = await fetch('/api/bootstrap');
      if (res.ok) {
        const data = await res.json();
        useAegisStore.getState().setBootstrap(data);
        if (Array.isArray(data.replay)) {
          telemetryBus.seed(data.replay.map((r: { featured: unknown }) => r.featured));
        }
      }
    } catch {
      // Will retry when server is ready
    }

    // 2. Open WebSocket stream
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
            // Always push to transient ring buffer (60Hz zero-re-render path)
            telemetryBus.push(msg.featured);

            // Throttle React list/KPI updates unless transientStore optimization is intentionally disabled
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
    this.send({ type: 'collab:cursor', x, y, view, selectedNodeId, replayTs });
  }

  sendAnnotation(nodeId: string, ts: number, body: string) {
    this.send({ type: 'collab:annotate', nodeId, ts, body });
  }

  sendStress(nodeCount: number, streamHz: number) {
    this.send({ type: 'sim:stress', nodeCount, streamHz });
  }

  async executeCommand(
    action: 'ISOLATE_BUS' | 'REROUTE_LOAD' | 'SIM_CASCADE' | 'LOAD_PLUGIN' | 'SYNC_REPLAY',
    targetNodeId: string,
    role: ClearanceRole,
    operator: string,
  ) {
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
