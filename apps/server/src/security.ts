import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

type Request = Pick<IncomingMessage, "headers">;

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];
const SHORTEST_PASSWORD = 12;
const MINUTE = 60 * 1000;
const MOST_TRIES = 10;

export const SESSION_COOKIE = "coherent-session";
export const SESSION_LENGTH = 30 * 24 * 60 * MINUTE;

/** Browsers say which site a request comes from. Other sites are refused. */
function isSameSite({ headers }: Request): boolean {
  const { host, origin } = headers;
  return origin === undefined || origin === `http://${host}` || origin === `https://${host}`;
}

/** Whether a request comes from a page opened on this computer. */
export function isLocal(request: Request): boolean {
  const { host = "", "x-forwarded-for": forwardedFor } = request.headers;
  // A tunnel or proxy can make a visitor from the internet look local.
  if (forwardedFor !== undefined) return false;
  return LOCAL_HOSTS.includes(host.replace(/:\d+$/, "")) && isSameSite(request);
}

function readSession({ headers }: Request): string {
  const start = `${SESSION_COOKIE}=`;
  const cookie = headers.cookie?.split("; ").find((one) => one.startsWith(start));
  return cookie?.slice(start.length) ?? "";
}

export type Owner = {
  readonly hasPassword: boolean;
  /** Whether the server should answer at all. */
  mayAsk: (request: Request) => boolean;
  isOwner: (request: Request) => boolean;
  /** Gives a new session, or the reason there is none. */
  signIn: (password: string) => { session: string } | { error: "WRONG_PASSWORD" | "TOO_MANY_TRIES" };
  signOut: (request: Request) => void;
};

/**
 * Tells the owner apart from everyone else. Without a password, the app works
 * only on this computer, and whoever uses it is the owner.
 */
export function createOwner(password: string | undefined): Owner {
  if (password === undefined) {
    return {
      hasPassword: false,
      mayAsk: isLocal,
      isOwner: isLocal,
      signIn: () => ({ error: "WRONG_PASSWORD" }),
      signOut: () => {},
    };
  }
  if (password.length < SHORTEST_PASSWORD) {
    throw new Error(`OWNER_PASSWORD needs at least ${SHORTEST_PASSWORD} characters`);
  }

  // Kept in memory, so a restart signs everyone out.
  const sessions = new Map<string, number>();
  let wrongTries: number[] = [];
  const hash = (text: string) => createHash("sha256").update(text).digest();
  const correct = hash(password);

  return {
    hasPassword: true,
    mayAsk: isSameSite,
    isOwner: (request) => (sessions.get(readSession(request)) ?? 0) > Date.now(),
    signIn: (given) => {
      const now = Date.now();
      wrongTries = wrongTries.filter((time) => now - time < MINUTE);
      if (wrongTries.length >= MOST_TRIES) return { error: "TOO_MANY_TRIES" };
      if (!timingSafeEqual(hash(given), correct)) {
        wrongTries.push(now);
        return { error: "WRONG_PASSWORD" };
      }
      const session = randomBytes(32).toString("base64url");
      sessions.set(session, now + SESSION_LENGTH);
      return { session };
    },
    signOut: (request) => {
      sessions.delete(readSession(request));
    },
  };
}
