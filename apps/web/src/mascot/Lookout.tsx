import type { Status } from "../collaboration/connection.ts";
import { describeConflict } from "../proposals/describeConflict.ts";
import type { FactCheckState } from "../proposals/useFactCheck.ts";
import type { SuggestionState } from "../proposals/useSuggestion.ts";
import { Tally, type Mood } from "./Tally.tsx";

type Report = { mood: Mood; title: string; details?: string[] };

function reportFacts(factCheck: FactCheckState): Report {
  switch (factCheck.step) {
    case "idle":
      return { mood: "calm", title: "All clear.", details: ["I’ll keep an eye on your facts."] };
    case "checking":
      return { mood: "thinking", title: "I’m reading the page.", details: ["Looking for places that disagree."] };
    case "failed":
      return { mood: "calm", title: "I couldn’t check the page.", details: [factCheck.problem] };
    case "done": {
      const count = factCheck.problems.length;
      if (count === 0) return { mood: "calm", title: "Everything agrees.", details: ["I found nothing that disagrees."] };
      return {
        mood: "alarm",
        title: count === 1 ? "I found 1 place that disagrees." : `I found ${count} places that disagree.`,
        details: ["Choose which paragraph to fix."],
      };
    }
  }
}

function report(status: Status, state: SuggestionState, factCheck: FactCheckState): Report {
  if (status === "offline") {
    return {
      mood: "away",
      title: "You’re offline. Keep writing.",
      details: ["Your changes are kept in this browser and will be saved when you’re back."],
    };
  }
  switch (state.step) {
    case "writing":
      return reportFacts(factCheck);
    case "choosing":
      return { mood: "ready", title: "What should change?", details: ["Click paragraphs to give the AI facts."] };
    case "thinking":
      return { mood: "thinking", title: "The AI is writing.", details: ["Keep working. I noted what it read."] };
    case "failed":
      return { mood: "calm", title: "The AI couldn’t write a suggestion.", details: [state.problem, "Your document is unchanged."] };
    case "ready": {
      if (state.problem) {
        return { mood: "ready", title: state.problem, details: ["Your document is unchanged. Please try again."] };
      }
      const count = state.proposal.readSet.length;
      return {
        mood: "ready",
        title: "A suggestion is ready.",
        details: [`I noted the ${count === 1 ? "paragraph" : `${count} paragraphs`} the AI read.`],
      };
    }
    case "blocked":
      return {
        mood: "alarm",
        title: "Hold on, this is out of date.",
        details: state.conflicts.map(describeConflict),
      };
    case "accepted":
      return { mood: "calm", title: "Done. It’s in your document.", details: ["The facts it used hadn’t changed."] };
  }
}

type Props = { status: Status; state: SuggestionState; factCheck: FactCheckState };

export function Lookout({ status, state, factCheck }: Props) {
  const { mood, title, details = [] } = report(status, state, factCheck);
  return (
    <div className="flex items-end gap-1 pr-2 pt-5">
      <Tally mood={mood} />
      <div
        role="status"
        aria-label="Tally says"
        className={`mb-8 min-w-0 flex-1 rounded-2xl rounded-bl-none px-4 py-3 text-sm text-ink ${mood === "alarm" ? "bg-marigold" : "bg-paper"}`}
      >
        <p className="font-semibold">{title}</p>
        {details.map((detail) => (
          <p key={detail} className="mt-0.5 wrap-anywhere">{detail}</p>
        ))}
      </div>
    </div>
  );
}
