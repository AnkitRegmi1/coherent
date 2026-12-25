import { getBlocks, readBlocks, seedDocument } from "@coherent/protocol";
import { beforeEach, expect, test } from "vitest";
import * as Y from "yjs";
import { createFakeAi, type AiProvider } from "../src/ai/provider.ts";
import {
  createProposal,
  UnknownBlockError,
} from "../src/proposals/createProposal.ts";

const request = {
  instruction: "Use the launch date",
  targetBlockId: "summary",
  sourceBlockIds: ["requirements"],
};

let doc: Y.Doc;
beforeEach(() => {
  doc = new Y.Doc();
  seedDocument(doc);
});

test("fingerprints every block the AI reads", async () => {
  const proposal = await createProposal("demo", doc, createFakeAi(0), request);
  expect(proposal.readSet.map((note) => note.blockId)).toEqual([
    "summary",
    "requirements",
  ]);
});

test("fingerprints what the AI saw, even if someone types meanwhile", async () => {
  const slowAi: AiProvider = {
    model: "test-ai",
    rewrite: async () => {
      const text = getBlocks(doc).get("requirements")?.get("text") as Y.Text;
      text.insert(text.length, "5");
      return "A new summary";
    },
  };
  const proposal = await createProposal("demo", doc, slowAi, request);
  expect(proposal.readSet.at(-1)?.textAtRead).toBe("Launch date: March 1");
});

test("does not change the document", async () => {
  const before = readBlocks(doc);
  await createProposal("demo", doc, createFakeAi(0), request);
  expect(readBlocks(doc)).toEqual(before);
});

test("refuses a block that does not exist", async () => {
  await expect(
    createProposal("demo", doc, createFakeAi(0), {
      ...request,
      sourceBlockIds: ["missing"],
    }),
  ).rejects.toThrow(UnknownBlockError);
});
