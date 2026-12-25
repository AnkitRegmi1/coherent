import type { DocumentInfo } from "@coherent/protocol";
import { AiSettingsButton } from "../ai/AiSettingsButton.tsx";
import { Logo } from "../Logo.tsx";

type Props = {
  documents: DocumentInfo[];
  openId: string | undefined;
  onCreate: () => void;
  myName: string;
  onRenameMe: (name: string) => void;
};

export function FileList({
  documents,
  openId,
  onCreate,
  myName,
  onRenameMe,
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
      {/* The whole row shows the focus outline, not only the input inside it. */}
      <label className="group mx-3 mb-3 flex cursor-text items-center gap-3 rounded-xl px-2 py-2 outline-marigold transition-colors focus-within:bg-white/14 hover:bg-white/8 has-focus-visible:outline-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-paper text-base font-semibold text-pine-deep">
          {[...myName][0]?.toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 text-xs text-white/70">
          Your name
          <input
            defaultValue={myName}
            maxLength={40}
            onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
            onBlur={(event) => {
              const name = event.target.value.trim();
              if (name === "") event.target.value = myName;
              else onRenameMe(name);
            }}
            className="block w-full truncate bg-transparent text-[15px] font-semibold text-white outline-none!"
          />
        </span>
        <svg viewBox="0 0 16 16" aria-hidden className="mr-1 size-4 shrink-0 fill-none stroke-white/60 stroke-[1.5] group-focus-within:invisible group-hover:stroke-white">
          <path d="m10.5 3 2.5 2.5-7.25 7.25-3.25.75.75-3.25z" strokeLinejoin="round" />
        </svg>
      </label>
    </nav>
  );
}
