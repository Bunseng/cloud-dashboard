import type { ComponentType, ReactNode } from "react";
import {
  Box,
  Clock,
  Cpu,
  Gauge,
  HardDrive,
  Layers,
  MemoryStick,
  Network,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { ChevronRight } from "@/components/animate-ui/icons/chevron-right";
import { Sparkles } from "@/components/animate-ui/icons/sparkles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import { PLACEHOLDER_SUBSCRIPTION_COUNT } from "../data/billing";
import { formatScheduleDate, type ScheduledPlanChange } from "../context/PlanScheduleContext";
import { formatPlanPrice, getTierTheme, type DisplayCurrency, type PricingServiceKey } from "../data/pricing";
import { SubscribeVerifyDialog } from "../firstusersrc/SubscribeVerifyDialog";
import { useVerifyBeforeSubscribe } from "../firstusersrc/useVerifyBeforeSubscribe";
import { BillingDashboardButton, ClickableSurface } from "./atoms";

/* One tier card, shared by the Planning page and Storage's plan-compare
   tab — pulled from SERVICE_PRICING so every price shown in the app
   traces back to the same table. "Try Now" jumps into the Subscribe
   flow (plan review → payment) for this exact tier. Hover lift + a
   staggered entrance match the hover/animation language used for cards
   everywhere else in the app (Home, Log Out) for visual consistency. */
export function PlanTierCard({
  tier,
  categoryKey,
  icon: Icon,
  isCurrent = false,
  index = 0,
  currency = "KHR",
}: {
  tier: any;
  categoryKey: PricingServiceKey;
  icon: ComponentType<{ className?: string; animateOnView?: boolean }>;
  isCurrent?: boolean;
  index?: number;
  currency?: DisplayCurrency;
}) {
  const navigate = useNavigate();
  // Looked up by id, not the display name — "Free Plan"/"Transcoder
  // Service" etc. don't match the theme's single-word keys, but their
  // ids ("free"/"transcoder") do.
  const theme = getTierTheme(tier.id);
  const priceDisplay = formatPlanPrice(tier.priceKHR, currency);
  const { fields, guard, handleFieldVerified, handleAllVerified, cancel } = useVerifyBeforeSubscribe();

  return (
    <div
      style={{ animationDelay: `${index * 70}ms` }}
      className={
        "group flex flex-col overflow-hidden rounded-xl border bg-white motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3 motion-safe:duration-500 motion-safe:fill-mode-both motion-safe:transition-all hover:-translate-y-1 hover:shadow-[0_10px_28px_rgba(28,117,188,0.14)] dark:bg-zinc-950 " +
        (tier.popular ? theme.ring + " ring-1 ring-inset" : "border-zinc-200 hover:border-[#1C75BC]/40 dark:border-zinc-800")
      }
    >
      <div className={"h-1.5 w-full shrink-0 motion-safe:transition-all group-hover:h-2 " + theme.badge} />
      <div className="flex flex-1 flex-col gap-3.5 p-5">
        <div className="flex items-center justify-between gap-2">
          <div
            className={
              "flex h-9 w-9 items-center justify-center rounded-lg motion-safe:transition-transform motion-safe:duration-300 group-hover:-rotate-3 group-hover:scale-110 " +
              theme.chip
            }
          >
            <Icon className={"h-[18px] w-[18px] " + theme.icon} animateOnView />
          </div>
          {tier.popular && (
            <Badge className={"border-transparent font-bold text-white hover:opacity-100 " + theme.badge}>
              Popular
            </Badge>
          )}
        </div>

        <p className="text-base font-bold text-zinc-900 dark:text-zinc-50">{tier.name}</p>
        <p className="line-clamp-2 min-h-[2.8em] text-[13px] leading-[1.4] text-zinc-500 dark:text-zinc-400">
          {tier.description}
        </p>

        <p className="flex items-baseline whitespace-nowrap">
          <span
            className={
              "text-[22px] font-bold " +
              (tier.priceKHR === 0 ? "text-zinc-900 dark:text-zinc-50" : theme.icon)
            }
          >
            {priceDisplay}
          </span>
          <span className="ml-1 text-[13px] text-zinc-500 dark:text-zinc-400">
            {tier.priceKHR !== 0 ? `/${tier.period}` : " "}
          </span>
        </p>

        <Separator className="bg-zinc-200 dark:bg-zinc-800" />

        <ul className="flex-1 space-y-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
          {tier.specs.map(([label, value]) => (
            <li key={label} className="flex items-center justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{label}</span>
              <span className="text-right font-medium text-zinc-900 dark:text-zinc-100">
                {value}
              </span>
            </li>
          ))}
        </ul>

        <Button
          variant="outline"
          disabled={isCurrent}
          onClick={() => guard(() => navigate(`/subscribe/${categoryKey}/${tier.id}`))}
          className="h-9 w-full rounded-lg text-[13px] font-medium text-zinc-500 dark:text-zinc-400"
        >
          {isCurrent ? "Current Plan" : "Try Now"}
        </Button>
      </div>

      {fields.length > 0 && (
        <SubscribeVerifyDialog
          fields={fields}
          open={fields.length > 0}
          onOpenChange={(open) => {
            if (!open) cancel();
          }}
          onFieldVerified={handleFieldVerified}
          onAllVerified={handleAllVerified}
        />
      )}
    </div>
  );
}

/* KHR/USD segmented switch — shared by Planning and the public Pricing
   page so every plan grid can flip its whole set of prices to USD
   (data/pricing's fixed KHR_PER_USD rate) without each page rolling
   its own toggle control. */
export function CurrencyToggle({
  value,
  onChange,
}: {
  value: DisplayCurrency;
  onChange: (value: DisplayCurrency) => void;
}) {
  const options: DisplayCurrency[] = ["KHR", "USD"];
  return (
    <div className="inline-flex gap-0 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
      {options.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          aria-pressed={value === c}
          className={
            "rounded-md px-3.5 py-1.5 text-sm font-medium motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
            (value === c
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
              : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200")
          }
        >
          {c}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Subscription plan — the default view for each Dashboard tab. Every
 * plan card reflects one real tier from SERVICE_PRICING (the account's
 * current tier); selecting one drills into that service's real content.
 * ------------------------------------------------------------------ */

export type PlanStat = string[];

export const PLAN_STATS: PlanStat[] = [
  ["Status", "Active", "text-emerald-600 dark:text-emerald-400"],
  ["Renews On", "Aug 2, 2026"],
  ["Price", "FREE"],
  ["CPU", "0.5 CORE"],
  ["RAM", "512 MB"],
  ["Transfer", "1024 GB"],
];

// Canned "days left" values cycled across a subscription list's cards —
// fixture data like every other number here, not computed from the
// (static) "Renews On" date.
const DEFAULT_DAYS_LEFT_CYCLE = [18, 8, 25, 12, 30];

export function ServicePlanCard({
  title = "Plan",
  name,
  tags,
  resourceLabel,
  onSelect,
  onUpgrade,
  stats = PLAN_STATS,
  showFooter = true,
  showUpgrade = true,
  footerLabel,
  planName = "Free",
  daysLeft,
  scheduledUpgrade,
  onCancelSchedule,
}: {
  title?: string;
  // What's actually inside this subscription (a stack name, a database
  // instance, a server's hostname, …) — shown under the title so a
  // subscription slot reads as more than just a number, especially once
  // it can hold more than one item (Run App's stacks).
  name?: ReactNode;
  // Same idea as `name`, but for the common case of several short
  // resource names (stacks, services) — rendered as individual pills
  // rather than one comma-joined line. Takes priority over `name`.
  tags?: string[];
  resourceLabel?: string;
  onSelect?: () => void;
  onUpgrade?: () => void;
  stats?: PlanStat[];
  showFooter?: boolean;
  // Hidden on subscription-list cards (upgrading from a grid of several
  // subscriptions at once isn't a real action) — detail-page sidebars
  // keep it, since that's the one subscription you're actually managing.
  showUpgrade?: boolean;
  footerLabel?: ReactNode;
  planName?: string;
  // Days left until "Renews On" — a canned number like the rest of this
  // mock's fixture data, not computed from the (static) renewal date, so
  // it doesn't drift to 0/negative as real time passes it by.
  daysLeft?: number;
  // Set once this subscription has an "Upgrade Plan" schedule pending —
  // shown as a banner instead of applying the change immediately.
  scheduledUpgrade?: ScheduledPlanChange | null;
  onCancelSchedule?: () => void;
}) {
  const clickable = Boolean(onSelect);
  const theme = getTierTheme(planName);

  return (
    <ClickableSurface
      onClick={onSelect}
      className={
        "flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 " +
        (clickable
          ? "cursor-pointer motion-safe:transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40"
          : "")
      }
    >
      <div className={"h-1.5 w-full shrink-0 " + theme.badge} />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <p className="truncate text-[15px] font-bold text-zinc-900 dark:text-zinc-50">{title}</p>
            <Badge className={"shrink-0 border-transparent font-bold text-white hover:opacity-100 " + theme.badge}>
              {planName.toUpperCase()}
            </Badge>
            {daysLeft !== undefined && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                <Clock className="h-3 w-3" />
                {daysLeft} days left
              </span>
            )}
          </div>
          {showUpgrade && (
            <Button
              variant="brand"
              onClick={(e) => {
                e.stopPropagation();
                onUpgrade?.();
              }}
              className="h-auto shrink-0 rounded-md px-3 py-1.5 text-xs"
            >
              Upgrade Plan
            </Button>
          )}
        </div>

        {tags && tags.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className={"rounded-full px-2.5 py-1 text-[12px] font-medium " + theme.chip + " " + theme.icon}
              >
                {tag}
              </span>
            ))}
          </div>
        ) : (
          name && (
            <p className="mt-1 truncate text-[13px] text-zinc-500 dark:text-zinc-400">{name}</p>
          )
        )}

        <dl className="mt-4 space-y-2 text-[13px]">
          {stats.map(([label, value, valueClassName]) => (
            <div key={label} className="flex items-center justify-between">
              <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
              <dd
                className={
                  "font-medium " +
                  (valueClassName || "text-zinc-900 dark:text-zinc-100")
                }
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {scheduledUpgrade && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
            <span>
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

        {showFooter && (
          <>
            <Separator className="my-4 bg-zinc-200 dark:bg-zinc-800" />
            <span className="flex items-center gap-1 text-[13px] font-medium text-[#1C75BC] dark:text-[#6FA8D8]">
              {footerLabel || `View ${resourceLabel} List`}
              <ChevronRight className="h-3.5 w-3.5" animateOnHover animateOnTap />
            </span>
          </>
        )}
      </div>
    </ClickableSurface>
  );
}

/* A real billing page shows *your* status once and lets you compare
   plans once — not the same "Plan" card copy-pasted three times. */
export function CurrentPlanSummary({
  resourceLabel,
  onViewResourceList,
}: {
  resourceLabel?: string;
  onViewResourceList?: () => void;
}) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] dark:bg-zinc-900">
            <Sparkles className="h-5 w-5 text-[#1C75BC]" animateOnView />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                You're on the Free plan
              </p>
              <Badge className="border-transparent bg-[#1C75BC] text-white hover:bg-[#1C75BC]">
                FREE
              </Badge>
            </div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Renews on Aug 2, 2026
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <BillingDashboardButton />
          {onViewResourceList && (
            <Button
              variant="outline"
              onClick={onViewResourceList}
              className="h-9 shrink-0 gap-1 text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              View {resourceLabel} List
              <ChevronRight className="h-4 w-4" animateOnHover animateOnTap />
            </Button>
          )}
        </div>
      </div>

      <Separator className="my-4 bg-zinc-200 dark:bg-zinc-800" />

      <dl className="grid grid-cols-3 gap-4 text-sm">
        <div>
          <dt className="text-zinc-500 dark:text-zinc-400">Storage Size</dt>
          <dd className="font-semibold text-zinc-900 dark:text-zinc-100">1 GB</dd>
        </div>
        <div>
          <dt className="text-zinc-500 dark:text-zinc-400">Transfer</dt>
          <dd className="font-semibold text-zinc-900 dark:text-zinc-100">100 GB</dd>
        </div>
        <div>
          <dt className="text-zinc-500 dark:text-zinc-400">Buckets</dt>
          <dd className="font-semibold text-zinc-900 dark:text-zinc-100">1</dd>
        </div>
      </dl>
    </Card>
  );
}

/* Storage is the only single-subscription service (Run App/Database let
   you carry several) — its Dashboard tab is just what you're already
   subscribed to, not a full tier comparison (that's what Planning is
   for; browsing every tier here would just duplicate it). */
export function SubscriptionPlanView({
  resourceLabel,
  onSelectPlan,
}: {
  resourceLabel?: string;
  onSelectPlan?: () => void;
}) {
  return <CurrentPlanSummary resourceLabel={resourceLabel} onViewResourceList={onSelectPlan} />;
}

/* ------------------------------------------------------------------ *
 * The subscription card for a list of subscriptions you already hold.
 *
 * Shaped after the VPS card, which answers the questions a grid of
 * held subscriptions actually raises: which one is this, is it up,
 * what's it sized at, what does it cost. The slot number drops to a
 * label, whatever is inside the subscription becomes the headline, and
 * the three figures that matter become tiles you read at a glance
 * instead of six label/value lines you have to parse.
 *
 * ServicePlanCard stays as it is for everything else — detail-page
 * sidebars, backup and snapshot plan cards — where the full stat list
 * is the point. The all-plans grid (PlanTierCard) is untouched.
 * ------------------------------------------------------------------ */

/* Not every service names its resources the same way, so the tile icon
   is matched on the label rather than passed in by each caller. */
const STAT_ICON: { match: RegExp; icon: typeof Cpu }[] = [
  { match: /cpu|core/i, icon: Cpu },
  { match: /ram|memory/i, icon: MemoryStick },
  { match: /storage|disk|size/i, icon: HardDrive },
  { match: /transfer|bandwidth|network/i, icon: Network },
  { match: /bucket|backup|snapshot|instance/i, icon: Box },
  { match: /frequency|retention|speed/i, icon: Gauge },
];

function statIcon(label: string) {
  return STAT_ICON.find((s) => s.match.test(label))?.icon ?? Layers;
}

/* The rows a subscription card renders as its own thing rather than as
   a spec: status reads as a pill, price and renewal sit in the footer. */
const NOT_A_SPEC = /^(status|renews on|price)$/i;

function SpecTile({ label, value }: { label: string; value: string }) {
  const Icon = statIcon(label);
  return (
    <div className="min-w-0 rounded-lg bg-zinc-50 px-2.5 py-2 dark:bg-zinc-900">
      <p className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wide text-zinc-400">
        <Icon className="h-3 w-3 shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-0.5 truncate text-[13px] font-semibold text-zinc-900 dark:text-zinc-100">
        {value}
      </p>
    </div>
  );
}

export function SubscriptionCard({
  title,
  name,
  tags,
  stats,
  planName,
  daysLeft,
  footerLabel,
  scheduledUpgrade,
  onCancelSchedule,
  onSelect,
}: {
  /** The service this subscription is for — "Run App", "Database". */
  title: string;
  /** What's inside it: a stack, a database instance, a bucket. */
  name?: ReactNode;
  tags?: string[];
  stats: PlanStat[];
  planName: string;
  daysLeft?: number;
  footerLabel?: ReactNode;
  scheduledUpgrade?: ScheduledPlanChange | null;
  onCancelSchedule?: () => void;
  onSelect?: () => void;
}) {
  const theme = getTierTheme(planName);
  const status = stats.find(([label]) => /^status$/i.test(label));
  const price = stats.find(([label]) => /^price$/i.test(label))?.[1];
  const renewsOn = stats.find(([label]) => /^renews on$/i.test(label))?.[1];
  // Every spec the old card listed, three to a row — a fourth wraps
  // onto the next line rather than being dropped.
  const specs = stats.filter(([label]) => !NOT_A_SPEC.test(label));
  // A subscription holding nothing yet says so where the headline goes,
  // rather than leaving the card looking half-rendered.
  const headline = tags && tags.length > 0 ? tags.join(" · ") : name;

  return (
    <ClickableSurface
      onClick={onSelect}
      className={
        "flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 " +
        (onSelect
          ? "cursor-pointer motion-safe:transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40"
          : "")
      }
    >
      <div className={"h-1.5 w-full shrink-0 " + theme.badge} />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2">
          <span
            className={
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-md " + theme.chip
            }
          >
            <Layers className={"h-3.5 w-3.5 " + theme.icon} />
          </span>
          <p className="min-w-0 flex-1 truncate text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
            {title}
          </p>
          {status && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {status[1]}
            </span>
          )}
        </div>

        <p className="mt-2 truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
          {headline}
        </p>

        {specs.length > 0 && (
          <div className="mt-3.5 grid grid-cols-3 gap-2">
            {specs.map(([label, value]) => (
              <SpecTile key={label} label={label} value={value} />
            ))}
          </div>
        )}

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

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
          <div className="min-w-0">
            <Badge
              className={
                "mb-1.5 border-transparent px-2 py-0 text-[10px] font-bold text-white hover:opacity-100 " +
                theme.badge
              }
            >
              {planName.toUpperCase()}
            </Badge>
            {price && (
              <p className="truncate text-[15px] font-bold text-zinc-900 dark:text-zinc-50">
                {price}
              </p>
            )}
            {(daysLeft !== undefined || renewsOn) && (
              <p
                className="mt-0.5 flex items-center gap-1 truncate text-[11.5px] text-zinc-500 dark:text-zinc-400"
                title={renewsOn ? `Renews ${renewsOn}` : undefined}
              >
                <Clock className="h-3 w-3 shrink-0" />
                {daysLeft !== undefined ? `Renews in ${daysLeft} days` : `Renews ${renewsOn}`}
              </p>
            )}
          </div>
          {onSelect && (
            <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-[#1C75BC] dark:text-[#6FA8D8]">
              {footerLabel || "Open"}
              <ChevronRight className="h-3.5 w-3.5" animateOnHover animateOnTap />
            </span>
          )}
        </div>
      </div>
    </ClickableSurface>
  );
}

export function MultiSubscriptionView({
  resourceLabel,
  serviceLabel,
  onSelectSubscription,
  onNewSubscription,
  onUpgrade,
  getScheduledUpgrade,
  onCancelSchedule,
  description,
  footerLabel,
  planName = "Free",
  stats,
  getStats,
  count = PLACEHOLDER_SUBSCRIPTION_COUNT,
  getSubscriptionName,
  getSubscriptionTags,
  getDaysLeft = (n) => DEFAULT_DAYS_LEFT_CYCLE[(n - 1) % DEFAULT_DAYS_LEFT_CYCLE.length],
}: {
  resourceLabel: string;
  /* What each card calls itself. The slot number ("Subscription 2")
     named the row in a list rather than the thing you subscribed to —
     the service's own name is what you'd say out loud. Defaults to the
     resource label for lists whose two names are the same word. */
  serviceLabel?: string;
  onSelectSubscription?: (index: number) => void;
  onNewSubscription?: () => void;
  onUpgrade?: (index: number) => void;
  getScheduledUpgrade?: (index: number) => ScheduledPlanChange | null | undefined;
  onCancelSchedule?: (index: number) => void;
  description?: ReactNode;
  footerLabel?: ReactNode;
  planName?: string;
  stats?: PlanStat[];
  /* Per-card stats, for lists whose subscriptions aren't all alike —
     VPS servers run different operating systems and can be scaled past
     their plan, so one shared array would describe a fleet that
     doesn't exist. Falls back to `stats`. */
  getStats?: (index: number) => PlanStat[] | undefined;
  // Lets a feature grow its own subscription list (e.g. VPS adding a
  // new server) instead of always showing the fixed placeholder count.
  count?: number;
  // What's actually inside subscription N — a stack name, a database
  // instance, a server's hostname — shown under the card's title so a
  // subscription doesn't read as just an empty numbered slot.
  getSubscriptionName?: (index: number) => ReactNode;
  // Same slot, but for subscriptions that can carry several short names
  // at once (e.g. Run App's stacks) — rendered as pills instead of one
  // joined string. Takes priority over `getSubscriptionName` when set.
  getSubscriptionTags?: (index: number) => string[];
  // "N days left" pill per card — defaults to a canned cycle so every
  // subscription list gets one without each caller inventing numbers.
  getDaysLeft?: (index: number) => number | undefined;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-base font-bold text-zinc-900 dark:text-zinc-50">
            Your Subscriptions
          </p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {description ||
              `${count} active — each ${
                // Acronyms (VPS) stay as-is; ordinary words get lowercased.
                resourceLabel && resourceLabel === resourceLabel.toUpperCase()
                  ? resourceLabel
                  : resourceLabel.toLowerCase()
              } can carry its own plan.`}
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
        {Array.from({ length: count }, (_, i) => (
          <SubscriptionCard
            key={i}
            title={serviceLabel ?? resourceLabel}
            name={getSubscriptionName?.(i + 1) ?? resourceLabel}
            tags={getSubscriptionTags?.(i + 1)}
            daysLeft={getDaysLeft(i + 1)}
            footerLabel={footerLabel}
            planName={planName}
            stats={getStats?.(i + 1) ?? stats ?? PLAN_STATS}
            onSelect={
              onSelectSubscription ? () => onSelectSubscription(i + 1) : undefined
            }
            scheduledUpgrade={getScheduledUpgrade ? getScheduledUpgrade(i + 1) : undefined}
            onCancelSchedule={onCancelSchedule ? () => onCancelSchedule(i + 1) : undefined}
          />
        ))}
      </div>
    </div>
  );
}
