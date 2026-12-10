import type {
  ClusterId,
  InfraEdge,
  InfraNode,
  NodeStatus,
  NodeType,
  ReplaySnapshot,
  TelemetryPoint,
} from '@aegissurf/sdk';

const CORE_NODES: InfraNode[] = [
  {
    id: 'MSP-SUB-04',
    name: 'MSP-SUB-04',
    subtitle: '345kV HV Transformer · Minneapolis',
    type: 'substation',
    cluster: 'msp-north',
    status: 'critical',
    lat: 44.9778,
    lon: -93.265,
    loadMw: 418.4,
    voltageKv: 344.2,
    tempC: 92.4,
    latencyMs: 4.1,
    coolingRpm: 410,
    packetLossPct: 0.02,
    hopDistance: 0,
  },
  {
    id: 'MSP-RELAY-02',
    name: 'MSP-RELAY-02',
    subtitle: 'Optical Comms Relay · St. Paul',
    type: 'relay',
    cluster: 'msp-north',
    status: 'nominal',
    lat: 44.9537,
    lon: -93.09,
    loadMw: 84.2,
    voltageKv: 138.0,
    tempC: 51.2,
    latencyMs: 3.8,
    coolingRpm: 1180,
    packetLossPct: 0.01,
  },
  {
    id: 'MSP-DRONE-07',
    name: 'MSP-DRONE-07',
    subtitle: 'Autonomous Thermal Unit · MSP',
    type: 'edge',
    cluster: 'msp-north',
    status: 'nominal',
    lat: 45.05,
    lon: -93.45,
    loadMw: 12.4,
    voltageKv: 48.0,
    tempC: 42.6,
    latencyMs: 6.2,
    coolingRpm: 3200,
    packetLossPct: 0.03,
  },
  {
    id: 'MSP-GEN-01',
    name: 'MSP-GEN-01',
    subtitle: 'Peaker Turbine Array · Twin Cities',
    type: 'generator',
    cluster: 'msp-north',
    status: 'warning',
    lat: 44.78,
    lon: -93.18,
    loadMw: 312.0,
    voltageKv: 345.1,
    tempC: 81.6,
    latencyMs: 4.9,
    coolingRpm: 940,
    packetLossPct: 0.04,
    hopDistance: 1,
  },
  {
    id: 'RELAY-CHI-02',
    name: 'RELAY-CHI-02',
    subtitle: 'Midwest Optical Spine · Chicago',
    type: 'relay',
    cluster: 'midwest-transit',
    status: 'warning',
    lat: 41.8781,
    lon: -87.6298,
    loadMw: 248.0,
    voltageKv: 345.0,
    tempC: 76.4,
    latencyMs: 7.4,
    coolingRpm: 1020,
    packetLossPct: 0.05,
    hopDistance: 1,
  },
  {
    id: 'DC-HUB-01',
    name: 'DC-HUB-01',
    subtitle: 'Regional Command Spine · Washington DC',
    type: 'substation',
    cluster: 'dc-baltimore',
    status: 'nominal',
    lat: 38.9072,
    lon: -77.0369,
    loadMw: 364.2,
    voltageKv: 345.4,
    tempC: 66.8,
    latencyMs: 4.1,
    coolingRpm: 1240,
    packetLossPct: 0.01,
    hopDistance: 2,
  },
  {
    id: 'BALT-PORT-03',
    name: 'BALT-PORT-03',
    subtitle: 'Maritime Microgrid Node · Baltimore',
    type: 'substation',
    cluster: 'dc-baltimore',
    status: 'nominal',
    lat: 39.2904,
    lon: -76.6122,
    loadMw: 186.0,
    voltageKv: 230.2,
    tempC: 61.5,
    latencyMs: 4.6,
    coolingRpm: 1190,
    packetLossPct: 0.01,
    hopDistance: 2,
  },
  {
    id: 'NOVA-EDGE-11',
    name: 'NOVA-EDGE-11',
    subtitle: 'Autonomous Edge Cluster · N. Virginia',
    type: 'edge',
    cluster: 'dc-baltimore',
    status: 'warning',
    lat: 38.9586,
    lon: -77.357,
    loadMw: 142.8,
    voltageKv: 138.1,
    tempC: 74.2,
    latencyMs: 11.8,
    coolingRpm: 980,
    packetLossPct: 0.08,
  },
  {
    id: 'NORFOLK-02',
    name: 'NORFOLK-02',
    subtitle: 'Naval Coastal Grid Relay · Norfolk',
    type: 'relay',
    cluster: 'dc-baltimore',
    status: 'nominal',
    lat: 36.8508,
    lon: -76.2859,
    loadMw: 204.5,
    voltageKv: 230.0,
    tempC: 58.9,
    latencyMs: 5.3,
    coolingRpm: 1210,
    packetLossPct: 0.02,
  },
  {
    id: 'WEST-GRID-09',
    name: 'WEST-GRID-09',
    subtitle: 'Mountain Hydro Intertie · Denver',
    type: 'generator',
    cluster: 'edge-swarm',
    status: 'nominal',
    lat: 39.7392,
    lon: -104.9903,
    loadMw: 290.4,
    voltageKv: 345.0,
    tempC: 55.4,
    latencyMs: 9.2,
    coolingRpm: 1260,
    packetLossPct: 0.02,
  },
  {
    id: 'EU-RELAY-01',
    name: 'EU-RELAY-01',
    subtitle: 'Trans-Atlantic Comms Node · London',
    type: 'relay',
    cluster: 'edge-swarm',
    status: 'nominal',
    lat: 51.5072,
    lon: -0.1276,
    loadMw: 156.0,
    voltageKv: 400.0,
    tempC: 52.1,
    latencyMs: 28.4,
    coolingRpm: 1300,
    packetLossPct: 0.02,
  },
];

const CORE_EDGES: InfraEdge[] = [
  { id: 'e-msp-chi', source: 'MSP-SUB-04', target: 'RELAY-CHI-02', kind: 'power', capacityMw: 500, utilization: 0.91, criticalPath: true },
  { id: 'e-chi-dc', source: 'RELAY-CHI-02', target: 'DC-HUB-01', kind: 'power', capacityMw: 500, utilization: 0.86, criticalPath: true },
  { id: 'e-msp-gen', source: 'MSP-SUB-04', target: 'MSP-GEN-01', kind: 'power', capacityMw: 450, utilization: 0.94, criticalPath: true },
  { id: 'e-msp-rel', source: 'MSP-SUB-04', target: 'MSP-RELAY-02', kind: 'comms', capacityMw: 120, utilization: 0.62 },
  { id: 'e-msp-drn', source: 'MSP-RELAY-02', target: 'MSP-DRONE-07', kind: 'telemetry', capacityMw: 50, utilization: 0.44 },
  { id: 'e-dc-balt', source: 'DC-HUB-01', target: 'BALT-PORT-03', kind: 'power', capacityMw: 400, utilization: 0.72, criticalPath: true },
  { id: 'e-dc-nova', source: 'DC-HUB-01', target: 'NOVA-EDGE-11', kind: 'comms', capacityMw: 200, utilization: 0.79 },
  { id: 'e-dc-norf', source: 'DC-HUB-01', target: 'NORFOLK-02', kind: 'power', capacityMw: 350, utilization: 0.61 },
  { id: 'e-msp-west', source: 'MSP-SUB-04', target: 'WEST-GRID-09', kind: 'power', capacityMw: 450, utilization: 0.68 },
  { id: 'e-west-chi', source: 'WEST-GRID-09', target: 'RELAY-CHI-02', kind: 'comms', capacityMw: 300, utilization: 0.52 },
  { id: 'e-balt-eu', source: 'BALT-PORT-03', target: 'EU-RELAY-01', kind: 'comms', capacityMw: 250, utilization: 0.58 },
];

const CLUSTER_CENTERS: Record<ClusterId, { lat: number; lon: number; anchor: string }> = {
  'msp-north': { lat: 44.97, lon: -93.26, anchor: 'MSP-SUB-04' },
  'dc-baltimore': { lat: 39.05, lon: -76.85, anchor: 'DC-HUB-01' },
  'midwest-transit': { lat: 41.88, lon: -87.63, anchor: 'RELAY-CHI-02' },
  'edge-swarm': { lat: 39.74, lon: -98.5, anchor: 'WEST-GRID-09' },
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class TelemetrySimulator {
  private nodes: InfraNode[] = [];
  private edges: InfraEdge[] = [];
  private replayBuffer: ReplaySnapshot[] = [];
  private targetNodeCount = 320;
  private streamHz = 15;
  private tickCount = 0;
  private loadRerouted = false;
  private busIsolated = false;

  constructor() {
    this.rebuildTopology(this.targetNodeCount);
    this.seedReplayHistory();
  }

  getStreamHz(): number {
    return this.streamHz;
  }

  getNodeCount(): number {
    return this.nodes.length;
  }

  getTopology(): { nodes: InfraNode[]; edges: InfraEdge[] } {
    return { nodes: this.nodes, edges: this.edges };
  }

  getReplayBuffer(): ReplaySnapshot[] {
    return this.replayBuffer;
  }

  setStressConfig(nodeCount: number, streamHz: number) {
    this.streamHz = Math.max(5, Math.min(60, streamHz));
    const clampedNodes = Math.max(50, Math.min(2000, nodeCount));
    if (clampedNodes !== this.targetNodeCount) {
      this.targetNodeCount = clampedNodes;
      this.rebuildTopology(clampedNodes);
    }
  }

  applyCommand(action: string, targetNodeId: string) {
    if (targetNodeId === 'MSP-SUB-04') {
      if (action === 'REROUTE_LOAD') {
        this.loadRerouted = !this.loadRerouted;
      } else if (action === 'ISOLATE_BUS') {
        this.busIsolated = !this.busIsolated;
      }
    }
  }

  private rebuildTopology(totalCount: number) {
    const rand = seededRandom(20261210);
    const nodes: InfraNode[] = CORE_NODES.map((n) => ({ ...n }));
    const edges: InfraEdge[] = CORE_EDGES.map((e) => ({ ...e }));

    const clusters: ClusterId[] = ['msp-north', 'dc-baltimore', 'midwest-transit', 'edge-swarm'];
    const types: NodeType[] = ['edge', 'edge', 'relay', 'substation', 'generator'];

    for (let i = nodes.length; i < totalCount; i++) {
      const cluster = clusters[i % clusters.length];
      const center = CLUSTER_CENTERS[cluster];
      const type = types[i % types.length];
      const r = rand();
      const status: NodeStatus = r > 0.96 ? 'critical' : r > 0.87 ? 'warning' : 'nominal';
      const prefix =
        cluster === 'msp-north' ? 'MSP' : cluster === 'dc-baltimore' ? 'DCB' : cluster === 'midwest-transit' ? 'CHI' : 'EDG';
      const id = `${prefix}-${type.slice(0, 3).toUpperCase()}-${String(i).padStart(4, '0')}`;

      nodes.push({
        id,
        name: id,
        subtitle: `${type.toUpperCase()} Node · ${cluster}`,
        type,
        cluster,
        status,
        lat: center.lat + (rand() - 0.5) * 6.5,
        lon: center.lon + (rand() - 0.5) * 9.5,
        loadMw: Number((40 + rand() * 260).toFixed(1)),
        voltageKv: type === 'substation' ? 345 : type === 'relay' ? 138 : 48,
        tempC: Number((status === 'critical' ? 88 + rand() * 8 : status === 'warning' ? 72 + rand() * 11 : 48 + rand() * 18).toFixed(1)),
        latencyMs: Number((2.5 + rand() * 14).toFixed(1)),
        coolingRpm: Math.round(status === 'critical' ? 420 + rand() * 160 : 950 + rand() * 380),
        packetLossPct: Number((rand() * 0.08).toFixed(2)),
      });

      // Connect each synthetic node to its cluster anchor or a neighbor for realistic graph degree
      const parentIdx = i < 40 ? nodes.findIndex((n) => n.id === center.anchor) : Math.max(0, i - 1 - Math.floor(rand() * 10));
      const targetNode = nodes[parentIdx >= 0 ? parentIdx : 0];
      edges.push({
        id: `e-syn-${i}`,
        source: id,
        target: targetNode.id,
        kind: type === 'edge' ? 'telemetry' : type === 'relay' ? 'comms' : 'power',
        capacityMw: 200,
        utilization: Number((0.25 + rand() * 0.65).toFixed(2)),
      });

      // Add occasional cross-link
      if (i % 7 === 0 && i > 15) {
        const peer = nodes[Math.floor(rand() * (i - 1))];
        edges.push({
          id: `e-cross-${i}`,
          source: id,
          target: peer.id,
          kind: 'comms',
          capacityMw: 150,
          utilization: Number((0.2 + rand() * 0.5).toFixed(2)),
        });
      }
    }

    this.nodes = nodes;
    this.edges = edges;
  }

  private seedReplayHistory() {
    const now = Date.now();
    const totalPoints = 180; // 3 minutes at 1s snapshots for crisp post-processing replay
    this.replayBuffer = [];

    for (let i = 0; i < totalPoints; i++) {
      const ts = now - (totalPoints - i) * 1000;
      // Embed a vivid Coil-B Thermal Runaway & Pump #2 Cavitation anomaly between index 95..135
      const anomalyPhase = i >= 95 && i <= 135 ? Math.sin(((i - 95) / 40) * Math.PI) : 0;
      const tempC = Number((68.5 + anomalyPhase * 25.4 + Math.sin(i * 0.35) * 1.1).toFixed(1));
      const coolingRpm = Math.round(1180 - anomalyPhase * 775 + Math.cos(i * 0.4) * 18);
      const loadMw = Number((352 + anomalyPhase * 72 + Math.sin(i * 0.25) * 8).toFixed(1));
      const latencyMs = Number((3.6 + anomalyPhase * 6.8 + Math.abs(Math.sin(i * 0.6)) * 1.4).toFixed(1));
      const frequencyHz = Number((60.0 - anomalyPhase * 0.14 + Math.sin(i * 0.3) * 0.02).toFixed(3));
      const harmonicThd = Number((0.8 + anomalyPhase * 1.7 + Math.abs(Math.cos(i * 0.5)) * 0.15).toFixed(2));
      const status: NodeStatus = tempC >= 85 ? 'critical' : tempC >= 75 ? 'warning' : 'nominal';

      const featured: TelemetryPoint = {
        ts,
        nodeId: 'MSP-SUB-04',
        loadMw,
        voltageKv: Number((345.0 - anomalyPhase * 1.4).toFixed(1)),
        tempC,
        latencyMs,
        coolingRpm,
        frequencyHz,
        harmonicThd,
        throughputMsgs: Math.round(18500 + anomalyPhase * 7400 + Math.sin(i * 0.4) * 900),
      };

      this.replayBuffer.push({
        ts,
        frameIndex: 4700 + i,
        featured,
        nodes: {
          'MSP-SUB-04': { loadMw, tempC, latencyMs, coolingRpm, status },
          'MSP-GEN-01': {
            loadMw: Number((285 + anomalyPhase * 38).toFixed(1)),
            tempC: Number((74 + anomalyPhase * 9).toFixed(1)),
            latencyMs: Number((4.2 + anomalyPhase * 2.1).toFixed(1)),
            coolingRpm: Math.round(1080 - anomalyPhase * 160),
            status: anomalyPhase > 0.4 ? 'warning' : 'nominal',
          },
          'DC-HUB-01': {
            loadMw: Number((345 + anomalyPhase * 24).toFixed(1)),
            tempC: Number((64 + anomalyPhase * 4).toFixed(1)),
            latencyMs: Number((3.9 + anomalyPhase * 1.1).toFixed(1)),
            coolingRpm: 1240,
            status: 'nominal',
          },
        },
      });
    }
  }

  tick(): {
    ts: number;
    featured: TelemetryPoint;
    nodeDeltas: Array<{ id: string; loadMw: number; tempC: number; latencyMs: number; coolingRpm: number; status: NodeStatus }>;
  } {
    this.tickCount++;
    const ts = Date.now();
    const wave = Math.sin(this.tickCount * 0.14);
    const spike = this.tickCount % 45 > 34 ? 1.8 : 0;

    const msp = this.nodes[0];
    const targetTemp = this.busIsolated ? 54.0 : this.loadRerouted ? 76.2 : 91.8 + wave * 1.9 + spike;
    const targetLoad = this.busIsolated ? 18.0 : this.loadRerouted ? 278.5 : 416.0 + wave * 11.5;
    const targetRpm = this.busIsolated ? 1220 : this.loadRerouted ? 980 : 410 + Math.round(wave * 24);

    msp.tempC = Number((msp.tempC + (targetTemp - msp.tempC) * 0.18).toFixed(1));
    msp.loadMw = Number((msp.loadMw + (targetLoad - msp.loadMw) * 0.22).toFixed(1));
    msp.coolingRpm = Math.round(msp.coolingRpm + (targetRpm - msp.coolingRpm) * 0.2);
    msp.latencyMs = Number((3.8 + Math.abs(wave) * 1.4 + spike * 0.9).toFixed(1));
    msp.status = msp.tempC >= 85 ? 'critical' : msp.tempC >= 75 ? 'warning' : 'nominal';

    const nodeDeltas = [];
    // Emit live deltas for core nodes + a rotating slice of synthetic nodes
    for (let i = 0; i < Math.min(this.nodes.length, 16); i++) {
      const n = this.nodes[i];
      if (i > 0) {
        const w = Math.sin(this.tickCount * 0.11 + i);
        n.loadMw = Number(Math.max(5, n.loadMw + w * 1.4).toFixed(1));
        n.tempC = Number(Math.max(32, Math.min(98, n.tempC + w * 0.35)).toFixed(1));
        n.latencyMs = Number(Math.max(1.5, n.latencyMs + w * 0.25).toFixed(1));
      }
      nodeDeltas.push({
        id: n.id,
        loadMw: n.loadMw,
        tempC: n.tempC,
        latencyMs: n.latencyMs,
        coolingRpm: n.coolingRpm,
        status: n.status,
      });
    }

    const featured: TelemetryPoint = {
      ts,
      nodeId: 'MSP-SUB-04',
      loadMw: msp.loadMw,
      voltageKv: Number((344.8 - (msp.loadMw - 350) * 0.012).toFixed(1)),
      tempC: msp.tempC,
      latencyMs: msp.latencyMs,
      coolingRpm: msp.coolingRpm,
      frequencyHz: Number((59.92 + Math.cos(this.tickCount * 0.18) * 0.05).toFixed(3)),
      harmonicThd: Number((1.9 + Math.abs(wave) * 0.65).toFixed(2)),
      throughputMsgs: Math.round(this.nodes.length * this.streamHz * 0.8 + 18000 + wave * 1200),
    };

    // Append to rolling replay ring buffer every ~1 second
    if (this.tickCount % Math.max(1, Math.round(this.streamHz)) === 0) {
      this.replayBuffer.push({
        ts,
        frameIndex: 4880 + this.tickCount,
        featured,
        nodes: {
          'MSP-SUB-04': {
            loadMw: msp.loadMw,
            tempC: msp.tempC,
            latencyMs: msp.latencyMs,
            coolingRpm: msp.coolingRpm,
            status: msp.status,
          },
        },
      });
      if (this.replayBuffer.length > 240) this.replayBuffer.shift();
    }

    return { ts, featured, nodeDeltas };
  }
}
