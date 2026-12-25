import { AiConnection } from "@coherent/protocol";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { listModels } from "../src/ai/chat.ts";
import { createChatProvider } from "../src/ai/chatProvider.ts";
import { openAiSettings } from "../src/ai/settings.ts";

let service: Server;
let baseUrl: string;
let requests: { url: string | undefined; key: string | undefined; body: string }[];
let answers: { status?: number; body: unknown }[];

const say = (content: string) => ({ body: { choices: [{ message: { content } }] } });

async function readBody(request: IncomingMessage) {
  let body = "";
  for await (const part of request) body += String(part);
  return body;
}

beforeEach(async () => {
  requests = [];
  answers = [];
  service = createServer((request, response) => {
    void readBody(request).then((body) => {
      requests.push({ url: request.url, key: request.headers.authorization, body });
      const { status = 200, body: answer } = answers.shift() ?? { status: 500, body: {} };
      response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(answer));
    });
  });
  await new Promise<void>((ready) => service.listen(0, "127.0.0.1", ready));
  baseUrl = `http://127.0.0.1:${(service.address() as AddressInfo).port}`;
});
afterEach(() => new Promise((closed) => service.close(closed)));

const request = {
  instruction: "Use the date",
  target: { id: "summary", kind: "paragraph", text: "We launch in spring." },
  sources: [{ id: "date", kind: "paragraph", text: "Launch date: March 1" }],
} as const;
const ai = () => createChatProvider({ baseUrl, apiKey: "secret" }, "some-model");

test("sends the key, the request and the facts", async () => {
  const rewrite = { text: "We launch on March 1.", reasons: [{ phrase: "March 1", blockId: "date" }] };
  answers = [say(JSON.stringify(rewrite))];
  expect(await ai().rewrite(request)).toEqual(rewrite);
  expect(requests[0]).toMatchObject({ url: "/chat/completions", key: "Bearer secret" });
  expect(requests[0]?.body).toContain("Launch date: March 1");
});

test("reads JSON with words around it, and tries again once", async () => {
  answers = [say("Sure, happy to help!"), say('Here it is:\n```json\n{"text": "New"}\n```')];
  expect(await ai().rewrite(request)).toEqual({ text: "New", reasons: [] });

  answers = [say("No."), say("Still no.")];
  await expect(ai().rewrite(request)).rejects.toMatchObject({ code: "AI_BAD_ANSWER" });
});

test.each([
  [401, "AI_KEY_REJECTED"],
  [429, "AI_LIMIT_REACHED"],
  [404, "AI_REFUSED"],
  [500, "AI_NOT_REACHED"],
])("explains a %i without repeating the service's words", async (status, code) => {
  answers = [{ status, body: { error: { message: "Incorrect key: secret" } } }];
  const failure = ai().rewrite(request);
  await expect(failure).rejects.toMatchObject({ code });
  await expect(failure).rejects.not.toThrow("secret");
});

test("lists the models of a service", async () => {
  answers = [{ body: { data: [{ id: "b" }, { id: "a" }] } }];
  expect(await listModels({ baseUrl, apiKey: "" })).toEqual(["a", "b"]);
  expect(requests[0]?.key).toBeUndefined();
});

test("remembers the key, but never shows it or sends it to another service", () => {
  const folder = mkdtempSync(join(tmpdir(), "coherent-"));
  const file = join(folder, "ai.json");
  openAiSettings(file).save({ baseUrl, apiKey: "secret", model: "m" });

  const settings = openAiSettings(file);
  expect(settings.get()).toEqual({ baseUrl, model: "m", hasKey: true });
  expect(settings.connectionFor({ baseUrl }).apiKey).toBe("secret");
  expect(settings.connectionFor({ baseUrl: "https://other.example" }).apiKey).toBe("");
  settings.clear();
  expect(openAiSettings(file).getProvider().model).toBe("Practice AI");
  rmSync(folder, { recursive: true });
});

test("only allows unencrypted addresses on this computer", () => {
  expect(AiConnection.safeParse({ baseUrl: "http://example.com/v1" }).success).toBe(false);
  expect(AiConnection.safeParse({ baseUrl: "http://localhost:11434/v1/" }).data?.baseUrl).toBe("http://localhost:11434/v1");
});
