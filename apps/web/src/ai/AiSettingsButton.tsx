import type { AiSettings } from "@coherent/protocol";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PRIMARY, SECONDARY } from "../buttonStyles.ts";
import { describeAiError } from "./describeAiError.ts";

const SERVICES = [
  { name: "OpenAI (ChatGPT)", baseUrl: "https://api.openai.com/v1" },
  { name: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai" },
  { name: "Anthropic", baseUrl: "https://api.anthropic.com/v1" },
  { name: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
  { name: "Groq", baseUrl: "https://api.groq.com/openai/v1" },
  { name: "Ollama on this computer", baseUrl: "http://localhost:11434/v1" },
];
const OTHER = "Another service";
const FIELD = "mt-1 block w-full rounded-lg border border-line bg-paper px-3 py-2 text-ink";

async function call<T>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const answer = (await response.json()) as unknown;
  if (!response.ok) throw new Error(describeAiError((answer as { error?: unknown }).error));
  return answer as T;
}

/** Shows which AI is in use, and opens a form to connect another one. */
export function AiSettingsButton() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [service, setService] = useState(SERVICES[0]!.name);
  const [address, setAddress] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState<string>();
  const [problem, setProblem] = useState<string>();

  const name = settings?.model ?? "Practice AI";
  const baseUrl = SERVICES.find((one) => one.name === service)?.baseUrl ?? address.trim();
  const keepsKey = settings?.hasKey === true && settings.baseUrl === baseUrl && apiKey === "";
  const connection = { baseUrl, ...(!keepsKey && { apiKey }) };

  useEffect(() => {
    call<AiSettings | null>("/api/ai", "GET").then(setSettings, (error: unknown) => console.error(error));
  }, []);

  function open() {
    const known = SERVICES.find((one) => one.baseUrl === settings?.baseUrl);
    if (settings) {
      setService(known?.name ?? OTHER);
      setAddress(settings.baseUrl);
      setModel(settings.model);
    }
    setApiKey("");
    setProblem(undefined);
    dialog.current?.showModal();
  }

  async function run(what: string, action: () => Promise<void>) {
    setBusy(what);
    setProblem(undefined);
    try {
      await action();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Something went wrong.");
    }
    setBusy(undefined);
  }

  const loadModels = () =>
    run("Loading models…", async () => setModels(await call<string[]>("/api/ai/models", "POST", connection)));

  function save(event: FormEvent) {
    event.preventDefault();
    void run("Testing…", async () => {
      setSettings(await call<AiSettings>("/api/ai", "PUT", { ...connection, model }));
      setApiKey("");
      dialog.current?.close();
    });
  }

  const usePractice = () =>
    run("Saving…", async () => {
      setSettings(await call<null>("/api/ai", "DELETE"));
      dialog.current?.close();
    });

  return (
    <>
      <button
        onClick={open}
        aria-label={`AI: ${name}`}
        className="mx-3 mt-3 flex items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/8"
      >
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-white/14 text-sm font-semibold">AI</span>
        <span className="min-w-0 flex-1 text-xs text-white/70">
          AI in use
          <span className="block truncate text-[15px] font-semibold text-white">{name}</span>
        </span>
      </button>
      <dialog ref={dialog} aria-label="Connect an AI" className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-paper p-6 text-sm text-ink scheme-light backdrop:bg-ink/40">
        <form onSubmit={save}>
          <h2 className="font-display text-2xl font-semibold">Connect an AI</h2>
          <p className="mt-1 text-muted">
            Use your own key. The service may charge you for each request, and it receives the paragraphs you choose, or the whole page when you check your facts.
          </p>
          <label className="mt-4 block">
            Service
            <select
              value={service}
              onChange={(event) => {
                setService(event.target.value);
                setModel("");
                setModels([]);
              }}
              className={FIELD}
            >
              {[...SERVICES.map(({ name }) => name), OTHER].map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          {service === OTHER && (
            <label className="mt-3 block">
              Address of a service that works like OpenAI’s
              <input required type="url" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="https://example.com/v1" className={FIELD} />
            </label>
          )}
          <label className="mt-3 block">
            Key
            <input
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={keepsKey ? "Saved. Leave empty to keep it" : ""}
              className={FIELD}
            />
          </label>
          <p className="mt-1 text-muted">Kept in a file on the server. It is never sent back to this page.</p>
          <label className="mt-3 block">
            Model
            <input required list="ai-models" value={model} onChange={(event) => setModel(event.target.value)} placeholder="Type a name, or load the list" className={FIELD} />
          </label>
          <datalist id="ai-models">{models.map((id) => <option key={id} value={id} />)}</datalist>
          <button type="button" disabled={busy !== undefined} onClick={() => void loadModels()} className="mt-2 font-semibold text-pine underline underline-offset-2">
            {models.length > 0 ? `Loaded ${models.length}. Load again` : "Load the list of models"}
          </button>
          {problem && <p role="alert" className="mt-3 rounded-lg bg-removed-soft px-3 py-2 text-removed">{problem}</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <button disabled={busy !== undefined} className={PRIMARY}>{busy ?? "Test and save"}</button>
            <button type="button" onClick={() => dialog.current?.close()} className={SECONDARY}>Cancel</button>
            {settings && (
              <button type="button" disabled={busy !== undefined} onClick={() => void usePractice()} className={SECONDARY}>
                Remove key
              </button>
            )}
          </div>
        </form>
      </dialog>
    </>
  );
}
