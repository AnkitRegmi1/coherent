import type { SharedDocument } from "@coherent/protocol";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ApiError, call } from "../api.ts";
import { NameField } from "../collaboration/NameField.tsx";
import { useMyName } from "../collaboration/useMyName.ts";
import { usePeople } from "../collaboration/usePeople.ts";
import { TopBar } from "../documents/TopBar.tsx";
import { openCopy, useBlockSnapshots } from "../documents/useDocumentCopy.ts";
import type { BlockMarks } from "../editor/blockMarks.ts";
import { Editor, type Cursor, type EditorCommands } from "../editor/Editor.tsx";
import { Logo } from "../Logo.tsx";

const NO_MARKS: BlockMarks = { marks: new Map() };
const LINK_OFF = "This link doesn’t work anymore. Ask the person who sent it for a new one.";

/** What a guest sees: one page, without the files, the history or the AI. */
export function SharedPage({ token }: { token: string }) {
  const [shared, setShared] = useState<SharedDocument>();
  const [problem, setProblem] = useState<string>();
  const [myName, setMyName] = useMyName();

  useEffect(() => {
    let left = false;
    call<SharedDocument>("/api/shared", { headers: { Authorization: `Bearer ${token}` } }).then(
      (found) => !left && setShared(found),
      (error: unknown) => {
        console.error(error);
        if (left) return;
        const off = error instanceof ApiError && error.status === 404;
        setProblem(off ? LINK_OFF : "This page could not be loaded. Refresh to try again.");
      },
    );
    return () => {
      left = true;
    };
  }, [token]);

  return (
    <div className="flex h-dvh flex-col bg-pine-deep font-sans text-ink">
      <header className="flex items-center justify-between gap-3 px-3 py-2 text-white scheme-dark">
        <p className="flex items-center gap-2.5 pl-2 font-display text-2xl font-semibold tracking-tight">
          <Logo className="size-7" />
          <span className="max-sm:sr-only">Coherent</span>
        </p>
        <NameField myName={myName} onRenameMe={setMyName} />
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto rounded-t-2xl bg-paper lg:mx-2.5">
        {problem || !shared ? (
          <p role={problem && "alert"} className="p-10 text-muted">{problem ?? "Loading the page…"}</p>
        ) : (
          <SharedCopy shared={shared} token={token} myName={myName} onLinkOff={() => setProblem(LINK_OFF)} />
        )}
      </main>
    </div>
  );
}

type Props = { shared: SharedDocument; token: string; myName: string; onLinkOff: () => void };

function SharedCopy({ shared, token, myName, onLinkOff }: Props) {
  const canEdit = shared.access === "edit";
  const [{ doc, connection }] = useState(() => openCopy(shared.id, { shareToken: token, canEdit }));
  useEffect(() => () => connection.close(), [connection]);

  const status = useSyncExternalStore(connection.subscribe, connection.getStatus);
  const people = usePeople(connection.awareness, myName);
  const blocks = useBlockSnapshots(doc);
  const [cursor, setCursor] = useState<Cursor>();
  const [commands, setCommands] = useState<EditorCommands>();

  useEffect(() => {
    if (status === "no-access") onLinkOff();
  }, [status, onLinkOff]);

  return (
    <>
      <TopBar status={status} myName={myName} people={people} cursor={cursor} commands={commands} canEdit={canEdit} />
      <div className="mx-auto max-w-2xl px-4 py-10 lg:py-12">
        <h1 className="mb-7 ml-7 px-3 py-1 font-display text-4xl font-semibold tracking-tight wrap-anywhere sm:text-5xl">
          {shared.title}
        </h1>
        {blocks.length > 0 && (
          <Editor
            doc={doc}
            awareness={connection.awareness}
            marks={NO_MARKS}
            canEdit={canEdit}
            onCursor={setCursor}
            onReady={setCommands}
          />
        )}
      </div>
    </>
  );
}
