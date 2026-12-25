type Props = { myName: string; onRenameMe: (name: string) => void };

/** The name other people see next to your cursor. */
export function NameField({ myName, onRenameMe }: Props) {
  // The whole row shows the focus outline, not only the input inside it.
  return (
    <label className="group flex min-w-0 cursor-text items-center gap-3 rounded-xl px-2 py-2 outline-marigold transition-colors focus-within:bg-white/14 hover:bg-white/8 has-focus-visible:outline-3">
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
  );
}
