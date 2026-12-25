import { findTextDiff } from "./findTextDiff.ts";

/** The old and new text together, with the differences marked. */
export function TextDiff({ before, after }: { before: string; after: string }) {
  return findTextDiff(before, after).map(({ kind, text }, index) => {
    switch (kind) {
      case "added":
        return <ins key={index} className="rounded-sm bg-clear-soft text-[#155c3f] no-underline">{text}</ins>;
      case "removed":
        return <del key={index} className="rounded-sm bg-removed-soft text-removed">{text}</del>;
      case "same":
        return <span key={index}>{text}</span>;
    }
  });
}
