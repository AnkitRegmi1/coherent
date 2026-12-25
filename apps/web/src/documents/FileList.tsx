import type { DocumentInfo } from "@coherent/protocol";
import { AiSettingsButton } from "../ai/AiSettingsButton.tsx";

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
    <nav aria-label="Files" className="border-b border-line bg-ground px-4 py-5 lg:overflow-y-auto lg:border-r lg:border-b-0">
      <h1 className="px-3 font-display text-2xl font-semibold text-pine">Coherent</h1>
      <ul className="mt-5 max-h-40 space-y-1 overflow-y-auto lg:max-h-none">
        {documents.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={id === openId ? "page" : undefined}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-pine/8 aria-[current=page]:bg-pine aria-[current=page]:font-semibold aria-[current=page]:text-white"
            >
              <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0 fill-none stroke-current stroke-[1.5]">
                <path d="M3.5 1.75h5.75L12.5 5v9.25h-9z M9 2v3.25h3.25" strokeLinejoin="round" />
              </svg>
              <span className="truncate">{title}</span>
            </a>
          </li>
        ))}
      </ul>
      <button
        onClick={onCreate}
        className="mt-3 w-full rounded-lg border border-line bg-paper px-3 py-2 text-left text-sm font-semibold text-pine hover:border-pine"
      >
        New file
      </button>
      <label className="mt-6 block px-3 text-sm text-muted">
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
          className="mt-1 block w-full rounded-lg border border-line bg-paper px-3 py-1.5 text-ink"
        />
      </label>
      <AiSettingsButton />
    </nav>
  );
}
