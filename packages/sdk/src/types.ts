export type NodeType = 'substation' | 'relay' | 'edge' | 'generator';
export type NodeStatus = 'nominal' | 'warning' | 'critical';
export type ClusterId = 'msp-north' | 'dc-baltimore' | 'midwest-transit' | 'edge-swarm';
export type ClearanceRole = 'OBSERVER' | 'OPERATOR' | 'COMMANDER';
export type GraphLayoutAlgorithm = 'forceatlas2' | 'hierarchical' | 'radial' | 'geo';
export type ViewMode = 'globe' | 'graph' | 'twin';

export interface InfraNode {
  id: string;
  name: string;
  subtitle: string;
  type: NodeType;
  cluster: ClusterId;
  status: NodeStatus;
  lat: number;
  lon: number;
  loadMw: number;
  voltageKv: number;
  tempC: number;
  latencyMs: number;
  coolingRpm: number;
  packetLossPct: number;
  hopDistance?: number;
}

export interface InfraEdge {
  id: string;
  source: string;
  target: string;
  kind: 'power' | 'comms' | 'telemetry';
  capacityMw: number;
  utilization: number; // 0..1
  criticalPath?: boolean;
}

export interface TelemetryPoint {
  ts: number; // epoch ms
  nodeId: string;
  loadMw: number;
  voltageKv: number;
  tempC: number;
  latencyMs: number;
  coolingRpm: number;
  frequencyHz: number;
  harmonicThd: number;
  throughputMsgs: number;
}

export interface ReplaySnapshot {
  ts: number;
  frameIndex: number;
  nodes: Record<string, {
    loadMw: number;
    tempC: number;
    latencyMs: number;
    coolingRpm: number;
    status: NodeStatus;
  }>;
  featured: TelemetryPoint;
}

export interface CollaboratorPresence {
  clientId: string;
  name: string;
  initials: string;
  role: ClearanceRole;
  color: 'cyan' | 'violet' | 'emerald';
  view: ViewMode;
  selectedNodeId: string;
  cursor: { x: number; y: number } | null; // normalized 0..1 inside viewport
  replayTs: number | null;
  lastSeen: number;
}

export interface IncidentAnnotation {
  id: string;
  nodeId: string;
  ts: number;
  author: string;
  initials: string;
  role: ClearanceRole;
  color: 'cyan' | 'violet' | 'emerald';
  body: string;
  createdAt: number;
}

export interface AuditLogEntry {
  id: string;
  ts: number;
  operator: string;
  role: ClearanceRole;
  action: string;
  target: string;
  status: 'ALLOWED' | 'DENIED' | 'SYSTEM';
  hash: string;
  prevHash: string;
}

export interface StressConfig {
  nodeCount: number; // 50..2000
  streamHz: number;  // 5..60
  workerLayout: boolean;
  ringBufferECharts: boolean;
  instancedWebGL: boolean;
  transientStore: boolean;
}

// ==================== VALHALLA MINI-SDK PLUGIN CONTRACTS ====================

export type AegisPluginPermission =
  | 'READ_TELEMETRY'
  | 'READ_GRAPH'
  | 'WRITE_OVERLAY'
  | 'REGISTER_LAYOUT';

export interface AegisPluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  permissions: AegisPluginPermission[];
}

export interface GraphOverlayHighlight {
  pluginId: string;
  nodeIds: string[];
  edgeIds: string[];
  hopMap: Record<string, number>;
  summary: {
    atRiskNodes: number;
    projectedLoadShedMw: number;
    blastRadiusHops: number;
  };
}

export interface CustomLayoutDefinition {
  id: string;
  label: string;
  compute: (nodes: InfraNode[], edges: InfraEdge[], focusNodeId: string) => Record<string, { x: number; y: number }>;
}

export interface AegisPluginPanelState {
  pluginId: string;
  title: string;
  badge?: string;
  metrics: Array<{ label: string; value: string; tone: 'cyan' | 'amber' | 'rose' | 'emerald' }>;
  rows: Array<{ label: string; value: string; tone: 'cyan' | 'amber' | 'rose' | 'emerald' }>;
  thresholdPct?: number;
  lastRunTs?: number;
}

export interface AegisPluginContext {
  manifest: AegisPluginManifest;
  getNodes: () => InfraNode[];
  getEdges: () => InfraEdge[];
  getSelectedNodeId: () => string;
  subscribeToNode: (nodeId: string, cb: (point: TelemetryPoint) => void) => () => void;
  setGraphOverlay: (overlay: GraphOverlayHighlight | null) => void;
  updatePanelState: (state: AegisPluginPanelState) => void;
  registerLayout: (layout: CustomLayoutDefinition) => void;
}

export interface AegisPlugin {
  manifest: AegisPluginManifest;
  activate: (ctx: AegisPluginContext) => void;
  runSimulation?: (ctx: AegisPluginContext, params?: { thresholdPct?: number }) => void;
  deactivate?: () => void;
}
