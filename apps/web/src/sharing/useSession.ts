import type { Session } from "@coherent/protocol";
import { useCallback, useEffect, useState } from "react";
import { call } from "../api.ts";

/** Whether this browser belongs to the owner. Undefined while asking. */
export function useSession() {
  const [session, setSession] = useState<Session>();

  const refresh = useCallback(async () => {
    try {
      setSession(await call<Session>("/api/session"));
    } catch (error) {
      console.error(error);
      // No connection. Show the copies kept here; the server still checks everything.
      setSession((now) => now ?? { signedIn: true, hasPassword: false });
    }
  }, []);

  useEffect(() => void refresh(), [refresh]);

  const signOut = async () => {
    try {
      await call("/api/session", { method: "DELETE" });
    } catch (error) {
      console.error(error);
    }
    await refresh();
  };

  return { session, refresh, signOut };
}
