import type { BlockSnapshot } from "@coherent/core";
import type { Reason } from "@coherent/protocol";

export type RewriteRequest = {
  instruction: string;
  target: BlockSnapshot;
  sources: readonly BlockSnapshot[];
};

export type Rewrite = { text: string; reasons: Reason[] };

/** Interface implemented by every AI provider. */
export type AiProvider = {
  readonly model: string;
  rewrite: (request: RewriteRequest) => Promise<Rewrite>;
};

/** Deterministic provider for tests and for trying the app without a key. */
export function createFakeAi(thinkingTimeMs = 1000): AiProvider {
  return {
    model: "Practice AI",
    rewrite: async ({ target, sources }) => {
      await new Promise((resolve) => setTimeout(resolve, thinkingTimeMs));
      const facts = sources.length > 0 ? sources : [target];
      return {
        text: `[Fake AI] ${facts.map((block) => block.text).join(" ")}`,
        reasons: sources
          .filter((block) => block.text !== "")
          .map((block) => ({ phrase: block.text, blockId: block.id })),
      };
    },
  };
}
