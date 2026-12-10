import { useEffect, useRef } from 'react';
import { telemetryBus } from '../store/telemetryBus';
import { useAegisStore } from '../store/useAegisStore';

interface ThermalFeedCanvasProps {
  compact?: boolean;
}

/**
 * Real-time FLIR thermal drone inspection playback feed rendered on HTML5 Canvas2D.
 * Synchronizes directly with Live telemetry stream OR Replay scrubber frame index.
 */
export function ThermalFeedCanvas({ compact = false }: ThermalFeedCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mode = useAegisStore((s) => s.mode);
  const replayIndex = useAegisStore((s) => s.replayIndex);
  const replaySnapshots = useAegisStore((s) => s.replaySnapshots);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let frame = 0;

    const render = () => {
      frame++;
      const st = useAegisStore.getState();
      const snap = st.mode === 'replay' ? st.replaySnapshots[st.replayIndex] : null;
      const latest = telemetryBus.getLatest();
      const tempC = snap?.featured.tempC ?? latest?.tempC ?? 92.4;
      const heatRatio = Math.max(0, Math.min(1, (tempC - 55) / 42));

      const w = canvas.width;
      const h = canvas.height;

      // Dark FLIR indigo backdrop
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#0C1329');
      bg.addColorStop(1, '#1C1033');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle camera micro-drift for authentic drone hover feel
      const driftX = st.mode === 'replay' ? Math.sin(st.replayIndex * 0.25) * 3 : Math.sin(frame * 0.03) * 2.5;
      const driftY = st.mode === 'replay' ? Math.cos(st.replayIndex * 0.2) * 2 : Math.cos(frame * 0.024) * 1.8;

      // Transformer body silhouette
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(42 + driftX, h * 0.38 + driftY, w - 96, h * 0.48, 4);
      ctx.fill();
      ctx.stroke();

      // 3 HV Bushings
      const bushingXs = [64, 114, 162];
      bushingXs.forEach((bx, idx) => {
        const isHot = idx === 2;
        ctx.fillStyle = isHot ? (heatRatio > 0.5 ? '#9F1239' : '#4C1D95') : '#312E81';
        ctx.strokeStyle = isHot ? '#FB7185' : '#6366F1';
        ctx.fillRect(bx + driftX, h * 0.17 + driftY, 26, h * 0.21);
        ctx.strokeRect(bx + driftX, h * 0.17 + driftY, 26, h * 0.21);
      });

      // Dynamic Infrared Thermal Bloom on Coil-B (scales with live/replayed tempC!)
      const hotX = 175 + driftX;
      const hotY = h * 0.4 + driftY;
      const pulse = Math.sin(frame * 0.09) * 3;
      const radius = 26 + heatRatio * 34 + pulse;
      const grad = ctx.createRadialGradient(hotX, hotY, 2, hotX, hotY, radius);
      grad.addColorStop(0, `rgba(255, 243, 176, ${0.45 + heatRatio * 0.55})`);
      grad.addColorStop(0.32, `rgba(249, 115, 22, ${0.35 + heatRatio * 0.5})`);
      grad.addColorStop(0.68, `rgba(190, 18, 60, ${0.25 + heatRatio * 0.45})`);
      grad.addColorStop(1, 'rgba(30, 27, 75, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hotX, hotY, radius, 0, Math.PI * 2);
      ctx.fill();

      // Scanlines overlay
      ctx.strokeStyle = 'rgba(49, 46, 129, 0.28)';
      ctx.lineWidth = 1;
      for (let y = 16; y < h; y += 18) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // AI Thermal Bounding Box + Corner Brackets
      const bx = 140 + driftX;
      const by = h * 0.1 + driftY;
      const bw = 70;
      const bh = h * 0.6;
      ctx.setLineDash([4, 2]);
      ctx.strokeStyle = heatRatio > 0.6 ? '#F43F5E' : '#FBBF24';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.setLineDash([]);

      // Reticle crosshair
      ctx.strokeStyle = 'rgba(241, 246, 252, 0.78)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hotX, hotY, 9, 0, Math.PI * 2);
      ctx.moveTo(hotX - 14, hotY);
      ctx.lineTo(hotX + 14, hotY);
      ctx.moveTo(hotX, hotY - 14);
      ctx.lineTo(hotX, hotY + 14);
      ctx.stroke();

      // Right Thermal Scale Bar
      const barGrad = ctx.createLinearGradient(0, 14, 0, h - 14);
      barGrad.addColorStop(0, '#FFF3B0');
      barGrad.addColorStop(0.3, '#F43F5E');
      barGrad.addColorStop(0.65, '#F97316');
      barGrad.addColorStop(1, '#4338CA');
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.roundRect(w - 16, 14, 7, h - 28, 3);
      ctx.fill();

      // Timestamp HUD stamp inside feed
      ctx.fillStyle = 'rgba(241, 246, 252, 0.8)';
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.fillText(`FLIR-07  ${tempC.toFixed(1)}°C`, 8, 16);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const snap = mode === 'replay' ? replaySnapshots[replayIndex] : null;
  const frameNum = snap?.frameIndex ?? 4812;
  const tempDisplay = snap?.featured.tempC ?? telemetryBus.getLatest()?.tempC ?? 92.4;

  return (
    <div
      className={`rounded-lg border p-2.5 space-y-2 ${
        mode === 'replay' ? 'border-[#FBBF24]/45 bg-[#101827]' : 'border-[#263650] bg-[#101827]'
      }`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-[10px] font-semibold tracking-[0.06em] ${
            mode === 'replay' ? 'text-[#FBBF24]' : 'text-[#D2DFEE]'
          }`}
        >
          {mode === 'replay' ? 'INSPECTION VIDEO REPLAY' : 'THERMAL FEED · DRONE-07'}
        </span>
        <span className="font-mono-tech text-[10px] text-[#F43F5E]">
          {mode === 'replay' ? `FRAME ${frameNum.toLocaleString()}` : '● REC 30FPS'}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={276}
        height={compact ? 118 : 138}
        className="w-full rounded-md border border-[#162133]"
      />

      <div className="flex items-center justify-between font-mono-tech text-[10px]">
        <span className="text-[#FBBF24]">BBOX: COIL-B · {tempDisplay.toFixed(1)}°C (0.98)</span>
        <span className="text-[#22D3EE]">SYNCED</span>
      </div>
    </div>
  );
}
