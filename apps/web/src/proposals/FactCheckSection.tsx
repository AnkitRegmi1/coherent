import type { FactProblem } from "@coherent/protocol";
import { blockName } from "../blockName.ts";
import { SECONDARY } from "../buttonStyles.ts";
import type { FactCheck } from "./useFactCheck.ts";
import type { Suggestion } from "./useSuggestion.ts";

type Props = { factCheck: FactCheck; ready: boolean; suggestion: Suggestion };

export function FactCheckSection({ factCheck: { state, check }, ready, suggestion }: Props) {
  const checking = state.step === "checking";

  // The person decides which side is right. The AI only writes the fix.
  function fix({ explanation, blocks }: FactProblem, targetBlockId: string) {
    void suggestion.ask({
      instruction: `This page disagrees with itself: ${explanation.slice(0, 600)} Change only this paragraph so that it agrees with the facts.`,
      targetBlockId,
      sourceBlockIds: blocks.map((block) => block.blockId).filter((id) => id !== targetBlockId),
    });
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      <button disabled={!ready || checking} onClick={() => {
          suggestion.reset();
          void check();
        }} className={`w-full ${SECONDARY}`}>
        {checking ? "Reading the page…" : "Check my facts"}
      </button>
      <p className="mt-2 text-muted">Finds places where the page disagrees with itself.</p>
      {state.step === "done" && (
        <ul aria-label="Problems" className="divide-y divide-line">
          {state.problems.map((problem) => (
            <li key={problem.explanation} className="py-3">
              <p className="font-semibold wrap-anywhere">{problem.explanation}</p>
              <ul className="mt-2 space-y-3">
                {problem.blocks.map(({ blockId, text }) => (
                  <li key={blockId} className="wrap-anywhere">
                    “{text}”
                    <button
                      disabled={!ready}
                      aria-label={`Fix this one: ${blockName(text)}`}
                      onClick={() => fix(problem, blockId)}
                      className="ml-2 font-semibold text-pine underline underline-offset-2 disabled:opacity-40"
                    >
                      Fix this one
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
