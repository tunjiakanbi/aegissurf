# AegisSurf — Distributed Infrastructure Command & Replay OS

A full-stack, real-time operational browser and extensible plugin SDK for visualizing, analyzing, and collaborating on distributed physical infrastructure (power substations, optical comms relays, and autonomous edge units).

Built with **React 19, TypeScript, Tailwind CSS v4, Node.js, Express, WebSockets, Three.js (WebGL2), Web Workers, Apache ECharts, Zustand, and Zod**.

---

## Key Capabilities

1. **Interactive 3D Tactical Globe (Three.js WebGL2)**
   - Custom GLSL Fresnel atmospheric rim shader, curved 3D quadratic Bezier power/comms arcs with animated packet flow, clickable raycasted beacons (Minneapolis–St. Paul ↔ Chicago ↔ Washington DC–Baltimore corridor), and toggleable infrastructure layers.
2. **High-Performance WebGL2 Node Topology Graph + Off-Thread Web Worker Layouts**
   - Renders up to **2,000 nodes in 1 WebGL `InstancedMesh` draw call** and **4,000+ edges in 1 `LineSegments` draw call**.
   - Switch live between **ForceAtlas2**, **Hierarchical DAG**, **Radial Fault**, and **Geo-Projected** placement algorithms computed inside a dedicated **Web Worker** (`graphLayout.worker.ts`) with smooth 60 FPS position interpolation.
3. **Synchronized Apache ECharts Telemetry + Post-Processing Replay Mode**
   - Live streaming multi-chart dashboard linked via `echarts.connect()` on Canvas renderer fed from a zero-re-render **transient ring buffer** (`telemetryBus.ts`).
   - Switch to **Replay Mode** to scrub a synchronized master timeline (`dataZoom` anomaly window) that simultaneously updates the **3D Substation Digital Twin**, **FLIR Thermal Drone Canvas playback**, and both post-processing Apache ECharts charts.
4. **Interactive 3D Asset Digital Twin (`MSP-SUB-04 // 345kV Transformer`)**
   - Procedural 3D CAD substation model with custom **GLSL Thermal Hotspot Pulse Shader** on Coil-B, spinning cooling fan driven by live/replayed RPM, `Thermal X-Ray` / `CAD Wire` / `PBR Solid` toggles, and projected clickable 3D callout hotspots.
5. **Real-Time Multi-Operator Collaboration**
   - Open two browser tabs side-by-side to see live collaborator cursors, presence badges, and timestamped incident annotations synchronized via WebSockets.
6. **Valhalla-Inspired Typed Plugin SDK (`@aegissurf/sdk`)**
   - Sandboxed capability-checked plugin runtime (`AegisPluginRegistry`) shipping with two working plugins built exclusively against the SDK:
     - `@aegissurf/fault-propagation` (interactive BFS cascade simulator + WebGL graph overlay)
     - `@aegissurf/anomaly-guard` (real-time streaming rule evaluator)
7. **Performance Stress Harness & Software Security Standards**
   - Built-in Perf & Security modal: dial **50 → 2,000 nodes** and **5 → 60 Hz**, inspect live FPS/frame-time/heap, toggle optimization pipelines, switch **RBAC Clearance Tiers** (`OBSERVER` / `OPERATOR` / `COMMANDER`), verify **Helmet strict CSP** + **Zod WebSocket schema validation**, and export the **SHA-256 hash-chained immutable command audit log**.

---

## Quick Start

```bash
npm install
npm run dev
```

* **Frontend:** http://localhost:5173
* **Backend API & WebSocket Server:** http://localhost:4000 (`/ws`)

## Build & Typecheck

```bash
npm run typecheck
npm run build
```
