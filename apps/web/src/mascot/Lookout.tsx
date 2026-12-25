import type { Status } from "../collaboration/connection.ts";
import { describeConflict } from "../proposals/describeConflict.ts";
import type { SuggestionState } from "../proposals/useSuggestion.ts";
import { Tally, type Mood } from "./Tally.tsx";

type Report = { mood: Mood; title: string; details?: string[] };

function report(status: Status, state: SuggestionState): Report {
  if (status === "offline") {
    return {
      mood: "away",
      title: "You’re offline. Keep writing.",
      details: ["Your changes are kept in this browser and will be saved when you’re back."],
    };
  }
  switch (state.step) {
    case "writing":
      return { mood: "calm", title: "All clear.", details: ["I’ll keep an eye on your facts."] };
    case "choosing":
      return { mood: "ready", title: "What should change?", details: ["Click paragraphs to give the AI facts."] };
    case "thinking":
      return { mood: "thinking", title: "The AI is writing.", details: ["Keep working. I noted what it read."] };
    case "failed":
      return { mood: "calm", title: "The AI couldn’t write a suggestion.", details: ["Your document is unchanged. Try asking again."] };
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

/** Tally, standing on the panel and saying what is going on. */
export function Lookout({ status, state }: { status: Status; state: SuggestionState }) {
  const { mood, title, details = [] } = report(status, state);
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
