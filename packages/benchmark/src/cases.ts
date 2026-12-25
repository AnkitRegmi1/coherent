import { fingerprint, type BlockSnapshot, type DocumentSnapshot, type ProposalForValidation } from "@coherent/core";

export type Case = {
  readonly proposal: ProposalForValidation;
  readonly before: DocumentSnapshot;
  readonly after: DocumentSnapshot;
  /** Whether accepting would put outdated text in, or overwrite someone. */
  readonly shouldBlock: boolean;
};

/** A small random number generator, so the same seed gives the same cases. */
export function createRandom(seed: number) {
  let state = seed;
  return (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One page, one suggestion, and zero to three edits made while it waited.
 * Two kinds of case are there to be unfair to the read-set check:
 * a typo fixed in a fact (harmless, but the text changed) and a fact that
 * matters but that nobody gave to the AI.
 */
export function createCase(random: () => number): Case {
  const pick = (count: number) => Math.floor(random() * count);
  const blocks: BlockSnapshot[] = Array.from({ length: 20 }, (_, index) => ({
    id: `block-${index}`,
    kind: "paragraph",
    text: `Fact ${index} is ${pick(1000)}`,
  }));
  const target = blocks[0]!;
  const sources = blocks.slice(1, 2 + pick(3));
  const forgotten = blocks[5]!;
  const forgottenMatters = random() < 0.1;

  const after = new Map(blocks.map((block) => [block.id, block]));
  let shouldBlock = false;
  const change = (block: BlockSnapshot, text: string) => after.set(block.id, { ...block, text });

  for (let edits = pick(4); edits > 0; edits--) {
    const kind = random();
    if (kind < 0.6) {
      const other = blocks[6 + pick(14)]!;
      change(other, `Fact ${other.id} is ${1000 + pick(1000)}`);
    } else if (kind < 0.75) {
      const source = sources[pick(sources.length)]!;
      change(source, `${source.text.split(" is ")[0]} is ${1000 + pick(1000)}`);
      shouldBlock = true;
    } else if (kind < 0.8) {
      const source = sources[pick(sources.length)]!;
      // Only fix a typo in a fact that nothing else happened to.
      if (after.get(source.id) === source) change(source, `${source.text}.`);
    } else if (kind < 0.85) {
      after.delete(sources[pick(sources.length)]!.id);
      shouldBlock = true;
    } else if (kind < 0.95) {
      change(target, `${target.text}, rewritten`);
      shouldBlock = true;
    } else {
      change(forgotten, `Fact 5 is ${1000 + pick(1000)}`);
      if (forgottenMatters) shouldBlock = true;
    }
  }

  return {
    before: { documentId: "page", blocks },
    after: { documentId: "page", blocks: [...after.values()] },
    shouldBlock,
    proposal: {
      documentId: "page",
      status: "open",
      readSet: [target, ...sources].map(fingerprint),
      writeSet: [fingerprint(target)],
      operations: [{ kind: "replaceBlockText", blockId: target.id, newText: "New text" }],
    },
  };
}
