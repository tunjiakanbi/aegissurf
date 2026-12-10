import { z } from 'zod';

export const ClearanceRoleSchema = z.enum(['OBSERVER', 'OPERATOR', 'COMMANDER']);
export const ViewModeSchema = z.enum(['globe', 'graph', 'twin']);

export const ClientCursorMessageSchema = z.object({
  type: z.literal('collab:cursor'),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  view: ViewModeSchema,
  selectedNodeId: z.string().min(1).max(64),
  replayTs: z.number().nullable().optional(),
});

export const ClientPresenceJoinSchema = z.object({
  type: z.literal('collab:join'),
  name: z.string().min(1).max(40),
  initials: z.string().min(1).max(3),
  role: ClearanceRoleSchema,
  color: z.enum(['cyan', 'violet', 'emerald']),
});

export const ClientAnnotationCreateSchema = z.object({
  type: z.literal('collab:annotate'),
  nodeId: z.string().min(1).max(64),
  ts: z.number(),
  body: z.string().trim().min(1).max(280),
});

export const ClientStressUpdateSchema = z.object({
  type: z.literal('sim:stress'),
  nodeCount: z.number().int().min(50).max(2000),
  streamHz: z.number().int().min(5).max(60),
});

export const ClientCommandSchema = z.object({
  type: z.literal('cmd:execute'),
  action: z.enum(['ISOLATE_BUS', 'REROUTE_LOAD', 'SIM_CASCADE', 'LOAD_PLUGIN', 'SYNC_REPLAY']),
  targetNodeId: z.string().min(1).max(64),
  role: ClearanceRoleSchema,
  operator: z.string().min(1).max(40),
});

export const ClientWsMessageSchema = z.discriminatedUnion('type', [
  ClientCursorMessageSchema,
  ClientPresenceJoinSchema,
  ClientAnnotationCreateSchema,
  ClientStressUpdateSchema,
  ClientCommandSchema,
]);

export type ClientWsMessage = z.infer<typeof ClientWsMessageSchema>;

export const CommandRestSchema = z.object({
  action: z.enum(['ISOLATE_BUS', 'REROUTE_LOAD', 'SIM_CASCADE', 'LOAD_PLUGIN', 'SYNC_REPLAY']),
  targetNodeId: z.string().min(1).max(64),
  role: ClearanceRoleSchema,
  operator: z.string().min(1).max(40),
});
