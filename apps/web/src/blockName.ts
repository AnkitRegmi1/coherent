/** A short name for a block, taken from its first words. */
export function blockName(text: string): string {
  const line = text.trim().split("\n")[0] ?? "";
  if (line === "") return "Empty paragraph";
  return line.length > 32 ? `${line.slice(0, 31).trimEnd()}…` : line;
}
