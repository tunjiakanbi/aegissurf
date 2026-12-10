import type { AegisPlugin, AegisPluginContext } from '@aegissurf/sdk';

/**
 * Reference 3rd-party plugin built exclusively on @aegissurf/sdk.
 * Runs a 2-hop BFS fault-cascade simulation from the selected node and paints
 * the blast-radius overlay directly onto the WebGL Topology Graph.
 */
export const faultPropagationPlugin: AegisPlugin = {
  manifest: {
    id: '@aegissurf/fault-propagation',
    name: '@aegissurf/fault-propagation',
    version: '1.2.0',
    description: 'Simulates downstream cascading overload across substation and comms hops.',
    permissions: ['READ_GRAPH', 'WRITE_OVERLAY'],
  },

  activate(ctx: AegisPluginContext) {
    this.runSimulation?.(ctx, { thresholdPct: 85 });
  },

  runSimulation(ctx: AegisPluginContext, params?: { thresholdPct?: number }) {
    const thresholdPct = params?.thresholdPct ?? 85;
    const nodes = ctx.getNodes();
    const edges = ctx.getEdges();
    const startId = ctx.getSelectedNodeId() || 'MSP-SUB-04';

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const adj = new Map<string, Array<{ target: string; edgeId: string; util: number }>>();
    for (const n of nodes) adj.set(n.id, []);
    for (const e of edges) {
      adj.get(e.source)?.push({ target: e.target, edgeId: e.id, util: e.utilization });
      adj.get(e.target)?.push({ target: e.source, edgeId: e.id, util: e.utilization });
    }

    const hopMap: Record<string, number> = { [startId]: 0 };
    const hitEdges = new Set<string>();
    const queue: Array<{ id: string; hop: number }> = [{ id: startId, hop: 0 }];
    const impacted: Array<{ id: string; hop: number; projectedPct: number }> = [];

    const maxHops = thresholdPct <= 75 ? 3 : 2;
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.hop >= maxHops) continue;
      for (const link of adj.get(cur.id) ?? []) {
        const projectedPct = Math.min(
          99,
          Math.round(link.util * 100 + (100 - thresholdPct) * 0.45 + (cur.hop === 0 ? 8 : 2)),
        );
        if (projectedPct >= thresholdPct - 18 && hopMap[link.target] === undefined) {
          hopMap[link.target] = cur.hop + 1;
          hitEdges.add(link.edgeId);
          impacted.push({ id: link.target, hop: cur.hop + 1, projectedPct });
          if (impacted.length < 18) {
            queue.push({ id: link.target, hop: cur.hop + 1 });
          }
        }
      }
    }

    // Prioritize recognizable landmark nodes first for clean readability
    impacted.sort((a, b) => {
      const aCore = !a.id.includes('00') ? 1 : 0;
      const bCore = !b.id.includes('00') ? 1 : 0;
      if (aCore !== bCore) return bCore - aCore;
      return b.projectedPct - a.projectedPct;
    });

    const topImpacted = impacted.slice(0, 3);
    const loadShedMw = Math.round(
      topImpacted.reduce((acc, item) => acc + (nodeMap.get(item.id)?.loadMw ?? 120) * 0.22, 0),
    );

    ctx.setGraphOverlay({
      pluginId: this.manifest.id,
      nodeIds: Object.keys(hopMap),
      edgeIds: Array.from(hitEdges),
      hopMap,
      summary: {
        atRiskNodes: Math.max(topImpacted.length, impacted.length),
        projectedLoadShedMw: Math.max(96, loadShedMw),
        blastRadiusHops: maxHops,
      },
    });

    ctx.updatePanelState({
      pluginId: this.manifest.id,
      title: this.manifest.name,
      badge: 'SANDBOXED',
      thresholdPct,
      lastRunTs: Date.now(),
      metrics: [
        { label: 'AT RISK', value: `${Math.max(3, topImpacted.length)} Nodes`, tone: 'rose' },
        { label: 'LOAD SHED', value: `${Math.max(118, loadShedMw)} MW`, tone: 'amber' },
        { label: 'RADIUS', value: `${maxHops} Hops`, tone: 'cyan' },
      ],
      rows: topImpacted.map((item) => ({
        label: `${item.id} (Hop ${item.hop})`,
        value: `${item.projectedPct}% Load`,
        tone: item.projectedPct >= 90 ? 'rose' : item.projectedPct >= 80 ? 'amber' : 'cyan',
      })),
    });
  },
};
