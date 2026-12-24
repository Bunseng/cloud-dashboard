import type { ReactNode } from "react";

import { Check, Moon, Sun } from "lucide-react";

import { PILL_TABS_LIST_CLASS, PILL_TAB_TRIGGER_CLASS } from "@/components/atoms";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTheme } from "../context/ThemeContext";
import { useAssistant } from "../context/AssistantContext";
import { SIDEBAR_STYLES, useSidebarStyle } from "../context/SidebarStyleContext";
import type { SidebarStyle } from "../context/SidebarStyleContext";

/* ------------------------------------------------------------------ *
 * Settings — reachable from the sidebar's Manage group. Everything on
 * this page is a preference of this browser's, which is why it sits
 * outside the access policy that gates the rest of Manage.
 * ------------------------------------------------------------------ */

function StylePreview({ id }: { id: SidebarStyle }) {
  /* A drawing, not a live sidebar: a real one would need a project,
     a route and an access policy to render, and at this size none of
     that would be legible anyway. What has to come across is the one
     thing that differs — how the selection is drawn. */
  const rows = id === "classic" ? [0, 1, 2] : [0, 1, 2, 3];
  const active = 1;
  return (
    <div className="flex h-[104px] w-full gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/50">
      <div className="relative flex w-full flex-col gap-1.5">
        {id === "rail" && (
          <span
            aria-hidden
            className="absolute inset-y-0 left-1 w-px border-l border-dashed border-zinc-400/60 dark:border-zinc-500/60"
          />
        )}
        {rows.map((row) => {
          const on = row === active;
          return (
            <span
              key={row}
              aria-hidden
              className={
                "relative ml-3 flex h-[18px] items-center gap-1.5 rounded-[5px] px-1.5 " +
                (on
                  ? id === "rail"
                    ? "bg-glow/10 shadow-[inset_0_0_0_1px] shadow-glow/20"
                    : "shadow-[inset_0_0_0_1px] shadow-glow/45"
                  : "")
              }
            >
              {id === "rail" && on && (
                <span className="absolute -left-[9px] h-1 w-1 rounded-full bg-glow" />
              )}
              {id === "classic" && (
                /* The fold: Classic's rows open rather than lead
                   somewhere directly, which is the one thing that
                   separates it from the other two. */
                <span
                  className={
                    "absolute right-1.5 h-0 w-0 border-y-[3px] border-l-[4px] border-y-transparent " +
                    (on ? "border-l-glow" : "border-l-zinc-300 dark:border-l-zinc-700")
                  }
                />
              )}
              <span
                className={
                  "h-1.5 w-1.5 shrink-0 rounded-[2px] " +
                  (on ? "bg-glow" : "bg-zinc-300 dark:bg-zinc-700")
                }
              />
              <span
                className={
                  "h-1 rounded-full " +
                  (on ? "w-10 bg-glow/60" : "w-8 bg-zinc-300 dark:bg-zinc-700")
                }
              />
            </span>
          );
        })}
      </div>
    </div>
  );
}

function SidebarStyleSection() {
  const { style, setStyle } = useSidebarStyle();

  return (
    <Section
      title="Sidebar style"
      description="All three show the same pages. Pick whichever reads better to you — the choice is kept in this browser."
    >
      {/* A radiogroup rather than a <select>: each option needs a
          picture to mean anything. */}
      <div role="radiogroup" aria-label="Sidebar style" className="grid gap-3 sm:grid-cols-3">
        {SIDEBAR_STYLES.map((option) => {
          const selected = style === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setStyle(option.id)}
              className={
                "group rounded-xl border p-3 text-left motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/40 " +
                (selected
                  ? "border-glow/50 bg-glow/[0.04]"
                  : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700")
              }
            >
              <StylePreview id={option.id} />

              <div className="mt-3 flex items-start gap-2">
                <span
                  aria-hidden
                  className={
                    "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border " +
                    (selected
                      ? "border-glow bg-glow text-white"
                      : "border-zinc-300 dark:border-zinc-600")
                  }
                >
                  {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-zinc-500 dark:text-zinc-400">
                    {option.description}
                  </span>
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

/* The same card shell for every section, so a tab reads as a stack of
   settings rather than a page of differently-dressed boxes. */
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
      <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">{description}</p>
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function ColourModeSection() {
  const { dark, setDark } = useTheme();
  const options = [
    { id: false, label: "Light", Icon: Sun },
    { id: true, label: "Dark", Icon: Moon },
  ];
  return (
    <Section
      title="Colour mode"
      description="The same switch as the one in the top bar; it starts on whatever your system prefers."
    >
      <div role="radiogroup" aria-label="Colour mode" className="flex gap-2">
        {options.map((option) => {
          const selected = dark === option.id;
          return (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setDark(option.id)}
              className={
                "flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/40 " +
                (selected
                  ? "border-glow/50 bg-glow/[0.06] font-medium text-glow"
                  : "border-zinc-200 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-700")
              }
            >
              <option.Icon className="h-4 w-4" />
              {option.label}
            </button>
          );
        })}
      </div>
    </Section>
  );
}

function AssistantSection() {
  const { shown, setShown } = useAssistant();
  return (
    <Section
      title="Floating assistant"
      description="The round avatar in the bottom-right corner. Dismissing it from the corner turns this off; this is how it comes back."
    >
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        onClick={() => setShown(!shown)}
        className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/40 rounded-lg"
      >
        <span
          aria-hidden
          className={
            "relative h-5 w-9 shrink-0 rounded-full motion-safe:transition-colors " +
            (shown ? "bg-glow" : "bg-zinc-300 dark:bg-zinc-700")
          }
        >
          <span
            className={
              "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm motion-safe:transition-[left] " +
              (shown ? "left-[18px]" : "left-0.5")
            }
          />
        </span>
        <span className="text-[13px] text-zinc-700 dark:text-zinc-300">
          {shown ? "Shown on every page" : "Hidden"}
        </span>
      </button>
    </Section>
  );
}

const TABS = [
  { key: "theme", label: "Theme" },
  { key: "assistant", label: "Assistant" },
];

export function SettingsPage() {
  return (
    <div>
      <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
        Settings
      </h1>

      <Tabs defaultValue="theme" className="mt-7">
        <TabsList className={PILL_TABS_LIST_CLASS}>
          {TABS.map((t) => (
            <TabsTrigger key={t.key} value={t.key} className={PILL_TAB_TRIGGER_CLASS}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Theme holds everything about how the app looks, one section
            per decision. */}
        <TabsContent value="theme" className="mt-6 space-y-5">
          <ColourModeSection />
          <SidebarStyleSection />
        </TabsContent>

        <TabsContent value="assistant" className="mt-6 space-y-5">
          <AssistantSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}
