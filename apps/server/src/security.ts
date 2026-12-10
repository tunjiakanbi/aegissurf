import crypto from 'node:crypto';
import type { AuditLogEntry, ClearanceRole } from '@aegissurf/sdk';

const ROLE_LEVEL: Record<ClearanceRole, number> = {
  OBSERVER: 1,
  OPERATOR: 2,
  COMMANDER: 3,
};

const ACTION_REQUIRED_ROLE: Record<string, ClearanceRole> = {
  SYNC_REPLAY: 'OBSERVER',
  SIM_CASCADE: 'OPERATOR',
  LOAD_PLUGIN: 'OPERATOR',
  REROUTE_LOAD: 'COMMANDER',
  ISOLATE_BUS: 'COMMANDER',
};

export function isAuthorized(role: ClearanceRole, action: string): boolean {
  const required = ACTION_REQUIRED_ROLE[action] ?? 'COMMANDER';
  return ROLE_LEVEL[role] >= ROLE_LEVEL[required];
}

export function sanitizeText(input: string): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280);
}

export class AuditChain {
  private entries: AuditLogEntry[] = [];
  private lastHash = '00000000000000000000000000000000';

  constructor() {
    const now = Date.now();
    this.append('T. Akanbi', 'OPERATOR', 'EXPORT_SNAP', 'FRAME-4812', 'ALLOWED', now - 1200_000);
    this.append('M. Kim', 'COMMANDER', 'ISOLATE_CHK', 'BUS-TIE-04', 'ALLOWED', now - 960_000);
    this.append('SYSTEM', 'COMMANDER', 'ZOD_REJECT', 'malformed_pkt', 'SYSTEM', now - 740_000);
    this.append('M. Kim', 'COMMANDER', 'LOAD_PLUGIN', 'fault-prop@1.2', 'ALLOWED', now - 540_000);
    this.append('S. Rivera', 'OPERATOR', 'SYNC_REPLAY', '12:14:32 UTC', 'ALLOWED', now - 300_000);
    this.append('T. Akanbi', 'OPERATOR', 'SIM_CASCADE', 'HOP-2 (142MW)', 'ALLOWED', now - 120_000);
    this.append('M. Kim', 'COMMANDER', 'PIN_INCIDENT', 'MSP-SUB-04', 'ALLOWED', now - 45_000);
  }

  append(
    operator: string,
    role: ClearanceRole,
    action: string,
    target: string,
    status: AuditLogEntry['status'],
    ts = Date.now(),
  ): AuditLogEntry {
    const payload = `${this.lastHash}|${ts}|${operator}|${role}|${action}|${target}|${status}`;
    const fullHash = crypto.createHash('sha256').update(payload).digest('hex');
    const shortHash = `sha:${fullHash.slice(0, 4)}..${fullHash.slice(-2)}`;

    const entry: AuditLogEntry = {
      id: `aud-${ts}-${Math.random().toString(36).slice(2, 6)}`,
      ts,
      operator: sanitizeText(operator),
      role,
      action,
      target: sanitizeText(target),
      status,
      hash: shortHash,
      prevHash: this.lastHash,
    };
    this.lastHash = fullHash;
    this.entries.unshift(entry);
    if (this.entries.length > 120) this.entries.pop();
    return entry;
  }

  list(): AuditLogEntry[] {
    return this.entries;
  }
}
