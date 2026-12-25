import type { BlockSnapshot } from "@coherent/core/model";
import { readBlocks } from "@coherent/protocol";
import { useEffect, useState } from "react";
import * as Y from "yjs";
import { connect, type Guest } from "../collaboration/connection.ts";

/** This browser's own copy of a document, kept in sync with the server. */
export function openCopy(documentId: string, guest?: Guest) {
  const doc = new Y.Doc();
  return { doc, connection: connect(doc, documentId, guest) };
}

/** The blocks of a document, updated on every change. */
export function useBlockSnapshots(doc: Y.Doc): BlockSnapshot[] {
  const [blocks, setBlocks] = useState(() => readBlocks(doc));
  useEffect(() => {
    const update = () => setBlocks(readBlocks(doc));
    update();
    doc.on("update", update);
    return () => doc.off("update", update);
  }, [doc]);
  return blocks;
}
