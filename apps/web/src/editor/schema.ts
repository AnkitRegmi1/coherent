import type { BlockKind } from "@coherent/core/model";
import { Schema } from "prosemirror-model";

export type BlockAttributes = { id: string | null; kind: BlockKind };

/**
 * A page is a list of blocks. A heading is the same node with another `kind`,
 * so switching between the two never replaces text someone else is typing in.
 */
export const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    block: {
      attrs: { id: { default: null }, kind: { default: "paragraph" } },
      content: "text*",
      marks: "_",
      whitespace: "pre",
      defining: true,
      parseDOM: [
        { tag: "h1, h2, h3, h4, h5, h6", attrs: { kind: "heading" } },
        { tag: "p, li, pre, blockquote" },
      ],
      toDOM: ({ attrs }) => [attrs["kind"] === "heading" ? "h2" : "p", { "data-block": "" }, 0],
    },
    text: {},
  },
  marks: {
    strong: {
      parseDOM: [{ tag: "strong" }, { tag: "b" }, { style: "font-weight=bold" }],
      toDOM: () => ["strong", 0],
    },
  },
});

export const blockType = schema.nodes["block"]!;
export const boldMark = schema.marks["strong"]!;
