import type { BlockSnapshot } from "@coherent/core/model";
import {
  addBlock,
  readBlocks,
  setBlockKind,
  setBlockText,
  type DocumentInfo,
} from "@coherent/protocol";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import * as Y from "yjs";
import { SECONDARY } from "../buttonStyles.ts";
import { connect, type Status } from "../collaboration/connection.ts";
import { usePeople } from "../collaboration/usePeople.ts";
import type { BlockMarks } from "../editor/blockMarks.ts";
import { Editor, type Cursor, type EditorCommands } from "../editor/Editor.tsx";
import { HistoryPanel } from "../history/HistoryPanel.tsx";
import { Lookout } from "../mascot/Lookout.tsx";
import { AiPanel } from "../proposals/AiPanel.tsx";
import { InlineSuggestion } from "../proposals/InlineSuggestion.tsx";
import { threadMarks, type Mark } from "../proposals/threadMarks.ts";
import { useFactCheck } from "../proposals/useFactCheck.ts";
import { useSuggestion } from "../proposals/useSuggestion.ts";
import { TEMPLATES, type Template } from "./templates.ts";
import { TopBar } from "./TopBar.tsx";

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

function markLabel(mark: Mark, choosing: boolean): string | undefined {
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

export function DocumentPage({ info, myName, onRename }: Props) {
  const [{ doc, connection }] = useState(() => openCopy(info.id));
  useEffect(() => () => connection.close(), [connection]);

  const status: Status = useSyncExternalStore(connection.subscribe, connection.getStatus);
  const people = usePeople(connection.awareness, myName);
  const online = status === "saving" || status === "saved";
  // The server must have every edit before it can check a suggestion.
  const ready = status === "saved";
  const blocks = useBlockSnapshots(doc);
  const [cursor, setCursor] = useState<Cursor>();
  const [commands, setCommands] = useState<EditorCommands>();
  const selected = blocks.find((block) => block.id === cursor?.blockId);

  const suggestion = useSuggestion(info.id, online, myName);
  const { state, choose } = suggestion;
  const factCheck = useFactCheck(info.id, blocks);
  const [showHistory, setShowHistory] = useState(false);
  const isNew = online && blocks.length === 1 && blocks[0]?.text === "";

  // The editor puts this element under a block, and React fills it.
  const [below] = useState(() => {
    const element = document.createElement("div");
    element.contentEditable = "false";
    return element;
  });
  const proposal = state.step === "ready" || state.step === "blocked" ? state.proposal : undefined;
  const targetId = proposal?.writeSet[0]?.blockId;

  const blockIds = blocks.map((block) => block.id).join(" ");
  const marks = useMemo((): BlockMarks => {
    const choosing = state.step === "choosing" ? state : undefined;
    const toggle = (id: string) => {
      if (!choosing) return;
      const { sourceIds } = choosing;
      choose(
        choosing.targetId,
        sourceIds.includes(id) ? sourceIds.filter((other) => other !== id) : [...sourceIds, id],
      );
    };
    return {
      marks: new Map(
        [...threadMarks(state, blockIds.split(" "))].map(([id, mark]) => [
          id,
          { mark, label: markLabel(mark, choosing !== undefined) },
        ]),
      ),
      onToggle: choosing && toggle,
      below: targetId ? { id: targetId, element: below } : undefined,
    };
  }, [state, choose, blockIds, targetId, below]);

  function applyTemplate(template: Template) {
    const first = blocks[0];
    const [firstBlock, ...others] = template.blocks;
    if (!first || !firstBlock) return;
    doc.transact(() => {
      setBlockKind(doc, first.id, firstBlock.kind);
      setBlockText(doc, first.id, firstBlock.text);
      for (const block of others) addBlock(doc, { id: crypto.randomUUID(), ...block });
    });
    if (info.title === "Untitled") onRename(template.title);
  }

  const onReady = useCallback((ready: EditorCommands) => setCommands(ready), []);

  return (
    <>
      <main className="bg-paper lg:overflow-y-auto">
        <TopBar status={status} myName={myName} people={people} cursor={selected && cursor} commands={commands} />
        <div className="mx-auto max-w-2xl px-4 py-10 lg:py-14">
          <Title key={info.title} title={info.title} onRename={onRename} />
          {isNew && <StartingPoints onChoose={applyTemplate} />}
          {blocks.length > 0 && (
            <Editor
              doc={doc}
              awareness={connection.awareness}
              marks={marks}
              onCursor={setCursor}
              onReady={onReady}
            />
          )}
          {proposal &&
            createPortal(
              <InlineSuggestion proposal={proposal} blocked={state.step === "blocked"} ready={ready} suggestion={suggestion} />,
              below,
            )}
        </div>
      </main>

      <aside aria-label="AI" className="border-t border-line bg-ground px-4 pb-8 lg:overflow-y-auto lg:border-t-0 lg:border-l">
        <Lookout status={status} state={state} factCheck={factCheck.state} />
        {showHistory ? (
          <HistoryPanel documentId={info.id} saved={ready} onClose={() => setShowHistory(false)} />
        ) : (
          <>
            <AiPanel blocks={blocks} selected={selected} ready={ready} suggestion={suggestion} factCheck={factCheck} />
            <button onClick={() => setShowHistory(true)} className={`mt-3 w-full text-sm ${SECONDARY}`}>
              See history
            </button>
          </>
        )}
      </aside>
    </>
  );
}

function StartingPoints({ onChoose }: { onChoose: (template: Template) => void }) {
  return (
    <section aria-label="Starting points" className="mb-6 ml-7 px-3">
      <p className="text-muted">Start writing below, or choose a starting point.</p>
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
