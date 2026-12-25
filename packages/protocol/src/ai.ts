import { z } from "zod";

const LOCAL = ["localhost", "127.0.0.1", "host.docker.internal"];

/** Any service that speaks the OpenAI chat format. */
const BaseUrl = z
  .url({ protocol: /^https?$/ })
  .transform((url) => url.replace(/\/+$/, ""))
  // Never send a key over the internet unencrypted.
  .refine((url) => url.startsWith("https:") || LOCAL.includes(new URL(url).hostname));

export const AiConnection = z.object({
  baseUrl: BaseUrl,
  /** Left out to keep using the saved key. Empty for services without one. */
  apiKey: z.string().trim().max(500).optional(),
});
export type AiConnection = z.infer<typeof AiConnection>;

export const SaveAiSettings = AiConnection.extend({
  model: z.string().trim().min(1).max(200),
});
export type SaveAiSettings = z.infer<typeof SaveAiSettings>;

/** What the page may know. It never gets the key back. */
export type AiSettings = {
  readonly baseUrl: string;
  readonly model: string;
  readonly hasKey: boolean;
};

export type AiErrorCode =
  | "AI_KEY_REJECTED"
  | "AI_LIMIT_REACHED"
  | "AI_NOT_REACHED"
  | "AI_REFUSED"
  | "AI_BAD_ANSWER";
