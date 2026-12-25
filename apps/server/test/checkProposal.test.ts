import { seedDocument, setBlockText, type Proposal } from "@coherent/protocol";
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

test("safe when nothing changed", () => {
  expect(checkProposal(proposal, "demo", doc)).toEqual({ safe: true });
});

test("not safe when someone changed the launch date", () => {
  setBlockText(doc, "requirements", "Launch date: March 15");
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
  setBlockText(doc, "notes", "Release notes are done.");
  expect(checkProposal(proposal, "demo", doc)).toEqual({ safe: true });
});
