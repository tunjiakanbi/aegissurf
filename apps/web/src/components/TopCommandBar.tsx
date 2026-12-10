import { useEffect, useMemo, useRef } from 'react';
import { Activity, Box, Globe, Network, Play, Radio, Search, Shield, Users, X } from 'lucide-react';
import { useAegisStore } from '../store/useAegisStore';
import type { ViewMode } from '@aegissurf/sdk';

const VIEW_TABS: Array<{ id: ViewMode; label: string; icon: typeof Globe }> = [
  { id: 'globe', label: '3D Globe', icon: Globe },
  { id: 'graph', label: 'WebGL Graph', icon: Network },
  { id: 'twin', label: '3D Asset Twin', icon: Box },
];

export function TopCommandBar() {
  const {
    view,
    mode,
    setView,
    setMode,
    searchOpen,
    searchQuery,
    setSearchOpen,
    setSearchQuery,
    nodes,
    setSelectedNodeId,
    collaborators,
    followOperatorId,
    setFollowOperatorId,
    clearanceRole,
    perfHud,
    setPerfModalOpen,
    replaySnapshots,
    replayIndex,
    wsConnected,
  } = useAegisStore();

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => inputRef.current?.focus(), 20);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setPerfModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSearchOpen, setPerfModalOpen]);

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nodes.slice(0, 8);
    return nodes
      .filter(
        (n) =>
          n.id.toLowerCase().includes(q) ||
          n.subtitle.toLowerCase().includes(q) ||
          n.cluster.toLowerCase().includes(q) ||
          n.type.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [nodes, searchQuery]);

  const activeReplaySnap = replaySnapshots[replayIndex];
  const replayTimeStr = activeReplaySnap
    ? new Date(activeReplaySnap.ts).toISOString().replace('T', ' ').slice(0, 23) + ' UTC'
    : '2026-12-10 12:14:32.400 UTC';

  const isReplay = mode === 'replay';

  return (
    <header
      className={`relative z-30 flex h-[52px] shrink-0 items-center justify-between border-b px-4 ${
        isReplay ? 'border-[#FBBF24]/40 bg-[#0B111C]' : 'border-[#162133] bg-[#0B111C]'
      }`}
    >
      {/* Left: Brand + View Switcher */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => {
            setView('globe');
            setMode('live');
          }}
          className="flex items-center gap-2 text-left transition-opacity hover:opacity-90"
        >
          <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect
              x="1"
              y="1"
              width="26"
              height="26"
              rx="6"
              fill={isReplay ? '#3D2B0B' : '#0B3544'}
              stroke={isReplay ? '#FBBF24' : '#22D3EE'}
              strokeWidth="1.5"
            />
            <path
              d="M14 5L22 9.5V18.5L14 23L6 18.5V9.5L14 5Z"
              stroke={isReplay ? '#FBBF24' : '#22D3EE'}
              strokeWidth="1.5"
            />
            <circle cx="14" cy="14" r="3" fill={isReplay ? '#FBBF24' : '#22D3EE'} />
          </svg>
          <span className="text-[14px] font-bold tracking-[0.06em] text-[#F1F6FC]">AEGISSURF</span>
          <span
            className={`font-mono-tech text-[10px] ${
              isReplay ? 'text-[#FBBF24]' : 'text-[#8A9FBE]'
            }`}
          >
            {isReplay ? 'REPLAY' : 'OS v2.4'}
          </span>
        </button>

        <div className="h-[22px] w-px bg-[#263650]" />

        <nav className="flex items-center gap-1.5" aria-label="Workspace views">
          {VIEW_TABS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                onClick={() => setView(id)}
                className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[11px] font-medium transition-all ${
                  active
                    ? 'border-[#22D3EE]/60 bg-[#0B3544] text-[#22D3EE]'
                    : 'border-[#162133] bg-[#101827] text-[#8A9FBE] hover:border-[#263650] hover:text-[#D2DFEE]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Center: Global Search OR Replay Timestamp Banner */}
      {isReplay ? (
        <div className="flex items-center gap-2.5 rounded-md border border-[#FBBF24]/70 bg-[#3D2B0B] px-3 py-1">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[#FBBF24]" />
          <span className="font-mono-tech text-[10px] font-medium text-[#FBBF24]">REPLAY ACTIVE</span>
          <span className="font-mono-tech text-[11px] font-medium text-[#F1F6FC]">{replayTimeStr}</span>
        </div>
      ) : (
        <div className="relative w-[330px]">
          <div className="flex h-[30px] items-center justify-between rounded-md border border-[#263650] bg-[#06090F] px-2.5 focus-within:border-[#22D3EE]/70">
            <div className="flex flex-1 items-center gap-2">
              <Search className="h-3.5 w-3.5 text-[#8A9FBE]" />
              <input
                ref={inputRef}
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder={`Search ${nodes.length || 320} nodes, grids, relays...`}
                className="w-full bg-transparent text-[11px] text-[#F1F6FC] placeholder-[#8A9FBE] outline-none"
              />
            </div>
            {searchQuery ? (
              <button onClick={() => setSearchQuery('')} className="text-[#8A9FBE] hover:text-[#F1F6FC]">
                <X className="h-3 w-3" />
              </button>
            ) : (
              <kbd className="font-mono-tech rounded bg-[#162133] px-1.5 py-0.5 text-[9px] text-[#8A9FBE]">⌘K</kbd>
            )}
          </div>

          {searchOpen && (
            <div className="absolute left-0 top-[36px] z-50 w-full overflow-hidden rounded-lg border border-[#3A4E6E] bg-[#0B111C] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#162133] px-3 py-1.5">
                <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#8A9FBE]">
                  Matching Nodes ({filteredNodes.length})
                </span>
                <button
                  onClick={() => setSearchOpen(false)}
                  className="font-mono-tech text-[9px] text-[#8A9FBE] hover:text-[#F1F6FC]"
                >
                  ESC
                </button>
              </div>
              <div className="max-h-[260px] overflow-y-auto p-1">
                {filteredNodes.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      setSelectedNodeId(n.id);
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left hover:bg-[#162133]"
                  >
                    <div>
                      <div className="font-mono-tech text-[11px] font-medium text-[#F1F6FC]">{n.id}</div>
                      <div className="text-[10px] text-[#8A9FBE]">{n.subtitle}</div>
                    </div>
                    <span
                      className={`font-mono-tech text-[10px] ${
                        n.status === 'critical'
                          ? 'text-[#F43F5E]'
                          : n.status === 'warning'
                            ? 'text-[#FBBF24]'
                            : 'text-[#22D3EE]'
                      }`}
                    >
                      {n.tempC}°C
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Right: Mode Toggle + Collaborators + RBAC + Perf HUD */}
      <div className="flex items-center gap-2.5">
        {isReplay ? (
          <>
            <button
              onClick={() => setFollowOperatorId(followOperatorId ? null : 'ghost-mkim')}
              className={`flex items-center gap-1.5 rounded border px-2 py-1 font-mono-tech text-[10px] transition ${
                followOperatorId
                  ? 'border-[#A78BFA]/70 bg-[#291D4A] text-[#A78BFA]'
                  : 'border-[#263650] bg-[#101827] text-[#8A9FBE]'
              }`}
            >
              <Users className="h-3 w-3" />
              {followOperatorId ? 'FOLLOWING: M. Kim' : 'SYNC: FREE'}
            </button>
            <button
              onClick={() => setMode('live')}
              className="flex items-center gap-1.5 rounded border border-[#34D399]/65 bg-[#0D362A] px-2.5 py-1 font-mono-tech text-[10px] text-[#34D399] hover:bg-[#0D362A]/80"
            >
              <Radio className="h-3 w-3" />
              Return to LIVE
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setMode('replay')}
              title="Switch to synchronized Post-Processing Replay Mode"
              className="flex items-center gap-1.5 rounded border border-[#34D399]/50 bg-[#0D362A] px-2 py-1 font-mono-tech text-[10px] text-[#34D399] transition hover:border-[#FBBF24]/70 hover:bg-[#3D2B0B] hover:text-[#FBBF24]"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? 'animate-pulse bg-[#34D399]' : 'bg-[#FBBF24]'}`} />
              {wsConnected ? 'LIVE · STREAM' : 'CONNECTING'}
              <Play className="ml-0.5 h-2.5 w-2.5 opacity-70" />
            </button>

            {/* Collaborator Presence Avatars */}
            <div className="flex items-center gap-1">
              <div className="flex -space-x-1">
                {collaborators.slice(0, 3).map((c) => {
                  const ring =
                    c.color === 'violet'
                      ? 'border-[#A78BFA] bg-[#291D4A] text-[#A78BFA]'
                      : c.color === 'emerald'
                        ? 'border-[#34D399] bg-[#0D362A] text-[#34D399]'
                        : 'border-[#22D3EE] bg-[#0B3544] text-[#22D3EE]';
                  return (
                    <div
                      key={c.clientId}
                      title={`${c.name} (${c.role}) · Viewing ${c.selectedNodeId}`}
                      className={`flex h-[24px] w-[24px] items-center justify-center rounded-full border font-mono-tech text-[9px] font-medium ${ring}`}
                    >
                      {c.initials}
                    </div>
                  );
                })}
              </div>
              <span className="font-mono-tech text-[10px] text-[#8A9FBE]">{Math.max(1, collaborators.length)} Ops</span>
            </div>

            {/* RBAC Clearance Pill */}
            <button
              onClick={() => setPerfModalOpen(true)}
              className="flex items-center gap-1.5 rounded border border-[#3A4E6E] bg-[#162133] px-2 py-1 font-mono-tech text-[10px] transition hover:border-[#22D3EE]/70"
            >
              <Shield className="h-3 w-3 text-[#22D3EE]" />
              <span className="text-[#8A9FBE]">CLEARANCE:</span>
              <span className="text-[#22D3EE]">{clearanceRole}</span>
            </button>

            {/* Perf HUD Trigger Pill */}
            <button
              onClick={() => setPerfModalOpen(true)}
              className={`flex items-center gap-1.5 rounded border px-2 py-1 font-mono-tech text-[10px] transition hover:brightness-110 ${
                perfHud.fps >= 50
                  ? 'border-[#34D399]/50 bg-[#101827] text-[#34D399]'
                  : 'border-[#F43F5E]/60 bg-[#421220] text-[#F43F5E]'
              }`}
            >
              <Activity className="h-3 w-3" />
              {perfHud.fps} FPS · {perfHud.frameTimeMs}ms
            </button>
          </>
        )}
      </div>
    </header>
  );
}
