import { Clock, Cpu, HardDrive, MemoryStick, Server } from "lucide-react";

import { ChevronRight } from "@/components/animate-ui/icons/chevron-right";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { BillingDashboardButton, ClickableSurface } from "../../components/atoms";
import { formatScheduleDate, type ScheduledPlanChange } from "../../context/PlanScheduleContext";
import { getTierTheme } from "../../data/pricing";

/* ------------------------------------------------------------------ *
 * The VPS subscription card.
 *
 * Every other service's list is a grid of plans, so the shared card
 * leads with "Subscription 3" and lists its figures as label/value
 * rows. A VPS isn't a plan you hold — it's a machine you log into, and
 * the thing you're looking for in a grid of them is *which machine*.
 * So the hostname is the headline, "Subscription 3" drops to a label
 * above it, and the specs become a row of three tiles you can read at
 * a glance instead of six lines you have to parse.
 * ------------------------------------------------------------------ */

export interface VpsSubscriptionCardData {
  /** "VPS Instance 3" — the subscription slot, not the machine. */
  instanceName: string;
  index: number;
  hostname: string;
  os: string;
  region?: string;
  planName: string;
  priceKHR: number;
  cpu: string;
  memory: string;
  storage: string;
  /** Unprovisioned until its Create VPS form has been filled in. */
  provisioned: boolean;
  renewsOn?: string;
  daysLeft?: number;
}

function SpecTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Cpu;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-zinc-50 px-2.5 py-2 dark:bg-zinc-900">
      <p className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wide text-zinc-400">
        <Icon className="h-3 w-3 shrink-0" />
        {label}
      </p>
      <p className="mt-0.5 truncate text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
        {value}
      </p>
    </div>
  );
}

export function VpsSubscriptionCard({
  data,
  scheduledUpgrade,
  onOpen,
  onCancelSchedule,
}: {
  data: VpsSubscriptionCardData;
  scheduledUpgrade?: ScheduledPlanChange | null;
  onOpen: () => void;
  onCancelSchedule?: () => void;
}) {
  const theme = getTierTheme(data.planName);

  return (
    <ClickableSurface
      onClick={onOpen}
      className="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white motion-safe:transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className={"h-1.5 w-full shrink-0 " + theme.badge} />

      <div className="flex flex-1 flex-col p-5">
        {/* The machine first. A server is identified by its hostname
            long before anyone remembers which subscription number it
            came from. */}
        <div className="flex items-center gap-2">
          <span
            className={
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-md " + theme.chip
            }
          >
            <Server className={"h-3.5 w-3.5 " + theme.icon} />
          </span>
          {/* What it runs, not which subscription slot it came from —
              the number was never how anyone refers to a server, and
              the OS is half of what you check before opening one. */}
          <p className="min-w-0 flex-1 truncate text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
            {data.os}
          </p>
          {/* The other half — up or not — reads at the corner, where
              the eye already goes for a card's state. */}
          {data.provisioned ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Running
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Not set up
            </span>
          )}
        </div>

        {/* The hostname gets the full width of the card — it's the
            headline, and truncating it to fit a badge beside it is the
            one thing this card can't afford to do. */}
        <p className="mt-2 truncate font-mono text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
          {data.hostname}
        </p>

        {/* Status and OS moved up to the header row and the region is
            off the card entirely — every server in a grid sits in the
            same place, so repeating it on each one told you nothing.
            It's still on the server's own page. */}

        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <SpecTile icon={Cpu} label="vCPU" value={data.cpu} />
          <SpecTile icon={MemoryStick} label="RAM" value={data.memory} />
          <SpecTile icon={HardDrive} label="Disk" value={data.storage} />
        </div>

        {scheduledUpgrade && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
            <span className="min-w-0 truncate">
              Upgrading to <span className="font-semibold">{scheduledUpgrade.tierName}</span> on{" "}
              {formatScheduleDate(scheduledUpgrade.date)}
            </span>
            {onCancelSchedule && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCancelSchedule();
                }}
                className="shrink-0 font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40"
              >
                Cancel
              </button>
            )}
          </div>
        )}

        {/* Price and renewal belong together at the bottom — that's the
            subscription half of the card, and it's the half you check
            least often. */}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
          <div className="min-w-0">
            {/* The plan names what the money buys, so it sits directly
                over the figure rather than up in the corner where it
                was competing with the hostname for attention. */}
            <Badge
              className={
                "mb-1.5 border-transparent px-2 py-0 text-[10px] font-bold text-white hover:opacity-100 " +
                theme.badge
              }
            >
              {data.planName.toUpperCase()}
            </Badge>
            <p className="truncate text-[15px] font-bold text-zinc-900 dark:text-zinc-50">
              {data.priceKHR.toLocaleString()}
              <span className="ml-1 text-[12px] font-medium text-zinc-400">KHR/mo</span>
            </p>
            {data.renewsOn && (
              <p
                className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] text-zinc-500 dark:text-zinc-400"
                title={`Renews ${data.renewsOn}`}
              >
                <Clock className="h-3 w-3 shrink-0" />
                {data.daysLeft !== undefined
                  ? `Renews in ${data.daysLeft} days`
                  : `Renews ${data.renewsOn}`}
              </p>
            )}
          </div>
          <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-[#1C75BC] dark:text-[#6FA8D8]">
            {data.provisioned ? "Open server" : "Set up server"}
            <ChevronRight className="h-3.5 w-3.5" animateOnHover animateOnTap />
          </span>
        </div>
      </div>
    </ClickableSurface>
  );
}

export function VpsSubscriptionList({
  cards,
  onNewSubscription,
  getScheduledUpgrade,
  onCancelSchedule,
  onOpen,
}: {
  cards: VpsSubscriptionCardData[];
  onNewSubscription: () => void;
  getScheduledUpgrade?: (index: number) => ScheduledPlanChange | null | undefined;
  onCancelSchedule?: (index: number) => void;
  onOpen: (index: number) => void;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-base font-bold text-zinc-900 dark:text-zinc-50">Your Subscriptions</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {cards.length} active — each subscription is one full root-access server.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BillingDashboardButton />
          <Button
            variant="brand"
            onClick={onNewSubscription}
            className="h-9 shrink-0 px-4 text-sm"
          >
            New Subscription
          </Button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <VpsSubscriptionCard
            key={card.instanceName}
            data={card}
            scheduledUpgrade={getScheduledUpgrade?.(card.index)}
            onCancelSchedule={
              onCancelSchedule ? () => onCancelSchedule(card.index) : undefined
            }
            onOpen={() => onOpen(card.index)}
          />
        ))}
      </div>
    </div>
  );
}
