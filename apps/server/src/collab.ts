import type { CollaboratorPresence, IncidentAnnotation } from '@aegissurf/sdk';
import { sanitizeText } from './security.js';

export class CollaborationRoom {
  private realClients = new Map<string, CollaboratorPresence>();
  private annotations: IncidentAnnotation[] = [];

  constructor() {
    const now = Date.now();
    this.annotations = [
      {
        id: 'ann-1',
        nodeId: 'MSP-SUB-04',
        ts: now - 65_000,
        author: 'M. Kim',
        initials: 'MK',
        role: 'COMMANDER',
        color: 'violet',
        body: 'Coil-B spiked 18s after Pump #2 dropped under 450 RPM. Recommend immediate load reroute.',
        createdAt: now - 90_000,
      },
      {
        id: 'ann-2',
        nodeId: 'MSP-SUB-04',
        ts: now - 65_000,
        author: 'T. Akanbi',
        initials: 'TA',
        role: 'OPERATOR',
        color: 'cyan',
        body: 'Confirmed in ECharts brush window — cascade sim projects 142 MW shed across Hop 1.',
        createdAt: now - 40_000,
      },
    ];
  }

  upsertClient(clientId: string, partial: Partial<CollaboratorPresence>) {
    const existing = this.realClients.get(clientId) ?? {
      clientId,
      name: 'Operator',
      initials: 'OP',
      role: 'COMMANDER',
      color: 'cyan',
      view: 'globe',
      selectedNodeId: 'MSP-SUB-04',
      cursor: null,
      replayTs: null,
      lastSeen: Date.now(),
    };
    this.realClients.set(clientId, { ...existing, ...partial, lastSeen: Date.now() });
  }

  removeClient(clientId: string) {
    this.realClients.delete(clientId);
  }

  addAnnotation(
    clientId: string,
    nodeId: string,
    ts: number,
    body: string,
  ): IncidentAnnotation {
    const client = this.realClients.get(clientId);
    const ann: IncidentAnnotation = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      nodeId,
      ts,
      author: client?.name ?? 'T. Akanbi',
      initials: client?.initials ?? 'TA',
      role: client?.role ?? 'COMMANDER',
      color: client?.color ?? 'cyan',
      body: sanitizeText(body),
      createdAt: Date.now(),
    };
    this.annotations.unshift(ann);
    if (this.annotations.length > 50) this.annotations.pop();
    return ann;
  }

  getAnnotations(): IncidentAnnotation[] {
    return this.annotations;
  }

  /**
   * Returns all connected real browser clients PLUS ambient simulated teammates
   * (M. Kim & S. Rivera) so single-tab demos still display realistic live collaboration.
   */
  getCollaborators(): CollaboratorPresence[] {
    const t = Date.now() / 1000;
    const ghosts: CollaboratorPresence[] = [
      {
        clientId: 'ghost-mkim',
        name: 'M. Kim',
        initials: 'MK',
        role: 'COMMANDER',
        color: 'violet',
        view: 'globe',
        selectedNodeId: 'DC-HUB-01',
        cursor: {
          x: 0.62 + Math.sin(t * 0.45) * 0.035,
          y: 0.44 + Math.cos(t * 0.35) * 0.03,
        },
        replayTs: null,
        lastSeen: Date.now(),
      },
      {
        clientId: 'ghost-srivera',
        name: 'S. Rivera',
        initials: 'SR',
        role: 'OPERATOR',
        color: 'emerald',
        view: 'graph',
        selectedNodeId: 'RELAY-CHI-02',
        cursor: {
          x: 0.52 + Math.cos(t * 0.38) * 0.04,
          y: 0.48 + Math.sin(t * 0.5) * 0.035,
        },
        replayTs: null,
        lastSeen: Date.now(),
      },
    ];
    return [...Array.from(this.realClients.values()), ...ghosts];
  }
}
