import type { BlockSnapshot } from "@coherent/core";
import type { FactProblem } from "@coherent/protocol";
import type { AiProvider } from "./provider.ts";

/** Finds blocks that disagree. The document is not changed. */
export async function checkFacts(
  blocks: readonly BlockSnapshot[],
  ai: AiProvider,
): Promise<FactProblem[]> {
  const written = blocks.filter((block) => block.text.trim() !== "");
  if (written.length < 2) return [];
  const problems = await ai.findProblems(written);
  return problems.flatMap(({ explanation, blockIds }) => {
    // The AI may name blocks that do not exist.
    const found = written.filter((block) => blockIds.includes(block.id));
    if (found.length < 2) return [];
    return [{ explanation, blocks: found.map(({ id, text }) => ({ blockId: id, text })) }];
  });
}
