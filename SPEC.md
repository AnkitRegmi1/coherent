# Coherent: MVP spec

## What it does

People edit a shared document together, including offline. AI contributes through proposals that a person reviews. The server records what the AI read and refuses to merge a proposal if any of that content, or the block it wants to change, has since changed.

## Phase 1 scope (agreed 2026-12-24)

**Status: built.** Phase 1 is what [the clickable preview](docs/final-version-preview.html) shows:

1. People write together live and can see each other's cursors.
2. Writing feels like one page, with headings and bold text.
3. The AI suggests a change, shown as before and after, with what it read.
4. Outdated suggestions are blocked, with the reason and a "Try again" button.
5. History shows who wrote, approved and changed what.
6. Editing continues offline and syncs later.
7. People can create, name and switch between several files.
8. "Check my facts" uses the real AI to find places on a page that disagree. Each fix is a suggestion.

**This list is closed (agreed 2026-12-24).** New ideas go to a later phase.

Headings and bold are in Phase 1, so they are an exception to "Rich text" under "Out of scope".

The look of the app and its mascot, Tally the meerkat, are described in [docs/DESIGN.md](docs/DESIGN.md).

## Later phases (direction agreed, details open)

**Phase 2, use it together:** hosting, sign-in, share links, and "Can edit", "Can suggest" and "Can view" permissions. *Built so far: an owner password, and share links with "Can edit" and "Can view".* Suggestions from people go through the same validator as the AI's. Page locking and comments if time allows.

Phase 2 also adds a **shared whiteboard**, inspired by Wrike's: an open canvas with movable sticky notes, text, number cards, simple charts and mind maps, plus everyone's live cursors. Cards can show facts from the document, so they change when the fact changes. Voting, presenting, templates and PDF import are proposed for later, not agreed.

**Phase 3, use it by voice:** dictate text, and control the app by speaking while it is open. Voice can only trigger actions the app already offers. When the AI writes or rewrites text, it is still a suggestion that a person accepts.

**Ideas not yet placed:** flagging text that becomes outdated after it was accepted, folders for files, lists and tables.

## Vocabulary

| Git idea | In Coherent |
|---|---|
| Repository | A document and its durable update journal |
| Branch | A proposal: isolated changes, not visible in the document |
| Base commit | `baseRevision`, the server revision the AI read |
| Diff | Before/after comparison of the target block |
| Pull request review | Accept, reject or regenerate |
| Merge conflict | A structured list of conflict reasons |
| Merge commit | A revision recording the AI author, human reviewer and dependencies |
| Revert | A new inverse edit (only if time allows) |

This is an analogy. There are no general branches, commit graph or three-way merges.

- **Read-set:** fingerprints of every block given to the AI.
- **Write-set:** fingerprints of every block the proposal would change.
- **Fingerprint:** SHA-256 of a block's canonical `{id, kind, text}`.
- **Stale:** an open proposal that does not currently pass validation.

## Invariants

1. AI output never changes the document until a person accepts it.
2. The server decides whether a merge is safe; the UI cannot bypass it.
3. Final validation and the durable write happen in one synchronous section, with no `await` between them.
4. Nothing is acknowledged, broadcast or marked merged before it is saved.
5. An unrelated edit never blocks a merge.
6. Accepting the same proposal twice produces one merge.
7. The read-set comes from what the server sent to the AI, never from what the AI says it read.
8. A block is identified by its stable ID, never its position.
9. The server decides what a share link allows. A guest reaches one document, and never the AI, the history or another file.

## Decisions

1. **Staleness is computed, not stored.** Stored statuses are `generating`, `open`, `merged`, `rejected` and `failed`. Restoring the original text makes a proposal mergeable again.
2. **One cause gives one conflict.** If a block is in both sets, only the target conflict is reported. The write-set holds the expected hash, so operations do not repeat it.
3. **Human updates** are checked, saved, then applied to the live document. **AI merges** are built on a clone, saved, then applied live as the same binary update. Full journal replay is for recovery. A test must show that cloning keeps out-of-order updates.
4. **Generate and Accept are disabled** while the user is offline or has unacknowledged edits.
5. **Hashing uses `node:crypto`,** because validation must be synchronous. The browser receives conflict reasons from the server.

## Acceptance criteria

- Two separate browser sessions edit the same document and converge.
- Offline edits survive and sync after reconnecting.
- Restarting the server loses no acknowledged edit.
- Changing "March 1" to "March 15" blocks a summary proposal that read "March 1", and shows why.
- Changing the notes block does not block that proposal.
- Regenerating creates a new proposal linked to the old one, which is unchanged.
- History shows the AI author, human reviewer, dependencies and revision.
- Automated tests use a fake AI provider; a real provider is demonstrated separately.
- A seeded benchmark compares four validation policies: no check, target only, any change to the document, and the recorded read-set.

## Out of scope

Rich text, nested blocks, drag and drop, multiple servers, production permissions, public hosting, agent frameworks and autonomous AI edits.

## Known limits

- Validation shows that recorded inputs did not change. It does not show that the AI's text is true.
- The server cannot see another person's offline edits. They may arrive after a merge and make it outdated.
- There is one owner and no accounts. Without a password, the server only answers pages opened on the same computer.
- Names are not verified. Edits made through a share link are marked "(guest)" in the history.
- Only the owner can use the AI, with the key saved on the server.
- Accepting a suggestion can lose bold in the words it replaces.
