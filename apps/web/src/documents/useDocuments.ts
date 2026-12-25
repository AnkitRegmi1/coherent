import type { DocumentInfo } from "@coherent/protocol";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return (await response.json()) as T;
}

const LIST_KEY = "coherent-files";

/** The last list this browser saw, for working offline. */
function readList(): DocumentInfo[] | undefined {
  const saved = localStorage.getItem(LIST_KEY);
  return saved ? (JSON.parse(saved) as DocumentInfo[]) : undefined;
}

/** The list of files. It refreshes when you come back to this window. */
export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentInfo[] | undefined>(readList);
  const [problem, setProblem] = useState<string>();

  const run = useCallback(async (failure: string | undefined, action: () => Promise<void>) => {
    try {
      await action();
      setProblem(undefined);
    } catch (error) {
      console.error(error);
      setProblem(failure);
    }
  }, []);

  const reload = useCallback(
    () =>
      run(readList() ? undefined : "Your files could not be loaded. Is the server running?", async () =>
        setDocuments(await call<DocumentInfo[]>("/api/documents")),
      ),
    [run],
  );

  useEffect(() => {
    if (documents) localStorage.setItem(LIST_KEY, JSON.stringify(documents));
  }, [documents]);

  useEffect(() => {
    void reload();
    const onFocus = () => void reload();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  return {
    documents,
    problem,
    create: () =>
      run("The file could not be created. Try again.", async () => {
        const created = await call<DocumentInfo>("/api/documents", "POST", { title: "Untitled" });
        setDocuments((all = []) => [...all, created]);
        openDocument(created.id);
      }),
    rename: (id: string, title: string) =>
      run("The name could not be saved. Try again.", async () => {
        const renamed = await call<DocumentInfo>(`/api/documents/${id}`, "PATCH", { title });
        setDocuments((all = []) => all.map((one) => (one.id === id ? renamed : one)));
      }),
  };
}

/** The open file is part of the address, so each window can show a different one. */
export function openDocument(id: string): void {
  window.location.hash = id;
}

export function useOpenDocumentId(): string {
  return useSyncExternalStore(
    (listener) => {
      window.addEventListener("hashchange", listener);
      return () => window.removeEventListener("hashchange", listener);
    },
    () => window.location.hash.slice(1),
  );
}
