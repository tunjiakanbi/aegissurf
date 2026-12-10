import { AegisPluginRegistry } from '@aegissurf/sdk';
import { useAegisStore } from '../store/useAegisStore';
import { telemetryBus } from '../store/telemetryBus';
import { faultPropagationPlugin } from './faultPropagationPlugin';
import { anomalyGuardPlugin } from './anomalyGuardPlugin';

export const pluginRegistry = new AegisPluginRegistry({
  getNodes: () => useAegisStore.getState().nodes,
  getEdges: () => useAegisStore.getState().edges,
  getSelectedNodeId: () => useAegisStore.getState().selectedNodeId,
  subscribeToNode: (nodeId, cb) => telemetryBus.subscribeNode(nodeId, cb),
  onOverlayChange: (_pluginId, overlay) => useAegisStore.getState().setGraphOverlay(overlay),
  onPanelStateChange: (panelState) => useAegisStore.getState().upsertPluginPanel(panelState),
  onRegisterLayout: () => {
    // Extensible custom layout hook
  },
});

let initialized = false;
export function initPlugins() {
  if (initialized) return;
  initialized = true;
  pluginRegistry.register(faultPropagationPlugin, true);
  pluginRegistry.register(anomalyGuardPlugin, true);
  useAegisStore.getState().setPlugins(pluginRegistry.list());
}

export function togglePlugin(pluginId: string, enable: boolean) {
  if (enable) {
    pluginRegistry.activate(pluginId);
  } else {
    pluginRegistry.deactivate(pluginId);
  }
  useAegisStore.getState().setPlugins(pluginRegistry.list());
}

export function runFaultCascadeSim(thresholdPct: number) {
  useAegisStore.getState().setCascadeThresholdPct(thresholdPct);
  pluginRegistry.runSimulation('@aegissurf/fault-propagation', { thresholdPct });
}
