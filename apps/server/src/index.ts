import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { WebSocketServer, WebSocket } from 'ws';
import { ClientWsMessageSchema, CommandRestSchema } from '@aegissurf/sdk';
import { AuditChain, isAuthorized } from './security.js';
import { TelemetrySimulator } from './simulator.js';
import { CollaborationRoom } from './collab.js';

const PORT = Number(process.env.PORT ?? 4000);
const app = express();

// Security Hardening: Strict CSP + Helmet headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        connectSrc: ["'self'", 'ws://localhost:4000', 'http://localhost:4000', 'ws://localhost:5173'],
        imgSrc: ["'self'", 'data:', 'blob:'],
      },
    },
  }),
);
app.use(cors({ origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/] }));
app.use(express.json({ limit: '64kb' }));

const simulator = new TelemetrySimulator();
const audit = new AuditChain();
const collab = new CollaborationRoom();

// ==================== REST APIs ====================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'aegissurf-server',
    nodeCount: simulator.getNodeCount(),
    streamHz: simulator.getStreamHz(),
    csp: 'enforced',
    zodValidation: 'active',
  });
});

app.get('/api/bootstrap', (_req, res) => {
  const { nodes, edges } = simulator.getTopology();
  res.json({
    nodes,
    edges,
    replay: simulator.getReplayBuffer(),
    annotations: collab.getAnnotations(),
    audit: audit.list(),
    collaborators: collab.getCollaborators(),
  });
});

app.get('/api/audit', (_req, res) => {
  res.json({ entries: audit.list() });
});

app.post('/api/command', (req, res) => {
  const parsed = CommandRestSchema.safeParse(req.body);
  if (!parsed.success) {
    const entry = audit.append('UNKNOWN', 'OBSERVER', 'ZOD_REJECT', 'rest_command', 'SYSTEM');
    broadcast({ type: 'audit:entry', entry });
    res.status(400).json({ error: 'Invalid command payload', issues: parsed.error.issues });
    return;
  }

  const { action, targetNodeId, role, operator } = parsed.data;
  if (!isAuthorized(role, action)) {
    const entry = audit.append(operator, role, action, targetNodeId, 'DENIED');
    broadcast({ type: 'audit:entry', entry });
    res.status(403).json({
      error: `Clearance ${role} is not authorized to execute ${action}`,
      entry,
    });
    return;
  }

  simulator.applyCommand(action, targetNodeId);
  const entry = audit.append(operator, role, action, targetNodeId, 'ALLOWED');
  broadcast({ type: 'audit:entry', entry });
  res.json({ ok: true, entry });
});

// ==================== HTTP + WEBSOCKET SERVER ====================
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(payload: unknown, exclude?: WebSocket) {
  const str = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client !== exclude && client.readyState === WebSocket.OPEN) {
      client.send(str);
    }
  }
}

wss.on('connection', (ws) => {
  const clientId = `op-${Math.random().toString(36).slice(2, 8)}`;
  collab.upsertClient(clientId, {});

  ws.send(
    JSON.stringify({
      type: 'session:welcome',
      clientId,
      collaborators: collab.getCollaborators(),
      annotations: collab.getAnnotations(),
      audit: audit.list(),
    }),
  );

  ws.on('message', (raw) => {
    try {
      const json = JSON.parse(raw.toString());
      const parsed = ClientWsMessageSchema.safeParse(json);
      if (!parsed.success) {
        const entry = audit.append(clientId, 'OBSERVER', 'ZOD_REJECT', 'malformed_ws_pkt', 'SYSTEM');
        broadcast({ type: 'audit:entry', entry });
        return;
      }

      const msg = parsed.data;
      switch (msg.type) {
        case 'collab:join':
          collab.upsertClient(clientId, {
            name: msg.name,
            initials: msg.initials,
            role: msg.role,
            color: msg.color,
          });
          broadcast({ type: 'collab:presence', collaborators: collab.getCollaborators() });
          break;

        case 'collab:cursor':
          collab.upsertClient(clientId, {
            cursor: { x: msg.x, y: msg.y },
            view: msg.view,
            selectedNodeId: msg.selectedNodeId,
            replayTs: msg.replayTs ?? null,
          });
          broadcast({ type: 'collab:presence', collaborators: collab.getCollaborators() }, ws);
          break;

        case 'collab:annotate': {
          const annotation = collab.addAnnotation(clientId, msg.nodeId, msg.ts, msg.body);
          const entry = audit.append(annotation.author, annotation.role, 'PIN_INCIDENT', msg.nodeId, 'ALLOWED');
          broadcast({ type: 'collab:annotation', annotation });
          broadcast({ type: 'audit:entry', entry });
          break;
        }

        case 'sim:stress': {
          const prevCount = simulator.getNodeCount();
          simulator.setStressConfig(msg.nodeCount, msg.streamHz);
          restartTelemetryLoop();
          if (simulator.getNodeCount() !== prevCount) {
            const { nodes, edges } = simulator.getTopology();
            broadcast({ type: 'topology:full', nodes, edges });
          }
          break;
        }

        case 'cmd:execute': {
          if (!isAuthorized(msg.role, msg.action)) {
            const entry = audit.append(msg.operator, msg.role, msg.action, msg.targetNodeId, 'DENIED');
            broadcast({ type: 'audit:entry', entry });
          } else {
            simulator.applyCommand(msg.action, msg.targetNodeId);
            const entry = audit.append(msg.operator, msg.role, msg.action, msg.targetNodeId, 'ALLOWED');
            broadcast({ type: 'audit:entry', entry });
          }
          break;
        }
      }
    } catch {
      const entry = audit.append(clientId, 'OBSERVER', 'ZOD_REJECT', 'invalid_json', 'SYSTEM');
      broadcast({ type: 'audit:entry', entry });
    }
  });

  ws.on('close', () => {
    collab.removeClient(clientId);
    broadcast({ type: 'collab:presence', collaborators: collab.getCollaborators() });
  });
});

// Dynamic high-frequency telemetry broadcast timer
let telemetryTimer: NodeJS.Timeout | null = null;
function restartTelemetryLoop() {
  if (telemetryTimer) clearInterval(telemetryTimer);
  const intervalMs = Math.max(16, Math.round(1000 / simulator.getStreamHz()));
  telemetryTimer = setInterval(() => {
    if (wss.clients.size === 0) return;
    const frame = simulator.tick();
    broadcast({ type: 'telemetry:tick', ...frame });
  }, intervalMs);
}
restartTelemetryLoop();

// Periodic ambient presence broadcast so ghost cursors move smoothly even in single-tab mode
setInterval(() => {
  if (wss.clients.size === 0) return;
  broadcast({ type: 'collab:presence', collaborators: collab.getCollaborators() });
}, 400);

server.listen(PORT, () => {
  console.log(`[AegisSurf Server] Listening on http://localhost:${PORT} (WS: /ws)`);
});
