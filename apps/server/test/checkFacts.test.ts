import type { BlockSnapshot } from "@coherent/core";
import { expect, test } from "vitest";
import { checkFacts } from "../src/ai/checkFacts.ts";
import { createFakeAi, type AiProvider } from "../src/ai/provider.ts";

const block = (id: string, text: string): BlockSnapshot => ({ id, kind: "paragraph", text });
const page = [block("date", "Launch date: March 15"), block("posters", "Posters say March 1."), block("empty", "")];

test("finds dates that disagree", async () => {
  expect(await checkFacts(page, createFakeAi(0))).toEqual([
    {
      explanation: "The dates are different.",
      blocks: [
        { blockId: "date", text: "Launch date: March 15" },
        { blockId: "posters", text: "Posters say March 1." },
      ],
    },
  ]);
  expect(await checkFacts([page[0]!, block("notes", "Ready on March 15")], createFakeAi(0))).toEqual([]);
});

test("ignores blocks the AI made up", async () => {
  const ai: AiProvider = {
    ...createFakeAi(0),
    findProblems: async () => [
      { explanation: "x", blockIds: ["date", "missing"] },
      { explanation: "y", blockIds: ["date", "posters", "missing"] },
    ],
  };
  expect((await checkFacts(page, ai)).map((problem) => problem.explanation)).toEqual(["y"]);
});
