import { useMemo } from 'react';
import { useAegisStore } from '../store/useAegisStore';

const TWIN_PARTS = [
  { id: 'COIL-B', name: 'BUSHING COIL-B', sub: '345kV HV Phase-B', metric: '92.4°C', status: 'critical' as const },
  { id: 'PUMP-2', name: 'COOLING PUMP #2', sub: 'Oil Circulation Loop', metric: '410 RPM', status: 'warning' as const },
  { id: 'COIL-A', name: 'BUSHING COIL-A', sub: '345kV HV Phase-A', metric: '64.2°C', status: 'nominal' as const },
  { id: 'COIL-C', name: 'BUSHING COIL-C', sub: '345kV HV Phase-C', metric: '66.8°C', status: 'nominal' as const },
  { id: 'TANK-OIL', name: 'MAIN TANK OIL', sub: 'Dielectric Thermal', metric: '78.1°C', status: 'warning' as const },
  { id: 'BREAKER', name: 'BUS TIE BREAKER', sub: 'Primary Interlock', metric: 'CLOSED', status: 'nominal' as const },
  { id: 'GATEWAY', name: 'EDGE GATEWAY', sub: 'SwoopOS Telemetry Node', metric: '4.1 ms', status: 'nominal' as const },
];

export function LeftRail() {
  const {
    view,
    nodes,
    edges,
    selectedNodeId,
    setSelectedNodeId,
    selectedTwinPart,
    setSelectedTwinPart,
    twinShaderMode,
    setTwinShaderMode,
    nodeTypeFilter,
    setNodeTypeFilter,
    workerLayoutMs,
    graphLayout,
    graphOverlay,
    mode,
    replaySnapshots,
    replayIndex,
  } = useAegisStore();

  const mspNodes = useMemo(
    () => nodes.filter((n) => n.cluster === 'msp-north').slice(0, 4),
    [nodes],
  );
  const dcNodes = useMemo(
    () => nodes.filter((n) => n.cluster === 'dc-baltimore').slice(0, 4),
    [nodes],
  );

  const typeCounts = useMemo(() => {
    const counts = { substation: 0, relay: 0, edge: 0, generator: 0 };
    for (const n of nodes) counts[n.type]++;
    return counts;
  }, [nodes]);

  const cascadePathNodes = useMemo(() => {
    if (graphOverlay?.hopMap) {
      return Object.entries(graphOverlay.hopMap)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 5)
        .map(([id, hop]) => ({
          node: nodes.find((n) => n.id === id),
          hop,
        }))
        .filter((x) => Boolean(x.node));
    }
    return nodes.slice(0, 5).map((node, idx) => ({ node, hop: idx === 0 ? 0 : idx < 3 ? 1 : 2 }));
  }, [graphOverlay, nodes]);

  // Dynamic thermal readout in Replay vs Live for Twin parts
  const mspSnap = mode === 'replay' ? replaySnapshots[replayIndex]?.featured : null;
  const mspLive = nodes.find((n) => n.id === 'MSP-SUB-04');
  const liveCoilTemp = mspSnap?.tempC ?? mspLive?.tempC ?? 92.4;
  const livePumpRpm = mspSnap?.coolingRpm ?? mspLive?.coolingRpm ?? 410;

  if (view === 'twin') {
    return (
      <aside className="flex w-[272px] shrink-0 flex-col justify-between border-r border-[#162133] bg-[#0B111C] p-3 overflow-y-auto">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.07em] text-[#8A9FBE]">3D ASSET SUB-PARTS</span>
            <span className="font-mono-tech text-[10px] text-[#22D3EE]">MSP-SUB-04</span>
          </div>

          <div className="space-y-1.5">
            {TWIN_PARTS.map((part) => {
              const sel = selectedTwinPart === part.id;
              const metric =
                part.id === 'COIL-B'
                  ? `${liveCoilTemp.toFixed(1)}°C`
                  : part.id === 'PUMP-2'
                    ? `${livePumpRpm} RPM`
                    : part.metric;
              const dotClass =
                part.status === 'critical'
                  ? 'bg-[#F43F5E]'
                  : part.status === 'warning'
                    ? 'bg-[#FBBF24]'
                    : 'bg-[#34D399]';
              const valClass =
                part.status === 'critical'
                  ? 'text-[#F43F5E]'
                  : part.status === 'warning'
                    ? 'text-[#FBBF24]'
                    : 'text-[#22D3EE]';

              return (
                <button
                  key={part.id}
                  onClick={() => setSelectedTwinPart(part.id)}
                  className={`flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-left transition ${
                    sel
                      ? 'border-[#22D3EE]/70 bg-[#162133]'
                      : 'border-[#162133] bg-[#0B111C] hover:border-[#263650] hover:bg-[#101827]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-[7px] w-[7px] rounded-full ${dotClass}`} />
                    <div>
                      <div className="font-mono-tech text-[11px] font-medium text-[#F1F6FC]">{part.name}</div>
                      <div className="text-[10px] text-[#8A9FBE]">{part.sub}</div>
                    </div>
                  </div>
                  <span className={`font-mono-tech text-[11px] font-medium ${valClass}`}>{metric}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 rounded-lg border border-[#162133] bg-[#101827] p-2.5">
          <div className="mb-2 font-mono-tech text-[10px] text-[#8A9FBE]">3D SHADER & CAMERA PRESETS</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['thermal', 'Thermal'],
                ['wireframe', 'CAD Wire'],
                ['solid', 'PBR Solid'],
              ] as const
            ).map(([m, lbl]) => {
              const active = twinShaderMode === m;
              return (
                <button
                  key={m}
                  onClick={() => setTwinShaderMode(m)}
                  className={`rounded border px-1.5 py-1.5 font-mono-tech text-[10px] transition ${
                    active
                      ? 'border-[#FBBF24]/70 bg-[#3D2B0B] text-[#FBBF24]'
                      : 'border-[#263650] bg-[#0B111C] text-[#8A9FBE] hover:text-[#F1F6FC]'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    );
  }

  if (view === 'graph') {
    return (
      <aside className="flex w-[272px] shrink-0 flex-col justify-between border-r border-[#162133] bg-[#0B111C] p-3 overflow-y-auto">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.07em] text-[#8A9FBE]">TOPOLOGY FILTERS</span>
            <span className="font-mono-tech text-[10px] text-[#22D3EE]">{nodes.length.toLocaleString()} NODES</span>
          </div>

          <div className="space-y-1.5 rounded-lg border border-[#162133] bg-[#101827] p-2.5">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-mono-tech text-[10px] text-[#8A9FBE]">ACTIVE NODE LAYERS</span>
              {nodeTypeFilter !== 'all' && (
                <button
                  onClick={() => setNodeTypeFilter('all')}
                  className="font-mono-tech text-[9px] text-[#22D3EE] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            {(
              [
                ['substation', 'HV Substations', typeCounts.substation + typeCounts.generator, 'text-[#F43F5E]'],
                ['relay', 'Optical Comms Relays', typeCounts.relay, 'text-[#22D3EE]'],
                ['edge', 'Autonomous Edge Units', typeCounts.edge, 'text-[#34D399]'],
              ] as const
            ).map(([filterKey, label, count, colorClass]) => {
              const active = nodeTypeFilter === filterKey;
              return (
                <button
                  key={filterKey}
                  onClick={() => setNodeTypeFilter(active ? 'all' : filterKey)}
                  className={`flex w-full items-center justify-between rounded px-2 py-1 text-[11px] transition ${
                    active ? 'bg-[#162133] ring-1 ring-[#22D3EE]/50' : 'hover:bg-[#162133]/60'
                  }`}
                >
                  <span className={`font-medium ${colorClass}`}>● {label}</span>
                  <span className="font-mono-tech text-[11px] text-[#D2DFEE]">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <div className="font-mono-tech text-[10px] text-[#F43F5E]">▸ FAULT CASCADE PATH (2 HOPS)</div>
            {cascadePathNodes.map(({ node, hop }) => {
              if (!node) return null;
              const sel = selectedNodeId === node.id;
              const hopColor = hop === 0 ? 'text-[#F43F5E]' : hop === 1 ? 'text-[#FBBF24]' : 'text-[#22D3EE]';
              const dotColor = hop === 0 ? 'bg-[#F43F5E]' : hop === 1 ? 'bg-[#FBBF24]' : 'bg-[#34D399]';
              return (
                <button
                  key={node.id}
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-left transition ${
                    sel
                      ? 'border-[#22D3EE]/70 bg-[#162133]'
                      : 'border-[#162133] bg-[#0B111C] hover:border-[#263650]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${dotColor}`} />
                    <div className="min-w-0">
                      <div className="truncate font-mono-tech text-[11px] font-medium text-[#F1F6FC]">{node.id}</div>
                      <div className="truncate text-[10px] text-[#8A9FBE]">{node.subtitle}</div>
                    </div>
                  </div>
                  <span className={`shrink-0 font-mono-tech text-[10px] font-medium ${hopColor}`}>HOP {hop}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 rounded-lg border border-[#22D3EE]/35 bg-[#101827] p-2.5 space-y-1">
          <div className="font-mono-tech text-[10px] text-[#22D3EE]">GRAPH ENGINE // WEBGL2 + WORKER</div>
          <div className="text-[10px] text-[#D2DFEE]">Renderer: Three.js InstancedMesh</div>
          <div className="text-[10px] text-[#34D399]">
            Layout Worker: {graphLayout} ({workerLayoutMs}ms)
          </div>
          <div className="text-[10px] text-[#8A9FBE]">
            {edges.length.toLocaleString()} edges · 1 draw call
          </div>
        </div>
      </aside>
    );
  }

  // Default View 1: Globe Clusters Rail
  return (
    <aside className="flex w-[272px] shrink-0 flex-col justify-between border-r border-[#162133] bg-[#0B111C] p-3 overflow-y-auto">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-[0.07em] text-[#8A9FBE]">CLUSTERS</span>
          <span className="font-mono-tech text-[10px] text-[#34D399]">{nodes.length.toLocaleString()} ONLINE</span>
        </div>

        <div className="space-y-1.5">
          <div className="font-mono-tech text-[10px] text-[#22D3EE]">▸ MSP — MINNEAPOLIS / ST. PAUL GRID</div>
          {mspNodes.map((n) => {
            const sel = selectedNodeId === n.id;
            const dotColor =
              n.status === 'critical' ? 'bg-[#F43F5E]' : n.status === 'warning' ? 'bg-[#FBBF24]' : 'bg-[#34D399]';
            const metricColor =
              n.status === 'critical' ? 'text-[#F43F5E]' : n.status === 'warning' ? 'text-[#FBBF24]' : 'text-[#22D3EE]';
            const metricText =
              n.id === 'MSP-SUB-04'
                ? `${n.tempC}°C`
                : n.type === 'relay'
                  ? `${n.latencyMs} ms`
                  : `${n.loadMw} MW`;
            return (
              <button
                key={n.id}
                onClick={() => setSelectedNodeId(n.id)}
                className={`flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-left transition ${
                  sel
                    ? 'border-[#22D3EE]/70 bg-[#162133]'
                    : 'border-[#162133] bg-[#0B111C] hover:border-[#263650] hover:bg-[#101827]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${dotColor}`} />
                  <div className="min-w-0">
                    <div className="truncate font-mono-tech text-[11px] font-medium text-[#F1F6FC]">{n.id}</div>
                    <div className="truncate text-[10px] text-[#8A9FBE]">{n.subtitle}</div>
                  </div>
                </div>
                <span className={`shrink-0 font-mono-tech text-[11px] font-medium ${metricColor}`}>{metricText}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <div className="font-mono-tech text-[10px] text-[#22D3EE]">▸ DC — BALTIMORE CORRIDOR</div>
          {dcNodes.map((n) => {
            const sel = selectedNodeId === n.id;
            const dotColor =
              n.status === 'critical' ? 'bg-[#F43F5E]' : n.status === 'warning' ? 'bg-[#FBBF24]' : 'bg-[#34D399]';
            const metricColor =
              n.status === 'critical' ? 'text-[#F43F5E]' : n.status === 'warning' ? 'text-[#FBBF24]' : 'text-[#22D3EE]';
            return (
              <button
                key={n.id}
                onClick={() => setSelectedNodeId(n.id)}
                className={`flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-left transition ${
                  sel
                    ? 'border-[#22D3EE]/70 bg-[#162133]'
                    : 'border-[#162133] bg-[#0B111C] hover:border-[#263650] hover:bg-[#101827]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${dotColor}`} />
                  <div className="min-w-0">
                    <div className="truncate font-mono-tech text-[11px] font-medium text-[#F1F6FC]">{n.id}</div>
                    <div className="truncate text-[10px] text-[#8A9FBE]">{n.subtitle}</div>
                  </div>
                </div>
                <span className={`shrink-0 font-mono-tech text-[11px] font-medium ${metricColor}`}>
                  {n.loadMw} MW
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Incidents Card */}
      <div className="mt-3 rounded-lg border border-[#F43F5E]/40 bg-[#101827] p-2.5 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold tracking-[0.06em] text-[#F43F5E]">ACTIVE INCIDENTS</span>
          <span className="font-mono-tech text-[9px] text-[#FBBF24]">2 CRIT · 3 WARN</span>
        </div>
        <button
          onClick={() => setSelectedNodeId('MSP-SUB-04')}
          className="block w-full text-left text-[10px] text-[#F1F6FC] hover:text-[#22D3EE]"
        >
          • MSP-SUB-04 Coil-B thermal runaway (+18.4%)
        </button>
        <button
          onClick={() => setSelectedNodeId('MSP-GEN-01')}
          className="block w-full text-left text-[10px] text-[#D2DFEE] hover:text-[#22D3EE]"
        >
          • MSP-GEN-01 Harmonic drift &gt; 2.1% THD
        </button>
        <button
          onClick={() => setSelectedNodeId('NOVA-EDGE-11')}
          className="block w-full text-left text-[10px] text-[#8A9FBE] hover:text-[#22D3EE]"
        >
          • NOVA-EDGE-11 Telemetry queue spike (11.8ms)
        </button>
      </div>
    </aside>
  );
}
