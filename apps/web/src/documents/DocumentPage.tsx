import type { BlockSnapshot } from "@coherent/core/model";
import {
  addBlock,
  getBlocks,
  readBlocks,
  setBlockKind,
  type DocumentInfo,
  type Person,
} from "@coherent/protocol";
import { useEffect, useState, useSyncExternalStore } from "react";
import * as Y from "yjs";
import { blockName } from "../blockName.ts";
import { connect, type Status } from "../collaboration/connection.ts";
import { BlockEditor } from "../editor/BlockEditor.tsx";
import { Lookout } from "../mascot/Lookout.tsx";
import { AiPanel } from "../proposals/AiPanel.tsx";
import { InlineSuggestion } from "../proposals/InlineSuggestion.tsx";
import { threadMarks, type Mark } from "../proposals/threadMarks.ts";
import { useSuggestion } from "../proposals/useSuggestion.ts";
import { TEMPLATES, type Template } from "./templates.ts";
import { TopBar } from "./TopBar.tsx";

const MARK_DOTS: Record<Mark, string> = {
  target: "border-3 border-pine bg-paper",
  read: "bg-pine",
  changed: "bg-marigold ring-4 ring-marigold-soft",
  unused: "border border-muted bg-paper",
};

function openCopy(documentId: string) {
  const doc = new Y.Doc();
  return { doc, connection: connect(doc, documentId) };
}

function useBlockSnapshots(doc: Y.Doc): BlockSnapshot[] {
  const [blocks, setBlocks] = useState(() => readBlocks(doc));
  useEffect(() => {
    const update = () => setBlocks(readBlocks(doc));
    update();
    doc.on("update", update);
    return () => doc.off("update", update);
  }, [doc]);
  return blocks;
}

type Props = {
  info: DocumentInfo;
  myName: string;
  onRename: (title: string) => void;
};

export function DocumentPage({ info, myName, onRename }: Props) {
  const [{ doc, connection }] = useState(() => openCopy(info.id));
  useEffect(() => () => connection.close(), [connection]);

  const status: Status = useSyncExternalStore(connection.subscribe, connection.getStatus);
  const people = useSyncExternalStore(connection.subscribe, connection.getPeople);
  const connected = status === "connected";
  const blocks = useBlockSnapshots(doc);
  const [selectedId, setSelectedId] = useState<string>();
  const selected = blocks.find((block) => block.id === selectedId);
  useEffect(
    () => connection.setPresence(myName, selectedId ?? null),
    [connection, myName, selectedId],
  );

  const suggestion = useSuggestion(info.id);
  const { state } = suggestion;
  const choosing = state.step === "choosing" ? state : undefined;
  const marks = threadMarks(state, blocks.map((block) => block.id));
  const onThread = blocks.map((block) => (marks.get(block.id) ?? "unused") !== "unused");
  const threadStart = onThread.indexOf(true);
  const threadEnd = onThread.lastIndexOf(true);
  const isNew = connected && blocks.length === 1 && blocks[0]?.text === "";

  function toggleFact(id: string) {
    if (!choosing) return;
    const { targetId, sourceIds } = choosing;
    suggestion.choose(
      targetId,
      sourceIds.includes(id) ? sourceIds.filter((other) => other !== id) : [...sourceIds, id],
    );
  }

  function markLabel(mark: Mark): string | undefined {
    switch (mark) {
      case "target":
        return choosing ? "You’re asking about this" : "Will change";
      case "read":
        return choosing ? "The AI will read this" : "Read by the AI";
      case "changed":
        return "Changed since";
      case "unused":
        return undefined;
    }
  }

  function applyTemplate(template: Template) {
    const first = blocks[0];
    const [firstBlock, ...others] = template.blocks;
    const text = first && getBlocks(doc).get(first.id)?.get("text");
    if (!first || !firstBlock || !(text instanceof Y.Text)) return;
    doc.transact(() => {
      setBlockKind(doc, first.id, firstBlock.kind);
      text.insert(0, firstBlock.text);
      for (const block of others) addBlock(doc, { id: crypto.randomUUID(), ...block });
    });
    if (info.title === "Untitled") onRename(template.title);
  }

  return (
    <>
      <main className="bg-paper lg:overflow-y-auto">
        <TopBar
          status={status}
          myName={myName}
          people={people}
          kind={selected?.kind}
          onKind={(kind) => selected && setBlockKind(doc, selected.id, kind)}
        />
        <div className="mx-auto max-w-2xl px-4 py-10 lg:py-14">
          <Title key={info.title} title={info.title} onRename={onRename} />
          {blocks.map(({ id, kind, text: words }, index) => {
            const text = getBlocks(doc).get(id)?.get("text");
            if (!(text instanceof Y.Text)) return null;
            const mark = marks.get(id);
            const label = mark && markLabel(mark);
            const canToggle = choosing && id !== choosing.targetId;
            const here = people.filter((person) => person.blockId === id);
            return (
              <div key={id} className="relative pb-3 pl-7">
                {/* Connects the target block to the blocks the AI reads. */}
                {index >= threadStart && index < threadEnd && (
                  <span aria-hidden className="absolute top-6 -bottom-6 left-[9px] w-0.5 bg-pine/30" />
                )}
                {mark && (
                  <span aria-hidden className={`absolute top-[1.05rem] left-1 size-3 rounded-full ${MARK_DOTS[mark]}`} />
                )}
                <div
                  className={`relative rounded-lg ${label ? "pb-2" : ""} ${choosing?.targetId === id ? "bg-ground ring-2 ring-pine" : ""} ${here.length > 0 ? "border-r-3 border-person" : ""}`}
                >
                  <BlockEditor
                    label={`Paragraph ${index + 1}`}
                    text={text}
                    isHeading={kind === "heading"}
                    onFocus={() => setSelectedId(id)}
                  />
                  <PeopleHere people={here} />
                  {label && (
                    <p className={`ml-3 table text-xs font-semibold ${mark === "changed" ? "rounded bg-marigold px-1.5 py-0.5" : "text-muted"}`}>
                      {label}
                    </p>
                  )}
                  {canToggle && (
                    <button
                      aria-pressed={choosing.sourceIds.includes(id)}
                      aria-label={`Let the AI read: ${blockName(words)}`}
                      onClick={() => toggleFact(id)}
                      className="absolute inset-0 -left-7 cursor-pointer rounded-lg hover:bg-pine/8"
                    />
                  )}
                </div>
                {(state.step === "ready" || state.step === "checked") &&
                  state.proposal.writeSet[0]?.blockId === id && (
                    <InlineSuggestion state={state} connected={connected} suggestion={suggestion} />
                  )}
              </div>
            );
          })}
          {isNew && <StartingPoints onChoose={applyTemplate} />}
          {connected && !isNew && !choosing && (
            <button
              onClick={() => addBlock(doc, { id: crypto.randomUUID(), kind: "paragraph", text: "" })}
              className="ml-7 rounded-lg px-3 py-2 text-sm font-semibold text-pine hover:bg-ground"
            >
              Add paragraph
            </button>
          )}
        </div>
      </main>

      <aside aria-label="AI" className="border-t border-line bg-ground px-4 pb-8 lg:overflow-y-auto lg:border-t-0 lg:border-l">
        <Lookout status={status} state={state} />
        <AiPanel blocks={blocks} selected={selected} connected={connected} suggestion={suggestion} />
      </aside>
    </>
  );
}

function PeopleHere({ people }: { people: Person[] }) {
  if (people.length === 0) return null;
  return (
    <span className="pointer-events-none absolute -top-2.5 right-0 rounded-t-md rounded-bl-md bg-person px-1.5 py-0.5 text-[11px] font-semibold text-white">
      {people.map((person) => person.name).join(", ")}
    </span>
  );
}

function StartingPoints({ onChoose }: { onChoose: (template: Template) => void }) {
  return (
    <section aria-label="Starting points" className="mt-4 ml-7 px-3">
      <p className="text-muted">Start writing above, or choose a starting point.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {TEMPLATES.map((template) => (
          <button
            key={template.title}
            onClick={() => onChoose(template)}
            className="rounded-xl border border-line px-4 py-3 text-left hover:border-pine hover:bg-ground"
          >
            <span className="block font-semibold">{template.title}</span>
            <span className="text-sm text-muted">{template.hint}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Title({ title, onRename }: { title: string; onRename: (title: string) => void }) {
  return (
    <input
      aria-label="File name"
      defaultValue={title}
      maxLength={120}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      onBlur={(event) => {
        const next = event.target.value.trim();
        if (next === "") event.target.value = title;
        else if (next !== title) onRename(next);
      }}
      className="mb-7 ml-7 w-[calc(100%-1.75rem)] rounded-lg px-3 py-1 font-display text-4xl font-semibold outline-none hover:bg-ground/50 focus:bg-ground/70 sm:text-5xl"
    />
  );
}
