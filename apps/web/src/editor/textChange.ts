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
