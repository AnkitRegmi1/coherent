import { expect, test } from "vitest";
import { textDiff } from "../src/proposals/textDiff.ts";

test("marks only the word that changed", () => {
  expect(textDiff("We launch on March 1.", "We launch on April 1.")).toEqual([
    { kind: "same", text: "We launch on " },
    { kind: "removed", text: "March" },
    { kind: "added", text: "April" },
    { kind: "same", text: " 1." },
  ]);
});

test("shows old then new when most of the text is different", () => {
  expect(textDiff("Planned for spring.", "Launch date: March 1")).toEqual([
    { kind: "removed", text: "Planned for spring." },
    { kind: "same", text: "\n" },
    { kind: "added", text: "Launch date: March 1" },
  ]);
});

test("shows only the new text for an empty paragraph", () => {
  expect(textDiff("", "Hello")).toEqual([{ kind: "added", text: "Hello" }]);
});
