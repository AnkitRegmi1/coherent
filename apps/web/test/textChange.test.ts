import { findTextChange } from "@coherent/protocol";
import { expect, test } from "vitest";

function apply(before: string, after: string) {
  const { index, deleteCount, insert } = findTextChange(before, after);
  return before.slice(0, index) + insert + before.slice(index + deleteCount);
}

test("finds only the letters that changed", () => {
  expect(findTextChange("March 1", "March 15")).toEqual({
    index: 7,
    deleteCount: 0,
    insert: "5",
  });
});

test.each([
  ["", "a"],
  ["a", ""],
  ["same", "same"],
  ["aaa", "aa"],
  ["one two", "one new two"],
])("turns %j into %j", (before, after) => {
  expect(apply(before, after)).toBe(after);
});

test("never splits an emoji", () => {
  expect(findTextChange("a😀b", "a😁b")).toEqual({
    index: 1,
    deleteCount: 2,
    insert: "😁",
  });
  expect(findTextChange("\u{1F600}", "\u{1FA00}").insert).toBe("\u{1FA00}");
});
