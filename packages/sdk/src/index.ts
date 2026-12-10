export * from './types.js';
export * from './schemas.js';

import type {
  AegisPlugin,
  AegisPluginContext,
  AegisPluginPanelState,
  AegisPluginPermission,
  CustomLayoutDefinition,
  GraphOverlayHighlight,
  InfraEdge,
  InfraNode,
  TelemetryPoint,
} from './types.js';

export interface HostBridge {
  getNodes: () => InfraNode[];
  getEdges: () => InfraEdge[];
  getSelectedNodeId: () => string;
  subscribeToNode: (nodeId: string, cb: (point: TelemetryPoint) => void) => () => void;
  onOverlayChange: (pluginId: string, overlay: GraphOverlayHighlight | null) => void;
  onPanelStateChange: (state: AegisPluginPanelState) => void;
  onRegisterLayout: (layout: CustomLayoutDefinition) => void;
}

/**
 * Sandboxed Valhalla-style Plugin Runtime for AegisSurf.
 * Enforces manifest permissions before exposing graph/telemetry/overlay capabilities.
 */
export class AegisPluginRegistry {
  private plugins = new Map<string, { plugin: AegisPlugin; active: boolean; unsubs: Array<() => void> }>();
  private bridge: HostBridge;

  constructor(bridge: HostBridge) {
    this.bridge = bridge;
  }

  private assertPermission(plugin: AegisPlugin, perm: AegisPluginPermission) {
    if (!plugin.manifest.permissions.includes(perm)) {
      throw new Error(`Plugin "${plugin.manifest.id}" lacks required permission: ${perm}`);
    }
  }

  private buildContext(plugin: AegisPlugin, unsubs: Array<() => void>): AegisPluginContext {
    return {
      manifest: plugin.manifest,
      getNodes: () => {
        this.assertPermission(plugin, 'READ_GRAPH');
        return this.bridge.getNodes();
      },
      getEdges: () => {
        this.assertPermission(plugin, 'READ_GRAPH');
        return this.bridge.getEdges();
      },
      getSelectedNodeId: () => this.bridge.getSelectedNodeId(),
      subscribeToNode: (nodeId, cb) => {
        this.assertPermission(plugin, 'READ_TELEMETRY');
        const unsub = this.bridge.subscribeToNode(nodeId, cb);
        unsubs.push(unsub);
        return unsub;
      },
      setGraphOverlay: (overlay) => {
        this.assertPermission(plugin, 'WRITE_OVERLAY');
        this.bridge.onOverlayChange(plugin.manifest.id, overlay);
      },
      updatePanelState: (state) => {
        this.bridge.onPanelStateChange(state);
      },
      registerLayout: (layout) => {
        this.assertPermission(plugin, 'REGISTER_LAYOUT');
        this.bridge.onRegisterLayout(layout);
      },
    };
  }

  register(plugin: AegisPlugin, autoActivate = true) {
    const entry = { plugin, active: false, unsubs: [] as Array<() => void> };
    this.plugins.set(plugin.manifest.id, entry);
    if (autoActivate) {
      this.activate(plugin.manifest.id);
    }
  }

  activate(pluginId: string) {
    const entry = this.plugins.get(pluginId);
    if (!entry || entry.active) return;
    const ctx = this.buildContext(entry.plugin, entry.unsubs);
    entry.plugin.activate(ctx);
    entry.active = true;
  }

  deactivate(pluginId: string) {
    const entry = this.plugins.get(pluginId);
    if (!entry || !entry.active) return;
    entry.unsubs.forEach((u) => u());
    entry.unsubs = [];
    entry.plugin.deactivate?.();
    this.bridge.onOverlayChange(pluginId, null);
    entry.active = false;
  }

  runSimulation(pluginId: string, params?: { thresholdPct?: number }) {
    const entry = this.plugins.get(pluginId);
    if (!entry || !entry.active || !entry.plugin.runSimulation) return;
    const ctx = this.buildContext(entry.plugin, entry.unsubs);
    entry.plugin.runSimulation(ctx, params);
  }

  list() {
    return Array.from(this.plugins.values()).map((e) => ({
      manifest: e.plugin.manifest,
      active: e.active,
    }));
  }
}
