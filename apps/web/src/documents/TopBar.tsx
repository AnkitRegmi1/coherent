import type { BlockKind } from "@coherent/core/model";
import type { Person } from "@coherent/protocol";
import type { Status } from "../collaboration/connection.ts";

const STATUS_LABELS: Record<Status, string> = {
  connecting: "Connecting…",
  connected: "Connected",
  disconnected: "Disconnected",
};

const KINDS: { kind: BlockKind; label: string }[] = [
  { kind: "paragraph", label: "Text" },
  { kind: "heading", label: "Heading" },
];

type Props = {
  status: Status;
  myName: string;
  people: Person[];
  kind: BlockKind | undefined;
  onKind: (kind: BlockKind) => void;
};

export function TopBar({ status, myName, people, kind, onKind }: Props) {
  return (
    <div className="flex items-center gap-1 border-b border-line bg-paper px-4 py-2.5 text-sm lg:sticky lg:top-0 lg:z-10">
      {KINDS.map((option) => (
        <button
          key={option.kind}
          disabled={!kind}
          aria-pressed={kind === option.kind}
          // Keeps focus in the editor.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onKind(option.kind)}
          className="rounded-md px-3 py-1.5 hover:bg-ground disabled:opacity-40 aria-pressed:bg-ground aria-pressed:font-semibold"
        >
          {option.label}
        </button>
      ))}
      <p className="ml-auto flex items-center gap-2 text-muted">
        <span aria-hidden className={`size-2 rounded-full ${status === "connected" ? "bg-clear" : "bg-marigold"}`} />
        {STATUS_LABELS[status]}
      </p>
      <ul aria-label="People here" className="ml-3 flex -space-x-1.5">
        <Avatar name={`${myName} (you)`} color="bg-pine" />
        {people.slice(0, 5).map((person) => (
          <Avatar key={person.id} name={person.name} color="bg-person" />
        ))}
        {people.length > 5 && <li className="pl-3 text-muted">+{people.length - 5}</li>}
      </ul>
    </div>
  );
}

function Avatar({ name, color }: { name: string; color: string }) {
  return (
    <li title={name} className={`grid size-8 place-items-center rounded-full border-2 border-paper text-xs font-semibold text-white ${color}`}>
      <span aria-hidden>{[...name][0]?.toUpperCase()}</span>
      <span className="sr-only">{name}</span>
    </li>
  );
}
