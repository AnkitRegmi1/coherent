import { z } from "zod";

/** Client to server. */
export const ClientMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("HELLO"),
    documentId: z.string(),
    stateVector: z.base64(),
  }),
  z.object({ type: z.literal("UPDATE"), update: z.base64() }),
  // Names and cursors. Never persisted.
  z.object({ type: z.literal("AWARENESS"), update: z.base64() }),
]);
export type ClientMessage = z.infer<typeof ClientMessage>;

/** Server to client. */
export const ServerMessage = z.discriminatedUnion("type", [
  // Everything missing from the client's state vector.
  z.object({ type: z.literal("SYNC"), update: z.base64() }),
  z.object({ type: z.literal("SERVER_UPDATE"), update: z.base64() }),
  z.object({ type: z.literal("AWARENESS"), update: z.base64() }),
  z.object({ type: z.literal("ERROR"), code: z.string() }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;
