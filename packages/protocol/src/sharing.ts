import { z } from "zod";
import type { DocumentInfo } from "./documents.ts";

/** What a share link lets people do. */
export const LinkAccess = z.enum(["view", "edit"]);
export type LinkAccess = z.infer<typeof LinkAccess>;

/** The token is the secret part of the link. */
export type ShareLink = { readonly token: string; readonly access: LinkAccess };

/** What a guest gets to know about the file they opened. */
export type SharedDocument = DocumentInfo & { readonly access: LinkAccess };

export const SignInRequest = z.object({ password: z.string().max(500) });

export type Session = {
  readonly signedIn: boolean;
  /** False when the app runs without a password, on the owner's computer only. */
  readonly hasPassword: boolean;
};
