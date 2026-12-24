import { useRef, useState } from "react";

import { Check } from "@/components/animate-ui/icons/check";
import { Info } from "@/components/animate-ui/icons/info";

import { CopyIconButton } from "../../components/atoms";
import { caretPosition, checkYaml } from "./vpsCloudConfigs";

/* ------------------------------------------------------------------ *
 * The YAML editor used by the Add Cloud Config dialog.
 *
 * A real textarea with a highlighted <pre> sitting exactly under it:
 * the textarea keeps its own caret, selection, undo stack and native
 * typing behaviour, and only its text is made transparent so the
 * colours below show through. Anything cleverer (contenteditable, a
 * third-party editor) buys syntax colour at the price of every one of
 * those, which a config you paste in once doesn't justify.
 *
 * The two layers only stay aligned while they share font, size, line
 * height and padding exactly — hence the shared TEXT_STYLE below. Edit
 * one, edit both.
 * ------------------------------------------------------------------ */

const TEXT_STYLE = "font-mono text-[12.5px] leading-5";
const PAD = "px-3 py-2.5";

type Token = { text: string; cls: string };

const KEY = /^(\s*)([\w.$-]+)(\s*:)(.*)$/;
const LIST = /^(\s*)(-\s*)(.*)$/;

const KEY_CLS = "text-[#1C75BC] dark:text-[#6FA8D8]";
const PUNCT_CLS = "text-zinc-400 dark:text-zinc-500";
const NUM_CLS = "text-amber-600 dark:text-amber-400";
const STR_CLS = "text-emerald-700 dark:text-emerald-400";
const PLAIN_CLS = "text-zinc-700 dark:text-zinc-300";

/** A scalar's colour: the literals that mean something to cloud-init
    read as values, everything else as text. */
function valueTokens(value: string): Token[] {
  if (value.trim() === "") return [{ text: value, cls: PLAIN_CLS }];
  const trimmed = value.trim();
  const literal = /^(true|false|yes|no|null|~|-?\d+(\.\d+)?)$/i.test(trimmed);
  const block = /^[|>][+-]?$/.test(trimmed);
  return [{ text: value, cls: block ? PUNCT_CLS : literal ? NUM_CLS : STR_CLS }];
}

function tokenize(line: string): Token[] {
  if (line.trim().startsWith("#")) return [{ text: line, cls: PUNCT_CLS }];

  const list = LIST.exec(line);
  if (list) {
    const [, indent, dash, rest] = list;
    return [
      { text: indent, cls: PLAIN_CLS },
      { text: dash, cls: PUNCT_CLS },
      ...tokenize(rest),
    ];
  }

  const key = KEY.exec(line);
  if (key) {
    const [, indent, name, colon, rest] = key;
    return [
      { text: indent, cls: PLAIN_CLS },
      { text: name, cls: KEY_CLS },
      { text: colon, cls: PUNCT_CLS },
      ...valueTokens(rest),
    ];
  }

  return [{ text: line, cls: PLAIN_CLS }];
}

export function CloudConfigEditor({
  value,
  onChange,
  id,
}: {
  value: string;
  onChange: (next: string) => void;
  id?: string;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const highlight = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const [caret, setCaret] = useState({ line: 1, col: 1 });

  const lines = value.split("\n");
  const check = checkYaml(value);

  /* The caret is read from the DOM rather than tracked in state on
     every keystroke: selectionStart is the truth, and React has no
     event that reports it for all of click, arrow keys and typing. */
  function syncCaret() {
    const el = textarea.current;
    if (el) setCaret(caretPosition(el.value, el.selectionStart));
  }

  function syncScroll() {
    const el = textarea.current;
    if (!el) return;
    if (highlight.current) {
      highlight.current.scrollTop = el.scrollTop;
      highlight.current.scrollLeft = el.scrollLeft;
    }
    if (gutter.current) gutter.current.scrollTop = el.scrollTop;
  }

  return (
    <div
      className={
        "overflow-hidden rounded-lg border bg-white focus-within:ring-2 focus-within:ring-[#1C75BC]/30 dark:bg-zinc-950 " +
        (check.ok
          ? "border-zinc-200 dark:border-zinc-800"
          : "border-red-300 dark:border-red-900")
      }
    >
      {/* Title bar — says what this box expects, and offers the one
          action you want on a config you didn't write. */}
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          YAML
        </span>
        <CopyIconButton value={value} label="cloud config" iconClassName="h-3.5 w-3.5" />
      </div>

      <div className="flex max-h-[220px] min-h-[220px]">
        {/* Gutter. overflow-hidden, scrolled from the textarea — it has
            no scrollbar of its own to get out of step. */}
        <div
          ref={gutter}
          aria-hidden
          className={
            "shrink-0 select-none overflow-hidden border-r border-zinc-200 bg-zinc-50/70 py-2.5 pl-2.5 pr-2 text-right text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-600 " +
            TEXT_STYLE
          }
        >
          {lines.map((_, i) => (
            <div key={i} className={check.line === i + 1 ? "text-red-500" : undefined}>
              {i + 1}
            </div>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          <pre
            ref={highlight}
            aria-hidden
            className={`pointer-events-none absolute inset-0 overflow-hidden whitespace-pre ${PAD} ${TEXT_STYLE}`}
          >
            {lines.map((line, i) => (
              <div key={i}>
                {tokenize(line).map((t, j) => (
                  <span key={j} className={t.cls}>
                    {t.text}
                  </span>
                ))}
                {/* An empty line still needs height, and a zero-width
                    space is the cheapest way to give it one. */}
                {line === "" ? "\u200b" : null}
              </div>
            ))}
          </pre>

          <textarea
            id={id}
            ref={textarea}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              syncCaret();
            }}
            onScroll={syncScroll}
            onKeyUp={syncCaret}
            onClick={syncCaret}
            onKeyDown={(e) => {
              /* Tab is invalid in YAML and would otherwise leave the
                 field, so it inserts the two spaces you meant. */
              if (e.key === "Tab") {
                e.preventDefault();
                const el = e.currentTarget;
                const { selectionStart: s, selectionEnd: t } = el;
                const next = `${value.slice(0, s)}  ${value.slice(t)}`;
                onChange(next);
                requestAnimationFrame(() => {
                  el.selectionStart = el.selectionEnd = s + 2;
                  syncCaret();
                });
              }
            }}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            aria-label="Cloud config YAML"
            className={`relative h-full w-full resize-none overflow-auto whitespace-pre bg-transparent text-transparent caret-zinc-900 outline-none dark:caret-zinc-100 ${PAD} ${TEXT_STYLE}`}
          />
        </div>
      </div>

      {/* Status line. It reports what the check can actually tell you —
          structure — and says so, rather than claiming the document
          parsed. */}
      <div className="flex items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
        {check.ok ? (
          <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="h-3.5 w-3.5" />
            Looks valid
          </span>
        ) : (
          <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-medium text-red-600 dark:text-red-400">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{check.message}</span>
          </span>
        )}
        <span className="shrink-0 font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
          Ln {caret.line}, Col {caret.col} · {lines.length} line{lines.length === 1 ? "" : "s"}
        </span>
      </div>
    </div>
  );
}
