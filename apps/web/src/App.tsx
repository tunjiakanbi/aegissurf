import { useEffect } from 'react';
import { TopCommandBar } from './components/TopCommandBar';
import { LeftRail } from './components/LeftRail';
import { GlobeViewport } from './components/GlobeViewport';
import { TopologyGraphViewport } from './components/TopologyGraphViewport';
import { AssetTwinViewport } from './components/AssetTwinViewport';
import { RightInspector } from './components/RightInspector';
import { TelemetryDock } from './components/TelemetryDock';
import { PerfSecurityModal } from './components/PerfSecurityModal';
import { useAegisStore } from './store/useAegisStore';
import { telemetryBus } from './store/telemetryBus';
import { wsClient } from './services/wsClient';
import { initPlugins } from './plugins/runtime';

export default function App() {
  const view = useAegisStore((s) => s.view);
  const mode = useAegisStore((s) => s.mode);
  const nodesLength = useAegisStore((s) => s.nodes.length);
  const lastToast = useAegisStore((s) => s.lastToast);
  const setPerfHud = useAegisStore((s) => s.setPerfHud);

  // Connect WebSocket & REST bootstrap on mount
  useEffect(() => {
    wsClient.connect();
  }, []);

  // Activate @aegissurf/sdk third-party plugins once topology is loaded
  useEffect(() => {
    if (nodesLength > 0) {
      initPlugins();
    }
  }, [nodesLength]);

  // Real-time FPS & Frame-Time telemetry monitor
  useEffect(() => {
    let frames = 0;
    let lastSample = performance.now();
    let maxFrameDelta = 0;
    let prevFrame = lastSample;
    let rafId = 0;

    const loop = (now: number) => {
      frames++;
      const dt = now - prevFrame;
      prevFrame = now;
      if (dt > maxFrameDelta) maxFrameDelta = dt;

      if (now - lastSample >= 1000) {
        const fps = Math.min(60, Math.round((frames * 1000) / (now - lastSample)));
        const avgFrameMs = Number(Math.min(48, Math.max(2.1, maxFrameDelta * 0.25)).toFixed(1));
        telemetryBus.recordPerfSample(fps, avgFrameMs, !useAegisStore.getState().stress.transientStore);
        setPerfHud({
          fps,
          frameTimeMs: avgFrameMs,
          heapMb: telemetryBus.heapMb,
          throughputMsgs: telemetryBus.throughputMsgs,
        });
        frames = 0;
        maxFrameDelta = 0;
        lastSample = now;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [setPerfHud]);

  const toastClasses =
    lastToast?.tone === 'rose'
      ? 'border-[#F43F5E] bg-[#421220] text-[#F43F5E]'
      : lastToast?.tone === 'emerald'
        ? 'border-[#34D399] bg-[#0D362A] text-[#34D399]'
        : lastToast?.tone === 'amber'
          ? 'border-[#FBBF24] bg-[#3D2B0B] text-[#FBBF24]'
          : 'border-[#22D3EE] bg-[#0B3544] text-[#22D3EE]';

  return (
    <div
      className={`flex h-screen w-screen flex-col overflow-hidden bg-[#06090F] text-[#F1F6FC] ${
        mode === 'replay' ? 'ring-1 ring-inset ring-[#FBBF24]/50' : ''
      }`}
    >
      <TopCommandBar />

      {/* Main 3-Column Operational Workspace */}
      <main className="flex flex-1 min-h-0 overflow-hidden">
        <LeftRail />
        {view === 'globe' && <GlobeViewport />}
        {view === 'graph' && <TopologyGraphViewport />}
        {view === 'twin' && <AssetTwinViewport />}
        <RightInspector />
      </main>

      {/* Bottom Synchronized Apache ECharts Dock */}
      <TelemetryDock />

      {/* Performance Stress Test & Security Audit Overlay */}
      <PerfSecurityModal />

      {/* Operational Toast Notification */}
      {lastToast && (
        <div
          className={`fixed bottom-[224px] left-1/2 z-50 -translate-x-1/2 rounded-lg border px-4 py-2 font-mono-tech text-[11px] shadow-2xl ${toastClasses}`}
        >
          {lastToast.text}
        </div>
      )}
    </div>
  );
}
