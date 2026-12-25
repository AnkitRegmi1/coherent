import type { AiConnection, AiSettings, SaveAiSettings } from "@coherent/protocol";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { ChatConnection } from "./chat.ts";
import { createChatProvider } from "./chatProvider.ts";
import { createFakeAi, type AiProvider } from "./provider.ts";

type Saved = { baseUrl: string; model: string; apiKey: string };

export type AiSettingsStore = {
  get: () => AiSettings | null;
  getProvider: () => AiProvider;
  /** Fills in the saved key when none is given. */
  connectionFor: (connection: AiConnection) => ChatConnection;
  save: (settings: SaveAiSettings) => void;
  clear: () => void;
};

/** Keeps the AI service and its key in a file that only the server reads. */
export function openAiSettings(file: string): AiSettingsStore {
  let saved: Saved | undefined = existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")) as Saved)
    : undefined;
  const fakeAi = createFakeAi();

  // The saved key only ever goes to the service it was entered for.
  const connectionFor = ({ baseUrl, apiKey }: AiConnection): ChatConnection => ({
    baseUrl,
    apiKey: apiKey ?? (saved?.baseUrl === baseUrl ? saved.apiKey : ""),
  });

  return {
    get: () =>
      saved
        ? { baseUrl: saved.baseUrl, model: saved.model, hasKey: saved.apiKey !== "" }
        : null,
    getProvider: () => (saved ? createChatProvider(saved, saved.model) : fakeAi),
    connectionFor,
    save: (settings) => {
      const next = { ...connectionFor(settings), model: settings.model };
      writeFileSync(file, JSON.stringify(next), { mode: 0o600 });
      saved = next;
    },
    clear: () => {
      rmSync(file, { force: true });
      saved = undefined;
    },
  };
}
