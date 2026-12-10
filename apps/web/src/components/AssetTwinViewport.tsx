import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useAegisStore } from '../store/useAegisStore';
import { telemetryBus } from '../store/telemetryBus';

interface ProjectedPin {
  id: string;
  x: number;
  y: number;
}

/**
 * Interactive 3D Digital Twin of MSP-SUB-04 // 345kV HV Transformer Bay (Three.js WebGL2).
 * Features:
 * - Procedural 3D tank, radiator cooling fins, 3 ribbed HV ceramic bushings, cooling pump rotor, bus tie breaker
 * - Custom GLSL Thermal Hotspot Pulse Shader dynamically driven by live/replayed Coil-B temperature
 * - Spinning cooling fan synced to live/replayed Pump #2 RPM
 * - Clickable 3D callout hotspots projected from 3D world space into HTML HUD pins
 */
export function AssetTwinViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const twinShaderMode = useAegisStore((s) => s.twinShaderMode);
  const selectedTwinPart = useAegisStore((s) => s.selectedTwinPart);
  const setSelectedTwinPart = useAegisStore((s) => s.setSelectedTwinPart);
  const mode = useAegisStore((s) => s.mode);
  const replaySnapshots = useAegisStore((s) => s.replaySnapshots);
  const replayIndex = useAegisStore((s) => s.replayIndex);
  const nodes = useAegisStore((s) => s.nodes);

  const [pins, setPins] = useState<ProjectedPin[]>([]);
  const materialsRef = useRef<THREE.MeshStandardMaterial[]>([]);

  // Update shader wireframe/opacity live when user switches Thermal / CAD Wire / PBR Solid
  useEffect(() => {
    for (const mat of materialsRef.current) {
      mat.wireframe = twinShaderMode === 'wireframe';
      mat.opacity = twinShaderMode === 'thermal' ? 0.86 : 1.0;
      mat.transparent = twinShaderMode === 'thermal';
    }
  }, [twinShaderMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(5.4, 4.1, 5.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.85, 0);
    controls.minDistance = 3.2;
    controls.maxDistance = 12;

    // Studio Tactical Lighting
    scene.add(new THREE.AmbientLight(0x6b9ac4, 0.9));
    const dir1 = new THREE.DirectionalLight(0x22d3ee, 1.5);
    dir1.position.set(6, 9, 5);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0xf43f5e, 0.95);
    dir2.position.set(-4, 5, -3);
    scene.add(dir2);

    // Tactical Perspective Floor Grid
    const grid = new THREE.GridHelper(11, 18, 0x22d3ee, 0x162133);
    grid.position.y = -0.02;
    scene.add(grid);

    const trackedMats: THREE.MeshStandardMaterial[] = [];

    // Concrete Foundation Pad
    const padMat = new THREE.MeshStandardMaterial({ color: 0x0c1726, metalness: 0.2, roughness: 0.85 });
    trackedMats.push(padMat);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 3.2), padMat);
    pad.position.set(0, 0.09, 0);
    scene.add(pad);

    // Main 345kV Transformer Tank
    const tankMat = new THREE.MeshStandardMaterial({
      color: 0x15283d,
      metalness: 0.55,
      roughness: 0.4,
      emissive: 0x061423,
    });
    trackedMats.push(tankMat);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.55, 1.65), tankMat);
    tank.position.set(0, 0.96, 0);
    scene.add(tank);

    // Glowing Cyan Edge Wireframe on Tank
    const tankEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(tank.geometry),
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.6 }),
    );
    tank.add(tankEdges);

    // Side Radiator Cooling Fins
    const finMat = new THREE.MeshStandardMaterial({ color: 0x1c3550, metalness: 0.6, roughness: 0.35 });
    trackedMats.push(finMat);
    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.28), finMat);
      fin.position.set(i * 0.42, 0.96, 0.95);
      scene.add(fin);
    }

    // 3 Ribbed HV Ceramic Bushings (Coil-A, Coil-B [Hotspot!], Coil-C)
    const buildBushing = (xPos: number, isHot: boolean) => {
      const grp = new THREE.Group();
      grp.position.set(xPos, 1.74, 0);

      const coreMat = new THREE.MeshStandardMaterial({
        color: isHot ? 0x9f1239 : 0x163854,
        emissive: isHot ? 0xf43f5e : 0x0a2538,
        emissiveIntensity: isHot ? 0.75 : 0.3,
        metalness: 0.4,
        roughness: 0.35,
      });
      trackedMats.push(coreMat);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.25, 20), coreMat);
      cyl.position.y = 0.62;
      grp.add(cyl);

      // Ceramic Insulator Rings
      const ringMat = new THREE.MeshStandardMaterial({
        color: isHot ? 0xfda4af : 0x22d3ee,
        emissive: isHot ? 0xf97316 : 0x0b3544,
        emissiveIntensity: isHot ? 0.55 : 0.25,
      });
      trackedMats.push(ringMat);
      for (let r = 0; r < 4; r++) {
        const torus = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 10, 24), ringMat);
        torus.rotation.x = Math.PI / 2;
        torus.position.y = 0.22 + r * 0.26;
        grp.add(torus);
      }

      // Top Cap Terminal
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 16, 16),
        new THREE.MeshBasicMaterial({ color: isHot ? 0xfff3b0 : 0x22d3ee }),
      );
      cap.position.y = 1.26;
      grp.add(cap);
      scene.add(grp);
      return grp;
    };

    buildBushing(-0.78, false);
    const coilBGroup = buildBushing(0, true);
    buildBushing(0.78, false);

    // Custom GLSL Thermal Hotspot Volumetric Halo around Coil-B
    const heatUniforms = {
      uTime: { value: 0 },
      uHeat: { value: 0.9 },
    };
    const heatSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.86, 32, 24),
      new THREE.ShaderMaterial({
        uniforms: heatUniforms,
        vertexShader: `
          varying vec3 vNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uHeat;
          varying vec3 vNormal;
          void main() {
            float rim = 1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0)));
            float pulse = 0.78 + 0.22 * sin(uTime * 4.2);
            vec3 col = mix(vec3(0.98, 0.75, 0.14), vec3(0.96, 0.25, 0.37), uHeat);
            float alpha = pow(rim, 1.5) * uHeat * 0.62 * pulse;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    heatSphere.position.set(0, 2.35, 0);
    scene.add(heatSphere);

    // Auxiliary Cooling Pump #2 Assembly (Amber Warning Highlight + Spinning Fan Rotor)
    const pumpMat = new THREE.MeshStandardMaterial({
      color: 0x3d2b0b,
      emissive: 0x6b4505,
      emissiveIntensity: 0.4,
      metalness: 0.5,
      roughness: 0.45,
    });
    trackedMats.push(pumpMat);
    const pumpBox = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.72, 0.72), pumpMat);
    pumpBox.position.set(1.72, 0.54, 0.22);
    pumpBox.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(pumpBox.geometry),
        new THREE.LineBasicMaterial({ color: 0xfbbf24 }),
      ),
    );
    scene.add(pumpBox);

    const fanRotor = new THREE.Group();
    fanRotor.position.set(2.15, 0.54, 0.22);
    const bladeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.48, 0.08), bladeMat);
      blade.rotation.x = (b * Math.PI) / 4;
      fanRotor.add(blade);
    }
    scene.add(fanRotor);

    // Bus Tie Breaker Box (Emerald Nominal)
    const brkMat = new THREE.MeshStandardMaterial({
      color: 0x0d362a,
      emissive: 0x0c5942,
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.4,
    });
    trackedMats.push(brkMat);
    const breaker = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.84, 0.54), brkMat);
    breaker.position.set(-1.62, 0.6, 0.35);
    breaker.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(breaker.geometry),
        new THREE.LineBasicMaterial({ color: 0x34d399 }),
      ),
    );
    scene.add(breaker);

    materialsRef.current = trackedMats;

    const anchorPoints = [
      { id: 'COIL-B', pos: new THREE.Vector3(0.05, 3.05, 0) },
      { id: 'PUMP-2', pos: new THREE.Vector3(1.85, 1.02, 0.25) },
      { id: 'BREAKER', pos: new THREE.Vector3(-1.65, 1.08, 0.35) },
    ];

    const ro = new ResizeObserver(() => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    });
    ro.observe(container);

    let rafId = 0;
    let frame = 0;
    const clock = new THREE.Clock();
    const tmpV = new THREE.Vector3();

    const animate = () => {
      frame++;
      const dt = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      controls.update();

      // Drive Thermal Shader & Pump Fan RPM dynamically from Live or Replay state!
      const st = useAegisStore.getState();
      const snap = st.mode === 'replay' ? st.replaySnapshots[st.replayIndex]?.featured : telemetryBus.getLatest();
      const tempC = snap?.tempC ?? 92.4;
      const rpm = snap?.coolingRpm ?? 410;
      const heatRatio = Math.max(0.08, Math.min(1.0, (tempC - 55) / 40));

      heatUniforms.uTime.value = elapsed;
      heatUniforms.uHeat.value = heatRatio;
      heatSphere.visible = st.twinShaderMode !== 'wireframe';

      // Spin fan proportionally to actual Pump RPM
      fanRotor.rotation.x += dt * (rpm / 140);
      coilBGroup.scale.y = 1 + Math.sin(elapsed * 3) * 0.008 * heatRatio;

      // Project 3D anchors to 2D overlay pin positions
      if (frame % 3 === 0) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const nextPins: ProjectedPin[] = anchorPoints.map((a) => {
          tmpV.copy(a.pos).project(camera);
          return {
            id: a.id,
            x: (tmpV.x * 0.5 + 0.5) * w,
            y: (-tmpV.y * 0.5 + 0.5) * h,
          };
        });
        setPins(nextPins);
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  const activeSnap = mode === 'replay' ? replaySnapshots[replayIndex]?.featured : null;
  const mspNode = nodes.find((n) => n.id === 'MSP-SUB-04');
  const tempC = activeSnap?.tempC ?? mspNode?.tempC ?? 92.4;
  const rpm = activeSnap?.coolingRpm ?? mspNode?.coolingRpm ?? 410;

  return (
    <div className="relative flex-1 overflow-hidden bg-[#06090F]">
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left 3D Digital Twin HUD */}
      <div className="pointer-events-none absolute left-4 top-3.5 flex items-center gap-2.5 rounded-lg border border-[#FBBF24]/50 bg-[#0B111C]/92 px-3 py-1.5 backdrop-blur">
        <span className="font-mono-tech text-[10px] text-[#22D3EE]">THREE.JS DIGITAL TWIN</span>
        <span className="text-[#3A4E6E]">|</span>
        <span className="font-mono-tech text-[10px] text-[#F1F6FC]">MSP-SUB-04 · 345kV BAY</span>
        <span className="text-[#3A4E6E]">|</span>
        <span className="font-mono-tech text-[10px] text-[#FBBF24]">
          SHADER: {twinShaderMode.toUpperCase()}
        </span>
      </div>

      {/* Projected Interactive 3D Hotspot Callout Pins */}
      {pins.map((pin) => {
        const isSel = selectedTwinPart === pin.id;
        if (pin.id === 'COIL-B') {
          return (
            <button
              key={pin.id}
              onClick={() => setSelectedTwinPart('COIL-B')}
              style={{ left: pin.x + 18, top: pin.y - 24 }}
              className={`absolute rounded-lg border px-2.5 py-1.5 text-left shadow-xl backdrop-blur transition ${
                isSel ? 'ring-2 ring-[#F43F5E]/60' : ''
              } border-[#F43F5E] bg-[#421220]/95`}
            >
              <div className="font-mono-tech text-[9px] font-medium text-[#F43F5E]">
                COIL-B BUSHING [{tempC >= 85 ? 'CRITICAL' : 'ELEVATED'}]
              </div>
              <div className="text-[10px] text-[#F1F6FC]">{tempC.toFixed(1)}°C · Thermal Hotspot</div>
            </button>
          );
        }
        if (pin.id === 'PUMP-2') {
          return (
            <button
              key={pin.id}
              onClick={() => setSelectedTwinPart('PUMP-2')}
              style={{ left: pin.x + 14, top: pin.y - 20 }}
              className={`absolute rounded-lg border px-2.5 py-1.5 text-left shadow-xl backdrop-blur transition ${
                isSel ? 'ring-2 ring-[#FBBF24]/60' : ''
              } border-[#FBBF24] bg-[#3D2B0B]/95`}
            >
              <div className="font-mono-tech text-[9px] font-medium text-[#FBBF24]">COOLING PUMP #2 [WARN]</div>
              <div className="text-[10px] text-[#F1F6FC]">{rpm} RPM · Cavitation Risk</div>
            </button>
          );
        }
        return (
          <button
            key={pin.id}
            onClick={() => setSelectedTwinPart('BREAKER')}
            style={{ left: Math.max(12, pin.x - 150), top: pin.y - 24 }}
            className={`absolute rounded-lg border px-2.5 py-1.5 text-left shadow-xl backdrop-blur transition ${
              isSel ? 'ring-2 ring-[#34D399]/60' : ''
            } border-[#34D399] bg-[#0D362A]/95`}
          >
            <div className="font-mono-tech text-[9px] font-medium text-[#34D399]">BUS TIE BREAKER [OK]</div>
            <div className="text-[10px] text-[#F1F6FC]">CLOSED · Interlock Armed</div>
          </button>
        );
      })}
    </div>
  );
}
