# Coherent

A shared document editor where the AI can't sneak in outdated facts.

![Coherent blocking an outdated suggestion](docs/screenshot.png)

You ask the AI to rewrite a paragraph using the launch date. While you read its answer, a teammate moves the date from March 1 to March 15. In most editors you click Accept, and the old date goes into the page.

Coherent remembers what the AI read. When you click Accept, the server compares it with the page as it is now. If a fact changed, it stops the suggestion, shows you what changed, and offers to try again with the new facts.

## What it does

- **Write together live**, with everyone's cursor, headings, bold text and undo.
- **Share a page with a link.** People can view or edit it without signing in, and you can turn the link off at any time.
- **Work offline.** Your changes stay in your browser and sync when you're back.
- **Ask the AI for a rewrite.** You choose which paragraphs it may read, and nothing changes until you accept.
- **Check your facts.** The AI looks for places where the page disagrees with itself, and you choose which one to fix.
- **See the history:** who wrote what, who approved the AI's text, and what it was based on.
- **Use your own AI key.** It works with OpenAI, Gemini, Anthropic, OpenRouter, Groq, Ollama, and other services that use the OpenAI chat format.

## Run it

You need [Node.js 24](https://nodejs.org).

```sh
corepack enable
pnpm install
pnpm dev
```

Open http://localhost:5180. To try it as two people, open a second window in private mode and change the name at the bottom left.

Or use Docker:

```sh
docker build -t coherent .
docker run -p 127.0.0.1:3001:3001 -v coherent-data:/data coherent
```

Then open http://localhost:3001.

It starts with a practice AI that needs no key and only repeats your facts. To connect a real one, click **Practice AI** at the bottom left.

## Put it online

Set a password first. Without one, the app only answers on your own computer.

```sh
docker run -p 127.0.0.1:3001:3001 -v coherent-data:/data -e OWNER_PASSWORD="at least 12 characters" coherent
```

It needs a host that provides HTTPS, supports WebSockets and keeps the `/data` folder between restarts. Run only one copy of it.

You sign in with the password and see everything. Someone with a share link sees only that one page: no other files, history or AI. The server checks this on every connection, not just the page.

## How it works

```mermaid
flowchart LR
  A[Browser A] <-- edits --> S[Server]
  B[Browser B] <-- edits --> S
  S -- save first --> D[(SQLite)]
  S -- chosen paragraphs --> AI[AI service]
  AI -- suggestion --> S
```

1. **Live editing** uses [Yjs](https://yjs.dev), which merges edits from several people without losing any. The server saves every edit before it sends it on.
2. **Before the AI starts**, the server takes a fingerprint (a SHA-256 hash) of each paragraph the AI will read, and of the one it will change.
3. **When you accept**, the server compares those fingerprints with the page. This is [one small function](packages/core/src/validate.ts) with no database or network in it, so it is easy to test.
4. **If everything matches**, it saves the edit and marks the suggestion as used in one database transaction. Nothing can run between the check and the save, so two people can't accept the same suggestion twice.

| Folder | What's inside |
|---|---|
| `packages/core` | Fingerprints and the safety check |
| `packages/protocol` | The document format and the messages between browser and server |
| `apps/server` | Live sync, saving, suggestions, history and AI services |
| `apps/web` | The editor and everything you see |
| `packages/benchmark` | Compares the safety check with simpler ones |
| `e2e` | Browser tests with two people, and with guests |

## Does the check help?

I compared four ways to decide whether a suggestion is still safe, on 10,000 generated cases:

| Check | Bad suggestions let through | Good suggestions blocked |
|---|---|---|
| None | 100% | 0% |
| Only the paragraph being changed | 62.7% | 0% |
| Any change on the page | 0% | 60.4% |
| **What the AI read (Coherent)** | **1.2%** | **6.9%** |

The misses are facts that mattered but that nobody gave to the AI. The false alarms are harmless edits to a fact, like fixing a typo. The cases are generated, so the exact numbers depend on how often I assumed each kind of edit happens. Run it with `pnpm benchmark`; the raw numbers are in [results.json](packages/benchmark/results/results.json).

## Tests

```sh
pnpm typecheck
pnpm test
pnpm --dir e2e exec playwright install chromium
pnpm e2e
```

## Limits

- It checks that the facts didn't change, not that the AI's text is true.
- There is one owner and no accounts. People type their own names, so the history marks edits made through a link with "(guest)".
- Anyone who gets a share link can use it until you turn it off. A guest with an edit link can delete text.
- Signing out doesn't remove the offline copies kept in that browser.
- The server can't know about edits someone made offline until they reconnect.
- The page stores the full edit history, so very old and busy documents will open more slowly.
