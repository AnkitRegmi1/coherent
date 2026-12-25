import type { Node } from "prosemirror-model";
import { Plugin } from "prosemirror-state";
import { ySyncPluginKey } from "y-prosemirror";

/** The new IDs a page needs, by position. Every block must have its own. */
export function findNewIds(doc: Node, createId: () => string): Map<number, string> {
  const newIds = new Map<number, string>();
  const seen = new Map<string, { position: number; empty: boolean }>();
  doc.forEach((block, position) => {
    const id = block.attrs["id"] as string | null;
    const empty = block.content.size === 0;
    const first = id === null ? undefined : seen.get(id);
    if (id === null) {
      newIds.set(position, createId());
    } else if (!first) {
      seen.set(id, { position, empty });
    } else if (first.empty && !empty) {
      // Enter at the start of a paragraph: the ID stays with the words.
      newIds.set(first.position, createId());
      seen.set(id, { position, empty });
    } else {
      newIds.set(position, createId());
    }
  });
  return newIds;
}

/** Gives an ID to blocks made by typing, splitting and pasting. */
export function blockIds(): Plugin {
  return new Plugin({
    appendTransaction: (transactions, _before, state) => {
      const changedHere = transactions.some(
        (transaction) => transaction.docChanged && !transaction.getMeta(ySyncPluginKey),
      );
      if (!changedHere) return null;
      const newIds = findNewIds(state.doc, () => crypto.randomUUID());
      if (newIds.size === 0) return null;
      const { tr } = state;
      for (const [position, id] of newIds) tr.setNodeAttribute(position, "id", id);
      return tr;
    },
  });
}
