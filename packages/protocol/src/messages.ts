import { z } from "zod";

const Person = z.object({
  id: z.string(),
  name: z.string(),
  blockId: z.string().nullable(),
});
export type Person = z.infer<typeof Person>;

/** Client to server. */
export const ClientMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("HELLO"),
    documentId: z.string(),
    stateVector: z.base64(),
  }),
  z.object({ type: z.literal("UPDATE"), update: z.base64() }),
  // Presence is never persisted.
  z.object({
    type: z.literal("PRESENCE"),
    name: z.string().trim().min(1).max(40),
    blockId: z.string().max(100).nullable(),
  }),
]);
export type ClientMessage = z.infer<typeof ClientMessage>;

/** Server to client. */
export const ServerMessage = z.discriminatedUnion("type", [
  // Everything missing from the client's state vector.
  z.object({ type: z.literal("SYNC"), update: z.base64() }),
  z.object({ type: z.literal("SERVER_UPDATE"), update: z.base64() }),
  z.object({ type: z.literal("PEOPLE"), people: z.array(Person) }),
  z.object({ type: z.literal("ERROR"), code: z.string() }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;
