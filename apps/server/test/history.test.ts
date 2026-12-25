import { seedDocument, setBlockText, type Proposal } from "@coherent/protocol";
import { expect, test } from "vitest";
import * as Y from "yjs";
import { buildHistory } from "../src/history/buildHistory.ts";
import type { SavedEdit } from "../src/persistence/journal.ts";

function record() {
  const doc = new Y.Doc();
  const edits: SavedEdit[] = [];
  const save = (minute: number, author: string | null, change: () => void, proposalId: string | null = null) => {
    const before = Y.encodeStateVector(doc);
    change();
    edits.push({
      revision: edits.length + 1,
      edit: Y.encodeStateAsUpdate(doc, before),
      author,
      proposalId,
      savedAt: new Date(Date.UTC(2026, 0, 1, 12, minute)).toISOString(),
    });
  };
  save(0, null, () => seedDocument(doc));
  return { doc, edits, save };
}

test("groups typing by person and pause", () => {
  const { doc, edits, save } = record();
  const date = (text: string) => () => setBlockText(doc, "requirements", text);
  save(1, "Maya", date("Launch date: March 15"));
  save(2, "Maya", date("Launch date: March 16"));
  save(3, "Ankit", date("Launch date: March 17"));
  save(30, "Ankit", date("Launch date: March 18"));

  const history = buildHistory(edits, () => undefined);
  expect(history.map((entry) => [entry.person, entry.changes[0]?.before?.text, entry.changes[0]?.after?.text])).toEqual([
    ["Ankit", "Launch date: March 17", "Launch date: March 18"],
    ["Ankit", "Launch date: March 16", "Launch date: March 17"],
    ["Maya", "Launch date: March 1", "Launch date: March 16"],
    [null, undefined, "Launch date: March 1"],
  ]);
});

test("an accepted suggestion stands alone, with its facts and who approved it", () => {
  const { doc, edits, save } = record();
  const note = (blockId: string, textAtRead: string) => ({ blockId, textAtRead, hash: "" });
  const proposal = {
    id: "p", model: "test-ai", instruction: "Use the date",
    readSet: [note("summary", "Old"), note("requirements", "Launch date: March 1")],
    writeSet: [note("summary", "Old")],
  } as unknown as Proposal;
  save(1, "Ankit", () => setBlockText(doc, "notes", "Done."));
  save(1, "Ankit", () => setBlockText(doc, "summary", "We launch on March 1."), "p");

  expect(buildHistory(edits, () => proposal)[0]).toMatchObject({
    person: "Ankit",
    changes: [{ blockId: "summary", after: { text: "We launch on March 1." } }],
    ai: { model: "test-ai", instruction: "Use the date", facts: ["Launch date: March 1"] },
  });
});
