import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { GraphLayoutAlgorithm } from '@aegissurf/sdk';
import { useAegisStore } from '../store/useAegisStore';
import { telemetryBus } from '../store/telemetryBus';
import { wsClient } from '../services/wsClient';
import type { LayoutWorkerRequest, LayoutWorkerResponse } from '../workers/graphLayout.worker';

const LAYOUTS: Array<{ id: GraphLayoutAlgorithm; label: string }> = [
  { id: 'forceatlas2', label: 'ForceAtlas2' },
  { id: 'hierarchical', label: 'Hierarchical DAG' },
  { id: 'radial', label: 'Radial Fault' },
  { id: 'geo', label: 'Geo-Projected' },
];

const LANDMARK_IDS = new Set(['MSP-SUB-04', 'RELAY-CHI-02', 'DC-HUB-01', 'WEST-GRID-09', 'BALT-PORT-03']);

/**
 * Pure WebGL2 2D Node-Topology Graph Renderer using Three.js Orthographic Camera:
 * - InstancedMesh renders up to 2,000 nodes in 1 draw call
 * - LineSegments renders all edges in 1 draw call
 * - Off-thread Web Worker computes ForceAtlas2 / Hierarchical DAG / Radial / Geo layouts
 * - Smoothly interpolates node positions across layout switches at 60 FPS
 */
export function TopologyGraphViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);

  const nodes = useAegisStore((s) => s.nodes);
  const edges = useAegisStore((s) => s.edges);
  const graphLayout = useAegisStore((s) => s.graphLayout);
  const setGraphLayout = useAegisStore((s) => s.setGraphLayout);
  const selectedNodeId = useAegisStore((s) => s.selectedNodeId);
  const setSelectedNodeId = useAegisStore((s) => s.setSelectedNodeId);
  const setView = useAegisStore((s) => s.setView);
  const animatePackets = useAegisStore((s) => s.animatePackets);
  const setAnimatePackets = useAegisStore((s) => s.setAnimatePackets);
  const workerLayoutMs = useAegisStore((s) => s.workerLayoutMs);
  const setWorkerLayoutMs = useAegisStore((s) => s.setWorkerLayoutMs);
  const nodeTypeFilter = useAegisStore((s) => s.nodeTypeFilter);
  const graphOverlay = useAegisStore((s) => s.graphOverlay);
  const collaborators = useAegisStore((s) => s.collaborators);
  const clientId = useAegisStore((s) => s.clientId);

  const curPosRef = useRef<Record<string, { x: number; y: number }>>({});
  const targetPosRef = useRef<Record<string, { x: number; y: number }>>({});
  const [labelCoords, setLabelCoords] = useState<Array<{ id: string; x: number; y: number; hop?: number }>>([]);

  // Spawn dedicated Web Worker for graph layout algorithms
  useEffect(() => {
    const worker = new Worker(new URL('../workers/graphLayout.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (e: MessageEvent<LayoutWorkerResponse>) => {
      if (e.data.requestId !== reqIdRef.current) return;
      targetPosRef.current = e.data.positions;
      // Seed current positions on first load so it snaps cleanly without flying from 0,0
      if (Object.keys(curPosRef.current).length === 0) {
        for (const [id, pt] of Object.entries(e.data.positions)) {
          curPosRef.current[id] = { x: pt.x, y: pt.y };
        }
      }
      telemetryBus.workerLayoutMs = e.data.durationMs;
      setWorkerLayoutMs(e.data.durationMs);
    };
    workerRef.current = worker;
    return () => worker.terminate();
  }, [setWorkerLayoutMs]);

  // Trigger layout computation in Web Worker whenever layout algorithm, node count, or radial focus changes
  useEffect(() => {
    if (!workerRef.current || nodes.length === 0) return;
    reqIdRef.current++;
    const payload: LayoutWorkerRequest = {
      requestId: reqIdRef.current,
      algorithm: graphLayout,
      nodes: nodes.map((n) => ({ id: n.id, cluster: n.cluster, lat: n.lat, lon: n.lon, type: n.type })),
      edges: edges.map((e) => ({ source: e.source, target: e.target })),
      focusNodeId: selectedNodeId,
    };
    workerRef.current.postMessage(payload);
  }, [graphLayout, nodes.length, edges.length, graphLayout === 'radial' ? selectedNodeId : '']);

  // Main WebGL2 Orthographic Scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container || nodes.length === 0) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    let zoom = 1.0;
    let panX = 0;
    let panY = 0;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, -100, 100);
    camera.position.z = 20;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const nodeIdx = new Map(nodes.map((n, i) => [n.id, i]));

    // 1. Edges BufferGeometry (1 single draw call for up to 5,000+ edges!)
    const edgePositions = new Float32Array(edges.length * 6);
    const edgeColors = new Float32Array(edges.length * 6);
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
    edgeGeo.setAttribute('color', new THREE.BufferAttribute(edgeColors, 3));
    const edgeMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72 });
    const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
    scene.add(edgeLines);

    // 2. InstancedMesh for ALL nodes (1 draw call even at 2,000 nodes!)
    const circleGeo = new THREE.CircleGeometry(1, 20);
    const instMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const instMesh = new THREE.InstancedMesh(circleGeo, instMat, nodes.length);
    instMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(instMesh);

    // 3. Animated glowing packet dots on core + cascade edges
    const packetEdges = edges.slice(0, Math.min(edges.length, 48));
    const pktGeo = new THREE.CircleGeometry(3.2, 12);
    const pktMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const pktMesh = new THREE.InstancedMesh(pktGeo, pktMat, packetEdges.length);
    pktMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(pktMesh);

    // Pan & Zoom handlers
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    const screenToWorld = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = clientX - rect.left - rect.width / 2;
      const ny = -(clientY - rect.top - rect.height / 2);
      return { x: nx / zoom + panX, y: ny / zoom + panY };
    };

    const onDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      panX -= dx / zoom;
      panY += dy / zoom;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (dragging && !moved) {
        const w = screenToWorld(e.clientX, e.clientY);
        let bestId: string | null = null;
        let bestDist = 18 / zoom;
        for (const n of nodes) {
          const p = curPosRef.current[n.id];
          if (!p) continue;
          const d = Math.hypot(p.x - w.x, p.y - w.y);
          if (d < bestDist) {
            bestDist = d;
            bestId = n.id;
          }
        }
        if (bestId) setSelectedNodeId(bestId);
      }
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom = Math.max(0.45, Math.min(3.5, zoom * (e.deltaY > 0 ? 0.92 : 1.09)));
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      if (!container) return;
      renderer.setSize(container.clientWidth, container.clientHeight);
    });
    ro.observe(container);

    const dummy = new THREE.Object3D();
    const colorTmp = new THREE.Color();
    const cCrit = new THREE.Color(0xf43f5e);
    const cWarn = new THREE.Color(0xfbbf24);
    const cCyan = new THREE.Color(0x22d3ee);
    const cNom = new THREE.Color(0x34d399);
    const cDim = new THREE.Color(0x1e2c42);
    const cEdgeBase = new THREE.Color(0x263650);

    let rafId = 0;
    let frame = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frame++;
      const t = clock.getElapsedTime();
      const st = useAegisStore.getState();
      const cw = container.clientWidth;
      const ch = container.clientHeight;

      camera.left = (-cw / 2) / zoom + panX;
      camera.right = (cw / 2) / zoom + panX;
      camera.top = (ch / 2) / zoom + panY;
      camera.bottom = (-ch / 2) / zoom + panY;
      camera.updateProjectionMatrix();

      const overlayEdges = new Set(st.graphOverlay?.edgeIds ?? []);
      const overlayHops = st.graphOverlay?.hopMap ?? {};

      // Lerp nodes smoothly toward Worker target positions
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const tgt = targetPosRef.current[n.id];
        if (!curPosRef.current[n.id]) {
          curPosRef.current[n.id] = tgt ? { x: tgt.x, y: tgt.y } : { x: 0, y: 0 };
        }
        const cur = curPosRef.current[n.id];
        if (tgt) {
          cur.x += (tgt.x - cur.x) * 0.14;
          cur.y += (tgt.y - cur.y) * 0.14;
        }

        const isSelected = n.id === st.selectedNodeId;
        const hop = overlayHops[n.id];
        const matchesFilter =
          st.nodeTypeFilter === 'all' ||
          n.type === st.nodeTypeFilter ||
          (st.nodeTypeFilter === 'substation' && n.type === 'generator');

        const baseRadius = isSelected ? 10.5 : LANDMARK_IDS.has(n.id) ? 8 : hop !== undefined ? 6.5 : nodes.length > 800 ? 3.2 : 4.6;
        dummy.position.set(cur.x, cur.y, isSelected ? 5 : hop !== undefined ? 3 : 1);
        dummy.scale.set(baseRadius, baseRadius, 1);
        dummy.updateMatrix();
        instMesh.setMatrixAt(i, dummy.matrix);

        if (!matchesFilter) {
          colorTmp.copy(cDim);
        } else if (hop === 0 || n.status === 'critical') {
          colorTmp.copy(cCrit);
        } else if (hop === 1 || n.status === 'warning') {
          colorTmp.copy(cWarn);
        } else if (n.type === 'edge') {
          colorTmp.copy(cNom);
        } else {
          colorTmp.copy(cCyan);
        }
        instMesh.setColorAt(i, colorTmp);
      }
      instMesh.instanceMatrix.needsUpdate = true;
      if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;

      // Update Edge LineSegments
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const a = curPosRef.current[e.source];
        const b = curPosRef.current[e.target];
        if (!a || !b) continue;
        const base = i * 6;
        edgePositions[base] = a.x;
        edgePositions[base + 1] = a.y;
        edgePositions[base + 2] = 0;
        edgePositions[base + 3] = b.x;
        edgePositions[base + 4] = b.y;
        edgePositions[base + 5] = 0;

        const isCascade = overlayEdges.has(e.id) || e.criticalPath;
        const c = isCascade ? (e.source === 'MSP-SUB-04' ? cCrit : cWarn) : cEdgeBase;
        edgeColors[base] = c.r;
        edgeColors[base + 1] = c.g;
        edgeColors[base + 2] = c.b;
        edgeColors[base + 3] = c.r;
        edgeColors[base + 4] = c.g;
        edgeColors[base + 5] = c.b;
      }
      edgeGeo.attributes.position.needsUpdate = true;
      edgeGeo.attributes.color.needsUpdate = true;

      // Animate glowing packets along edges
      pktMesh.visible = st.animatePackets;
      if (st.animatePackets) {
        for (let i = 0; i < packetEdges.length; i++) {
          const e = packetEdges[i];
          const a = curPosRef.current[e.source];
          const b = curPosRef.current[e.target];
          if (!a || !b) continue;
          const u = (t * 0.45 + i * 0.17) % 1;
          dummy.position.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, 4);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          pktMesh.setMatrixAt(i, dummy.matrix);
          pktMesh.setColorAt(i, e.criticalPath ? cWarn : cCyan);
        }
        pktMesh.instanceMatrix.needsUpdate = true;
        if (pktMesh.instanceColor) pktMesh.instanceColor.needsUpdate = true;
      }

      // Periodically project landmark tags to HTML overlay coordinates
      if (frame % 6 === 0) {
        const projected: Array<{ id: string; x: number; y: number; hop?: number }> = [];
        for (const id of LANDMARK_IDS) {
          if (!nodeIdx.has(id)) continue;
          const p = curPosRef.current[id];
          if (!p) continue;
          const sx = (p.x - panX) * zoom + cw / 2;
          const sy = -(p.y - panY) * zoom + ch / 2;
          if (sx > 20 && sx < cw - 20 && sy > 40 && sy < ch - 40) {
            projected.push({ id, x: sx, y: sy, hop: overlayHops[id] });
          }
        }
        setLabelCoords(projected);
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, [nodes, edges, setSelectedNodeId]);

  const remoteCollabs = collaborators.filter((c) => c.clientId !== clientId && c.cursor);

  return (
    <div
      className="relative flex-1 overflow-hidden bg-[#06090F]"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        wsClient.sendCursor(
          (e.clientX - rect.left) / rect.width,
          (e.clientY - rect.top) / rect.height,
          'graph',
          selectedNodeId,
        );
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, #162133 1px, transparent 1px), linear-gradient(to bottom, #162133 1px, transparent 1px)',
          backgroundSize: '120px 120px',
        }}
      />

      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Floating Layout Algorithm Switcher */}
      <div className="absolute left-4 top-3.5 flex items-center gap-1.5 rounded-lg border border-[#263650] bg-[#0B111C]/92 p-1.5 backdrop-blur">
        <span className="px-1.5 font-mono-tech text-[10px] text-[#8A9FBE]">LAYOUT:</span>
        {LAYOUTS.map((algo) => {
          const active = graphLayout === algo.id;
          return (
            <button
              key={algo.id}
              onClick={() => setGraphLayout(algo.id)}
              className={`rounded border px-2.5 py-1 font-mono-tech text-[10px] transition ${
                active
                  ? 'border-[#22D3EE]/65 bg-[#0B3544] text-[#22D3EE]'
                  : 'border-[#162133] bg-[#101827] text-[#8A9FBE] hover:text-[#F1F6FC]'
              }`}
            >
              {algo.label}
            </button>
          );
        })}
      </div>

      {/* Projected Clickable Landmark Tags */}
      {labelCoords.map((tag) => {
        const isCrit = tag.id === 'MSP-SUB-04' || tag.hop === 0;
        const isWarn = tag.hop === 1;
        const cls = isCrit
          ? 'border-[#F43F5E]/80 bg-[#421220]/92 text-[#F43F5E]'
          : isWarn
            ? 'border-[#FBBF24]/80 bg-[#3D2B0B]/92 text-[#FBBF24]'
            : 'border-[#22D3EE]/70 bg-[#0B3544]/92 text-[#22D3EE]';
        return (
          <button
            key={tag.id}
            onClick={() => {
              setSelectedNodeId(tag.id);
              if (tag.id === 'MSP-SUB-04') setView('twin');
            }}
            style={{ left: tag.x, top: tag.y + 14 }}
            className={`absolute -translate-x-1/2 rounded border px-1.5 py-0.5 font-mono-tech text-[9px] shadow-md transition hover:scale-105 ${cls}`}
          >
            {tag.id}
            {tag.hop !== undefined ? ` [HOP ${tag.hop}]` : ''}
          </button>
        );
      })}

      {/* Collaborator cursors */}
      {remoteCollabs.slice(0, 1).map((c) => (
        <div
          key={c.clientId}
          className="pointer-events-none absolute rounded border border-[#34D399] bg-[#0D362A]/95 px-2 py-0.5 font-mono-tech text-[10px] text-[#34D399] transition-all duration-300"
          style={{ left: `${(c.cursor?.x ?? 0.5) * 100}%`, top: `${(c.cursor?.y ?? 0.45) * 100}%` }}
        >
          ▸ {c.name} · Tracing Cascade
        </div>
      ))}

      {/* Bottom-Left Graph Controls */}
      <div className="absolute bottom-3.5 left-4 flex items-center gap-2.5 rounded-lg border border-[#263650] bg-[#0B111C]/92 px-3 py-1.5 backdrop-blur">
        <button
          onClick={() => setAnimatePackets(!animatePackets)}
          className={`font-mono-tech text-[10px] ${animatePackets ? 'text-[#22D3EE]' : 'text-[#8A9FBE]'}`}
        >
          ● Packets: {animatePackets ? 'ON' : 'OFF'}
        </button>
        <span className="text-[#3A4E6E]">|</span>
        <span className="font-mono-tech text-[10px] text-[#D2DFEE]">
          {nodes.length.toLocaleString()} N · {edges.length.toLocaleString()} E
        </span>
        <span className="text-[#3A4E6E]">|</span>
        <span className="font-mono-tech text-[10px] text-[#34D399]">Worker: {workerLayoutMs}ms</span>
      </div>
    </div>
  );
}
