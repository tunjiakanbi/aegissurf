# AegisSurf — Distributed Infrastructure Command & Replay OS

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-22D3EE?style=for-the-badge&logo=github)](https://tunjiakanbi.github.io/aegissurf/)
[![Walkthrough Video](https://img.shields.io/badge/Watch-40s%20Demo%20Video-F43F5E?style=for-the-badge&logo=youtube)](https://github.com/tunjiakanbi/aegissurf/blob/main/docs/aegissurf-demo.mp4)
[![Figma Prototype](https://img.shields.io/badge/Figma-Interactive%20Prototype-A78BFA?style=for-the-badge&logo=figma)](https://www.figma.com/proto/Zq5sym5GrE4niEFfw7d2c5/AegisSurf?node-id=4-3&starting-point-node-id=4-3)
[![Figma Design System](https://img.shields.io/badge/Figma-Design%20System-34D399?style=for-the-badge&logo=figma)](https://www.figma.com/design/Zq5sym5GrE4niEFfw7d2c5)

A full-stack, real-time operational browser and extensible plugin SDK for visualizing, analyzing, and collaborating on distributed physical infrastructure (power substations, optical communications relays, and autonomous edge units).

Built with **React 19, TypeScript, Tailwind CSS v4, Node.js, Express, WebSockets, Three.js (WebGL2), Web Workers, Apache ECharts, Zustand, and Zod**.

---

## Live Preview, Video Walkthrough & Design Links

* **Hosted Interactive App:** [https://tunjiakanbi.github.io/aegissurf/](https://tunjiakanbi.github.io/aegissurf/) *(zero cold-start client simulation + `BroadcastChannel` multi-tab collaboration when hosted statically; connects automatically to the Express/WebSocket server locally)*
* **40s Interactive Walkthrough Video (1440×900 MP4):** [Watch / Download `docs/aegissurf-demo.mp4`](docs/aegissurf-demo.mp4) *(3D Globe orbit → WebGL2 Web Worker layout transitions → 3D Transformer Twin & Replay scrubber → 2,000-node @ 60 Hz stress test & RBAC audit)*
* **Interactive Figma Prototype:** [Launch Present Mode ▶](https://www.figma.com/proto/Zq5sym5GrE4niEFfw7d2c5/AegisSurf?node-id=4-3&starting-point-node-id=4-3)
* **Figma Design System & Token Library:** [Open Editable Figma File](https://www.figma.com/design/Zq5sym5GrE4niEFfw7d2c5) *(22 semantic Dark Ops tokens, typography styles, and 6 reusable ComponentSets)*

---

## Application Views

### 1. Global Operations — 3D Tactical Globe & Live Apache ECharts
Interactive Three.js WebGL2 globe with a custom GLSL Fresnel atmospheric shader, curved 3D quadratic Bezier power/comms arcs with animated packet flow (Minneapolis–St. Paul ↔ Chicago ↔ Washington DC–Baltimore), raycasted clickable beacons, live collaborator cursors, synchronized FLIR thermal drone feed, and 3 linked **Apache ECharts** Canvas telemetry charts (`echarts.connect`) fed by a zero-re-render transient ring buffer.

![AegisSurf Global Operations 3D Globe](docs/screenshots/01-global-operations-globe.png)

### 2. WebGL2 Node Topology Graph & Valhalla SDK Plugins
Renders up to **2,000 nodes in 1 WebGL2 `InstancedMesh` draw call** and **4,000+ edges in 1 `LineSegments` draw call**. Switch smoothly between **ForceAtlas2**, **Hierarchical DAG**, **Radial Fault**, and **Geo-Projected** placement algorithms computed off the main thread in a dedicated **Web Worker** (`graphLayout.worker.ts`), paired with a sandboxed **Valhalla-inspired `@aegissurf/sdk`** plugin drawer (`@aegissurf/fault-propagation` & `@aegissurf/anomaly-guard`).

![AegisSurf WebGL2 Topology Graph and SDK Plugins](docs/screenshots/02-webgl-topology-graph.png)

### 3. 3D Asset Digital Twin & Post-Processing Replay Mode
Orbitable 3D procedural CAD substation transformer (`MSP-SUB-04 // 345kV Bay`) with a custom **GLSL thermal hotspot pulse shader** on Coil-B, RPM-synced spinning cooling fan, `Thermal` / `CAD Wire` / `PBR Solid` shader presets, clickable projected 3D callout hotspots, pinned timestamped collaborator annotations, and a master **Apache ECharts `dataZoom` Replay Timeline** that scrubs the 3D Twin, FLIR video feed, and dual post-processing charts in sync.

![AegisSurf 3D Asset Digital Twin and Replay Mode](docs/screenshots/03-3d-asset-twin-replay.png)

### 4. Performance Stress Benchmark HUD & RBAC Security Audit Center
Built-in performance and security harness: crank live load from **50 → 2,000 nodes** and **5 → 60 Hz**, monitor live FPS / frame time / JS heap, toggle optimization pipelines (Web Worker layouts, Ring-Buffer ECharts, WebGL2 Instancing, Transient Zustand), switch **RBAC Clearance Tiers** (`OBSERVER` / `OPERATOR` / `COMMANDER`), inspect **Helmet strict CSP** + **Zod WebSocket schema validation**, and export the **SHA-256 hash-chained immutable command audit log**.

![AegisSurf Performance Benchmark HUD and Security Audit](docs/screenshots/04-perf-security-hud.png)

---

## Architecture Highlights

```text
aegissurf/
├── packages/sdk/           # @aegissurf/sdk — typed Plugin API, Zod WS/REST schemas, sandboxed AegisPluginRegistry
├── apps/server/            # Node.js + Express + ws — high-frequency telemetry simulator, RBAC, Helmet CSP, SHA-256 audit chain
├── apps/web/               # React 19 + TypeScript + Vite + Tailwind v4
│   ├── src/workers/        # Off-thread Web Worker (ForceAtlas2, Hierarchical DAG, Radial Fault, Geo-Projected)
│   ├── src/store/          # Zustand UI store + zero-re-render transient telemetryBus ring buffer
│   ├── src/plugins/        # Reference 3rd-party plugins built exclusively against @aegissurf/sdk
│   └── src/components/     # Three.js WebGL2 Globe, InstancedMesh Graph, 3D Digital Twin, Apache ECharts Dock, FLIR Canvas
└── .github/workflows/      # Automated GitHub Pages CI/CD deployment
```

---

## Quick Start (Full-Stack Local Mode)

```bash
npm install
npm run dev
```

* **Frontend (Vite):** `http://localhost:5173`
* **Backend API & WebSocket Server (Express + `ws`):** `http://localhost:4000` (`/ws`)
* Open **two browser tabs** side-by-side to test live multi-operator cursors, shared selections, and synchronized incident annotations!

## Build & Typecheck

```bash
npm run typecheck
npm run build
```
