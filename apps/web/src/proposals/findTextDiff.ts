import { diffWordsWithSpace } from "diff";

export type DiffPart = { kind: "same" | "added" | "removed"; text: string };

/**
 * Marks what changed, word by word. When most of the text is new, that is
 * hard to read, so it shows all of the old text and then all of the new.
 */
export function findTextDiff(before: string, after: string): DiffPart[] {
  const parts = diffWordsWithSpace(before, after).map(
    (part): DiffPart => ({
      kind: part.added ? "added" : part.removed ? "removed" : "same",
      text: part.value,
    }),
  );
  const letters = (text: string) => text.replace(/\s/g, "").length;
  const kept = parts
    .filter((part) => part.kind === "same")
    .reduce((total, part) => total + letters(part.text), 0);
  if (kept * 2 >= Math.max(letters(before), letters(after))) return parts;

  const whole: DiffPart[] = [
    { kind: "removed", text: before },
    { kind: "same", text: "\n" },
    { kind: "added", text: after },
  ];
  return before === "" ? whole.slice(2) : after === "" ? whole.slice(0, 1) : whole;
}
