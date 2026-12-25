import { Plugin, PluginKey } from "prosemirror-state";
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view";
import type { Mark } from "../proposals/threadMarks.ts";

/** What to draw around the blocks. None of it is part of the document. */
export type BlockMarks = {
  marks: ReadonlyMap<string, { mark: Mark; label?: string | undefined }>;
  /** Set while the person clicks blocks to choose what the AI reads. */
  onToggle?: ((id: string) => void) | undefined;
  /** An element to show under a block. */
  below?: { id: string; element: HTMLElement } | undefined;
};

export const blockMarksKey = new PluginKey<BlockMarks>("blockMarks");

function toggleButton(view: EditorView, id: string, words: string, chosen: boolean) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "fact-toggle";
  button.setAttribute("aria-pressed", String(chosen));
  button.setAttribute("aria-label", `Let the AI read: ${words || "Empty paragraph"}`);
  // The editor reuses this button, so look up the current handler on each click.
  button.addEventListener("click", () => blockMarksKey.getState(view.state)?.onToggle?.(id));
  return button;
}

export function blockMarks(): Plugin<BlockMarks> {
  return new Plugin<BlockMarks>({
    key: blockMarksKey,
    state: {
      init: () => ({ marks: new Map() }),
      apply: (transaction, current) =>
        (transaction.getMeta(blockMarksKey) as BlockMarks | undefined) ?? current,
    },
    props: {
      decorations: (state) => {
        const { marks, onToggle, below } = blockMarksKey.getState(state)!;
        const ids: string[] = [];
        state.doc.forEach((block) => ids.push(block.attrs["id"] as string));
        const joined = ids.map((id) => (marks.get(id)?.mark ?? "unused") !== "unused");
        const lineStart = joined.indexOf(true);
        const lineEnd = joined.lastIndexOf(true);

        const decorations: Decoration[] = [];
        state.doc.forEach((block, position, index) => {
          const id = ids[index]!;
          const end = position + block.nodeSize;
          const shown = marks.get(id);
          if (shown) {
            decorations.push(
              Decoration.node(position, end, {
                "data-mark": shown.mark,
                ...(shown.label && { "data-label": shown.label }),
              }),
            );
          }
          if (index >= lineStart && index < lineEnd) {
            decorations.push(Decoration.node(position, end, { class: "thread" }));
          }
          if (onToggle && shown?.mark !== "target") {
            const chosen = shown?.mark === "read";
            decorations.push(
              Decoration.widget(
                position + 1,
                (view) => toggleButton(view, id, block.textContent, chosen),
                { side: -1, key: `toggle-${id}-${chosen}`, stopEvent: () => true, ignoreSelection: true },
              ),
            );
          }
          if (below?.id === id) {
            decorations.push(
              Decoration.widget(end, below.element, {
                side: -1,
                key: "below",
                stopEvent: () => true,
                ignoreSelection: true,
              }),
            );
          }
        });
        return DecorationSet.create(state.doc, decorations);
      },
    },
  });
}
