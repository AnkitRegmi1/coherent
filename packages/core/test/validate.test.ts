import { expect, test } from "vitest";
import { fingerprint } from "../src/fingerprint.ts";
import type {
  BlockSnapshot,
  DocumentSnapshot,
  ProposalForValidation,
} from "../src/model.ts";
import { validate } from "../src/validate.ts";

const requirements: BlockSnapshot = {
  id: "requirements",
  kind: "paragraph",
  text: "Launch date: March 1",
};

const summary: BlockSnapshot = {
  id: "summary",
  kind: "paragraph",
  text: "The product launch is planned for spring.",
};

test("blocks a merge when a block the AI read has changed", () => {
  const proposal: ProposalForValidation = {
    documentId: "demo",
    status: "open",
    readSet: [fingerprint(requirements), fingerprint(summary)],
    writeSet: [fingerprint(summary)],
    operations: [
      {
        kind: "replaceBlockText",
        blockId: "summary",
        newText: "The product launches on March 1.",
      },
    ],
  };

  const current: DocumentSnapshot = {
    documentId: "demo",
    blocks: [{ ...requirements, text: "Launch date: March 15" }, summary],
  };

  expect(validate(proposal, current)).toEqual({
    safe: false,
    conflicts: [
      {
        code: "DEPENDENCY_CHANGED",
        blockId: "requirements",
        previousText: "Launch date: March 1",
        currentText: "Launch date: March 15",
      },
    ],
  });
});

test("blocks a merge when a block the AI read was deleted", () => {
  const proposal: ProposalForValidation = {
    documentId: "demo",
    status: "open",
    readSet: [fingerprint(requirements), fingerprint(summary)],
    writeSet: [fingerprint(summary)],
    operations: [
      {
        kind: "replaceBlockText",
        blockId: "summary",
        newText: "The product launches on March 1.",
      },
    ],
  };

  const current: DocumentSnapshot = {
    documentId: "demo",
    blocks: [summary],
  };

  expect(validate(proposal, current)).toEqual({
    safe: false,
    conflicts: [
      {
        code: "DEPENDENCY_DELETED",
        blockId: "requirements",
        previousText: "Launch date: March 1",
      },
    ],
  });
});


test("allows a merge when only an unrelated block changed", () => {
  const proposal : ProposalForValidation = {
    documentId: "demo",
    status: "open",
    readSet: [fingerprint(requirements), fingerprint(summary)],
    writeSet: [fingerprint(summary)],
    operations: [
      {
        kind: "replaceBlockText",
        blockId: "summary",
        newText: "The product launches on March 1.",

      },
    ],
  };

  const notes: BlockSnapshot = {
    id: "notes",
    kind: "paragraph",
    text: "Maya just edited this.",
  };

  const current: DocumentSnapshot = {
    documentId: "demo",
    blocks: [requirements, summary, notes],
  };

  expect(validate(proposal, current)).toEqual({safe: true })
})


test("blocks a merge when the block the AI wants to replace has changed", () => {
  // The AI read only requirements, but it wants to replace summary.
  const proposal: ProposalForValidation = {
    documentId: "demo",
    status: "open",
    readSet: [fingerprint(requirements)],
    writeSet: [fingerprint(summary)],
    operations: [
      {
        kind: "replaceBlockText",
        blockId: "summary",
        newText: "The product launches on March 1.",
      },
    ],
  };

  // The summary was rewritten after the AI read it.
  const current: DocumentSnapshot = {
    documentId: "demo",
    blocks: [requirements, { ...summary, text: "Maya's new summary." }],
  };

  expect(validate(proposal, current)).toEqual({
    safe: false,
    conflicts: [
      {
        code: "TARGET_CHANGED",
        blockId: "summary",
        previousText: "The product launch is planned for spring.",
        currentText: "Maya's new summary.",
      },
    ],
  });
});

// The AI read summary AND wants to replace it, so summary is in both lists.
const readsAndReplacesSummary: ProposalForValidation = {
  documentId: "demo",
  status: "open",
  readSet: [fingerprint(requirements), fingerprint(summary)],
  writeSet: [fingerprint(summary)],
  operations: [
    {
      kind: "replaceBlockText",
      blockId: "summary",
      newText: "The product launches on March 1.",
    },
  ],
};

test("reports a changed target only once", () => {
  const current: DocumentSnapshot = {
    documentId: "demo",
    blocks: [requirements, { ...summary, text: "Maya's new summary." }],
  };

  expect(validate(readsAndReplacesSummary, current)).toEqual({
    safe: false,
    conflicts: [
      {
        code: "TARGET_CHANGED",
        blockId: "summary",
        previousText: "The product launch is planned for spring.",
        currentText: "Maya's new summary.",
      },
    ],
  });
});

test("reports a deleted target only once", () => {
  const current: DocumentSnapshot = {
    documentId: "demo",
    blocks: [requirements],
  };

  expect(validate(readsAndReplacesSummary, current)).toEqual({
    safe: false,
    conflicts: [
      {
        code: "TARGET_DELETED",
        blockId: "summary",
        previousText: "The product launch is planned for spring.",
      },
    ],
  });
});

test("blocks a proposal that was already rejected", () => {
  const rejected: ProposalForValidation = {
    ...readsAndReplacesSummary,
    status: "rejected",
  };
  const current: DocumentSnapshot = {
    documentId: "demo",
    blocks: [requirements, summary],
  };

  expect(validate(rejected, current)).toEqual({
    safe: false,
    conflicts: [{ code: "NOT_OPEN", status: "rejected" }],
  });
});

test("blocks a proposal made for a different document", () => {
  const current: DocumentSnapshot = {
    documentId: "another-document",
    blocks: [requirements, summary],
  };

  expect(validate(readsAndReplacesSummary, current)).toEqual({
    safe: false,
    conflicts: [{ code: "WRONG_DOCUMENT" }],
  });
});

test("blocks a suggestion that would change a block it was not made for", () => {
  const proposal: ProposalForValidation = {
    documentId: "demo",
    status: "open",
    readSet: [fingerprint(requirements), fingerprint(summary)],
    writeSet: [fingerprint(summary)],
    operations: [
      { kind: "replaceBlockText", blockId: "requirements", newText: "Launch date: May 5" },
    ],
  };
  const current = { documentId: "demo", blocks: [requirements, summary] };
  const blocked = { safe: false, conflicts: [{ code: "INVALID_OPERATION" }] };

  expect(validate(proposal, current)).toMatchObject(blocked);
  expect(validate({ ...proposal, operations: [] }, current)).toMatchObject(blocked);
});
