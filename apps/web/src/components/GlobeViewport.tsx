import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useAegisStore } from '../store/useAegisStore';
import { wsClient } from '../services/wsClient';

const GLOBE_RADIUS = 2.05;

function latLonToVec3(lat: number, lon: number, radius = GLOBE_RADIUS): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

function createGlobeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep tactical ocean gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#071322');
  grad.addColorStop(0.5, '#0A1C30');
  grad.addColorStop(1, '#06101D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Graticule lines
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Stylized continent silhouettes (lat/lon -> canvas equirectangular)
  const drawPoly = (coords: Array<[number, number]>) => {
    ctx.beginPath();
    coords.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = '#132C44';
    ctx.strokeStyle = '#2B5B80';
    ctx.lineWidth = 1.6;
    ctx.fill();
    ctx.stroke();
  };

  // North America
  drawPoly([
    [-166, 65], [-140, 70], [-100, 70], [-78, 62], [-64, 58], [-55, 48], [-66, 44],
    [-74, 40], [-76, 35], [-81, 26], [-84, 30], [-97, 26], [-98, 18], [-86, 10],
    [-94, 15], [-106, 22], [-117, 32], [-125, 42], [-130, 54], [-152, 60],
  ]);
  // Greenland
  drawPoly([[-54, 60], [-42, 60], [-20, 74], [-35, 82], [-60, 78]]);
  // South America
  drawPoly([[-80, 10], [-62, 10], [-36, -6], [-40, -22], [-58, -38], [-68, -54], [-74, -42], [-80, -6]]);
  // Europe
  drawPoly([[-10, 36], [4, 44], [-6, 54], [6, 62], [28, 70], [42, 62], [38, 46], [24, 38], [12, 42]]);
  // Africa
  drawPoly([[-16, 16], [10, 36], [34, 32], [50, 12], [40, -14], [20, -34], [10, -10], [-14, 6]]);
  // Asia
  drawPoly([[40, 66], [85, 72], [140, 68], [142, 46], [122, 24], [104, 12], [78, 10], [60, 24], [44, 38]]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function GlobeViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const nodes = useAegisStore((s) => s.nodes);
  const edges = useAegisStore((s) => s.edges);
  const selectedNodeId = useAegisStore((s) => s.selectedNodeId);
  const setSelectedNodeId = useAegisStore((s) => s.setSelectedNodeId);
  const setView = useAegisStore((s) => s.setView);
  const setMode = useAegisStore((s) => s.setMode);
  const globeLayers = useAegisStore((s) => s.globeLayers);
  const toggleGlobeLayer = useAegisStore((s) => s.toggleGlobeLayer);
  const collaborators = useAegisStore((s) => s.collaborators);
  const clientId = useAegisStore((s) => s.clientId);

  const layerGroupRefs = useRef<{
    power?: THREE.Group;
    comms?: THREE.Group;
    thermal?: THREE.Group;
    drones?: THREE.Group;
  }>({});

  // Sync layer visibility immediately without rebuilding WebGL scene
  useEffect(() => {
    if (layerGroupRefs.current.power) layerGroupRefs.current.power.visible = globeLayers.powerGrid;
    if (layerGroupRefs.current.comms) layerGroupRefs.current.comms.visible = globeLayers.commsArcs;
    if (layerGroupRefs.current.thermal) layerGroupRefs.current.thermal.visible = globeLayers.thermal;
    if (layerGroupRefs.current.drones) layerGroupRefs.current.drones.visible = globeLayers.drones;
  }, [globeLayers]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 100);
    // Position camera directly over North America (MSP <-> DC corridor)
    const focusVec = latLonToVec3(41.5, -86.0, 5.45);
    camera.position.copy(focusVec);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 3.1;
    controls.maxDistance = 8.5;
    controls.autoRotate = false;

    // Ambient + directional rim lighting
    scene.add(new THREE.AmbientLight(0x6bb8d9, 1.1));
    const keyLight = new THREE.DirectionalLight(0x22d3ee, 1.35);
    keyLight.position.set(6, 5, 6);
    scene.add(keyLight);

    // Main Globe Sphere
    const globeGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48);
    const globeMat = new THREE.MeshPhongMaterial({
      map: createGlobeTexture(),
      emissive: new THREE.Color(0x061320),
      specular: new THREE.Color(0x22d3ee),
      shininess: 14,
    });
    const globeMesh = new THREE.Mesh(globeGeo, globeMat);
    scene.add(globeMesh);

    // Custom GLSL Fresnel Atmospheric Glow Shell
    const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.07, 48, 36);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
          gl_FragColor = vec4(0.133, 0.827, 0.933, 1.0) * intensity * 0.95;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    scene.add(new THREE.Mesh(atmoGeo, atmoMat));

    // Outer orbital ring
    const ringGeo = new THREE.RingGeometry(GLOBE_RADIUS * 1.14, GLOBE_RADIUS * 1.146, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      opacity: 0.16,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.25;
    scene.add(ringMesh);

    // Layer Groups
    const powerGroup = new THREE.Group();
    const commsGroup = new THREE.Group();
    const thermalGroup = new THREE.Group();
    const dronesGroup = new THREE.Group();
    scene.add(powerGroup, commsGroup, thermalGroup, dronesGroup);
    layerGroupRefs.current = { power: powerGroup, comms: commsGroup, thermal: thermalGroup, drones: dronesGroup };

    // Clickable Core Node Beacons + Animated Arcs
    const clickableMeshes: THREE.Mesh[] = [];
    const packetTracks: Array<{ curve: THREE.QuadraticBezierCurve3; mesh: THREE.Mesh; speed: number; offset: number }> = [];

    const coreNodes = nodes.slice(0, 11);
    const nodeMap = new Map(coreNodes.map((n) => [n.id, n]));

    // Node beacons
    const beaconGeo = new THREE.SphereGeometry(0.048, 16, 16);
    coreNodes.forEach((n) => {
      const pos = latLonToVec3(n.lat, n.lon, GLOBE_RADIUS + 0.028);
      const col = n.status === 'critical' ? 0xf43f5e : n.status === 'warning' ? 0xfbbf24 : 0x22d3ee;
      const mat = new THREE.MeshBasicMaterial({ color: col });
      const mesh = new THREE.Mesh(beaconGeo, mat);
      mesh.position.copy(pos);
      mesh.userData = { nodeId: n.id };
      scene.add(mesh);
      clickableMeshes.push(mesh);

      // Thermal pulse halo on critical/warning substations
      if (n.status === 'critical' || n.status === 'warning') {
        const haloGeo = new THREE.RingGeometry(0.065, n.status === 'critical' ? 0.14 : 0.1, 32);
        const haloMat = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.copy(latLonToVec3(n.lat, n.lon, GLOBE_RADIUS + 0.032));
        halo.lookAt(halo.position.clone().multiplyScalar(2));
        thermalGroup.add(halo);
      }
    });

    // Edge Drone orbital nodes (toggled via layer pill)
    const droneGeo = new THREE.OctahedronGeometry(0.025, 0);
    const droneMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    nodes.slice(11, 95).forEach((n) => {
      const m = new THREE.Mesh(droneGeo, droneMat);
      m.position.copy(latLonToVec3(n.lat, n.lon, GLOBE_RADIUS + 0.06));
      dronesGroup.add(m);
    });
    dronesGroup.visible = useAegisStore.getState().globeLayers.drones;

    // 3D Curved Power & Comms Arcs with animated glowing packets
    const coreEdges = edges.filter((e) => nodeMap.has(e.source) && nodeMap.has(e.target));
    const pktGeo = new THREE.SphereGeometry(0.022, 10, 10);

    coreEdges.forEach((edge, idx) => {
      const a = nodeMap.get(edge.source)!;
      const b = nodeMap.get(edge.target)!;
      const start = latLonToVec3(a.lat, a.lon, GLOBE_RADIUS + 0.02);
      const end = latLonToVec3(b.lat, b.lon, GLOBE_RADIUS + 0.02);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const dist = start.distanceTo(end);
      mid.normalize().multiplyScalar(GLOBE_RADIUS + Math.max(0.22, dist * 0.34));

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const pts = curve.getPoints(36);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const color = edge.criticalPath ? 0xf43f5e : edge.kind === 'comms' ? 0x22d3ee : 0x34d399;
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: edge.criticalPath ? 0.9 : 0.6,
      });
      const line = new THREE.Line(geo, mat);
      const targetGroup = edge.kind === 'power' ? powerGroup : commsGroup;
      targetGroup.add(line);

      const pktMat = new THREE.MeshBasicMaterial({ color: edge.criticalPath ? 0xfbbf24 : color });
      const pktMesh = new THREE.Mesh(pktGeo, pktMat);
      targetGroup.add(pktMesh);
      packetTracks.push({
        curve,
        mesh: pktMesh,
        speed: edge.criticalPath ? 0.34 : 0.22 + (idx % 3) * 0.05,
        offset: (idx * 0.19) % 1,
      });
    });

    // Raycaster click handler to select 3D globe beacons
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string;
        if (hitId) setSelectedNodeId(hitId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    // ResizeObserver
    const ro = new ResizeObserver(() => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    });
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const t = clock.getElapsedTime();
      controls.update();

      // Move packets along arcs
      for (const tr of packetTracks) {
        const u = (t * tr.speed + tr.offset) % 1;
        tr.curve.getPoint(u, tr.mesh.position);
      }

      // Subtle pulse on thermal rings
      thermalGroup.children.forEach((child, idx) => {
        const s = 1 + Math.sin(t * 3.5 + idx) * 0.16;
        child.scale.set(s, s, 1);
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [nodes.length > 0]); // Build once when topology bootstraps

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[0];
  const remoteCollabs = collaborators.filter((c) => c.clientId !== clientId && c.cursor);

  return (
    <div
      className="relative flex-1 overflow-hidden bg-[#06090F]"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        wsClient.sendCursor(x, y, 'globe', selectedNodeId);
      }}
    >
      {/* Subtle tactical backdrop grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, #162133 1px, transparent 1px), linear-gradient(to bottom, #162133 1px, transparent 1px)',
          backgroundSize: '120px 106px',
        }}
      />

      {/* Three.js WebGL2 Canvas Mount */}
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Globe Telemetry HUD */}
      <div className="pointer-events-none absolute left-4 top-3.5 flex items-center gap-2.5 rounded-lg border border-[#263650] bg-[#0B111C]/90 px-3 py-1.5 backdrop-blur">
        <span className="font-mono-tech text-[10px] text-[#22D3EE]">WEBGL2 GLOBE · THREE.JS</span>
        <span className="text-[#3A4E6E]">|</span>
        <span className="font-mono-tech text-[10px] text-[#D2DFEE]">
          LAT {selectedNode ? `${selectedNode.lat.toFixed(4)}° N` : '44.9778° N'} · LON{' '}
          {selectedNode ? `${Math.abs(selectedNode.lon).toFixed(4)}° W` : '93.2650° W'}
        </span>
        <span className="text-[#3A4E6E]">|</span>
        <span className="font-mono-tech text-[10px] text-[#8A9FBE]">DRAG TO ORBIT · CLICK BEACONS</span>
      </div>

      {/* Pinned Incident Callout Card */}
      <button
        onClick={() => {
          setSelectedNodeId('MSP-SUB-04');
          setView('twin');
          setMode('replay');
        }}
        className="absolute left-6 top-[106px] rounded-lg border border-[#F43F5E]/80 bg-[#0B111C]/92 px-3 py-2 text-left shadow-xl backdrop-blur transition hover:scale-[1.02] hover:border-[#F43F5E]"
      >
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#F43F5E]" />
          <span className="font-mono-tech text-[10px] font-medium text-[#F43F5E]">MSP-SUB-04 // THERMAL SPIKE</span>
        </div>
        <div className="mt-0.5 text-[10px] text-[#F1F6FC]">Coil-B 92.4°C (+18.4% above nominal)</div>
        <div className="mt-0.5 text-[9px] text-[#A78BFA]">Pinned by M. Kim · Click to inspect 3D Twin →</div>
      </button>

      {/* Live Remote Collaborator Cursors */}
      {remoteCollabs.map((c) => {
        if (!c.cursor) return null;
        const badgeStyle =
          c.color === 'violet'
            ? 'border-[#A78BFA] bg-[#291D4A]/95 text-[#A78BFA]'
            : c.color === 'emerald'
              ? 'border-[#34D399] bg-[#0D362A]/95 text-[#34D399]'
              : 'border-[#22D3EE] bg-[#0B3544]/95 text-[#22D3EE]';
        return (
          <div
            key={c.clientId}
            className={`pointer-events-none absolute rounded-md border px-2 py-0.5 font-mono-tech text-[10px] shadow-lg transition-all duration-300 ${badgeStyle}`}
            style={{
              left: `${Math.min(82, Math.max(8, c.cursor.x * 100))}%`,
              top: `${Math.min(82, Math.max(12, c.cursor.y * 100))}%`,
            }}
          >
            ▸ {c.name} · {c.selectedNodeId}
          </div>
        );
      })}

      {/* Bottom-Left Layer Toggle Pills */}
      <div className="absolute bottom-3.5 left-4 flex items-center gap-1.5 rounded-lg border border-[#263650] bg-[#0B111C]/90 p-1.5 backdrop-blur">
        {(
          [
            ['powerGrid', 'Power Grid'],
            ['commsArcs', 'Comms Arcs'],
            ['thermal', 'Thermal'],
            ['drones', 'Edge Drones'],
          ] as const
        ).map(([key, label]) => {
          const active = globeLayers[key];
          return (
            <button
              key={key}
              onClick={() => toggleGlobeLayer(key)}
              className={`rounded px-2.5 py-1 font-mono-tech text-[10px] border transition ${
                active
                  ? 'border-[#22D3EE]/60 bg-[#0B3544] text-[#22D3EE]'
                  : 'border-[#162133] bg-[#101827] text-[#8A9FBE] hover:text-[#F1F6FC]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
