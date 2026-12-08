import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Cpu,
  Globe,
  HardDrive,
  MapPin,
  MemoryStick,
  Network,
  Power,
  RotateCw,
  Server,
  Terminal,
} from "lucide-react";

import { useState } from "react";

import { ChevronRight } from "@/components/animate-ui/icons/chevron-right";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  ClickableSurface,
  PILL_TABS_LIST_CLASS,
  PILL_TAB_TRIGGER_CLASS,
} from "../../components/atoms";
import { getTierTheme } from "../../data/pricing";
import { VpsSubscriptionCard, type VpsSubscriptionCardData } from "./VpsSubscriptionCards";

/* ------------------------------------------------------------------ *
 * Card samples — five ways to draw one VPS subscription, side by side
 * on the same data so they can be compared rather than imagined.
 *
 * They differ in what they put first: the machine, the shell you'd
 * open on it, the density of a fleet, the money, or the plan. Only one
 * of them ends up in the product; this page exists to make that choice
 * from something real.
 * ------------------------------------------------------------------ */

const SAMPLE: VpsSubscriptionCardData = {
  instanceName: "VPS Instance 1",
  index: 1,
  hostname: "vps-01.cloudplus.test",
  os: "Ubuntu 24.04 LTS",
  region: "Phnom Penh, KH",
  planName: "Standard",
  priceKHR: 80000,
  cpu: "2 Core",
  memory: "4 GB",
  storage: "80 GB",
  provisioned: true,
  renewsOn: "Aug 2, 2026",
  daysLeft: 18,
};

const SAMPLE_B: VpsSubscriptionCardData = {
  ...SAMPLE,
  instanceName: "VPS Instance 2",
  index: 2,
  hostname: "api-worker-02.cloudplus.test",
  os: "Debian 12",
  planName: "Premium",
  priceKHR: 160000,
  cpu: "4 Core",
  memory: "8 GB",
  storage: "160 GB",
  daysLeft: 8,
};

/* ------------------------------------------------------------------ *
 * B — Console. The card looks like the thing you'd open on it: a dark
 * title bar with the hostname as a prompt. Reads instantly as "a
 * machine", but it's a strong visual that fights the rest of the app.
 * ------------------------------------------------------------------ */

function ConsoleCard({ data, onOpen }: { data: VpsSubscriptionCardData; onOpen: () => void }) {
  const theme = getTierTheme(data.planName);
  return (
    <ClickableSurface
      onClick={onOpen}
      className="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white motion-safe:transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="flex items-center gap-2 bg-zinc-900 px-4 py-2.5 dark:bg-black">
        <Terminal className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <p className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-zinc-100">
          <span className="text-emerald-400">root@</span>
          {data.hostname}
        </p>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
            Subscription {data.index}
          </p>
          <Badge
            className={
              "shrink-0 border-transparent px-2 py-0 text-[10px] font-bold text-white hover:opacity-100 " +
              theme.badge
            }
          >
            {data.planName.toUpperCase()}
          </Badge>
        </div>

        <dl className="mt-3 space-y-1.5 font-mono text-[12px]">
          {[
            ["os", data.os],
            ["cpu", `${data.cpu} · ${data.memory} · ${data.storage}`],
            ["region", data.region ?? "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="w-[52px] shrink-0 text-zinc-400">{k}</dt>
              <dd className="min-w-0 flex-1 truncate text-zinc-700 dark:text-zinc-200">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <p className="text-[13px] font-bold text-zinc-900 dark:text-zinc-50">
            {data.priceKHR.toLocaleString()}
            <span className="ml-1 text-[11px] font-medium text-zinc-400">KHR/mo</span>
          </p>
          <span className="flex items-center gap-1 text-[12.5px] font-medium text-[#1C75BC] dark:text-[#6FA8D8]">
            Open server
            <ChevronRight className="h-3.5 w-3.5" animateOnHover animateOnTap />
          </span>
        </div>
      </div>
    </ClickableSurface>
  );
}

/* ------------------------------------------------------------------ *
 * C — Dense row. Built for a fleet: three or four fit where two of the
 * others do, and everything sits on one line you scan down a column.
 * Loses the spec tiles, so sizing becomes something you read, not see.
 * ------------------------------------------------------------------ */

function DenseCard({ data, onOpen }: { data: VpsSubscriptionCardData; onOpen: () => void }) {
  const theme = getTierTheme(data.planName);
  return (
    <ClickableSurface
      onClick={onOpen}
      className="flex cursor-pointer items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 motion-safe:transition-all hover:border-[#1C75BC]/40 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
    >
      <span
        className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-lg " + theme.chip}
      >
        <Server className={"h-4 w-4 " + theme.icon} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <p className="min-w-0 truncate font-mono text-[13.5px] font-semibold text-zinc-900 dark:text-zinc-50">
            {data.hostname}
          </p>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
        </div>
        <p className="mt-0.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
          Subscription {data.index} · {data.os} · {data.cpu} · {data.memory} · {data.storage}
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className="whitespace-nowrap text-[13px] font-bold text-zinc-900 dark:text-zinc-50">
          {data.priceKHR.toLocaleString()}
          <span className="ml-1 text-[11px] font-medium text-zinc-400">KHR/mo</span>
        </p>
        <p className="mt-0.5 whitespace-nowrap text-[11.5px] text-zinc-500 dark:text-zinc-400">
          Renews in {data.daysLeft} days
        </p>
      </div>

      <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" animateOnHover animateOnTap />
    </ClickableSurface>
  );
}

/* ------------------------------------------------------------------ *
 * D — Billing-first. The price leads, the machine follows. Honest
 * about what a "subscription" list is, but it buries the hostname —
 * wrong way round for a page you open to find a server.
 * ------------------------------------------------------------------ */

function BillingCard({ data, onOpen }: { data: VpsSubscriptionCardData; onOpen: () => void }) {
  const theme = getTierTheme(data.planName);
  return (
    <ClickableSurface
      onClick={onOpen}
      className="flex cursor-pointer flex-col rounded-xl border border-zinc-200 bg-white p-5 motion-safe:transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
            Subscription {data.index}
          </p>
          <p className="mt-1 text-[24px] font-bold leading-none text-zinc-900 dark:text-zinc-50">
            {data.priceKHR.toLocaleString()}
            <span className="ml-1 text-[12px] font-medium text-zinc-400">KHR/mo</span>
          </p>
        </div>
        <Badge
          className={
            "shrink-0 border-transparent font-bold text-white hover:opacity-100 " + theme.badge
          }
        >
          {data.planName.toUpperCase()}
        </Badge>
      </div>

      <p className="mt-1.5 flex items-center gap-1 text-[12px] text-zinc-500 dark:text-zinc-400">
        <Clock className="h-3 w-3" />
        Renews {data.renewsOn} · {data.daysLeft} days left
      </p>

      <div className="mt-4 space-y-1.5 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
        <p className="flex items-center gap-1.5 truncate font-mono text-[12.5px] font-semibold text-zinc-900 dark:text-zinc-100">
          <Server className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          {data.hostname}
        </p>
        <p className="flex items-center gap-1.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
          <Globe className="h-3.5 w-3.5 shrink-0" />
          {data.os}
        </p>
        <p className="flex items-center gap-1.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
          <Cpu className="h-3.5 w-3.5 shrink-0" />
          {data.cpu} · {data.memory} · {data.storage}
        </p>
      </div>

      <span className="mt-4 flex items-center gap-1 text-[13px] font-medium text-[#1C75BC] dark:text-[#6FA8D8]">
        Open server
        <ChevronRight className="h-3.5 w-3.5" animateOnHover animateOnTap />
      </span>
    </ClickableSurface>
  );
}

/* ------------------------------------------------------------------ *
 * E — Rail. A coloured plan rail down the left edge instead of across
 * the top, which frees the whole card for content and makes the plan
 * readable from the side at a glance across a grid.
 * ------------------------------------------------------------------ */

function RailCard({ data, onOpen }: { data: VpsSubscriptionCardData; onOpen: () => void }) {
  const theme = getTierTheme(data.planName);
  return (
    <ClickableSurface
      onClick={onOpen}
      className="flex cursor-pointer overflow-hidden rounded-xl border border-zinc-200 bg-white motion-safe:transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className={"flex w-9 shrink-0 items-center justify-center " + theme.badge}>
        <span className="rotate-180 text-[10px] font-bold uppercase tracking-[0.2em] text-white [writing-mode:vertical-rl]">
          {data.planName}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[11px] font-medium uppercase tracking-wide text-zinc-400">
            Subscription {data.index}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11.5px] font-medium text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Running
          </span>
        </div>

        <p className="mt-1 truncate font-mono text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
          {data.hostname}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
          {[
            [Globe, data.os],
            [MapPin, data.region ?? "—"],
            [Cpu, `${data.cpu} vCPU`],
            [MemoryStick, data.memory],
            [HardDrive, data.storage],
            [Clock, `${data.daysLeft} days left`],
          ].map(([Icon, value], i) => {
            const I = Icon as typeof Cpu;
            return (
              <p
                key={i}
                className="flex min-w-0 items-center gap-1.5 text-zinc-600 dark:text-zinc-300"
              >
                <I className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                <span className="truncate">{value as string}</span>
              </p>
            );
          })}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
          <p className="text-[14px] font-bold text-zinc-900 dark:text-zinc-50">
            {data.priceKHR.toLocaleString()}
            <span className="ml-1 text-[11px] font-medium text-zinc-400">KHR/mo</span>
          </p>
          <span className="flex items-center gap-1 text-[13px] font-medium text-[#1C75BC] dark:text-[#6FA8D8]">
            Open server
            <ChevronRight className="h-3.5 w-3.5" animateOnHover animateOnTap />
          </span>
        </div>
      </div>
    </ClickableSurface>
  );
}

/* ------------------------------------------------------------------ *
 * The detail pages.
 *
 * A card is half a decision — what matters as much is what opening it
 * leads to, and a card style that can't carry into its own page isn't
 * a style, it's a one-off. So each sample has the screen behind it,
 * drawn in the same language: the console card opens a console page,
 * the billing card opens an invoice-shaped one, the rail card keeps
 * its rail. Same server, same facts, five readings of them.
 * ------------------------------------------------------------------ */

const DETAIL_EXTRA: Record<
  number,
  { ip: string; created: string; cpuPct: number; memPct: number; diskPct: number }
> = {
  1: { ip: "103.11.22.41", created: "Jan 14, 2026", cpuPct: 18, memPct: 46, diskPct: 61 },
  2: { ip: "103.11.22.58", created: "Mar 2, 2026", cpuPct: 64, memPct: 71, diskPct: 38 },
};

function detailExtra(index: number) {
  return DETAIL_EXTRA[index] ?? DETAIL_EXTRA[1];
}

/* Back out of a detail into the cards it came from. Shared across all
   five so the samples differ in their page, not in how you leave it. */
function DetailShell({ onBack, children }: { onBack: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 text-[13px] font-medium text-zinc-500 motion-safe:transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:text-zinc-400 dark:hover:text-zinc-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to cards
      </button>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function UsageBar({ label, pct, tone }: { label: string; pct: number; tone: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="text-[12.5px] font-semibold text-zinc-900 dark:text-zinc-50">{pct}%</p>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className={"h-full rounded-full " + tone} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* A — the card's own grammar, scaled up: hostname as the headline and
   the specs as the same tiles, so the page is the card opened out. */
function MachineDetail({ data }: { data: VpsSubscriptionCardData }) {
  const theme = getTierTheme(data.planName);
  const extra = detailExtra(data.index);

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className={"h-1.5 w-full " + theme.badge} />
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
              Subscription {data.index}
            </p>
            <h3 className="mt-1 truncate font-mono text-[20px] font-bold text-zinc-900 dark:text-zinc-50">
              {data.hostname}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Running
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span className="text-zinc-600 dark:text-zinc-300">{data.os}</span>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span className="text-zinc-600 dark:text-zinc-300">{data.region}</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Badge
              className={
                "border-transparent font-bold text-white hover:opacity-100 " + theme.badge
              }
            >
              {data.planName.toUpperCase()}
            </Badge>
            <Button variant="outline" className="h-9 px-3 text-[13px]">
              <RotateCw className="mr-1.5 h-3.5 w-3.5" />
              Restart
            </Button>
            <Button variant="brand" className="h-9 px-3 text-[13px]">
              <Terminal className="mr-1.5 h-3.5 w-3.5" />
              Console
            </Button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <SpecBox icon={Cpu} label="vCPU" value={data.cpu} />
          <SpecBox icon={MemoryStick} label="RAM" value={data.memory} />
          <SpecBox icon={HardDrive} label="Disk" value={data.storage} />
          <SpecBox icon={Network} label="Public IP" value={extra.ip} mono />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">
              Last 24 hours
            </p>
            <div className="mt-3 space-y-3">
              <UsageBar label="CPU" pct={extra.cpuPct} tone="bg-[#1C75BC]" />
              <UsageBar label="Memory" pct={extra.memPct} tone="bg-violet-500" />
              <UsageBar label="Disk" pct={extra.diskPct} tone="bg-amber-500" />
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
            <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">
              Subscription
            </p>
            <p className="mt-2 text-[22px] font-bold leading-none text-zinc-900 dark:text-zinc-50">
              {data.priceKHR.toLocaleString()}
              <span className="ml-1 text-[12px] font-medium text-zinc-400">KHR/mo</span>
            </p>
            <dl className="mt-3 space-y-1.5 text-[12.5px]">
              <DetailRow label="Renews" value={`${data.renewsOn} · ${data.daysLeft} days`} />
              <DetailRow label="Created" value={extra.created} />
              <DetailRow label="Plan" value={data.planName} />
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

function SpecBox({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: typeof Cpu;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-zinc-50 px-3 py-2.5 dark:bg-zinc-900">
      <p className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wide text-zinc-400">
        <Icon className="h-3 w-3 shrink-0" />
        {label}
      </p>
      <p
        className={
          "mt-0.5 truncate text-[14px] font-semibold text-zinc-900 dark:text-zinc-100 " +
          (mono ? "font-mono text-[13px]" : "")
        }
      >
        {value}
      </p>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium text-zinc-900 dark:text-zinc-100">
        {value}
      </dd>
    </div>
  );
}

/* B — the page the console card promises: the same dark prompt bar,
   now running the full width, with everything below it in mono. */
function ConsoleDetail({ data }: { data: VpsSubscriptionCardData }) {
  const theme = getTierTheme(data.planName);
  const extra = detailExtra(data.index);

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex flex-wrap items-center gap-3 bg-zinc-900 px-5 py-3.5 dark:bg-black">
        <Terminal className="h-4 w-4 shrink-0 text-emerald-400" />
        <p className="min-w-0 flex-1 truncate font-mono text-[14px] text-zinc-100">
          <span className="text-emerald-400">root@</span>
          {data.hostname}
          <span className="text-zinc-500">:~#</span>
        </p>
        <Badge
          className={
            "shrink-0 border-transparent px-2 py-0 text-[10px] font-bold text-white hover:opacity-100 " +
            theme.badge
          }
        >
          {data.planName.toUpperCase()}
        </Badge>
        <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11.5px] text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          up 42d
        </span>
      </div>

      <div className="grid grid-cols-1 gap-0 lg:grid-cols-[1fr_1fr]">
        <dl className="space-y-2 border-zinc-100 p-5 font-mono text-[12.5px] dark:border-zinc-800 lg:border-r">
          {[
            ["hostname", data.hostname],
            ["os", data.os],
            ["region", data.region ?? "—"],
            ["ipv4", extra.ip],
            ["cpu", `${data.cpu} (${extra.cpuPct}% used)`],
            ["memory", `${data.memory} (${extra.memPct}% used)`],
            ["disk", `${data.storage} (${extra.diskPct}% used)`],
            ["created", extra.created],
            ["renews", `${data.renewsOn} (${data.daysLeft}d)`],
            ["price", `${data.priceKHR.toLocaleString()} KHR/mo`],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-[72px] shrink-0 text-zinc-400">{k}</dt>
              <dd className="min-w-0 flex-1 truncate text-zinc-700 dark:text-zinc-200">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="p-5">
          <p className="font-mono text-[11px] uppercase tracking-wide text-zinc-400">
            recent activity
          </p>
          <ul className="mt-2.5 space-y-2 font-mono text-[12px]">
            {[
              ["12:04", "sshd: accepted publickey for root"],
              ["09:31", "apt: 4 packages upgraded"],
              ["02:00", "backup: snapshot complete (12.4 GB)"],
              ["Mar 2", "system: instance provisioned"],
            ].map(([t, line]) => (
              <li key={line} className="flex gap-3">
                <span className="w-[52px] shrink-0 text-zinc-400">{t}</span>
                <span className="min-w-0 flex-1 truncate text-zinc-600 dark:text-zinc-300">
                  {line}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="brand" className="h-9 px-3 font-mono text-[12.5px]">
              ssh
            </Button>
            <Button variant="outline" className="h-9 px-3 font-mono text-[12.5px]">
              reboot
            </Button>
            <Button variant="outline" className="h-9 px-3 font-mono text-[12.5px]">
              shutdown
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* C — dense all the way down: no cards inside the card, just rows you
   scan. The page a fleet operator would want behind a fleet list. */
function DenseDetail({ data }: { data: VpsSubscriptionCardData }) {
  const theme = getTierTheme(data.planName);
  const extra = detailExtra(data.index);

  const rows: [string, string][] = [
    ["Status", "Running"],
    ["Operating system", data.os],
    ["Region", data.region ?? "—"],
    ["Public IP", extra.ip],
    ["vCPU", `${data.cpu} · ${extra.cpuPct}% used`],
    ["Memory", `${data.memory} · ${extra.memPct}% used`],
    ["Storage", `${data.storage} · ${extra.diskPct}% used`],
    ["Plan", data.planName],
    ["Price", `${data.priceKHR.toLocaleString()} KHR/mo`],
    ["Created", extra.created],
    ["Renews", `${data.renewsOn} · ${data.daysLeft} days left`],
  ];

  return (
    <div className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex flex-wrap items-center gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
        <span
          className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-lg " + theme.chip}
        >
          <Server className={"h-4 w-4 " + theme.icon} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-[14px] font-semibold text-zinc-900 dark:text-zinc-50">
            {data.hostname}
          </p>
          <p className="truncate text-[12px] text-zinc-500 dark:text-zinc-400">
            Subscription {data.index} · {data.planName} · {data.os}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" className="h-8 px-2.5 text-[12.5px]">
            <RotateCw className="mr-1.5 h-3.5 w-3.5" />
            Restart
          </Button>
          <Button variant="brand" className="h-8 px-2.5 text-[12.5px]">
            Console
          </Button>
        </div>
      </div>

      <dl className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline gap-3 px-4 py-2">
            <dt className="w-[150px] shrink-0 text-[12.5px] text-zinc-500 dark:text-zinc-400">
              {label}
            </dt>
            <dd className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-zinc-900 dark:text-zinc-100">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* D — billing first, carried through: the page reads like the line
   item it is, with the machine as the thing being billed for. */
function BillingDetail({ data }: { data: VpsSubscriptionCardData }) {
  const theme = getTierTheme(data.planName);
  const extra = detailExtra(data.index);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.1fr]">
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
            Subscription {data.index}
          </p>
          <Badge
            className={
              "shrink-0 border-transparent font-bold text-white hover:opacity-100 " + theme.badge
            }
          >
            {data.planName.toUpperCase()}
          </Badge>
        </div>
        <p className="mt-2 text-[34px] font-bold leading-none text-zinc-900 dark:text-zinc-50">
          {data.priceKHR.toLocaleString()}
          <span className="ml-1.5 text-[13px] font-medium text-zinc-400">KHR/mo</span>
        </p>
        <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
          <CalendarDays className="h-3.5 w-3.5" />
          Renews {data.renewsOn} · {data.daysLeft} days left
        </p>

        <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-zinc-400">
            This cycle
          </p>
          <dl className="mt-2.5 space-y-1.5 text-[12.5px]">
            <DetailRow label={`${data.planName} plan`} value={`${data.priceKHR.toLocaleString()} KHR`} />
            <DetailRow label="Public IPv4" value="Included" />
            <DetailRow label="Backups" value="0 KHR" />
          </dl>
          <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
            <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">Total</p>
            <p className="text-[15px] font-bold text-zinc-900 dark:text-zinc-50">
              {data.priceKHR.toLocaleString()} KHR
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="brand" className="h-9 px-3 text-[13px]">
            Change plan
          </Button>
          <Button variant="outline" className="h-9 px-3 text-[13px]">
            Invoices
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">
          What you&rsquo;re paying for
        </p>
        <div className="mt-3 space-y-1.5 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
          <p className="flex items-center gap-1.5 truncate font-mono text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
            <Server className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            {data.hostname}
          </p>
          <p className="flex items-center gap-1.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
            <Globe className="h-3.5 w-3.5 shrink-0" />
            {data.os}
          </p>
          <p className="flex items-center gap-1.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
            <Network className="h-3.5 w-3.5 shrink-0" />
            {extra.ip}
          </p>
          <p className="flex items-center gap-1.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
            <Cpu className="h-3.5 w-3.5 shrink-0" />
            {data.cpu} · {data.memory} · {data.storage}
          </p>
        </div>

        <div className="mt-4 space-y-3">
          <UsageBar label="CPU" pct={extra.cpuPct} tone="bg-[#1C75BC]" />
          <UsageBar label="Memory" pct={extra.memPct} tone="bg-violet-500" />
          <UsageBar label="Disk" pct={extra.diskPct} tone="bg-amber-500" />
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <Button variant="outline" className="h-9 px-3 text-[13px]">
            <Terminal className="mr-1.5 h-3.5 w-3.5" />
            Console
          </Button>
          <Button variant="outline" className="h-9 px-3 text-[13px]">
            <Power className="mr-1.5 h-3.5 w-3.5" />
            Power
          </Button>
        </div>
      </div>
    </div>
  );
}

/* E — the rail stays. It runs the full height of the page, so the
   tier is still readable from the edge once you're inside. */
function RailDetail({ data }: { data: VpsSubscriptionCardData }) {
  const theme = getTierTheme(data.planName);
  const extra = detailExtra(data.index);

  return (
    <div className="flex overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className={"flex w-11 shrink-0 items-center justify-center " + theme.badge}>
        <span className="rotate-180 text-[11px] font-bold uppercase tracking-[0.25em] text-white [writing-mode:vertical-rl]">
          {data.planName}
        </span>
      </div>

      <div className="min-w-0 flex-1 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
              Subscription {data.index}
            </p>
            <h3 className="mt-1 truncate font-mono text-[19px] font-bold text-zinc-900 dark:text-zinc-50">
              {data.hostname}
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Running
            </span>
            <Button variant="brand" className="h-9 px-3 text-[13px]">
              <Terminal className="mr-1.5 h-3.5 w-3.5" />
              Console
            </Button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2.5 text-[12.5px] lg:grid-cols-3">
          {(
            [
              [Globe, data.os],
              [MapPin, data.region ?? "—"],
              [Network, extra.ip],
              [Cpu, `${data.cpu} vCPU`],
              [MemoryStick, data.memory],
              [HardDrive, data.storage],
              [CalendarDays, `Created ${extra.created}`],
              [Clock, `Renews in ${data.daysLeft} days`],
              [Server, `${data.priceKHR.toLocaleString()} KHR/mo`],
            ] as [typeof Cpu, string][]
          ).map(([Icon, value]) => (
            <p
              key={value}
              className="flex min-w-0 items-center gap-1.5 text-zinc-600 dark:text-zinc-300"
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span className="truncate">{value}</span>
            </p>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800 sm:grid-cols-3">
          <UsageBar label="CPU" pct={extra.cpuPct} tone="bg-[#1C75BC]" />
          <UsageBar label="Memory" pct={extra.memPct} tone="bg-violet-500" />
          <UsageBar label="Disk" pct={extra.diskPct} tone="bg-amber-500" />
        </div>
      </div>
    </div>
  );
}

function SamplePanel({
  letter,
  title,
  note,
  inUse,
  children,
}: {
  letter: string;
  title: string;
  note: string;
  inUse?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-900 text-[11px] font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
          {letter}
        </span>
        <h2 className="text-[15px] font-bold text-zinc-900 dark:text-zinc-50">{title}</h2>
        {inUse && (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
            In use
          </span>
        )}
      </div>
      <p className="mt-1 max-w-2xl text-[13px] text-zinc-500 dark:text-zinc-400">{note}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

/* One tab each rather than five stacked sections: these are
   alternatives to choose between, and you judge a card by looking at
   one at a time, not by scrolling past four others to reach it. */
const SAMPLES = [
  { id: "a", letter: "A", tab: "A · Machine first", title: "Machine first", inUse: true },
  { id: "b", letter: "B", tab: "B · Console", title: "Console" },
  { id: "c", letter: "C", tab: "C · Dense row", title: "Dense row" },
  { id: "d", letter: "D", tab: "D · Billing first", title: "Billing first" },
  { id: "e", letter: "E", tab: "E · Plan rail", title: "Plan rail" },
] as const;

const NOTES: Record<string, string> = {
  a: "The hostname is the headline, with the subscription number demoted to a label and the specs as tiles. What a list of servers is usually scanned for is which server — so that's what leads.",
  b: "The card looks like the thing you'd open on it — a dark title bar with the hostname as a root prompt, and its figures as a key/value block in mono. Reads instantly as a machine, but it's a loud visual next to every other list in the app.",
  c: "Built for a fleet: four fit where two of the others do, and everything lands on one line you scan down a column. The trade is the spec tiles — sizing becomes something you read rather than see.",
  d: "The price leads and the machine follows. Honest about what a subscription list is, and the right shape if this page is where you manage spend — but it buries the hostname, which is the wrong way round for a page you open to find a server.",
  e: "The plan colour runs down the left edge instead of across the top, which frees the whole card for content and makes the tier readable across a grid without reading a word of it. Six facts fit in two columns.",
};

export function VpsCardSamplesPage() {
  const [tab, setTab] = useState("a");
  /* Which server's detail is open in the current tab, or null for the
     cards. Cleared on every tab change — a detail belongs to the sample
     you opened it from, and carrying it across would show design B's
     page under design C's heading. */
  const [open, setOpen] = useState<VpsSubscriptionCardData | null>(null);

  function changeTab(next: string) {
    setTab(next);
    setOpen(null);
  }
  const back = () => setOpen(null);

  return (
    <div>
      <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
        Card samples
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
        Five ways to draw a VPS subscription, on the same two servers so they can be compared
        rather than imagined. They differ in what they put first — the machine, the shell, the
        fleet, the money, or the plan. Open a card to see the detail page it leads to.
      </p>

      <Tabs value={tab} onValueChange={changeTab} className="mt-5">
        <TabsList className={PILL_TABS_LIST_CLASS}>
          {SAMPLES.map((s) => (
            <TabsTrigger key={s.id} value={s.id} className={PILL_TAB_TRIGGER_CLASS}>
              {s.tab}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="a">
          <SamplePanel letter="A" title="Machine first" inUse note={NOTES.a}>
            {open ? (
              <DetailShell onBack={back}>
                <MachineDetail data={open} />
              </DetailShell>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                <VpsSubscriptionCard data={SAMPLE} onOpen={() => setOpen(SAMPLE)} />
                <VpsSubscriptionCard data={SAMPLE_B} onOpen={() => setOpen(SAMPLE_B)} />
              </div>
            )}
          </SamplePanel>
        </TabsContent>

        <TabsContent value="b">
          <SamplePanel letter="B" title="Console" note={NOTES.b}>
            {open ? (
              <DetailShell onBack={back}>
                <ConsoleDetail data={open} />
              </DetailShell>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                <ConsoleCard data={SAMPLE} onOpen={() => setOpen(SAMPLE)} />
                <ConsoleCard data={SAMPLE_B} onOpen={() => setOpen(SAMPLE_B)} />
              </div>
            )}
          </SamplePanel>
        </TabsContent>

        <TabsContent value="c">
          <SamplePanel letter="C" title="Dense row" note={NOTES.c}>
            {open ? (
              <DetailShell onBack={back}>
                <DenseDetail data={open} />
              </DetailShell>
            ) : (
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                <DenseCard data={SAMPLE} onOpen={() => setOpen(SAMPLE)} />
                <DenseCard data={SAMPLE_B} onOpen={() => setOpen(SAMPLE_B)} />
              </div>
            )}
          </SamplePanel>
        </TabsContent>

        <TabsContent value="d">
          <SamplePanel letter="D" title="Billing first" note={NOTES.d}>
            {open ? (
              <DetailShell onBack={back}>
                <BillingDetail data={open} />
              </DetailShell>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                <BillingCard data={SAMPLE} onOpen={() => setOpen(SAMPLE)} />
                <BillingCard data={SAMPLE_B} onOpen={() => setOpen(SAMPLE_B)} />
              </div>
            )}
          </SamplePanel>
        </TabsContent>

        <TabsContent value="e">
          <SamplePanel letter="E" title="Plan rail" note={NOTES.e}>
            {open ? (
              <DetailShell onBack={back}>
                <RailDetail data={open} />
              </DetailShell>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                <RailCard data={SAMPLE} onOpen={() => setOpen(SAMPLE)} />
                <RailCard data={SAMPLE_B} onOpen={() => setOpen(SAMPLE_B)} />
              </div>
            )}
          </SamplePanel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
