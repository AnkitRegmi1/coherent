import type { DocumentInfo } from "@coherent/protocol";
import { AiSettingsButton } from "../ai/AiSettingsButton.tsx";
import { NameField } from "../collaboration/NameField.tsx";
import { Logo } from "../Logo.tsx";

type Props = {
  documents: DocumentInfo[];
  openId: string | undefined;
  onCreate: () => void;
  myName: string;
  onRenameMe: (name: string) => void;
  /** Left out when there is no password to sign in with. */
  onSignOut?: (() => void) | undefined;
};

export function FileList({
  documents,
  openId,
  onCreate,
  myName,
  onRenameMe,
  onSignOut,
}: Props) {
  return (
    <nav aria-label="Files" className="flex min-h-0 flex-col text-white scheme-dark">
      <h1 className="flex items-center gap-3 px-5 pt-6 font-display text-[1.75rem] leading-none font-semibold tracking-tight">
        <Logo className="size-9 translate-y-0.5" />
        Coherent
      </h1>

      <div className="mt-9 flex items-center justify-between pr-3 pl-5">
        <h2 className="text-sm text-white/70">Files</h2>
        <button
          onClick={onCreate}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-colors hover:bg-white/10 active:bg-white/15"
        >
          <svg viewBox="0 0 16 16" aria-hidden className="size-3.5 fill-none stroke-current stroke-2">
            <path d="M8 2.5v11M2.5 8h11" strokeLinecap="round" />
          </svg>
          New file
        </button>
      </div>

      {/* The padding leaves room for the focus outline, which scrolling would cut off. */}
      <ul className="max-h-48 space-y-0.5 overflow-y-auto px-3 py-1.5 lg:max-h-none lg:flex-1">
        {documents.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              title={title}
              aria-current={id === openId ? "page" : undefined}
              className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] text-white/80 transition-colors hover:bg-white/8 hover:text-white aria-[current=page]:bg-white/14 aria-[current=page]:font-semibold aria-[current=page]:text-white"
            >
              {/* The logo's two dots: solid for the open file, a ring for the rest. */}
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-full border-2 border-white/45 group-hover:border-white/80 group-aria-[current=page]:border-marigold group-aria-[current=page]:bg-marigold"
              />
              <span className="truncate">{title}</span>
            </a>
          </li>
        ))}
      </ul>

      <AiSettingsButton />
      <div className="mx-3 mb-3">
        <NameField myName={myName} onRenameMe={onRenameMe} />
      </div>
      {onSignOut && (
        <button onClick={onSignOut} className="mx-3 mb-3 rounded-xl px-2 py-2 text-left text-sm text-white/80 transition-colors hover:bg-white/8 hover:text-white">
          Sign out
        </button>
      )}
    </nav>
  );
}
