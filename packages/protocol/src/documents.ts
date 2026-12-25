import { z } from "zod";

/** The name of a file, sent when creating or renaming one. */
export const DocumentTitle = z.object({
  title: z.string().trim().min(1).max(120),
});

/** One file in the list on the left. */
export type DocumentInfo = { readonly id: string; readonly title: string };
