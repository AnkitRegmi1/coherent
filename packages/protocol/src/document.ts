import type { BlockKind, BlockSnapshot } from "@coherent/core/model";
import * as Y from "yjs";
import { findTextChange } from "./textChange.ts";

/** The page: one element per block, each with an `id` and a `kind`. */
export function getContent(doc: Y.Doc): Y.XmlFragment {
  return doc.getXmlFragment("content");
}

function getElements(doc: Y.Doc): Y.XmlElement[] {
  return getContent(doc)
    .toArray()
    .filter((node) => node instanceof Y.XmlElement);
}

function findBlock(doc: Y.Doc, id: string): Y.XmlElement {
  const block = getElements(doc).find((element) => element.getAttribute("id") === id);
  if (!block) throw new Error(`There is no block "${id}"`);
  return block;
}

/** The words without their formatting. */
function readText(block: Y.XmlElement): string {
  return block
    .toArray()
    .flatMap((child) => (child instanceof Y.XmlText ? child.toDelta() : []))
    .map((part: { insert?: unknown }) => (typeof part.insert === "string" ? part.insert : ""))
    .join("");
}

export function readBlocks(doc: Y.Doc): BlockSnapshot[] {
  return getElements(doc).flatMap((block) => {
    const id = block.getAttribute("id");
    if (!id) return [];
    const kind = block.getAttribute("kind") === "heading" ? "heading" : "paragraph";
    return [{ id, kind, text: readText(block) }];
  });
}

export function addBlock(doc: Y.Doc, { id, kind, text }: BlockSnapshot): void {
  const block = new Y.XmlElement("block");
  block.setAttribute("id", id);
  block.setAttribute("kind", kind);
  if (text !== "") block.insert(0, [new Y.XmlText(text)]);
  getContent(doc).push([block]);
}

export function setBlockKind(doc: Y.Doc, id: string, kind: BlockKind): void {
  findBlock(doc, id).setAttribute("kind", kind);
}

/** Replaces only the differing range, so formatting and concurrent edits survive. */
export function setBlockText(doc: Y.Doc, id: string, newText: string): void {
  const block = findBlock(doc, id);
  doc.transact(() => {
    const [text, ...others] = block.toArray();
    if (text instanceof Y.XmlText && others.length === 0) {
      const change = findTextChange(readText(block), newText);
      text.delete(change.index, change.deleteCount);
      text.insert(change.index, change.insert);
      return;
    }
    block.delete(0, block.length);
    block.insert(0, [new Y.XmlText(newText)]);
  });
}

/**
 * Server only. Moves documents saved in the first format, a map of texts plus
 * a list of IDs, into the page structure. Returns whether it changed anything.
 */
export function upgradeDocument(doc: Y.Doc): boolean {
  const order = doc.getArray<string>("blockOrder");
  if (order.length === 0) return false;
  const blocks = doc.getMap<Y.Map<unknown>>("blocks");
  doc.transact(() => {
    for (const id of order.toArray()) {
      const block = blocks.get(id);
      if (!block) continue;
      const kind = block.get("kind") === "heading" ? "heading" : "paragraph";
      addBlock(doc, { id, kind, text: String(block.get("text") ?? "") });
    }
    order.delete(0, order.length);
    blocks.clear();
  });
  return true;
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
