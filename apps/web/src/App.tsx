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
    <div className="grid min-h-screen bg-paper font-sans text-ink lg:h-screen lg:grid-cols-[15rem_minmax(0,1fr)_23rem]">
      <FileList
        documents={documents ?? []}
        openId={open?.id}
        onCreate={() => void create()}
        myName={myName}
        onRenameMe={setMyName}
      />
      {open ? (
        <DocumentPage key={open.id} info={open} myName={myName} onRename={(title) => void rename(open.id, title)} />
      ) : (
        <main className="p-10 text-muted">
          {documents ? "This file doesn’t exist. Choose another one from the list." : !problem && "Loading your files…"}
        </main>
      )}
      {problem && (
        <p role="alert" className="fixed bottom-4 left-4 rounded-lg bg-removed px-4 py-3 text-sm font-semibold text-white">
          {problem}
        </p>
      )}
    </div>
  );
}
