/** Places on a page that disagree, with their text at the time of the check. */
export type FactProblem = {
  readonly explanation: string;
  readonly blocks: readonly { readonly blockId: string; readonly text: string }[];
};
