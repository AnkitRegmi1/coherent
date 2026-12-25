import { DocumentPage } from "./documents/DocumentPage.tsx";
import { FileList } from "./documents/FileList.tsx";
import { useMyName } from "./collaboration/useMyName.ts";
import { useDocuments, useOpenDocumentId } from "./documents/useDocuments.ts";

export function App() {
  const { documents, problem, create, rename } = useDocuments();
  const [myName, setMyName] = useMyName();
  const idInAddress = useOpenDocumentId();
  const open = idInAddress
    ? documents?.find((document) => document.id === idInAddress)
    : documents?.[0];

  return (
    <div className="grid min-h-screen bg-pine-deep font-sans text-ink max-lg:grid-rows-[auto_1fr] lg:h-screen lg:grid-cols-[16rem_minmax(0,1fr)]">
      <FileList
        documents={documents ?? []}
        openId={open?.id}
        onCreate={() => void create()}
        myName={myName}
        onRenameMe={setMyName}
      />
      {/* The page and the AI column share one sheet, raised above the green. */}
      <div className="grid min-h-0 overflow-hidden rounded-t-2xl bg-paper lg:my-2.5 lg:mr-2.5 lg:grid-cols-[minmax(0,1fr)_23rem] lg:rounded-2xl">
        {open ? (
          <DocumentPage key={open.id} info={open} myName={myName} onRename={(title) => void rename(open.id, title)} />
        ) : (
          <main className="p-10 text-muted">
            {documents ? "This file doesn’t exist. Choose another one from the list." : !problem && "Loading your files…"}
          </main>
        )}
      </div>
      {problem && (
        <p role="alert" className="fixed right-4 bottom-4 left-4 z-20 shadow-lg rounded-lg bg-removed px-4 py-3 text-sm font-semibold text-white lg:right-auto lg:bottom-7 lg:left-[17.5rem]">
          {problem}
        </p>
      )}
    </div>
  );
}
