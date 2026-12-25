import { expect, test } from "vitest";
import { findNewIds } from "../src/editor/blockIds.ts";
import { blockType, schema } from "../src/editor/schema.ts";

function newIds(...blocks: [id: string | null, text: string][]) {
  const doc = schema.node(
    "doc",
    null,
    blocks.map(([id, text]) => blockType.create({ id }, text === "" ? [] : schema.text(text))),
  );
  let next = 0;
  const found = findNewIds(doc, () => `new${++next}`);
  const ids: string[] = [];
  doc.forEach((block, position) => ids.push(found.get(position) ?? (block.attrs["id"] as string)));
  return ids;
}

test("leaves unique IDs alone", () => {
  expect(newIds(["a", "one"], ["b", "two"])).toEqual(["a", "b"]);
});

test("splitting keeps the ID on the first half", () => {
  expect(newIds(["a", "one"], ["a", "two"])).toEqual(["a", "new1"]);
});

test("a new line above keeps the ID with the words", () => {
  expect(newIds(["a", ""], ["a", "words"])).toEqual(["new1", "a"]);
});

test("pasted blocks get an ID", () => {
  expect(newIds([null, "pasted"], ["a", "one"])).toEqual(["new1", "a"]);
});
