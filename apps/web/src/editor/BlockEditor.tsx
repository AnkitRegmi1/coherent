import { useEffect, useRef } from "react";
import type * as Y from "yjs";
import { findTextChange, moveCursor } from "./textChange.ts";

type Props = {
  label: string;
  text: Y.Text;
  isHeading: boolean;
  onFocus: () => void;
};

/**
 * One editable block. Known limit: an edit arriving from someone else can
 * interrupt typing that uses an input method editor (such as Japanese).
 */
export function BlockEditor({ label, text, isHeading, onFocus }: Props) {
  const input = useRef<HTMLTextAreaElement>(null);

  // Show edits made by other people, keeping the cursor in place.
  useEffect(() => {
    const showRemoteEdit = (event: Y.YTextEvent) => {
      const element = input.current;
      if (!element || event.transaction.local) return;
      const start = moveCursor(element.selectionStart, event.delta);
      const end = moveCursor(element.selectionEnd, event.delta);
      element.value = text.toString();
      element.setSelectionRange(start, end);
    };
    if (input.current) input.current.value = text.toString();
    text.observe(showRemoteEdit);
    return () => text.unobserve(showRemoteEdit);
  }, [text]);

  // Put what this person typed into the document.
  function saveTyping(typed: string) {
    const change = findTextChange(text.toString(), typed);
    text.doc?.transact(() => {
      text.delete(change.index, change.deleteCount);
      text.insert(change.index, change.insert);
    });
  }

  return (
    <textarea
      ref={input}
      aria-label={label}
      defaultValue={text.toString()}
      onChange={(event) => saveTyping(event.target.value)}
      onFocus={onFocus}
      rows={1}
      placeholder="Write something…"
      className={`field-sizing-content block w-full resize-none rounded-lg px-3 py-2 leading-relaxed outline-none hover:bg-ground/50 focus:bg-ground/70 ${
        isHeading ? "font-display text-2xl font-semibold" : "text-[17px]"
      }`}
    />
  );
}
