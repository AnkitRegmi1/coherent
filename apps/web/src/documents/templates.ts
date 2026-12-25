import type { BlockKind } from "@coherent/core/model";

export type Template = {
  title: string;
  hint: string;
  blocks: { kind: BlockKind; text: string }[];
};

const heading = (text: string) => ({ kind: "heading" as const, text });
const paragraph = (text: string) => ({ kind: "paragraph" as const, text });

/** Starting points for a new file. */
export const TEMPLATES: Template[] = [
  {
    title: "Launch plan",
    hint: "Date, price, summary, notes",
    blocks: [
      heading("Facts"),
      paragraph("Launch date: "),
      paragraph("Price: "),
      heading("Summary"),
      paragraph(""),
      heading("Notes"),
      paragraph(""),
    ],
  },
  {
    title: "Meeting notes",
    hint: "People, decisions, next steps",
    blocks: [
      paragraph("Date: "),
      paragraph("People: "),
      heading("Decisions"),
      paragraph(""),
      heading("Next steps"),
      paragraph(""),
    ],
  },
  {
    title: "Trip plan",
    hint: "Flights, places, packing",
    blocks: [
      paragraph("Flight: "),
      paragraph("Staying at: "),
      heading("Day by day"),
      paragraph(""),
      heading("Packing"),
      paragraph(""),
    ],
  },
  {
    title: "Event",
    hint: "Venue, time, invitation",
    blocks: [
      paragraph("Venue: "),
      paragraph("Date and time: "),
      heading("Invitation"),
      paragraph(""),
      heading("To do"),
      paragraph(""),
    ],
  },
];
