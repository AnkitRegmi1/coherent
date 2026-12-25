import type { IncomingMessage } from "node:http";

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

/**
 * There is no sign-in yet, so only pages served from this computer may talk to
 * the server. This stops other websites open in the same browser.
 */
export function isTrusted({ headers }: Pick<IncomingMessage, "headers">): boolean {
  const { host = "", origin } = headers;
  if (!LOCAL_HOSTS.includes(host.replace(/:\d+$/, ""))) return false;
  return origin === undefined || origin === `http://${host}`;
}
