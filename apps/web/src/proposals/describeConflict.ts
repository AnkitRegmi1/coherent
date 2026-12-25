import type { MergeConflict } from "@coherent/protocol";

export function describeConflict(conflict: MergeConflict): string {
  switch (conflict.code) {
    case "DEPENDENCY_CHANGED":
    case "TARGET_CHANGED":
      return `“${conflict.previousText}” now says “${conflict.currentText}”.`;
    case "DEPENDENCY_DELETED":
    case "TARGET_DELETED":
      return `“${conflict.previousText}” was deleted.`;
    case "NOT_OPEN":
      return `This suggestion is already ${conflict.status}.`;
    case "WRONG_DOCUMENT":
      return "This suggestion belongs to a different document.";
    case "INVALID_OPERATION":
      return conflict.message;
  }
}
