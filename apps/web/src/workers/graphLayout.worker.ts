import type { GraphLayoutAlgorithm, InfraEdge, InfraNode } from '@aegissurf/sdk';

export interface LayoutWorkerRequest {
  requestId: number;
  algorithm: GraphLayoutAlgorithm;
  nodes: Array<Pick<InfraNode, 'id' | 'cluster' | 'lat' | 'lon' | 'type'>>;
  edges: Array<Pick<InfraEdge, 'source' | 'target'>>;
  focusNodeId: string;
}

export interface LayoutWorkerResponse {
  requestId: number;
  algorithm: GraphLayoutAlgorithm;
  positions: Record<string, { x: number; y: number }>;
  durationMs: number;
}

const CLUSTER_ANCHORS: Record<string, { x: number; y: number }> = {
  'msp-north': { x: -240, y: 40 },
  'midwest-transit': { x: 0, y: 20 },
  'dc-baltimore': { x: 245, y: -15 },
  'edge-swarm': { x: 10, y: -185 },
};

function computeLayout(req: LayoutWorkerRequest): Record<string, { x: number; y: number }> {
  const { algorithm, nodes, edges, focusNodeId } = req;
  const positions: Record<string, { x: number; y: number }> = {};
  const nCount = nodes.length;

  if (algorithm === 'geo') {
    // Equirectangular projection centered around US infrastructure corridor (MSP <-> DC/Baltimore)
    for (const n of nodes) {
      const clampedLon = Math.max(-115, Math.min(-65, n.lon));
      const clampedLat = Math.max(32, Math.min(52, n.lat));
      const x = ((clampedLon + 90) / 25) * 340;
      const y = ((clampedLat - 41.5) / 10) * 220;
      positions[n.id] = { x, y };
    }
    return positions;
  }

  if (algorithm === 'radial') {
    // BFS hop distance from focusNodeId -> concentric rings
    const adj = new Map<string, string[]>();
    for (const n of nodes) adj.set(n.id, []);
    for (const e of edges) {
      adj.get(e.source)?.push(e.target);
      adj.get(e.target)?.push(e.source);
    }

    const depth = new Map<string, number>();
    const queue: string[] = [];
    const startId = adj.has(focusNodeId) ? focusNodeId : nodes[0]?.id;
    if (startId) {
      depth.set(startId, 0);
      queue.push(startId);
    }

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const d = depth.get(cur)!;
      for (const nxt of adj.get(cur) ?? []) {
        if (!depth.has(nxt)) {
          depth.set(nxt, d + 1);
          queue.push(nxt);
        }
      }
    }

    const rings = new Map<number, string[]>();
    for (const n of nodes) {
      const d = depth.get(n.id) ?? 4;
      if (!rings.has(d)) rings.set(d, []);
      rings.get(d)!.push(n.id);
    }

    for (const [ring, ids] of rings.entries()) {
      if (ring === 0) {
        positions[ids[0]] = { x: 0, y: 0 };
        continue;
      }
      const radius = Math.min(270, 62 + ring * 56);
      ids.forEach((id, idx) => {
        const angle = (idx / ids.length) * Math.PI * 2 + ring * 0.4;
        const jitter = (idx % 3) * 8;
        positions[id] = {
          x: Math.cos(angle) * (radius + jitter),
          y: Math.sin(angle) * (radius + jitter) * 0.78,
        };
      });
    }
    return positions;
  }

  if (algorithm === 'hierarchical') {
    // 4-tier Sugiyama-style command hierarchy: Generators -> Substations -> Relays -> Edge Units
    const tierOrder: Record<string, number> = {
      generator: 0,
      substation: 1,
      relay: 2,
      edge: 3,
    };
    const buckets: string[][] = [[], [], [], []];
    for (const n of nodes) {
      buckets[tierOrder[n.type] ?? 3].push(n.id);
    }

    const tierY = [195, 70, -55, -185];
    buckets.forEach((ids, tierIdx) => {
      const cols = Math.max(1, ids.length);
      const spanX = 720;
      ids.forEach((id, i) => {
        const rowOffset = cols > 40 ? ((i % 3) - 1) * 26 : 0;
        const t = cols === 1 ? 0.5 : i / (cols - 1);
        positions[id] = {
          x: -spanX / 2 + t * spanX,
          y: tierY[tierIdx] + rowOffset,
        };
      });
    });
    return positions;
  }

  // Default: ForceAtlas2-inspired clustered force-directed layout (deterministic + fast up to 2,000 nodes)
  const indexMap = new Map<string, number>();
  const px = new Float32Array(nCount);
  const py = new Float32Array(nCount);
  const vx = new Float32Array(nCount);
  const vy = new Float32Array(nCount);

  for (let i = 0; i < nCount; i++) {
    const n = nodes[i];
    indexMap.set(n.id, i);
    const anchor = CLUSTER_ANCHORS[n.cluster] ?? { x: 0, y: 0 };
    const angle = i * 2.3999632; // golden angle spiral
    const r = i < 11 ? 26 + i * 4 : 24 + Math.sqrt(i) * 14.5;
    px[i] = anchor.x + Math.cos(angle) * r;
    py[i] = anchor.y + Math.sin(angle) * r * 0.82;
  }

  // Pin key backbone landmarks gently toward clear visual separation
  const landmarks: Record<string, { x: number; y: number }> = {
    'MSP-SUB-04': { x: -235, y: 42 },
    'MSP-GEN-01': { x: -165, y: -22 },
    'RELAY-CHI-02': { x: 0, y: 24 },
    'DC-HUB-01': { x: 230, y: -12 },
    'BALT-PORT-03': { x: 318, y: -6 },
    'WEST-GRID-09': { x: 5, y: -175 },
  };

  const edgePairs: Array<[number, number]> = [];
  for (const e of edges) {
    const a = indexMap.get(e.source);
    const b = indexMap.get(e.target);
    if (a !== undefined && b !== undefined) edgePairs.push([a, b]);
  }

  // Fast iterative spring + cluster gravity pass (capped iterations for 2,000-node 60fps responsiveness)
  const iterations = nCount > 1000 ? 18 : 34;
  for (let iter = 0; iter < iterations; iter++) {
    const cooling = 1 - iter / iterations;

    // 1. Cluster gravity + gentle ring repulsion
    for (let i = 0; i < nCount; i++) {
      const n = nodes[i];
      const lm = landmarks[n.id];
      const anchor = lm ?? CLUSTER_ANCHORS[n.cluster] ?? { x: 0, y: 0 };
      const strength = lm ? 0.35 : 0.04;
      vx[i] = (vx[i] + (anchor.x - px[i]) * strength) * 0.72;
      vy[i] = (vy[i] + (anchor.y - py[i]) * strength) * 0.72;

      // Local spatial repulsion (sampled O(N) for huge graphs)
      const step = Math.max(1, Math.floor(nCount / 28));
      for (let j = (i + 1) % nCount, checks = 0; checks < 14; j = (j + step) % nCount, checks++) {
        if (i === j) continue;
        const dx = px[i] - px[j];
        const dy = py[i] - py[j];
        const distSq = dx * dx + dy * dy + 24;
        if (distSq < 9000) {
          const force = (160 / distSq) * cooling;
          vx[i] += dx * force;
          vy[i] += dy * force;
        }
      }
    }

    // 2. Edge spring attraction
    for (const [a, b] of edgePairs) {
      const dx = px[b] - px[a];
      const dy = py[b] - py[a];
      const dist = Math.sqrt(dx * dx + dy * dy) + 0.01;
      const desired = 78;
      const f = ((dist - desired) / dist) * 0.032 * cooling;
      vx[a] += dx * f;
      vy[a] += dy * f;
      vx[b] -= dx * f;
      vy[b] -= dy * f;
    }

    for (let i = 0; i < nCount; i++) {
      px[i] += Math.max(-24, Math.min(24, vx[i]));
      py[i] += Math.max(-24, Math.min(24, vy[i]));
    }
  }

  for (let i = 0; i < nCount; i++) {
    positions[nodes[i].id] = { x: px[i], y: py[i] };
  }
  return positions;
}

self.onmessage = (event: MessageEvent<LayoutWorkerRequest>) => {
  const t0 = performance.now();
  const positions = computeLayout(event.data);
  const durationMs = Number((performance.now() - t0).toFixed(1));

  const response: LayoutWorkerResponse = {
    requestId: event.data.requestId,
    algorithm: event.data.algorithm,
    positions,
    durationMs,
  };
  self.postMessage(response);
};
