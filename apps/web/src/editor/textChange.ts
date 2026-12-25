export type TextChange = {
  index: number;
  deleteCount: number;
  insert: string;
};

const isHighSurrogate = (code: number) => code >= 0xd800 && code <= 0xdbff;
const isLowSurrogate = (code: number) => code >= 0xdc00 && code <= 0xdfff;

/** Finds the smallest range that differs. */
export function findTextChange(before: string, after: string): TextChange {
  const shortest = Math.min(before.length, after.length);

  let start = 0;
  while (start < shortest && before[start] === after[start]) start++;
  // Never split a surrogate pair.
  if (start > 0 && isHighSurrogate(before.charCodeAt(start - 1))) start--;

  let end = 0;
  while (
    end < shortest - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }
  if (end > 0 && isLowSurrogate(before.charCodeAt(before.length - end))) end--;

  return {
    index: start,
    deleteCount: before.length - end - start,
    insert: after.slice(start, after.length - end),
  };
}

type DeltaPart = {
  retain?: number | undefined;
  insert?: unknown;
  delete?: number | undefined;
};

/** Adjusts a cursor offset for a remote edit. */
export function moveCursor(cursor: number, delta: readonly DeltaPart[]): number {
  let index = 0;
  let moved = cursor;
  for (const part of delta) {
    if (part.retain) {
      index += part.retain;
    } else if (typeof part.insert === "string") {
      if (index < moved) moved += part.insert.length;
      index += part.insert.length;
    } else if (part.delete) {
      if (index < moved) moved -= Math.min(part.delete, moved - index);
    }
  }
  return moved;
}
