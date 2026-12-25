import type { LinkAccess, ShareLink } from "@coherent/protocol";
import { useRef, useState } from "react";
import { call } from "../api.ts";
import { PRIMARY, SECONDARY } from "../buttonStyles.ts";
import { shareAddress } from "./shareAddress.ts";

const KINDS: { access: LinkAccess; label: string; hint: string }[] = [
  { access: "view", label: "Can view", hint: "People can read the page and watch it change." },
  { access: "edit", label: "Can edit", hint: "People can also write on the page." },
];
const ONLY_HERE = ["localhost", "127.0.0.1"].includes(location.hostname);

/** Opens a box where the owner turns a file's links on and off. */
export function ShareButton({ documentId }: { documentId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [links, setLinks] = useState<ShareLink[]>();
  const [copied, setCopied] = useState<LinkAccess>();
  const [problem, setProblem] = useState<string>();
  const path = `/api/documents/${documentId}/links`;

  async function run(failure: string, action: () => Promise<void>) {
    setProblem(undefined);
    setCopied(undefined);
    try {
      await action();
    } catch (error) {
      console.error(error);
      setProblem(failure);
    }
  }

  function open() {
    dialog.current?.showModal();
    void run("The links could not be loaded. Close this box and try again.", async () =>
      setLinks(await call<ShareLink[]>(path)),
    );
  }

  const turnOn = (access: LinkAccess) =>
    run("The link could not be made. Try again.", async () => {
      const link = await call<ShareLink>(`${path}/${access}`, { method: "PUT" });
      setLinks((all = []) => [...all.filter((one) => one.access !== access), link]);
    });

  const turnOff = (access: LinkAccess) =>
    run("The link could not be turned off, so it still works. Try again.", async () => {
      await call(`${path}/${access}`, { method: "DELETE" });
      setLinks((all = []) => all.filter((one) => one.access !== access));
    });

  const copy = ({ access, token }: ShareLink) =>
    run("The link could not be copied. Select it and copy it yourself.", async () => {
      await navigator.clipboard.writeText(shareAddress(token));
      setCopied(access);
    });

  return (
    <>
      <button onClick={open} className={`${PRIMARY} py-1.5!`}>Share</button>
      <dialog ref={dialog} aria-label="Share this file" className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl bg-paper p-6 text-sm text-ink backdrop:bg-ink/40">
        <h2 className="font-display text-2xl font-semibold">Share this file</h2>
        <p className="mt-1 text-muted">
          Anyone who has a link can open this file without signing in. They can’t see your other files or use your AI.
        </p>
        {ONLY_HERE && (
          <p className="mt-3 rounded-lg bg-marigold-soft px-3 py-2">
            Coherent is running on this computer only, so these links don’t open anywhere else yet.
          </p>
        )}
        <ul className="mt-2 divide-y divide-line">
          {links && KINDS.map(({ access, label, hint }) => {
            const link = links.find((one) => one.access === access);
            return (
              <li key={access} aria-label={label} className="py-4">
                <div className="flex items-center justify-between gap-3">
                  <p>
                    <span className="block font-semibold">{label}</span>
                    <span className="text-muted">{hint}</span>
                  </p>
                  {link ? (
                    <button onClick={() => void turnOff(access)} className={`shrink-0 ${SECONDARY}`}>Turn off</button>
                  ) : (
                    <button onClick={() => void turnOn(access)} className={`shrink-0 ${SECONDARY}`}>Create link</button>
                  )}
                </div>
                {link && (
                  <div className="mt-3 flex gap-2">
                    <input
                      readOnly
                      aria-label={`${label} link`}
                      value={shareAddress(link.token)}
                      onFocus={(event) => event.target.select()}
                      className="min-w-0 flex-1 rounded-lg border border-line bg-ground px-3 py-2"
                    />
                    <button onClick={() => void copy(link)} className={`shrink-0 ${PRIMARY}`}>
                      {copied === access ? "Copied" : "Copy"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {!links && !problem && <p className="py-4 text-muted">Loading…</p>}
        {problem && <p role="alert" className="mb-4 rounded-lg bg-removed-soft px-3 py-2 text-removed">{problem}</p>}
        <button onClick={() => dialog.current?.close()} className={SECONDARY}>Done</button>
      </dialog>
    </>
  );
}
