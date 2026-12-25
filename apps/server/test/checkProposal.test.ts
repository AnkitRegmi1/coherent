import { getBlocks, seedDocument, type Proposal } from "@coherent/protocol";
import { beforeEach, expect, test } from "vitest";
import * as Y from "yjs";
import { createFakeAi } from "../src/ai/provider.ts";
import { checkProposal } from "../src/proposals/checkProposal.ts";
import { createProposal } from "../src/proposals/createProposal.ts";

let doc: Y.Doc;
let proposal: Proposal;
beforeEach(async () => {
  doc = new Y.Doc();
  seedDocument(doc);
  proposal = await createProposal("demo", doc, createFakeAi(0), {
    instruction: "Use the launch date",
    targetBlockId: "summary",
    sourceBlockIds: ["requirements"],
  });
});

function typeAtEnd(blockId: string, letters: string) {
  const text = getBlocks(doc).get(blockId)?.get("text") as Y.Text;
  text.insert(text.length, letters);
}

test("safe when nothing changed", () => {
  expect(checkProposal(proposal, "demo", doc)).toEqual({ safe: true });
});

test("not safe when someone changed the launch date", () => {
  typeAtEnd("requirements", "5");
  expect(checkProposal(proposal, "demo", doc)).toEqual({
    safe: false,
    conflicts: [
      {
        code: "DEPENDENCY_CHANGED",
        blockId: "requirements",
        previousText: "Launch date: March 1",
        currentText: "Launch date: March 15",
      },
    ],
  });
});

test("still safe when only the notes changed", () => {
  typeAtEnd("notes", " Almost done!");
  expect(checkProposal(proposal, "demo", doc)).toEqual({ safe: true });
});
