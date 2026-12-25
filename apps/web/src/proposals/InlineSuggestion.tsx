import { PRIMARY, SECONDARY } from "../buttonStyles.ts";
import { textDiff } from "./textDiff.ts";
import type { Suggestion, SuggestionState } from "./useSuggestion.ts";

type Props = {
  state: Extract<SuggestionState, { step: "ready" | "checked" }>;
  connected: boolean;
  suggestion: Suggestion;
};

export function InlineSuggestion({ state, connected, suggestion }: Props) {
  const { request, proposal } = state;
  const blocked = state.step === "checked" && !state.decision.safe;
  const before = proposal.writeSet[0]?.textAtRead ?? "";
  const after = proposal.operations[0]?.newText ?? "";

  return (
    <section
      aria-label="Suggestion"
      className={`relative mt-1 mb-3 rounded-2xl border bg-paper px-5 py-4 shadow-lg shadow-pine/10 ${blocked ? "border-marigold" : "border-line"}`}
    >
      <p className="mb-4 text-[17px] leading-relaxed whitespace-pre-wrap wrap-anywhere">
        {textDiff(before, after).map(({ kind, text }, index) => {
          switch (kind) {
            case "added":
              return <ins key={index} className="rounded-sm bg-clear-soft text-[#155c3f] no-underline">{text}</ins>;
            case "removed":
              return <del key={index} className="rounded-sm bg-removed-soft text-removed">{text}</del>;
            case "same":
              return <span key={index}>{text}</span>;
          }
        })}
      </p>
      <div className="flex flex-wrap gap-2">
        {blocked ? (
          <button disabled={!connected} onClick={() => void suggestion.ask(request)} className={PRIMARY}>
            Try again with the new facts
          </button>
        ) : (
          <button disabled={!connected} onClick={() => void suggestion.accept(request, proposal)} className={PRIMARY}>
            Accept
          </button>
        )}
        <button disabled={!connected} onClick={() => void suggestion.reject(request, proposal)} className={SECONDARY}>
          Reject
        </button>
        <button
          onClick={() => suggestion.choose(request.targetBlockId, request.sourceBlockIds)}
          className={SECONDARY}
        >
          Change the request
        </button>
      </div>
    </section>
  );
}
