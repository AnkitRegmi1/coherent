const START = "share/";

/**
 * The full link to send. The secret comes after the #, which browsers never
 * send along when they ask for a page.
 */
export function shareAddress(token: string): string {
  return `${location.origin}/#${START}${token}`;
}

/** The secret in the part of the address after the #, if it is a share link. */
export function readShareToken(hash: string): string | undefined {
  return hash.startsWith(START) ? hash.slice(START.length) : undefined;
}
