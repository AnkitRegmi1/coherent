import { expect, test } from "vitest";
import { threadMarks } from "../src/proposals/threadMarks.ts";

const ids = ["date", "summary", "notes"];

test("nothing is marked while writing", () => {
  expect(threadMarks({ step: "writing" }, ids).size).toBe(0);
});

test("shows what the AI will read while choosing", () => {
  const marks = threadMarks({ step: "choosing", targetId: "summary", sourceIds: ["date"] }, ids);
  expect(Object.fromEntries(marks)).toEqual({ date: "read", summary: "target", notes: "unused" });
});

test("marks the block that changed when a suggestion is blocked", () => {
  const note = (blockId: string) => ({ blockId, hash: "h", textAtRead: "old" });
  const marks = threadMarks(
    {
      step: "checked",
      request: { instruction: "x", targetBlockId: "summary", sourceBlockIds: ["date"] },
      proposal: {
        id: "p", documentId: "d", status: "open", instruction: "x", model: "m", createdAt: "",
        readSet: [note("summary"), note("date")], writeSet: [note("summary")], operations: [],
      },
      decision: {
        safe: false,
        conflicts: [{ code: "DEPENDENCY_CHANGED", blockId: "date", previousText: "old", currentText: "new" }],
      },
    },
    ids,
  );
  expect(Object.fromEntries(marks)).toEqual({ date: "changed", summary: "target" });
});
