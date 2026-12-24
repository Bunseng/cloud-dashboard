import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bot, Send, Sparkles, X } from "lucide-react";

import { GlowAvatar } from "@/components/ui/glow-avatar";
import { useAssistant } from "../context/AssistantContext";

/* ------------------------------------------------------------------ *
 * Cloud+ Assistant — the floating helper in the bottom-right corner.
 *
 * It sits outside the scrolling <main>, so it stays put while a page
 * moves underneath it, and it answers from a small scripted table
 * rather than a model: this is a prototype, and a bubble that invents
 * prices or quotas would be worse than one that admits it only knows
 * a handful of topics.
 * ------------------------------------------------------------------ */

interface Message {
  id: number;
  from: "bot" | "me";
  text: string;
}

const GREETING: Message = {
  id: 0,
  from: "bot",
  text: "Hi! I'm the Cloud+ assistant. Ask me about storage, billing, your balance, or spinning up a VPS.",
};

/* Each entry is a topic the assistant actually knows. First match on
   any of its words wins, so put the specific words first — "top up"
   has to beat "payment" or every money question lands on the invoice
   answer. */
const REPLIES: { match: string[]; text: string }[] = [
  {
    match: ["top up", "topup", "add money", "recharge"],
    text: "Top Up is the blue button in the corner above. Pick an amount, choose a card or ABA, and the KHR pill updates the moment it clears.",
  },
  {
    match: ["redeem", "coupon", "promo", "code"],
    text: "Tap the gift icon next to the theme toggle, paste your code, and the bonus lands on your BG balance.",
  },
  {
    match: ["balance", "khr", "bg", "wallet", "credit"],
    text: "Your KHR and BG balances are the two pills in the top bar — click either one to open Payment and see what's been spent.",
  },
  {
    match: ["bill", "invoice", "subscription", "plan", "cancel"],
    text: "Billing Subscription lists every active plan with its renewal date. Cancelling keeps the service running until the period ends, and the unused amount returns to your balance.",
  },
  {
    match: ["storage", "bucket", "file", "upload"],
    text: "Storage gives you buckets with signed URLs and per-folder permissions. Create one from Storage in the sidebar — the first 5 GB are included in every plan.",
  },
  {
    match: ["vps", "server", "instance", "ssh"],
    text: "VPS instances come with snapshots, monitoring, and SSH keys you manage from the VPS section. Resizing reboots the instance, so schedule it.",
  },
  {
    match: ["database", "db", "backup", "postgres", "mysql"],
    text: "Managed databases back up nightly and keep 7 days of restore points. You'll find them under Database, with Backups one level in.",
  },
  {
    match: ["run app", "runapp", "deploy", "container"],
    text: "Run App takes a container or a Git repo and runs it with autoscaling. Each subscription gets its own apps, domains, and logs.",
  },
  {
    match: ["organization", "org", "team", "member", "permission", "policy"],
    text: "Organization is where you invite people and write permission policies — pick the project, then the service, then the role that applies inside it.",
  },
  {
    match: ["token", "api key", "api"],
    text: "API Tokens are scoped per project and shown exactly once when created. Rotate rather than share, and revoke the moment one leaks.",
  },
  {
    match: ["support", "human", "agent", "help me", "contact"],
    text: "A real person can take over from here — support@sabay.com, or the Support card on the Dashboard opens a ticket with your account attached.",
  },
  {
    match: ["hello", "hi", "hey", "sok sabay"],
    text: "Hello! What are we building today?",
  },
  {
    match: ["thank", "thanks", "orkun"],
    text: "Any time. I'm down here whenever you need me.",
  },
];

const FALLBACK =
  "I don't know that one yet. I'm good on storage, databases, VPS, Run App, billing, balances, and permissions — or say \"support\" and I'll hand you to a person.";

/* What the bubble says before anyone has clicked. It's the greeting
   in one breath — long enough to say it can help, short enough to read
   without stopping what you were doing. */
const TEASER = "Need a hand? Ask me about storage, billing, or your balance.";

const QUICK_REPLIES = ["How do I top up?", "What's in Storage?", "Cancel a subscription"];

function replyTo(question: string): string {
  const q = question.toLowerCase();
  const hit = REPLIES.find((r) => r.match.some((word) => q.includes(word)));
  return hit ? hit.text : FALLBACK;
}

/* The three dots. A loop per dot, each a beat behind the last, which
   is the whole reason this is a component and not a CSS class: the
   delay has to come from the index. */
function TypingDots({ still }: { still: boolean }) {
  return (
    <span className="flex items-center gap-1 px-1 py-0.5">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500"
          animate={still ? { opacity: 0.6 } : { y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
          transition={
            still
              ? undefined
              : { duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }
          }
        />
      ))}
    </span>
  );
}

/* glow-avatar's stylesheet expects --background/--foreground to be whole
   colours; here they're hsl() triples, so its face and shadow vars are
   pointed at the resolved values instead of silently drawing nothing. */
const BOT_VARS = {
  "--bot-face": "hsl(var(--background))",
  "--bot-ground": "hsl(var(--foreground) / 0.07)",
  "--bot-ground-core": "hsl(var(--foreground) / 0.12)",
} as CSSProperties;

export function ChatBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  /* The dot on the launcher is about the greeting nobody has read yet.
     Once the panel has been opened it has been read, for good. */
  const [seen, setSeen] = useState(false);
  /* The bubble that says hello on its own. It gets one chance: opened,
     dismissed, or the page left — after that the corner stays quiet,
     because a greeting that keeps coming back is an advert. */
  const [teaser, setTeaser] = useState(false);
  const [teaserSpent, setTeaserSpent] = useState(false);
  /* The floating avatar can be sent away. It sits over the bottom-right
     of every page, which is exactly where a table's last row or a
     sticky action bar wants to be, so there has to be an out. Kept as a
     preference rather than page state: having to dismiss it again on
     every navigation would be its own nuisance, and Settings is where
     it can be brought back. */
  const { shown, setShown } = useAssistant();
  const still = useReducedMotion() ?? false;
  const nextId = useRef(1);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);

  /* A pending reply whose panel has closed should not land later on a
     different screen, and React will shout if it arrives after the
     unmount. One list, cleared on the way out. */
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const t of pending) window.clearTimeout(t);
    };
  }, []);

  /* Long enough that it arrives after you've started reading the page
     rather than on top of it landing. */
  useEffect(() => {
    if (teaserSpent) return;
    const t = window.setTimeout(() => setTeaser(true), 3500);
    timers.current.push(t);
    return () => window.clearTimeout(t);
  }, [teaserSpent]);

  useEffect(() => {
    if (!open) return;
    scroller.current?.scrollTo({
      top: scroller.current.scrollHeight,
      behavior: still ? "auto" : "smooth",
    });
  }, [messages, typing, open, still]);

  useEffect(() => {
    if (open) {
      setSeen(true);
      setTeaser(false);
      setTeaserSpent(true);
      const t = window.setTimeout(() => inputRef.current?.focus(), 250);
      timers.current.push(t);
    }
  }, [open]);

  /* Escape closes it the way it closes every other overlay here. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function send(text: string) {
    const question = text.trim();
    if (!question || typing) return;

    setMessages((prev) => [...prev, { id: nextId.current++, from: "me", text: question }]);
    setDraft("");
    setTyping(true);

    /* The pause is the point: an answer that appears the instant you
       press Enter reads as a lookup table, which is exactly what this
       is and exactly what it shouldn't feel like. */
    const t = window.setTimeout(() => {
      setTyping(false);
      setMessages((prev) => [...prev, { id: nextId.current++, from: "bot", text: replyTo(question) }]);
    }, 700 + Math.random() * 500);
    timers.current.push(t);
  }

  if (!shown) return null;

  return (
    <div className="group/corner fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            role="dialog"
            aria-label="Cloud+ assistant"
            initial={still ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.9 }}
            animate={still ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={still ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.94 }}
            transition={
              still
                ? { duration: 0.12 }
                : { type: "spring", stiffness: 420, damping: 32, mass: 0.8 }
            }
            style={{ transformOrigin: "bottom right" }}
            className="flex h-[460px] w-[min(22rem,calc(100vw-3rem))] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-950 dark:shadow-black/40"
          >
            {/* Header */}
            <div className="flex items-center gap-2.5 border-b border-zinc-200 bg-glow px-4 py-3 dark:border-zinc-800">
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center">
                {/* It thinks while it's composing a reply and looks
                    pleased the rest of the time — the same state the
                    typing dots below report, said with a face. */}
                <GlowAvatar
                  size={30}
                  label="Cloud+ Assistant"
                  emotion={typing ? "thinking" : "happy"}
                  activity="listening"
                  shape="pebble"
                  lookAround
                  followCursor
                  hoverGiggle
                  colors={["#FFFFFF", "#C8E2F7"]}
                  /* On the accent-coloured header the body goes white,
                     so the face has to invert too — left as the page
                     background it would be white on white. */
                  style={{ ...BOT_VARS, "--bot-face": "rgb(var(--glow-rgb))" } as CSSProperties}
                />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-glow bg-emerald-400" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-white">Cloud+ Assistant</span>
                <span className="block truncate text-[11px] text-white/70">
                  Always on · replies in seconds
                </span>
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="rounded-lg p-1.5 text-white/80 motion-safe:transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Transcript */}
            <div
              ref={scroller}
              className="flex-1 space-y-3 overflow-y-auto bg-zinc-50/60 px-4 py-4 dark:bg-zinc-900/40"
            >
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={still ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={
                    still ? { duration: 0.12 } : { type: "spring", stiffness: 500, damping: 34 }
                  }
                  className={"flex items-end gap-2 " + (m.from === "me" ? "justify-end" : "")}
                >
                  {m.from === "bot" && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-glow text-white shadow-[0_2px_10px_-2px] shadow-glow/60">
                      <Bot className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <span
                    className={
                      "max-w-[80%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed " +
                      (m.from === "me"
                        ? "rounded-br-sm bg-glow text-white"
                        : "rounded-bl-sm border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300")
                    }
                  >
                    {m.text}
                  </span>
                </motion.div>
              ))}

              <AnimatePresence>
                {typing && (
                  <motion.div
                    key="typing"
                    initial={still ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-end gap-2"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-glow text-white shadow-[0_2px_10px_-2px] shadow-glow/60">
                      <Bot className="h-3.5 w-3.5" />
                    </span>
                    <span className="rounded-2xl rounded-bl-sm border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <TypingDots still={still} />
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Openers, offered once — they're a way in, not a menu
                  to keep staring at after the conversation starts. */}
              {messages.length === 1 && !typing && (
                <div className="flex flex-wrap gap-1.5 pl-8 pt-1">
                  {QUICK_REPLIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => send(q)}
                      className="rounded-full border border-glow/30 bg-white px-2.5 py-1 text-[11.5px] font-medium text-glow motion-safe:transition-colors hover:bg-glow/5 dark:bg-zinc-900 dark:hover:bg-glow/10"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
              className="flex items-center gap-2 border-t border-zinc-200 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about anything in Cloud+..."
                aria-label="Message the assistant"
                className="min-w-0 flex-1 bg-transparent text-[13px] text-zinc-700 outline-none placeholder:text-zinc-400 dark:text-zinc-200 dark:placeholder:text-zinc-600"
              />
              <motion.button
                type="submit"
                disabled={!draft.trim() || typing}
                aria-label="Send message"
                whileHover={still || !draft.trim() ? undefined : { scale: 1.08 }}
                whileTap={still || !draft.trim() ? undefined : { scale: 0.92 }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-glow text-white motion-safe:transition-opacity disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/40"
              >
                <Send className="h-3.5 w-3.5" />
              </motion.button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The unprompted hello. It sits where the panel will open, so
          clicking it feels like the bubble growing into the window
          rather than one thing replacing another. */}
      <AnimatePresence>
        {teaser && !open && (
          <motion.div
            key="teaser"
            initial={still ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.9 }}
            animate={still ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={still ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.94 }}
            transition={
              still
                ? { duration: 0.12 }
                : { type: "spring", stiffness: 460, damping: 30, mass: 0.7 }
            }
            style={{ transformOrigin: "bottom right" }}
            className="relative flex w-[min(17rem,calc(100vw-3rem))] items-start gap-2.5 rounded-2xl rounded-br-md border border-zinc-200 bg-white p-3 pr-7 text-left shadow-xl shadow-zinc-900/10 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/40"
          >
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex flex-1 items-start gap-2.5 text-left focus-visible:outline-none"
            >
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
                <GlowAvatar size={26} label="" shape="pebble" emotion="happy" lookAround style={BOT_VARS} />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  Cloud+ Assistant
                </span>
                <span className="mt-0.5 block text-[13px] leading-snug text-zinc-700 dark:text-zinc-300">
                  {TEASER}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTeaser(false);
                setTeaserSpent(true);
              }}
              aria-label="Dismiss message"
              className="absolute right-1.5 top-1.5 rounded-md p-1 text-zinc-400 motion-safe:transition-colors hover:bg-zinc-100 hover:text-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
            >
              <X className="h-3 w-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Launcher */}
      <div className="relative">
        <motion.button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close assistant" : "Open assistant"}
          aria-expanded={open}
          whileHover={still ? undefined : { scale: 1.07 }}
          whileTap={still ? undefined : { scale: 0.93 }}
          animate={
            still || open || seen
              ? { y: 0 }
              : /* Before anyone has opened it, it breathes — just enough
                   to be noticed in the corner of an eye, slow enough not
                   to nag. */
                { y: [0, -5, 0] }
          }
          transition={
            still || open || seen
              ? { type: "spring", stiffness: 400, damping: 28 }
              : { duration: 2.6, repeat: Infinity, ease: "easeInOut" }
          }
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-glow text-white shadow-[0_6px_28px_-4px] shadow-glow/55 ring-1 ring-inset ring-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950"
        >
          {/* The ring is the "I'm live" signal. It stops once the panel
              is open, because by then you've found it. */}
          {!still && !open && (
            <motion.span
              aria-hidden
              className="absolute inset-0 rounded-full border-2 border-glow"
              animate={{ scale: [1, 1.45], opacity: [0.5, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
            />
          )}

          <AnimatePresence mode="wait" initial={false}>
            {open ? (
              <motion.span
                key="close"
                initial={still ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.6 }}
                animate={still ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
                exit={still ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.6 }}
                transition={{ duration: 0.18 }}
              >
                <X className="h-6 w-6" />
              </motion.span>
            ) : (
              <motion.span
                key="bot"
                initial={still ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.6 }}
                animate={still ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
                exit={still ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.6 }}
                transition={{ duration: 0.18 }}
                className="relative"
              >
                <GlowAvatar
                  size={38}
                  label=""
                  shape="pebble"
                  emotion={typing ? "thinking" : "happy"}
                  activity="listening"
                  lookAround
                  followCursor
                  colors={["#FFFFFF", "#C8E2F7"]}
                  style={{ ...BOT_VARS, "--bot-face": "rgb(var(--glow-rgb))" } as CSSProperties}
                />
                {!still && (
                  <motion.span
                    aria-hidden
                    className="absolute -right-2 -top-2"
                    animate={{ opacity: [0.35, 1, 0.35], scale: [0.85, 1.1, 0.85] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <Sparkles className="h-3 w-3 text-amber-300" />
                  </motion.span>
                )}
              </motion.span>
            )}
          </AnimatePresence>

          {/* A target this small needs its own hit area, so it's a sibling
              of the launcher rather than nested inside that button. */}
          {/* One unread message — the greeting — until it's been opened. */}
          {!open && !seen && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-red-500 text-[9px] font-bold leading-none dark:border-zinc-950">
              1
            </span>
          )}
        </motion.button>

        {!open && (
          <button
            type="button"
            onClick={() => setShown(false)}
            aria-label="Hide assistant"
            title="Hide assistant"
            className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-500 opacity-0 shadow-sm motion-safe:transition-opacity hover:text-zinc-800 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/40 group-hover/corner:opacity-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}
