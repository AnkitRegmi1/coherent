import type { BlockChange, HistoryEntry } from "@coherent/protocol";
import { useEffect, useState } from "react";
import { SECONDARY } from "../buttonStyles.ts";
import { TextDiff } from "../proposals/TextDiff.tsx";

type Props = {
  documentId: string;
  /** Reloads when this becomes true again. */
  saved: boolean;
  onClose: () => void;
};

export function HistoryPanel({ documentId, saved, onClose }: Props) {
  const [entries, setEntries] = useState<HistoryEntry[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const request = new AbortController();
    async function load() {
      const response = await fetch(`/api/documents/${documentId}/history`, { signal: request.signal });
      if (!response.ok) throw new Error(`The server answered ${response.status}`);
      setEntries((await response.json()) as HistoryEntry[]);
      setFailed(false);
    }
    load().catch((error: unknown) => {
      if (request.signal.aborted) return;
      console.error(error);
      setFailed(true);
    });
    return () => request.abort();
  }, [documentId, saved]);

  return (
    <section aria-label="History" className="rounded-2xl bg-paper p-5 text-sm shadow-sm shadow-pine/10">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">History</h2>
        <button onClick={onClose} className={SECONDARY}>Close</button>
      </div>
      {failed && <p className="mt-3">The history could not be loaded.</p>}
      {!entries && !failed && <p className="mt-3 text-muted">{saved ? "Loading…" : "History needs a connection."}</p>}
      {entries?.length === 0 && <p className="mt-3 text-muted">Nothing has been written yet.</p>}
      <ol className="mt-2 divide-y divide-line">
        {entries?.map((entry) => (
          <li key={entry.id} className="py-3">
            <Entry entry={entry} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Entry({ entry: { at, person, changes, ai } }: { entry: HistoryEntry }) {
  const name = person ?? "Someone";
  return (
    <>
      <p className="font-semibold">{ai ? "AI suggestion accepted" : `${name} edited`}</p>
      <p className="text-muted">
        {ai && `Approved by ${name}, `}
        <time dateTime={at}>
          {new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
        </time>
      </p>
      <ul className="mt-1.5 space-y-1.5">
        {changes.map((change) => (
          <li key={change.blockId} className="whitespace-pre-wrap wrap-anywhere">
            <Change change={change} />
          </li>
        ))}
      </ul>
      {ai && (
        <p className="mt-1.5 text-muted wrap-anywhere">
          Asked: “{ai.instruction}”
          {ai.facts.length > 0 && <><br />Based on: {ai.facts.map((fact) => `“${fact}”`).join(", ")}</>}
          <br />Written by {ai.model}
        </p>
      )}
    </>
  );
}

function Change({ change: { before, after } }: { change: BlockChange }) {
  if (before && after && before.text === after.text) {
    return <>“{after.text}” became {after.kind === "heading" ? "a heading" : "normal text"}</>;
  }
  return <TextDiff before={before?.text ?? ""} after={after?.text ?? ""} />;
}
