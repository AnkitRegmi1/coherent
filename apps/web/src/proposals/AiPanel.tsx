import type { BlockFingerprint, BlockSnapshot } from "@coherent/core/model";
import type { Reason } from "@coherent/protocol";
import { useState, type FormEvent } from "react";
import { blockName } from "../blockName.ts";
import { PRIMARY, SECONDARY } from "../buttonStyles.ts";
import { FactCheckSection } from "./FactCheckSection.tsx";
import type { FactCheck } from "./useFactCheck.ts";
import type { Suggestion } from "./useSuggestion.ts";

const READY_MADE = [
  "Use the latest facts",
  "Make it shorter",
  "Make it clearer",
  "Fix spelling",
  "More friendly",
  "More formal",
];

type Props = {
  blocks: BlockSnapshot[];
  selected: BlockSnapshot | undefined;
  /** Online, with every edit saved. */
  ready: boolean;
  suggestion: Suggestion;
  factCheck: FactCheck;
};

export function AiPanel({ blocks, selected, ready, suggestion, factCheck }: Props) {
  const { state } = suggestion;
  // Held here so they survive "Change the request".
  const [readyMade, setReadyMade] = useState(READY_MADE[0]!);
  const [ownWords, setOwnWords] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (state.step !== "choosing") return;
    void suggestion.ask({
      instruction: ownWords.trim() || readyMade,
      targetBlockId: state.targetId,
      sourceBlockIds: state.sourceIds,
      ...(state.replaces && { replaces: state.replaces }),
    });
  }

  function startChoosing(target: BlockSnapshot) {
    const first = blocks.find((block) => block.id !== target.id);
    suggestion.choose(target.id, first ? [first.id] : []);
  }

  return (
    <div className="rounded-2xl bg-paper p-5 shadow-sm shadow-pine/10 text-sm">
      {(state.step === "writing" || state.step === "accepted") && (
        <>
          <h2 className="font-display text-xl font-semibold">What do you need?</h2>
          {selected ? (
            <>
              <p className="mt-2 text-muted wrap-anywhere">“{blockName(selected.text)}”</p>
              <button disabled={!ready} onClick={() => startChoosing(selected)} className={`mt-4 w-full ${PRIMARY}`}>
                Rewrite this paragraph
              </button>
            </>
          ) : (
            <p className="mt-2 text-muted">Click a paragraph to rewrite it with AI.</p>
          )}
          <FactCheckSection factCheck={factCheck} ready={ready} suggestion={suggestion} />
        </>
      )}

      {state.step === "choosing" && (
        <form onSubmit={submit}>
          <h2 className="font-display text-xl font-semibold">Rewrite this paragraph</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {READY_MADE.map((request) => (
              <button
                key={request}
                type="button"
                aria-pressed={ownWords.trim() === "" && request === readyMade}
                onClick={() => {
                  setReadyMade(request);
                  setOwnWords("");
                }}
                className="rounded-lg border border-line px-3 py-1.5 hover:border-pine aria-pressed:border-pine aria-pressed:bg-pine aria-pressed:text-white"
              >
                {request}
              </button>
            ))}
          </div>
          <textarea
            aria-label="Your own request"
            placeholder="Or say it your own way"
            value={ownWords}
            onChange={(event) => setOwnWords(event.target.value)}
            maxLength={1000}
            rows={2}
            className="mt-3 block w-full resize-none rounded-lg border border-line px-3 py-2"
          />
          <h3 className="mt-4 font-semibold">Facts it will use</h3>
          <p className="mt-1 text-muted">
            {state.sourceIds.length === 0
              ? "None chosen. It will only read this paragraph."
              : `${state.sourceIds.length} paragraph${state.sourceIds.length === 1 ? "" : "s"} chosen on the page.`}
          </p>
          <div className="mt-4 flex gap-2">
            <button disabled={!ready} className={PRIMARY}>Ask AI</button>
            <button type="button" onClick={suggestion.reset} className={SECONDARY}>Cancel</button>
          </div>
        </form>
      )}

      {state.step === "thinking" && (
        <>
          <h2 className="font-display text-xl font-semibold">Writing…</h2>
          <p className="mt-2 text-muted">You asked: “{state.request.instruction}”</p>
        </>
      )}

      {state.step === "failed" && (
        <>
          <h2 className="font-display text-xl font-semibold">That didn’t work</h2>
          <div className="mt-4 flex gap-2">
            <button disabled={!ready} onClick={() => void suggestion.ask(state.request)} className={PRIMARY}>
              Try again
            </button>
            <button onClick={suggestion.reset} className={SECONDARY}>Cancel</button>
          </div>
        </>
      )}

      {(state.step === "ready" || state.step === "blocked") && (
        <>
          <h2 className="font-display text-xl font-semibold">What the AI read</h2>
          <ul className="mt-2 divide-y divide-line">
            {state.proposal.readSet.map((note) => (
              <li key={note.blockId} className="py-2.5 whitespace-pre-wrap wrap-anywhere">
                {note.textAtRead || "Empty paragraph"}
              </li>
            ))}
          </ul>
          {state.proposal.reasons && state.proposal.reasons.length > 0 && (
            <Reasons reasons={state.proposal.reasons} facts={state.proposal.readSet} />
          )}
          <p className="mt-2 text-muted">If any of this changes, the suggestion can’t be accepted.</p>
        </>
      )}
    </div>
  );
}

type ReasonsProps = { reasons: readonly Reason[]; facts: readonly BlockFingerprint[] };

function Reasons({ reasons, facts }: ReasonsProps) {
  return (
    <>
      <h3 className="mt-3 font-semibold">Why it says this</h3>
      <ul className="mt-1.5 space-y-2">
        {reasons.map(({ phrase, blockId }, index) => (
          <li key={index} className="wrap-anywhere">
            “{phrase}”
            <br />
            <span className="text-muted">
              from “{blockName(facts.find((fact) => fact.blockId === blockId)?.textAtRead ?? "")}”
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
