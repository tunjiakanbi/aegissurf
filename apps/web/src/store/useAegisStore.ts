import { create } from 'zustand';
import type {
  AegisPluginManifest,
  AegisPluginPanelState,
  AuditLogEntry,
  ClearanceRole,
  CollaboratorPresence,
  GraphLayoutAlgorithm,
  GraphOverlayHighlight,
  IncidentAnnotation,
  InfraEdge,
  InfraNode,
  ReplaySnapshot,
  StressConfig,
  ViewMode,
} from '@aegissurf/sdk';

interface AegisState {
  // Navigation & Modes
  view: ViewMode;
  mode: 'live' | 'replay';
  perfModalOpen: boolean;
  searchOpen: boolean;
  searchQuery: string;

  // Selection & 3D Twin controls
  selectedNodeId: string;
  selectedTwinPart: string;
  twinShaderMode: 'thermal' | 'wireframe' | 'solid';
  globeLayers: {
    powerGrid: boolean;
    commsArcs: boolean;
    thermal: boolean;
    drones: boolean;
  };

  // Graph controls
  graphLayout: GraphLayoutAlgorithm;
  animatePackets: boolean;
  edgeBundling: boolean;
  workerLayoutMs: number;
  nodeTypeFilter: 'all' | 'substation' | 'relay' | 'edge' | 'generator';

  // Replay controls
  replaySnapshots: ReplaySnapshot[];
  replayIndex: number;
  replayPlaying: boolean;
  replaySpeed: 0.5 | 1 | 2 | 4;
  followOperatorId: string | null;

  // Topology & Telemetry
  nodes: InfraNode[];
  edges: InfraEdge[];
  wsConnected: boolean;
  clientId: string;

  // Collaboration
  collaborators: CollaboratorPresence[];
  annotations: IncidentAnnotation[];

  // Security & Audit
  clearanceRole: ClearanceRole;
  operatorName: string;
  auditLog: AuditLogEntry[];
  lastToast: { text: string; tone: 'cyan' | 'emerald' | 'amber' | 'rose' } | null;

  // Valhalla Mini-SDK Plugins
  plugins: Array<{ manifest: AegisPluginManifest; active: boolean }>;
  pluginPanels: Record<string, AegisPluginPanelState>;
  graphOverlay: GraphOverlayHighlight | null;
  cascadeThresholdPct: number;

  // Performance Stress Config
  stress: StressConfig;
  perfHud: { fps: number; frameTimeMs: number; heapMb: number; throughputMsgs: number };

  // Actions
  setView: (v: ViewMode) => void;
  setMode: (m: 'live' | 'replay') => void;
  setPerfModalOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setSearchQuery: (q: string) => void;
  setSelectedNodeId: (id: string) => void;
  setSelectedTwinPart: (part: string) => void;
  setTwinShaderMode: (m: 'thermal' | 'wireframe' | 'solid') => void;
  toggleGlobeLayer: (key: keyof AegisState['globeLayers']) => void;
  setGraphLayout: (algo: GraphLayoutAlgorithm) => void;
  setAnimatePackets: (on: boolean) => void;
  setEdgeBundling: (on: boolean) => void;
  setWorkerLayoutMs: (ms: number) => void;
  setNodeTypeFilter: (f: AegisState['nodeTypeFilter']) => void;
  setReplayIndex: (idx: number) => void;
  setReplayPlaying: (playing: boolean) => void;
  setReplaySpeed: (spd: 0.5 | 1 | 2 | 4) => void;
  setFollowOperatorId: (id: string | null) => void;
  setBootstrap: (data: {
    nodes: InfraNode[];
    edges: InfraEdge[];
    replay: ReplaySnapshot[];
    annotations: IncidentAnnotation[];
    audit: AuditLogEntry[];
    collaborators: CollaboratorPresence[];
  }) => void;
  setTopology: (nodes: InfraNode[], edges: InfraEdge[]) => void;
  applyNodeDeltas: (
    deltas: Array<{ id: string; loadMw: number; tempC: number; latencyMs: number; coolingRpm: number; status: InfraNode['status'] }>,
  ) => void;
  setWsConnected: (ok: boolean, clientId?: string) => void;
  setCollaborators: (list: CollaboratorPresence[]) => void;
  addAnnotation: (ann: IncidentAnnotation) => void;
  setClearanceRole: (r: ClearanceRole) => void;
  prependAudit: (entry: AuditLogEntry) => void;
  showToast: (text: string, tone?: 'cyan' | 'emerald' | 'amber' | 'rose') => void;
  setPlugins: (list: Array<{ manifest: AegisPluginManifest; active: boolean }>) => void;
  upsertPluginPanel: (state: AegisPluginPanelState) => void;
  setGraphOverlay: (overlay: GraphOverlayHighlight | null) => void;
  setCascadeThresholdPct: (pct: number) => void;
  updateStress: (patch: Partial<StressConfig>) => void;
  setPerfHud: (hud: AegisState['perfHud']) => void;
}

export const useAegisStore = create<AegisState>((set) => ({
  view: 'globe',
  mode: 'live',
  perfModalOpen: false,
  searchOpen: false,
  searchQuery: '',

  selectedNodeId: 'MSP-SUB-04',
  selectedTwinPart: 'COIL-B',
  twinShaderMode: 'thermal',
  globeLayers: {
    powerGrid: true,
    commsArcs: true,
    thermal: true,
    drones: false,
  },

  graphLayout: 'forceatlas2',
  animatePackets: true,
  edgeBundling: true,
  workerLayoutMs: 11.4,
  nodeTypeFilter: 'all',

  replaySnapshots: [],
  replayIndex: 115, // Right inside the Coil-B Thermal Runaway peak!
  replayPlaying: false,
  replaySpeed: 1,
  followOperatorId: 'ghost-mkim',

  nodes: [],
  edges: [],
  wsConnected: false,
  clientId: 'local-op',

  collaborators: [],
  annotations: [],

  clearanceRole: 'COMMANDER',
  operatorName: 'T. Akanbi',
  auditLog: [],
  lastToast: null,

  plugins: [],
  pluginPanels: {},
  graphOverlay: null,
  cascadeThresholdPct: 85,

  stress: {
    nodeCount: 320,
    streamHz: 15,
    workerLayout: true,
    ringBufferECharts: true,
    instancedWebGL: true,
    transientStore: true,
  },
  perfHud: { fps: 60, frameTimeMs: 4.2, heapMb: 84.2, throughputMsgs: 24800 },

  setView: (view) => set({ view }),
  setMode: (mode) => set({ mode, replayPlaying: false }),
  setPerfModalOpen: (perfModalOpen) => set({ perfModalOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSelectedNodeId: (selectedNodeId) => set({ selectedNodeId }),
  setSelectedTwinPart: (selectedTwinPart) => set({ selectedTwinPart }),
  setTwinShaderMode: (twinShaderMode) => set({ twinShaderMode }),
  toggleGlobeLayer: (key) =>
    set((s) => ({ globeLayers: { ...s.globeLayers, [key]: !s.globeLayers[key] } })),
  setGraphLayout: (graphLayout) => set({ graphLayout }),
  setAnimatePackets: (animatePackets) => set({ animatePackets }),
  setEdgeBundling: (edgeBundling) => set({ edgeBundling }),
  setWorkerLayoutMs: (workerLayoutMs) => set({ workerLayoutMs }),
  setNodeTypeFilter: (nodeTypeFilter) => set({ nodeTypeFilter }),
  setReplayIndex: (replayIndex) =>
    set((s) => ({
      replayIndex: Math.max(0, Math.min(Math.max(0, s.replaySnapshots.length - 1), replayIndex)),
    })),
  setReplayPlaying: (replayPlaying) => set({ replayPlaying }),
  setReplaySpeed: (replaySpeed) => set({ replaySpeed }),
  setFollowOperatorId: (followOperatorId) => set({ followOperatorId }),
  setBootstrap: (data) =>
    set({
      nodes: data.nodes,
      edges: data.edges,
      replaySnapshots: data.replay,
      replayIndex: Math.min(115, Math.max(0, data.replay.length - 1)),
      annotations: data.annotations,
      auditLog: data.audit,
      collaborators: data.collaborators,
    }),
  setTopology: (nodes, edges) => set({ nodes, edges }),
  applyNodeDeltas: (deltas) =>
    set((s) => {
      if (s.nodes.length === 0) return s;
      const map = new Map(deltas.map((d) => [d.id, d]));
      const next = s.nodes.map((n) => {
        const d = map.get(n.id);
        return d ? { ...n, ...d } : n;
      });
      return { nodes: next };
    }),
  setWsConnected: (wsConnected, clientId) =>
    set((s) => ({ wsConnected, clientId: clientId ?? s.clientId })),
  setCollaborators: (collaborators) => set({ collaborators }),
  addAnnotation: (ann) =>
    set((s) => ({ annotations: [ann, ...s.annotations.filter((a) => a.id !== ann.id)].slice(0, 50) })),
  setClearanceRole: (clearanceRole) => set({ clearanceRole }),
  prependAudit: (entry) =>
    set((s) => ({ auditLog: [entry, ...s.auditLog.filter((a) => a.id !== entry.id)].slice(0, 120) })),
  showToast: (text, tone = 'cyan') => {
    set({ lastToast: { text, tone } });
    setTimeout(() => {
      set((s) => (s.lastToast?.text === text ? { lastToast: null } : s));
    }, 3200);
  },
  setPlugins: (plugins) => set({ plugins }),
  upsertPluginPanel: (panelState) =>
    set((s) => ({ pluginPanels: { ...s.pluginPanels, [panelState.pluginId]: panelState } })),
  setGraphOverlay: (graphOverlay) => set({ graphOverlay }),
  setCascadeThresholdPct: (cascadeThresholdPct) => set({ cascadeThresholdPct }),
  updateStress: (patch) => set((s) => ({ stress: { ...s.stress, ...patch } })),
  setPerfHud: (perfHud) => set({ perfHud }),
}));
