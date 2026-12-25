import type { BlockKind } from "@coherent/core/model";
import type { ReactNode } from "react";
import type { Status } from "../collaboration/connection.ts";
import type { Person } from "../collaboration/usePeople.ts";
import type { Cursor, EditorCommands } from "../editor/Editor.tsx";

const STATUS_LABELS: Record<Status, string> = {
  connecting: "Connecting…",
  offline: "Offline",
  saving: "Saving…",
  saved: "All changes saved",
  "no-access": "No access",
};

const KINDS: { kind: BlockKind; label: string }[] = [
  { kind: "paragraph", label: "Text" },
  { kind: "heading", label: "Heading" },
];

type Props = {
  status: Status;
  myName: string;
  people: Person[];
  cursor: Cursor | undefined;
  commands: EditorCommands | undefined;
  canEdit?: boolean;
  children?: ReactNode;
};

export function TopBar({ status, myName, people, cursor, commands, canEdit = true, children }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2 bg-paper px-5 py-3 text-sm lg:sticky lg:top-0 lg:z-10">
      {canEdit && (
        <>
          <div role="group" aria-label="Paragraph style" className="flex rounded-lg bg-ground p-0.5">
            {KINDS.map(({ kind, label }) => (
              <Tool key={kind} disabled={!cursor} pressed={cursor?.kind === kind} onClick={() => commands?.setKind(kind)}>
                {label}
              </Tool>
            ))}
          </div>
          <div className="rounded-lg bg-ground p-0.5">
            <Tool disabled={!cursor} pressed={cursor?.bold ?? false} onClick={() => commands?.toggleBold()}>
              <strong>Bold</strong>
            </Tool>
          </div>
        </>
      )}
      <p className="ml-auto flex items-center gap-2 pr-1 text-muted">
        <span aria-hidden className={`size-2 rounded-full ${status === "offline" ? "bg-marigold" : "bg-clear"}`} />
        {!canEdit && status === "saved" ? "View only" : STATUS_LABELS[status]}
      </p>
      <ul aria-label="People here" className="flex -space-x-1.5 sm:ml-3">
        <Avatar name={`${myName} (you)`} color="bg-pine" />
        {people.slice(0, 5).map((person) => (
          <Avatar key={person.id} name={person.name} color="bg-person" />
        ))}
        {people.length > 5 && <li className="pl-3 text-muted">+{people.length - 5}</li>}
      </ul>
      {children}
    </div>
  );
}

type ToolProps = {
  disabled: boolean;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
};

function Tool({ disabled, pressed, onClick, children }: ToolProps) {
  return (
    <button
      disabled={disabled}
      aria-pressed={pressed}
      // Keeps focus in the editor.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="rounded-md px-3 py-1 text-muted transition-colors enabled:hover:text-ink disabled:opacity-60 aria-pressed:bg-paper aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-sm"
    >
      {children}
    </button>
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
