import { useState, type FormEvent } from "react";
import { ApiError, call } from "../api.ts";
import { PRIMARY } from "../buttonStyles.ts";
import { Logo } from "../Logo.tsx";

function describe(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) return "That password isn’t right.";
  if (error instanceof ApiError && error.status === 429) return "Too many tries. Wait a minute, then try again.";
  return "The server could not be reached. Try again.";
}

export function SignInPage({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(undefined);
    try {
      await call("/api/session", { method: "POST", body: { password } });
      await onSignedIn();
    } catch (error) {
      setProblem(describe(error));
    }
    setBusy(false);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-pine-deep p-4 font-sans text-ink">
      <form onSubmit={(event) => void signIn(event)} className="w-full max-w-sm rounded-2xl bg-paper p-7">
        <h1 className="flex items-center gap-3 font-display text-3xl font-semibold tracking-tight">
          <span className="rounded-xl bg-pine-deep p-1.5 text-white"><Logo className="size-7" /></span>
          Coherent
        </h1>
        <p className="mt-4 text-sm text-muted">
          Sign in to see your files. If someone sent you a link, open the whole link instead. You don’t need a password.
        </p>
        <label className="mt-5 block text-sm">
          Password
          <input
            required
            autoFocus
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 block w-full rounded-lg border border-line px-3 py-2 text-base"
          />
        </label>
        {problem && <p role="alert" className="mt-3 rounded-lg bg-removed-soft px-3 py-2 text-sm text-removed">{problem}</p>}
        <button disabled={busy} className={`mt-5 w-full ${PRIMARY}`}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
