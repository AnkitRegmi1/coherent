import { validate } from "@coherent/core";
import type { Case } from "./cases.ts";

/** Each one answers: may this suggestion be accepted? */
export const POLICIES: Record<string, (candidate: Case) => boolean> = {
  "No check": () => true,
  "Only the paragraph being changed": ({ proposal, after }) =>
    validate({ ...proposal, readSet: [] }, after).safe,
  "Any change on the page": ({ before, after }) =>
    JSON.stringify(before.blocks) === JSON.stringify(after.blocks),
  "What the AI read (Coherent)": ({ proposal, after }) => validate(proposal, after).safe,
};
