import type { BlockKind } from "@coherent/core/model";
import { getContent } from "@coherent/protocol";
import { baseKeymap, toggleMark } from "prosemirror-commands";
import { keymap } from "prosemirror-keymap";
import { EditorState, Selection } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { useEffect, useRef, useState } from "react";
import { redo, undo, yCursorPlugin, ySyncPlugin, yUndoPlugin } from "y-prosemirror";
import type { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";
import { blockIds } from "./blockIds.ts";
import { blockMarks, blockMarksKey, type BlockMarks } from "./blockMarks.ts";
import { blockType, boldMark, schema } from "./schema.ts";

/** Where the cursor is, for the toolbar and the AI panel. */
export type Cursor = { blockId: string; kind: BlockKind; bold: boolean };

export type EditorCommands = {
  setKind: (kind: BlockKind) => void;
  toggleBold: () => void;
};

type Props = {
  doc: Y.Doc;
  awareness: Awareness;
  marks: BlockMarks;
  canEdit?: boolean;
  onCursor: (cursor: Cursor) => void;
  onReady: (commands: EditorCommands) => void;
};

function readCursor({ doc, selection, storedMarks }: EditorState): Cursor {
  const { $from, empty, from, to } = selection;
  return {
    blockId: $from.parent.attrs["id"] as string,
    kind: $from.parent.attrs["kind"] as BlockKind,
    bold: empty
      ? boldMark.isInSet(storedMarks ?? $from.marks()) !== undefined
      : doc.rangeHasMark(from, to, boldMark),
  };
}

function drawCursor(user: { name?: unknown }): HTMLElement {
  const cursor = document.createElement("span");
  cursor.className = "remote-cursor";
  cursor.dataset["name"] = typeof user.name === "string" ? user.name : "Guest";
  return cursor;
}

function setKind(view: EditorView, kind: BlockKind) {
  const { tr, selection, doc } = view.state;
  doc.nodesBetween(selection.from, selection.to, (node, position) => {
    if (node.type === blockType) tr.setNodeAttribute(position, "kind", kind);
  });
  view.dispatch(tr);
  view.focus();
}

/** The page as one flowing text. Mount it only once the document has content. */
export function Editor({ doc, awareness, marks, canEdit = true, onCursor, onReady }: Props) {
  const place = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<EditorView>();

  useEffect(() => {
    const bold = toggleMark(boldMark);
    const created = new EditorView(place.current!, {
      state: EditorState.create({
        schema,
        plugins: [
          ySyncPlugin(getContent(doc)),
          yCursorPlugin(awareness, {
            cursorBuilder: drawCursor,
            selectionBuilder: () => ({ class: "remote-selection" }),
          }),
          yUndoPlugin(),
          blockIds(),
          blockMarks(),
          keymap({ "Mod-z": undo, "Mod-y": redo, "Mod-Shift-z": redo, "Mod-b": bold }),
          keymap(baseKeymap),
        ],
      }),
      editable: () => canEdit,
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Page",
        "aria-readonly": String(!canEdit),
      },
      // The sync plugin can dispatch while the view is still being created,
      // and shortly after it is destroyed.
      dispatchTransaction(this: EditorView, transaction) {
        if (this.isDestroyed) return;
        this.updateState(this.state.apply(transaction));
        if (this.hasFocus()) onCursor(readCursor(this.state));
      },
      handleDOMEvents: {
        focus: (focused) => onCursor(readCursor(focused.state)),
      },
    });
    setView(created);
    onReady({
      setKind: (kind) => setKind(created, kind),
      toggleBold: () => {
        bold(created.state, created.dispatch);
        created.focus();
      },
    });
    return () => created.destroy();
  }, [doc, awareness, canEdit, onCursor, onReady]);

  useEffect(() => {
    if (!view || view.isDestroyed) return;
    view.dispatch(view.state.tr.setMeta(blockMarksKey, marks));
  }, [view, marks]);

  // Clicking the empty space under the text continues at the end.
  function focusEnd() {
    if (!view) return;
    view.dispatch(view.state.tr.setSelection(Selection.atEnd(view.state.doc)));
    view.focus();
  }

  return (
    <>
      <div ref={place} />
      {canEdit && <div aria-hidden className="min-h-32 cursor-text" onClick={focusEnd} />}
    </>
  );
}
