import type { Proposal } from "@coherent/protocol";
import { PRIMARY, SECONDARY } from "../buttonStyles.ts";
import { TextDiff } from "./TextDiff.tsx";
import type { Suggestion } from "./useSuggestion.ts";

type Props = {
  proposal: Proposal;
  blocked: boolean;
  ready: boolean;
  suggestion: Suggestion;
};

export function InlineSuggestion({ proposal, blocked, ready, suggestion }: Props) {
  const before = proposal.writeSet[0]?.textAtRead ?? "";
  const after = proposal.operations[0]?.newText ?? "";

  return (
    <section
      aria-label="Suggestion"
      className={`relative mt-1 mb-4 ml-7 font-sans rounded-2xl border bg-paper px-5 py-4 shadow-lg shadow-pine/10 ${blocked ? "border-marigold" : "border-line"}`}
    >
      <p className="mb-4 text-[17px] leading-relaxed whitespace-pre-wrap wrap-anywhere">
        <TextDiff before={before} after={after} />
      </p>
      <div className="flex flex-wrap gap-2">
        {blocked ? (
          <button disabled={!ready} onClick={() => void suggestion.tryAgain(proposal)} className={PRIMARY}>
            Try again with the new facts
          </button>
        ) : (
          <button disabled={!ready} onClick={() => void suggestion.accept(proposal)} className={PRIMARY}>
            Accept
          </button>
        )}
        <button disabled={!ready} onClick={() => void suggestion.reject(proposal)} className={SECONDARY}>
          Reject
        </button>
        <button
          onClick={() => suggestion.changeRequest(proposal)}
          className={SECONDARY}
        >
          Change the request
        </button>
      </div>
    </section>
  );
}
