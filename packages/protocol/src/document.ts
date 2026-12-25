import type { BlockKind, BlockSnapshot } from "@coherent/core/model";
import * as Y from "yjs";
import { findTextChange } from "./textChange.ts";

/** Block IDs in page order. */
export function getBlockOrder(doc: Y.Doc): Y.Array<string> {
  return doc.getArray<string>("blockOrder");
}

/** Blocks by ID. Each holds a kind and a Y.Text. */
export function getBlocks(doc: Y.Doc): Y.Map<Y.Map<unknown>> {
  return doc.getMap<Y.Map<unknown>>("blocks");
}

export function readBlocks(doc: Y.Doc): BlockSnapshot[] {
  return getBlockOrder(doc)
    .toArray()
    .flatMap((id) => {
      const block = getBlocks(doc).get(id);
      const text = block?.get("text");
      if (!block || !(text instanceof Y.Text)) return [];
      const kind = block.get("kind") === "heading" ? "heading" : "paragraph";
      return [{ id, kind, text: text.toString() }];
    });
}

export function addBlock(doc: Y.Doc, { id, kind, text }: BlockSnapshot): void {
  doc.transact(() => {
    const block = new Y.Map<unknown>();
    block.set("kind", kind);
    block.set("text", new Y.Text(text));
    getBlocks(doc).set(id, block);
    getBlockOrder(doc).push([id]);
  });
}

export function setBlockKind(doc: Y.Doc, id: string, kind: BlockKind): void {
  getBlocks(doc).get(id)?.set("kind", kind);
}

/** Replaces only the differing range, so concurrent edits survive. */
export function changeText(text: Y.Text, newText: string): void {
  const change = findTextChange(text.toString(), newText);
  const edit = () => {
    text.delete(change.index, change.deleteCount);
    text.insert(change.index, change.insert);
  };
  if (text.doc) text.doc.transact(edit);
  else edit();
}

/** Server only: seeding on each client would duplicate the content. */
export function seedDocument(doc: Y.Doc): void {
  const seed: BlockSnapshot[] = [
    { id: "requirements", kind: "paragraph", text: "Launch date: March 1" },
    {
      id: "summary",
      kind: "paragraph",
      text: "The product launch is planned for spring.",
    },
    { id: "notes", kind: "paragraph", text: "Release notes are in progress." },
  ];
  doc.transact(() => {
    for (const block of seed) addBlock(doc, block);
  });
}
