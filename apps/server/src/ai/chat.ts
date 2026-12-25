import type { AiErrorCode } from "@coherent/protocol";
import { z } from "zod";

export type ChatConnection = { baseUrl: string; apiKey: string };

/** Its message is safe to log: it never includes what the service answered. */
export class AiError extends Error {
  readonly code: AiErrorCode;
  constructor(code: AiErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.code = code;
  }
}

const ChatAnswer = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
});
const ModelList = z.object({ data: z.array(z.object({ id: z.string() })) });

async function call(
  { baseUrl, apiKey }: ChatConnection,
  path: string,
  timeoutMs: number,
  body?: unknown,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey !== "" && { Authorization: `Bearer ${apiKey}` }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      redirect: "error", // A redirect could carry the key somewhere else.
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok) return await response.json();
  } catch (error) {
    throw new AiError("AI_NOT_REACHED", error instanceof Error ? error.name : "unknown");
  }
  const { status } = response;
  if (status === 401 || status === 403) throw new AiError("AI_KEY_REJECTED", String(status));
  if (status === 402 || status === 429) throw new AiError("AI_LIMIT_REACHED", String(status));
  if (status >= 500) throw new AiError("AI_NOT_REACHED", String(status));
  throw new AiError("AI_REFUSED", String(status));
}

export async function listModels(connection: ChatConnection): Promise<string[]> {
  const answer = ModelList.safeParse(await call(connection, "/models", 15_000));
  if (!answer.success) throw new AiError("AI_BAD_ANSWER", "not a list of models");
  return answer.data.data.map((model) => model.id).sort();
}

/** Asks for JSON in the prompt, because not every service has a JSON mode. */
export async function askForJson<T>(
  connection: ChatConnection,
  model: string,
  system: string,
  user: unknown,
  shape: z.ZodType<T>,
): Promise<T> {
  const messages = [
    { role: "system", content: system },
    { role: "user", content: JSON.stringify(user) },
  ];
  // Models sometimes add words around the JSON, so allow one more try.
  for (let attempt = 1; attempt <= 2; attempt++) {
    const answer = ChatAnswer.safeParse(
      await call(connection, "/chat/completions", 60_000, { model, messages }),
    );
    if (!answer.success) continue;
    const parsed = shape.safeParse(readJson(answer.data.choices[0]!.message.content));
    if (parsed.success) return parsed.data;
  }
  throw new AiError("AI_BAD_ANSWER", "not the requested JSON");
}

function readJson(content: string): unknown {
  try {
    return JSON.parse(content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1));
  } catch {
    return undefined;
  }
}
