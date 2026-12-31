import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  X,
  History,
  SquarePen,
  Sprout,
  ChevronDown,
  ArrowLeft,
  ArrowUpRight,
  Copy,
  Check,
  Droplets,
  Leaf,
  Snowflake,
  LoaderCircle,
} from "lucide-react";
import { api, cache, useData } from "./ui";
import "./assistant.css";

const base = "/ai/conversations";
const failureMessages = {
  NOT_CONFIGURED: "Chat is offline. Check the server’s provider key.",
  EMPTY_REPLY:
    "The model returned an empty answer. Try asking for a short reply.",
  NETWORK: "The server could not reach the AI provider. Check its connection.",
  TIMEOUT: "The AI provider took too long. Try again in a minute.",
  PROVIDER_401: "The AI provider rejected the server key.",
  PROVIDER_402:
    "The AI provider reports insufficient credits. Check the configured model.",
  PROVIDER_403:
    "The AI provider denied this request. Check access and privacy settings.",
  PROVIDER_429:
    "The AI provider is rate limiting requests. Please wait before trying again.",
  PROVIDER_503: "The model is temporarily unavailable. Try again later.",
  PROVIDER_ERROR:
    "The AI provider did not return a usable response. Try again later.",
};
const gardenPath = "/plants?size=500";
const asksForPlants = (text) =>
  /^(?:(?:please )?(?:show|list|tell|display)(?: me)? )?(?:all )?my (?:current |saved |garden )?plan+ts(?: list)?[?.!]*$/i.test(
    text.trim().replace(/\s+/g, " "),
  );
function Mark() {
  return (
    <svg
      className="chat-mark"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M9 30 5 36l11-3a15 15 0 1 0-7-3Z"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M20 26C12 26 10 21 10 16c6 0 10 4 10 10Zm1-4c0-8 4-12 12-12-1 7-4 12-12 12Z"
        fill="currentColor"
      />
      <path
        d="M20 28q0-7 5-11"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AssistantDock({ location, menuOpen }) {
  const [open, toggle] = useState(false);
  const [mounted, mount] = useState(false);
  useEffect(()=>{ if(menuOpen) toggle(false); },[menuOpen]);
  const trigger = useRef(null);
  const panel = useRef(null);
  function show() {
    mount(true);
    toggle(true);
  }
  function close() {
    toggle(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  useEffect(() => {
    if (location.state?.openChat) show();
    else if (window.matchMedia?.("(max-width: 768px), (max-width: 1150px) and (pointer: coarse)").matches) toggle(false);
  }, [location.key, location.state]);
  useEffect(() => {
    if (open && !window.matchMedia?.("(pointer: coarse)").matches)
      panel.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [open]);
  return (
    <>
      {!open && !menuOpen && (
        <button
          className="chat-launch"
          ref={trigger}
          aria-label="Open garden assistant"
          aria-haspopup="dialog"
          onClick={show}
        >
          <Mark />
        </button>
      )}
      {mounted && (
        <div
          ref={panel}
          hidden={!open}
          className="chat-panel"
          role="dialog"
          aria-label="Garden assistant"
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <Assistant close={close} open={open} />
        </div>
      )}
    </>
  );
}

function Reply({ answer }) {
  const [feedback, set] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(answer);
      set("Copied");
    } catch {
      set("Select the text to copy");
    }
  }
  return (
    <div className="chat-answer">
      <div className="reply-label">
        <Mark />
        Garden assistant
      </div>
      <p>
        {answer
          .split(/(\*\*[^*\n]+\*\*)/g)
          .map((part, i) =>
            i % 2 ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
          )}
      </p>
      <button className="bare copy-reply" onClick={copy}>
        {feedback === "Copied" ? <Check /> : <Copy />}
        {feedback || "Copy answer"}
      </button>
    </div>
  );
}

const starters = [
  [Leaf, "Yellow leaves", "Why are my plant’s leaves turning yellow?"],
  [Droplets, "Watering", "How do I know when to water?"],
  [Snowflake, "Winter plants", "What can I grow in winter?"],
];

export default function Assistant({ close, open = true }) {
  const [archive, browse] = useState(false);
  const drafts = useRef(new Map());
  const [pending, setPending] = useState("");
  const log = useRef(null);
  const input = useRef(null);
  const plants = useData(gardenPath, null);
  const [showList, setShowList] = useState(false);
  const index = useData(base, null);
  const [id, select] = useState("");
  const [plant, choose] = useState("");
  const [draft, edit] = useState("");
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const turns = useData(id && base + "/" + id + "/messages", null);
  useEffect(() => {
    if (!open || !log.current || archive) return;
    const last = log.current.querySelector("article:last-of-type");
    log.current.scrollTop =
      busy || error ? log.current.scrollHeight : last ? last.offsetTop - 12 : 0;
  }, [turns, showList, busy, error, open, archive]);
  async function send(event, question = draft) {
    event.preventDefault();
    const inventory = asksForPlants(question);
    if (!question.trim() || busy || (!index?.enabled && !inventory)) return;
    setShowList(false);
    setPending(inventory ? "" : question.trim());
    wait(true);
    warn("");
    let current = id;
    try {
      if (inventory) {
        await cache.refetchQueries(
          { queryKey: [gardenPath], exact: true },
          { throwOnError: true },
        );
        setShowList(true);
        if (question === draft) edit("");
        return;
      }
      if (!current) {
        const { data } = await api.post(base, {
          plantId: plant ? Number(plant) : null,
        });
        current = String(data.id);
        drafts.current.delete("");
        select(current);
        cache.invalidateQueries({ queryKey: [base] });
      }
      const path = base + "/" + current + "/messages";
      const { data: result } = await api.post(
        path,
        { question: question.trim() },
        { timeout: 80000 },
      );
      if (question === draft) edit("");
      await cache.cancelQueries({ queryKey: [path] });
      if (result?.answer)
        cache.setQueryData(
          [path],
          [
            ...(turns || []),
            {
              id: "pending-" + Date.now(),
              question: question.trim(),
              answer: result.answer,
            },
          ],
        );
      await Promise.all([
        cache.invalidateQueries({ queryKey: [path] }),
        cache.invalidateQueries({ queryKey: [base] }),
      ]);
    } catch (e) {
      const code = e.response?.data?.chatError;
      if (!inventory && current && !code)
        await cache.invalidateQueries({
          queryKey: [base + "/" + current + "/messages"],
        });
      const status = e.response?.status;
      const fallback =
        status === 502
          ? "No reply from the AI service (502). Check the backend log and restart Spring Boot if it was updated."
          : status === 429
            ? failureMessages.PROVIDER_429
            : status === 504 || e.code === "ECONNABORTED"
              ? "The request timed out. Check chat history before retrying."
              : status
                ? `Chat request failed (HTTP ${status}). Check your conversation before retrying.`
                : "Could not reach the chat server. Check your connection and Spring Boot.";
      warn(
        inventory
          ? "Could not load My garden. Try again."
          : failureMessages[code] ||
              (/^PROVIDER_\d{3}$/.test(code)
                ? "AI provider error " +
                  code.slice(-3) +
                  ". Check the server configuration."
                : fallback),
      );
    } finally {
      wait(false);
    }
  }
  function switchThread(thread) {
    const next = thread ? String(thread.id) : "";
    drafts.current.set(id, { draft, plant });
    const saved = drafts.current.get(next);
    select(next);
    choose(thread ? String(thread.plant_id ?? "") : saved?.plant || "");
    edit(saved?.draft || "");
    warn("");
    setShowList(false);
    browse(false);
    requestAnimationFrame(() => input.current?.focus());
  }
  const empty = !id && !showList && !busy;
  const plantName = plants?.find((p) => String(p.id) === plant)?.name;
  return (
    <section className="garden-chat">
      <div className="chat-title">
        <Mark />
        <span>Garden assistant</span>
        <button
          title={archive ? "Back to chat" : "Chat history"}
          aria-label={archive ? "Back to chat" : "Chat history"}
          disabled={busy}
          onClick={() => browse(!archive)}
        >
          {archive ? <ArrowLeft /> : <History />}
        </button>
        <button
          title="New chat"
          aria-label="New chat"
          disabled={busy}
          onClick={() => switchThread(null)}
        >
          <SquarePen />
        </button>
        {close && (
          <button aria-label="Close garden assistant" onClick={close}>
            <X />
          </button>
        )}
      </div>
      {archive ? (
        <div className="chat-archive">
          <h2>Chat history</h2>
          {index?.threads.length === 0 && <p>No saved conversations yet.</p>}
          {index?.threads.map((t) => (
            <button
              className="bare"
              key={t.id}
              onClick={() => switchThread(t)}
              aria-current={id === String(t.id)}
            >
              <span>
                <b>{t.title || t.name || "General gardening"}</b>
                <time>
                  {t.name || "General"} ·{" "}
                  {new Date(t.created_at).toLocaleString(undefined, {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </span>
              <ArrowUpRight />
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="chat-context">
            <Sprout />
            {id ? (
              <span>{plantName || "General chat"}</span>
            ) : (
              <label>
                <select
                  aria-label="Plant"
                  disabled={busy}
                  value={plant}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">General chat</option>
                  {plants?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            )}
            <button
              className="bare"
              disabled={busy}
              onClick={(event) => send(event, "Show my plants")}
            >
              Show my plants
            </button>
          </div>
          <div className="chat-log" ref={log} aria-live="polite">
            {empty && (
              <div className="chat-intro">
                <div className="chat-welcome">
                  <h2>
                    {plantName
                      ? "How’s " + plantName + " doing?"
                      : "What’s happening in your garden?"}
                  </h2>
                </div>
                <div className="chat-starters">
                  {starters.map(([Icon, title, text]) => (
                    <button
                      className="bare"
                      key={title}
                      onClick={() => {
                        edit(text);
                        input.current?.focus();
                      }}
                    >
                      <Icon />
                      {title}
                      <ArrowUpRight />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns?.map((t) => (
              <article key={t.id}>
                <p className="chat-question">{t.question}</p>
                <Reply answer={t.answer} />
              </article>
            ))}
            {showList && plants && (
              <article className="chat-inventory">
                <strong>
                  My garden · {plants.length}{" "}
                  {plants.length === 1 ? "plant" : "plants"}
                </strong>
                {plants.length ? (
                  <ul>
                    {plants.map((p) => (
                      <li key={p.id}>
                        <a href={"/plants/" + p.id}>
                          <Leaf />
                          {p.name}
                          <ArrowUpRight />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No plants saved yet.</p>
                )}
                <a href="/plants">Open My garden</a>
              </article>
            )}
            {busy && (
              <div role="status">
                {pending && <p className="chat-question">{pending}</p>}
                <span className="chat-wait" role="status">
                  <LoaderCircle />
                  {pending ? "Preparing your answer…" : "Checking your garden…"}
                </span>
              </div>
            )}
            {error && <p role="alert">{error}</p>}
            {index?.enabled === false && (
              <p>Chat is offline. The server needs an AI provider key.</p>
            )}
          </div>
          <form onSubmit={send}>
            <div className="chat-write">
              <textarea
                aria-label="Your question"
                ref={input}
                rows={2}
                maxLength={1500}
                readOnly={busy}
                value={busy && pending ? "" : draft}
                onChange={(e) => edit(e.target.value)}
                placeholder={
                  busy
                    ? "Please wait…"
                    : plantName
                      ? "Ask about " + plantName + "…"
                      : "Ask about your garden…"
                }
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    e.currentTarget.form.requestSubmit();
                  }
                }}
              />
              <button
                aria-label="Send question"
                disabled={
                  busy ||
                  (!index?.enabled && !asksForPlants(draft)) ||
                  !draft.trim()
                }
              >
                <ArrowUp />
              </button>
            </div>
            <p>
              Chats are saved. Plant lists stay local. Questions, recent chat
              {plant && " and plant history"} go to{" "}
              {index?.provider || "the AI provider"}.
            </p>
          </form>
        </>
      )}
    </section>
  );
}
