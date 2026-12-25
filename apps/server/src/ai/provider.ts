import type { BlockSnapshot } from "@coherent/core";

export type RewriteRequest = {
  instruction: string;
  target: BlockSnapshot;
  sources: readonly BlockSnapshot[];
};

/** Interface implemented by every AI provider. */
export type AiProvider = {
  readonly model: string;
  rewrite: (request: RewriteRequest) => Promise<string>;
};

/** Deterministic provider for tests and local development. */
export function createFakeAi(thinkingTimeMs = 1000): AiProvider {
  return {
    model: "fake-ai",
    rewrite: async ({ target, sources }) => {
      await new Promise((resolve) => setTimeout(resolve, thinkingTimeMs));
      const facts = sources.length > 0 ? sources : [target];
      return `[Fake AI] ${facts.map((block) => block.text).join(" ")}`;
    },
  };
}
