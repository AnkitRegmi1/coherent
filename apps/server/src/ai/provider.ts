import type { BlockSnapshot } from "@coherent/core";
import type { Reason } from "@coherent/protocol";

export type RewriteRequest = {
  instruction: string;
  target: BlockSnapshot;
  sources: readonly BlockSnapshot[];
};

export type Rewrite = { text: string; reasons: Reason[] };

/** The IDs are whatever the AI said, so check them. */
export type FoundProblem = { explanation: string; blockIds: string[] };

/** Interface implemented by every AI provider. */
export type AiProvider = {
  readonly model: string;
  rewrite: (request: RewriteRequest) => Promise<Rewrite>;
  findProblems: (blocks: readonly BlockSnapshot[]) => Promise<FoundProblem[]>;
};

const DATE =
  /\b(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}\b/;

/** Deterministic provider for tests and for trying the app without a key. */
export function createFakeAi(thinkingTimeMs = 1000): AiProvider {
  const think = () => new Promise((resolve) => setTimeout(resolve, thinkingTimeMs));

  return {
    model: "Practice AI",
    // It only knows one trick: dates such as "March 1" that are not all the same.
    findProblems: async (blocks) => {
      await think();
      const dated = blocks.flatMap(({ id, text }) => {
        const date = DATE.exec(text)?.[0];
        return date ? [{ id, date }] : [];
      });
      if (new Set(dated.map(({ date }) => date)).size < 2) return [];
      return [{ explanation: "The dates are different.", blockIds: dated.map(({ id }) => id) }];
    },
    rewrite: async ({ target, sources }) => {
      await think();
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
