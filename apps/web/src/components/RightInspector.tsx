import { useState } from 'react';
import { Send } from 'lucide-react';
import { useAegisStore } from '../store/useAegisStore';
import { ThermalFeedCanvas } from './ThermalFeedCanvas';
import { wsClient } from '../services/wsClient';
import { runFaultCascadeSim, togglePlugin } from '../plugins/runtime';

const TONE_TEXT = {
  cyan: 'text-[#22D3EE]',
  amber: 'text-[#FBBF24]',
  rose: 'text-[#F43F5E]',
  emerald: 'text-[#34D399]',
};

export function RightInspector() {
  const {
    view,
    mode,
    nodes,
    selectedNodeId,
    setView,
    clearanceRole,
    operatorName,
    annotations,
    replaySnapshots,
    replayIndex,
    plugins,
    pluginPanels,
    cascadeThresholdPct,
    setCascadeThresholdPct,
  } = useAegisStore();

  const [noteText, setNoteText] = useState('');

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[0];

  // ==================== VIEW 2: VALHALLA SDK PLUGIN DRAWER ====================
  if (view === 'graph') {
    const faultPanel = pluginPanels['@aegissurf/fault-propagation'];
    const guardPlugin = plugins.find((p) => p.manifest.id === '@aegissurf/anomaly-guard');
    const guardPanel = pluginPanels['@aegissurf/anomaly-guard'];

    return (
      <aside className="flex w-[320px] shrink-0 flex-col gap-3 border-l border-[#162133] bg-[#0B111C] p-3.5 overflow-y-auto">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-[0.07em] text-[#22D3EE]">SDK PLUGINS (VALHALLA)</span>
          <span className="font-mono-tech rounded border border-[#22D3EE]/45 bg-[#0B3544] px-2 py-0.5 text-[10px] text-[#22D3EE]">
            ● {plugins.filter((p) => p.active).length} ACTIVE
          </span>
        </div>

        {/* Expanded Plugin #1: Fault Propagation */}
        <div className="rounded-lg border border-[#22D3EE]/50 bg-[#101827] p-3 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono-tech text-[11px] font-medium text-[#F1F6FC]">@aegissurf/fault-propagation</div>
              <div className="text-[10px] text-[#8A9FBE]">v1.2.0 · Third-Party SDK Plugin</div>
            </div>
            <span className="font-mono-tech rounded border border-[#A78BFA]/50 bg-[#291D4A] px-1.5 py-0.5 text-[9px] text-[#A78BFA]">
              SANDBOXED
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              faultPanel?.metrics ?? [
                { label: 'AT RISK', value: '3 Nodes', tone: 'rose' as const },
                { label: 'LOAD SHED', value: '142 MW', tone: 'amber' as const },
                { label: 'RADIUS', value: '2 Hops', tone: 'cyan' as const },
              ]
            ).map((m) => (
              <div key={m.label} className="rounded-md border border-[#162133] bg-[#0B111C] p-2">
                <div className="text-[9px] text-[#8A9FBE]">{m.label}</div>
                <div className={`font-mono-tech text-[11px] font-medium ${TONE_TEXT[m.tone]}`}>{m.value}</div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-[#D2DFEE]">Cascade Failure Threshold</span>
              <span className="font-mono-tech text-[10px] text-[#22D3EE]">{cascadeThresholdPct}% Load</span>
            </div>
            <input
              type="range"
              min={55}
              max={95}
              value={cascadeThresholdPct}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCascadeThresholdPct(v);
                runFaultCascadeSim(v);
              }}
              className="h-1.5 w-full cursor-pointer accent-[#22D3EE]"
            />
          </div>

          <div className="space-y-1">
            <div className="font-mono-tech text-[9px] text-[#8A9FBE]">PROJECTED DOWNSTREAM IMPACT</div>
            {(
              faultPanel?.rows ?? [
                { label: 'MSP-GEN-01 (Hop 1)', value: '94% Load', tone: 'rose' as const },
                { label: 'RELAY-CHI-02 (Hop 1)', value: '88% Load', tone: 'amber' as const },
                { label: 'DC-HUB-01 (Hop 2)', value: '71% Load', tone: 'cyan' as const },
              ]
            ).map((r) => (
              <div
                key={r.label}
                className="flex items-center justify-between rounded bg-[#0B111C] px-2 py-1 font-mono-tech text-[10px]"
              >
                <span className="text-[#D2DFEE]">{r.label}</span>
                <span className={TONE_TEXT[r.tone]}>{r.value}</span>
              </div>
            ))}
          </div>

          <button
            onClick={() => {
              runFaultCascadeSim(cascadeThresholdPct);
              wsClient.executeCommand('SIM_CASCADE', selectedNodeId, clearanceRole, operatorName);
            }}
            className="w-full rounded-md border border-[#22D3EE]/75 bg-[#0B3544] py-1.5 text-[11px] font-medium text-[#22D3EE] transition hover:brightness-110"
          >
            Run Cascade Simulation
          </button>
        </div>

        {/* Plugin #2: Anomaly Guard */}
        <div className="rounded-lg border border-[#263650] bg-[#101827] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[11px] font-medium text-[#F1F6FC]">@aegissurf/anomaly-guard</span>
            <button
              onClick={() => togglePlugin('@aegissurf/anomaly-guard', !(guardPlugin?.active ?? true))}
              className={`font-mono-tech rounded border px-2 py-0.5 text-[9px] transition ${
                guardPlugin?.active
                  ? 'border-[#34D399]/60 bg-[#0D362A] text-[#34D399]'
                  : 'border-[#3A4E6E] bg-[#0B111C] text-[#8A9FBE]'
              }`}
            >
              {guardPlugin?.active ? '● ON' : '○ OFF'}
            </button>
          </div>
          <div className="text-[10px] text-[#8A9FBE]">3 Active Rules · ECharts Stream Hook · 0.3ms/tick</div>
          {guardPlugin?.active && guardPanel && (
            <div className="space-y-1 pt-1">
              {guardPanel.rows.map((r) => (
                <div
                  key={r.label}
                  className="flex items-center justify-between rounded bg-[#0B111C] px-2 py-1 font-mono-tech text-[9px]"
                >
                  <span className="text-[#8A9FBE]">{r.label}</span>
                  <span className={TONE_TEXT[r.tone]}>{r.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SDK Hook Registry Status */}
        <div className="rounded-lg border border-[#162133] bg-[#06090F] p-2.5 space-y-1 font-mono-tech text-[10px]">
          <div className="text-[#8A9FBE]">REGISTERED SDK HOOKS (@aegissurf/sdk)</div>
          <div className="text-[#34D399]">✓ registerPanel("fault-propagation")</div>
          <div className="text-[#34D399]">✓ registerGraphOverlay("cascade-path")</div>
          <div className="text-[#22D3EE]">✓ registerLayout("radial-fault-v1")</div>
          <div className="text-[#22D3EE]">✓ subscribeToNode("{selectedNodeId}", 20Hz)</div>
        </div>
      </aside>
    );
  }

  // ==================== VIEW 3 OR REPLAY MODE: SYNCED VIDEO + PINNED ANNOTATIONS ====================
  if (view === 'twin' || mode === 'replay') {
    const snap = replaySnapshots[replayIndex];
    const tsLabel = snap ? new Date(snap.ts).toISOString().slice(11, 19) + ' UTC' : '12:14:32 UTC';

    const handleSendNote = (e: React.FormEvent) => {
      e.preventDefault();
      if (!noteText.trim()) return;
      wsClient.sendAnnotation(selectedNodeId, snap?.ts ?? Date.now(), noteText.trim());
      setNoteText('');
    };

    return (
      <aside className="flex w-[320px] shrink-0 flex-col gap-3 border-l border-[#162133] bg-[#0B111C] p-3.5 overflow-y-auto">
        <ThermalFeedCanvas compact />

        <div className="flex flex-1 flex-col rounded-lg border border-[#263650] bg-[#101827] p-3 min-h-0">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-[0.06em] text-[#A78BFA]">PINNED ANNOTATIONS</span>
            <span className="font-mono-tech text-[10px] text-[#FBBF24]">@ {tsLabel}</span>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
            {annotations.map((ann) => {
              const avatarCls =
                ann.color === 'violet'
                  ? 'border-[#A78BFA] bg-[#291D4A] text-[#A78BFA]'
                  : ann.color === 'emerald'
                    ? 'border-[#34D399] bg-[#0D362A] text-[#34D399]'
                    : 'border-[#22D3EE] bg-[#0B3544] text-[#22D3EE]';
              return (
                <div key={ann.id} className="rounded-md border border-[#162133] bg-[#0B111C] p-2.5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono-tech text-[9px] ${avatarCls}`}
                    >
                      {ann.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-medium text-[#F1F6FC]">
                        {ann.author} · <span className="text-[#8A9FBE]">{ann.role}</span>
                      </div>
                      <div className="font-mono-tech text-[9px] text-[#8A9FBE]">
                        @{ann.nodeId} · {new Date(ann.ts).toISOString().slice(11, 19)} UTC
                      </div>
                    </div>
                  </div>
                  <p className="text-[10px] leading-relaxed text-[#D2DFEE]">{ann.body}</p>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSendNote}
            className="mt-2.5 flex items-center gap-2 rounded-md border border-[#263650] bg-[#06090F] px-2.5 py-1.5 focus-within:border-[#22D3EE]/70"
          >
            <input
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder={`Add note @ ${tsLabel}...`}
              className="flex-1 bg-transparent text-[10px] text-[#F1F6FC] placeholder-[#8A9FBE] outline-none"
            />
            <button
              type="submit"
              className="flex items-center gap-1 font-mono-tech text-[10px] text-[#22D3EE] hover:brightness-125"
            >
              SEND <Send className="h-3 w-3" />
            </button>
          </form>
        </div>
      </aside>
    );
  }

  // ==================== VIEW 1: ASSET INSPECTOR + THERMAL FEED + COMMAND ACTIONS ====================
  const statusBadge =
    selectedNode?.status === 'critical'
      ? 'border-[#F43F5E]/55 bg-[#421220] text-[#F43F5E]'
      : selectedNode?.status === 'warning'
        ? 'border-[#FBBF24]/55 bg-[#3D2B0B] text-[#FBBF24]'
        : 'border-[#34D399]/55 bg-[#0D362A] text-[#34D399]';

  return (
    <aside className="flex w-[320px] shrink-0 flex-col gap-3 border-l border-[#162133] bg-[#0B111C] p-3.5 overflow-y-auto">
      {/* Node Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold tracking-tight text-[#F1F6FC]">
            {selectedNode?.id ?? 'MSP-SUB-04'}
          </h2>
          <p className="truncate text-[10px] text-[#8A9FBE]">
            {selectedNode?.subtitle ?? '345kV HV Transformer · Minneapolis'}
          </p>
        </div>
        <span className={`shrink-0 rounded border px-2 py-0.5 font-mono-tech text-[10px] uppercase ${statusBadge}`}>
          ● {selectedNode?.status ?? 'CRITICAL'}
        </span>
      </div>

      {/* 2x2 Telemetry KPI Grid */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-[#162133] bg-[#101827] p-2.5">
          <div className="text-[9px] text-[#8A9FBE]">ACTIVE LOAD</div>
          <div className="font-mono-tech text-[17px] font-bold text-[#F1F6FC]">
            {(selectedNode?.loadMw ?? 418.4).toFixed(1)} MW
          </div>
          <div className="font-mono-tech text-[9px] text-[#FBBF24]">+12.4% peak</div>
        </div>

        <div className="rounded-lg border border-[#162133] bg-[#101827] p-2.5">
          <div className="text-[9px] text-[#8A9FBE]">COIL-B TEMP</div>
          <div
            className={`font-mono-tech text-[17px] font-bold ${
              (selectedNode?.tempC ?? 92.4) >= 85 ? 'text-[#F43F5E]' : 'text-[#34D399]'
            }`}
          >
            {(selectedNode?.tempC ?? 92.4).toFixed(1)}°C
          </div>
          <div className="font-mono-tech text-[9px] text-[#F43F5E]">Limit: 85.0°C</div>
        </div>

        <div className="rounded-lg border border-[#162133] bg-[#101827] p-2.5">
          <div className="text-[9px] text-[#8A9FBE]">EDGE LATENCY</div>
          <div className="font-mono-tech text-[17px] font-bold text-[#22D3EE]">
            {(selectedNode?.latencyMs ?? 4.1).toFixed(1)} ms
          </div>
          <div className="font-mono-tech text-[9px] text-[#34D399]">
            {(selectedNode?.packetLossPct ?? 0.02).toFixed(2)}% loss
          </div>
        </div>

        <div className="rounded-lg border border-[#162133] bg-[#101827] p-2.5">
          <div className="text-[9px] text-[#8A9FBE]">COOLING RPM</div>
          <div className="font-mono-tech text-[17px] font-bold text-[#FBBF24]">
            {selectedNode?.coolingRpm ?? 410} RPM
          </div>
          <div className="font-mono-tech text-[9px] text-[#FBBF24]">
            {(selectedNode?.coolingRpm ?? 410) < 700 ? '-31% degraded' : 'Nominal flow'}
          </div>
        </div>
      </div>

      {/* Synchronized Thermal Drone Video Feed */}
      <ThermalFeedCanvas />

      {/* RBAC-Gated Operational Command Actions */}
      <div className="space-y-2">
        <div className="text-[10px] font-semibold tracking-[0.06em] text-[#8A9FBE]">
          COMMAND ACTIONS ({clearanceRole})
        </div>

        <button
          onClick={() => setView('twin')}
          className="w-full rounded-md border border-[#22D3EE]/75 bg-[#0B3544] py-1.5 text-[11px] font-medium text-[#22D3EE] transition hover:brightness-110"
        >
          Inspect 3D Twin →
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() =>
              wsClient.executeCommand('REROUTE_LOAD', selectedNode?.id ?? 'MSP-SUB-04', clearanceRole, operatorName)
            }
            className="rounded-md border border-[#3A4E6E] bg-[#162133] py-1.5 text-[11px] font-medium text-[#F1F6FC] transition hover:border-[#22D3EE]/60"
          >
            Reroute Load
          </button>
          <button
            onClick={() =>
              wsClient.executeCommand('ISOLATE_BUS', selectedNode?.id ?? 'MSP-SUB-04', clearanceRole, operatorName)
            }
            className="rounded-md border border-[#F43F5E]/75 bg-[#421220] py-1.5 text-[11px] font-medium text-[#F43F5E] transition hover:brightness-110"
          >
            Isolate Bus
          </button>
        </div>

        <div className="rounded-md border border-[#162133] bg-[#06090F] px-2.5 py-1.5 font-mono-tech text-[9px] text-[#8A9FBE]">
          ● Signed cmd audit active · SHA-256 chain
        </div>
      </div>
    </aside>
  );
}
