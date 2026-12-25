import { z } from "zod";

/** Client to server. */
export const ClientMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("HELLO"),
    documentId: z.string(),
    stateVector: z.base64(),
    /** Sent by guests, who came in with a link. */
    shareToken: z.string().max(100).optional(),
  }),
  z.object({
    type: z.literal("UPDATE"),
    id: z.int().positive(),
    update: z.base64(),
  }),
  // Names and cursors. Never persisted.
  z.object({ type: z.literal("AWARENESS"), update: z.base64() }),
]);
export type ClientMessage = z.infer<typeof ClientMessage>;

/** Server to client. */
export const ServerMessage = z.discriminatedUnion("type", [
  // What the client was missing, and everything the server has, so the client
  // can tell whether it has something to send back.
  z.object({
    type: z.literal("SYNC"),
    update: z.base64(),
    snapshot: z.base64(),
  }),
  // The edit with this number is on disk.
  z.object({ type: z.literal("SAVED"), id: z.int() }),
  z.object({ type: z.literal("SERVER_UPDATE"), update: z.base64() }),
  z.object({ type: z.literal("AWARENESS"), update: z.base64() }),
  z.object({ type: z.literal("ERROR"), code: z.string() }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;
