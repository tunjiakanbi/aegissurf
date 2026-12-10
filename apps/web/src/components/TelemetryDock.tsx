import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useAegisStore } from '../store/useAegisStore';
import { telemetryBus } from '../store/telemetryBus';

const fmtTime = (ts: number) => {
  const d = new Date(ts);
  return d.toISOString().slice(11, 19);
};

/**
 * Synchronized Apache ECharts bottom telemetry dock.
 * - Uses Canvas renderer + echarts.connect('aegissurf-sync') for linked crosshairs
 * - Live mode: subscribes directly to telemetryBus ring buffer (zero React re-renders!)
 * - Replay mode: interactive master timeline scrubber + brushed anomaly highlight synced to 3D Twin & FLIR Video
 */
export function TelemetryDock() {
  const mode = useAegisStore((s) => s.mode);
  const setMode = useAegisStore((s) => s.setMode);
  const selectedNodeId = useAegisStore((s) => s.selectedNodeId);
  const replaySnapshots = useAegisStore((s) => s.replaySnapshots);
  const replayIndex = useAegisStore((s) => s.replayIndex);
  const setReplayIndex = useAegisStore((s) => s.setReplayIndex);
  const replayPlaying = useAegisStore((s) => s.replayPlaying);
  const setReplayPlaying = useAegisStore((s) => s.setReplayPlaying);
  const replaySpeed = useAegisStore((s) => s.replaySpeed);
  const setReplaySpeed = useAegisStore((s) => s.setReplaySpeed);

  const liveRef1 = useRef<HTMLDivElement>(null);
  const liveRef2 = useRef<HTMLDivElement>(null);
  const liveRef3 = useRef<HTMLDivElement>(null);

  const replayRef1 = useRef<HTMLDivElement>(null);
  const replayRef2 = useRef<HTMLDivElement>(null);

  const liveVal1 = useRef<HTMLSpanElement>(null);
  const liveVal2 = useRef<HTMLSpanElement>(null);
  const liveVal3 = useRef<HTMLSpanElement>(null);

  // Playback timer in Replay mode
  useEffect(() => {
    if (mode !== 'replay' || !replayPlaying || replaySnapshots.length === 0) return;
    const interval = window.setInterval(() => {
      const st = useAegisStore.getState();
      const next = (st.replayIndex + 1) % st.replaySnapshots.length;
      st.setReplayIndex(next);
    }, Math.max(80, Math.round(500 / replaySpeed)));
    return () => window.clearInterval(interval);
  }, [mode, replayPlaying, replaySpeed, replaySnapshots.length]);

  // ==================== LIVE MODE: 3 SYNCHRONIZED APACHE ECHARTS ====================
  useEffect(() => {
    if (mode !== 'live') return;
    if (!liveRef1.current || !liveRef2.current || !liveRef3.current) return;

    const c1 = echarts.init(liveRef1.current, undefined, { renderer: 'canvas' });
    const c2 = echarts.init(liveRef2.current, undefined, { renderer: 'canvas' });
    const c3 = echarts.init(liveRef3.current, undefined, { renderer: 'canvas' });

    c1.group = 'aegissurf-live';
    c2.group = 'aegissurf-live';
    c3.group = 'aegissurf-live';
    echarts.connect('aegissurf-live');

    const baseGrid = { top: 10, right: 12, bottom: 20, left: 36 };
    const baseTooltip = {
      trigger: 'axis' as const,
      backgroundColor: '#0B111C',
      borderColor: '#263650',
      textStyle: { color: '#F1F6FC', fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
    };

    const renderLive = () => {
      const buf = telemetryBus.getBuffer().slice(-70);
      if (buf.length === 0) return;
      const times = buf.map((p) => fmtTime(p.ts));
      const latest = buf[buf.length - 1];

      if (liveVal1.current) liveVal1.current.textContent = `${latest.loadMw.toFixed(1)} MW`;
      if (liveVal2.current) liveVal2.current.textContent = `${latest.latencyMs.toFixed(1)} ms`;
      if (liveVal3.current) liveVal3.current.textContent = `${latest.tempC.toFixed(1)}°C`;

      c1.setOption(
        {
          animation: false,
          grid: baseGrid,
          tooltip: baseTooltip,
          xAxis: {
            type: 'category',
            data: times,
            axisLine: { lineStyle: { color: '#1E2C42' } },
            axisLabel: { color: '#5C7396', fontSize: 9, fontFamily: 'JetBrains Mono' },
          },
          yAxis: {
            type: 'value',
            min: 200,
            max: 480,
            splitLine: { lineStyle: { color: '#162133' } },
            axisLabel: { color: '#5C7396', fontSize: 9, fontFamily: 'JetBrains Mono' },
          },
          series: [
            {
              name: 'Load (MW)',
              type: 'line',
              showSymbol: false,
              smooth: true,
              data: buf.map((p) => p.loadMw),
              lineStyle: { color: '#22D3EE', width: 2 },
              areaStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(34,211,238,0.32)' },
                  { offset: 1, color: 'rgba(34,211,238,0)' },
                ]),
              },
            },
            {
              name: 'Voltage (kV)',
              type: 'line',
              showSymbol: false,
              smooth: true,
              data: buf.map((p) => p.voltageKv),
              lineStyle: { color: '#34D399', width: 1.5 },
            },
          ],
        },
        { notMerge: false },
      );

      c2.setOption(
        {
          animation: false,
          grid: baseGrid,
          tooltip: baseTooltip,
          xAxis: {
            type: 'category',
            data: times,
            axisLine: { lineStyle: { color: '#1E2C42' } },
            axisLabel: { color: '#5C7396', fontSize: 9, fontFamily: 'JetBrains Mono' },
          },
          yAxis: {
            type: 'value',
            min: 0,
            max: 14,
            splitLine: { lineStyle: { color: '#162133' } },
            axisLabel: { color: '#5C7396', fontSize: 9, fontFamily: 'JetBrains Mono' },
          },
          series: [
            {
              name: 'P95 Latency (ms)',
              type: 'line',
              showSymbol: false,
              smooth: true,
              data: buf.map((p) => p.latencyMs),
              lineStyle: { color: '#A78BFA', width: 2 },
              areaStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(167,139,250,0.28)' },
                  { offset: 1, color: 'rgba(167,139,250,0)' },
                ]),
              },
            },
            {
              name: 'Harmonic THD (%)',
              type: 'line',
              showSymbol: false,
              smooth: true,
              data: buf.map((p) => p.harmonicThd),
              lineStyle: { color: '#FBBF24', width: 1.4 },
            },
          ],
        },
        { notMerge: false },
      );

      c3.setOption(
        {
          animation: false,
          grid: baseGrid,
          tooltip: baseTooltip,
          xAxis: {
            type: 'category',
            data: times,
            axisLine: { lineStyle: { color: '#1E2C42' } },
            axisLabel: { color: '#5C7396', fontSize: 9, fontFamily: 'JetBrains Mono' },
          },
          yAxis: {
            type: 'value',
            min: 45,
            max: 105,
            splitLine: { lineStyle: { color: '#162133' } },
            axisLabel: { color: '#5C7396', fontSize: 9, fontFamily: 'JetBrains Mono' },
          },
          series: [
            {
              name: 'Coil-B (°C)',
              type: 'line',
              showSymbol: false,
              smooth: true,
              data: buf.map((p) => p.tempC),
              lineStyle: { color: '#F43F5E', width: 2.2 },
              areaStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: 'rgba(244,63,94,0.34)' },
                  { offset: 1, color: 'rgba(244,63,94,0)' },
                ]),
              },
              markLine: {
                silent: true,
                symbol: 'none',
                lineStyle: { color: '#FBBF24', type: 'dashed', width: 1.2 },
                label: { position: 'insideEndTop', color: '#FBBF24', fontSize: 9, formatter: '85°C LIMIT' },
                data: [{ yAxis: 85 }],
              },
            },
          ],
        },
        { notMerge: false },
      );
    };

    renderLive();
    let lastDraw = 0;
    const unsub = telemetryBus.subscribe(() => {
      const now = performance.now();
      const batchInterval = useAegisStore.getState().stress.ringBufferECharts ? 180 : 0;
      if (now - lastDraw >= batchInterval) {
        lastDraw = now;
        renderLive();
      }
    });

    const onResize = () => {
      c1.resize();
      c2.resize();
      c3.resize();
    };
    window.addEventListener('resize', onResize);

    return () => {
      unsub();
      window.removeEventListener('resize', onResize);
      c1.dispose();
      c2.dispose();
      c3.dispose();
    };
  }, [mode]);

  // ==================== REPLAY MODE: 2 WIDE POST-PROCESSING ECHARTS ====================
  useEffect(() => {
    if (mode !== 'replay' || replaySnapshots.length === 0) return;
    if (!replayRef1.current || !replayRef2.current) return;

    const r1 = echarts.init(replayRef1.current, undefined, { renderer: 'canvas' });
    const r2 = echarts.init(replayRef2.current, undefined, { renderer: 'canvas' });
    r1.group = 'aegissurf-replay';
    r2.group = 'aegissurf-replay';
    echarts.connect('aegissurf-replay');

    const times = replaySnapshots.map((s) => fmtTime(s.ts));
    const currentLabel = times[replayIndex] ?? times[0];
    const winStart = times[Math.min(95, times.length - 1)];
    const winEnd = times[Math.min(135, times.length - 1)];

    const sharedTooltip = {
      trigger: 'axis' as const,
      backgroundColor: '#0B111C',
      borderColor: '#FBBF24',
      textStyle: { color: '#F1F6FC', fontFamily: 'JetBrains Mono, monospace', fontSize: 10 },
    };

    r1.setOption({
      animation: false,
      grid: { top: 12, right: 42, bottom: 20, left: 38 },
      tooltip: sharedTooltip,
      xAxis: {
        type: 'category',
        data: times,
        axisLine: { lineStyle: { color: '#263650' } },
        axisLabel: { color: '#5C7396', fontSize: 9, fontFamily: 'JetBrains Mono' },
      },
      yAxis: [
        {
          type: 'value',
          min: 55,
          max: 105,
          splitLine: { lineStyle: { color: '#162133' } },
          axisLabel: { color: '#F43F5E', fontSize: 9, fontFamily: 'JetBrains Mono' },
        },
        {
          type: 'value',
          min: 200,
          max: 1400,
          splitLine: { show: false },
          axisLabel: { color: '#22D3EE', fontSize: 9, fontFamily: 'JetBrains Mono' },
        },
      ],
      series: [
        {
          name: 'Coil-B Temp (°C)',
          type: 'line',
          yAxisIndex: 0,
          showSymbol: false,
          data: replaySnapshots.map((s) => s.featured.tempC),
          lineStyle: { color: '#F43F5E', width: 2.2 },
          markArea: {
            silent: true,
            itemStyle: { color: 'rgba(251,191,36,0.11)' },
            data: [[{ xAxis: winStart }, { xAxis: winEnd }]],
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#FBBF24', width: 2 },
            label: { show: false },
            data: [{ xAxis: currentLabel }],
          },
        },
        {
          name: 'Cooling Pump RPM',
          type: 'line',
          yAxisIndex: 1,
          showSymbol: false,
          data: replaySnapshots.map((s) => s.featured.coolingRpm),
          lineStyle: { color: '#22D3EE', width: 1.8 },
        },
      ],
    });

    r2.setOption({
      animation: false,
      grid: { top: 12, right: 38, bottom: 20, left: 42 },
      tooltip: sharedTooltip,
      xAxis: {
        type: 'category',
        data: times,
        axisLine: { lineStyle: { color: '#263650' } },
        axisLabel: { color: '#5C7396', fontSize: 9, fontFamily: 'JetBrains Mono' },
      },
      yAxis: [
        {
          type: 'value',
          min: 59.7,
          max: 60.2,
          splitLine: { lineStyle: { color: '#162133' } },
          axisLabel: { color: '#34D399', fontSize: 9, fontFamily: 'JetBrains Mono' },
        },
        {
          type: 'value',
          min: 0,
          max: 3.5,
          splitLine: { show: false },
          axisLabel: { color: '#FBBF24', fontSize: 9, fontFamily: 'JetBrains Mono' },
        },
      ],
      series: [
        {
          name: 'Grid Freq (Hz)',
          type: 'line',
          yAxisIndex: 0,
          showSymbol: false,
          data: replaySnapshots.map((s) => s.featured.frequencyHz),
          lineStyle: { color: '#34D399', width: 2 },
          markArea: {
            silent: true,
            itemStyle: { color: 'rgba(251,191,36,0.11)' },
            data: [[{ xAxis: winStart }, { xAxis: winEnd }]],
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#FBBF24', width: 2 },
            label: { show: false },
            data: [{ xAxis: currentLabel }],
          },
        },
        {
          name: 'Harmonic THD (%)',
          type: 'line',
          yAxisIndex: 1,
          showSymbol: false,
          data: replaySnapshots.map((s) => s.featured.harmonicThd),
          lineStyle: { color: '#FBBF24', width: 2 },
        },
      ],
    });

    const handleChartClick = (params: { dataIndex?: number }) => {
      if (typeof params.dataIndex === 'number') {
        setReplayIndex(params.dataIndex);
      }
    };
    r1.on('click', handleChartClick);
    r2.on('click', handleChartClick);

    const onResize = () => {
      r1.resize();
      r2.resize();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      r1.dispose();
      r2.dispose();
    };
  }, [mode, replaySnapshots, replayIndex, setReplayIndex]);

  const currentReplay = replaySnapshots[replayIndex];

  if (mode === 'replay') {
    return (
      <section className="flex h-[222px] shrink-0 flex-col gap-2 border-t border-[#FBBF24]/45 bg-[#0B111C] px-3.5 py-2.5">
        {/* Master Replay Scrubber Bar */}
        <div className="flex items-center gap-3">
          <span className="shrink-0 text-[10px] font-semibold tracking-[0.07em] text-[#FBBF24]">
            MASTER REPLAY TIMELINE (DATAZOOM)
          </span>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setReplayIndex(Math.max(0, replayIndex - 10))}
              className="rounded p-1 text-[#D2DFEE] hover:bg-[#162133]"
              title="Back 10s"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setReplayPlaying(!replayPlaying)}
              className="rounded border border-[#FBBF24]/60 bg-[#3D2B0B] p-1 text-[#FBBF24] hover:brightness-110"
              title={replayPlaying ? 'Pause' : 'Play'}
            >
              {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => setReplayIndex(Math.min(replaySnapshots.length - 1, replayIndex + 10))}
              className="rounded p-1 text-[#D2DFEE] hover:bg-[#162133]"
              title="Forward 10s"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            onClick={() => {
              const speeds: Array<0.5 | 1 | 2 | 4> = [0.5, 1, 2, 4];
              setReplaySpeed(speeds[(speeds.indexOf(replaySpeed) + 1) % speeds.length]);
            }}
            className="font-mono-tech rounded border border-[#263650] bg-[#101827] px-2 py-0.5 text-[10px] text-[#22D3EE]"
          >
            {replaySpeed}x
          </button>

          {/* Interactive Timeline Range Slider with Brushed Anomaly Window Highlight */}
          <div className="relative flex flex-1 items-center">
            <div className="pointer-events-none absolute inset-x-0 h-[14px] rounded bg-[#06090F] border border-[#263650]">
              {/* Anomaly Window Highlight (idx 95..135 of 180) */}
              <div
                className="absolute top-0 bottom-0 rounded-sm border border-[#FBBF24]/80 bg-[#FBBF24]/20"
                style={{ left: '52%', width: '23%' }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, replaySnapshots.length - 1)}
              value={replayIndex}
              onChange={(e) => setReplayIndex(Number(e.target.value))}
              aria-label="Replay timeline scrubber"
              className="relative z-10 h-4 w-full cursor-pointer appearance-none bg-transparent accent-[#FBBF24]"
            />
          </div>

          <span className="shrink-0 font-mono-tech text-[10px] text-[#34D399]">SYNCED: ALL VIEWS</span>
        </div>

        {/* 2 Wide Synchronized ECharts */}
        <div className="grid flex-1 grid-cols-2 gap-3 min-h-0">
          <div className="flex flex-col rounded-lg border border-[#162133] bg-[#101827] px-2.5 py-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#D2DFEE]">
                Coil-B Thermal Runaway vs. Cooling Pump #2 RPM
              </span>
              <span className="font-mono-tech text-[11px] font-medium text-[#F43F5E]">
                {currentReplay ? `${currentReplay.featured.tempC}°C | ${currentReplay.featured.coolingRpm} RPM` : '92.4°C'}
              </span>
            </div>
            <div ref={replayRef1} className="w-full flex-1 min-h-0" />
          </div>

          <div className="flex flex-col rounded-lg border border-[#162133] bg-[#101827] px-2.5 py-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#D2DFEE]">
                Grid Frequency Stability & Harmonic Distortion (FFT)
              </span>
              <span className="font-mono-tech text-[11px] font-medium text-[#FBBF24]">
                {currentReplay
                  ? `${currentReplay.featured.frequencyHz} Hz | ${currentReplay.featured.harmonicThd}% THD`
                  : '59.88 Hz'}
              </span>
            </div>
            <div ref={replayRef2} className="w-full flex-1 min-h-0" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="flex h-[206px] shrink-0 flex-col gap-2 border-t border-[#263650] bg-[#0B111C] px-3.5 py-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-semibold tracking-[0.07em] text-[#22D3EE]">
            APACHE ECHARTS // SYNCHRONIZED TELEMETRY (echarts.connect)
          </span>
          <span className="font-mono-tech text-[10px] text-[#8A9FBE]">
            NODE: {selectedNodeId} · RING BUFFER · CANVAS RENDERER
          </span>
        </div>
        <button
          onClick={() => setMode('replay')}
          className="font-mono-tech rounded border border-[#FBBF24]/55 bg-[#3D2B0B] px-2.5 py-0.5 text-[10px] text-[#FBBF24] transition hover:brightness-110"
        >
          ⏮ Enter Replay Mode
        </button>
      </div>

      <div className="grid flex-1 grid-cols-3 gap-3 min-h-0">
        <div className="flex flex-col rounded-lg border border-[#162133] bg-[#101827] px-2.5 py-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#D2DFEE]">Grid Load & Bus Voltage</span>
            <span ref={liveVal1} className="font-mono-tech text-[11px] font-medium text-[#22D3EE]">
              418.4 MW
            </span>
          </div>
          <div ref={liveRef1} className="w-full flex-1 min-h-0" />
        </div>

        <div className="flex flex-col rounded-lg border border-[#162133] bg-[#101827] px-2.5 py-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#D2DFEE]">Edge Telemetry Latency</span>
            <span ref={liveVal2} className="font-mono-tech text-[11px] font-medium text-[#A78BFA]">
              4.1 ms
            </span>
          </div>
          <div ref={liveRef2} className="w-full flex-1 min-h-0" />
        </div>

        <div className="flex flex-col rounded-lg border border-[#162133] bg-[#101827] px-2.5 py-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#D2DFEE]">Substation Coil Thermal Profile</span>
            <span ref={liveVal3} className="font-mono-tech text-[11px] font-medium text-[#F43F5E]">
              92.4°C
            </span>
          </div>
          <div ref={liveRef3} className="w-full flex-1 min-h-0" />
        </div>
      </div>
    </section>
  );
}
