import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  Check,
  Clock,
  Eye,
  Globe,
  Info,
  Lock,
  Maximize2,
  RefreshCw,
  TriangleAlert,
  Wrench,
} from "lucide-react";

import { BellRing } from "@/components/animate-ui/icons/bell-ring";
import { Camera } from "@/components/animate-ui/icons/camera";
import { ChevronLeft } from "@/components/animate-ui/icons/chevron-left";
import { ChevronRight } from "@/components/animate-ui/icons/chevron-right";
import { CircleCheck } from "@/components/animate-ui/icons/circle-check";
import { Cpu } from "@/components/animate-ui/icons/cpu";
import { Gauge } from "@/components/animate-ui/icons/gauge";
import { HardDrive } from "@/components/animate-ui/icons/hard-drive";
import { History as HistoryIcon } from "@/components/animate-ui/icons/history";
import { Key } from "@/components/animate-ui/icons/key";
import { MemoryStick } from "@/components/animate-ui/icons/memory-stick";
import { Pencil } from "@/components/animate-ui/icons/pencil";
import { Plus } from "@/components/animate-ui/icons/plus";
import { Play } from "@/components/animate-ui/icons/play";
import { RotateCw } from "@/components/animate-ui/icons/rotate-cw";
import { Server } from "@/components/animate-ui/icons/server";
import { Square } from "@/components/animate-ui/icons/square";
import { Terminal } from "@/components/animate-ui/icons/terminal";
import { Trash2 } from "@/components/animate-ui/icons/trash-2";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { ServicePlanCard } from "../../components/PlanCards";
import {
  BillingDashboardButton,
  CopyIconButton,
  PILL_TABS_LIST_CLASS,
  PILL_TAB_TRIGGER_CLASS,
  StatTile,
  StatusBadge,
} from "../../components/atoms";
import type { ScheduledPlanChange } from "../../context/PlanScheduleContext";
import { SERVICE_PRICING } from "../../data/pricing";
import { EmptyState } from "../../firstusersrc/EmptyState";
import { BLUE, drift, OLIVE, TEAL } from "./VpsMonitorWidgets";
// Re-exported so the many places already reaching for VPS_INSTANCES
// through this page keep working now that the records live next door.
export { VPS_INSTANCES, sshCommandFor } from "./vpsInstances";
import { makeVpsInstance, osUser, VPS_INSTANCES } from "./vpsInstances";
import {
  assignVpsIpAddress,
  ensureVpsIp,
  EXTRA_IP_PRICE_KHR,
  VPS_IP_ADDRESSES,
  type VpsIpAddress,
} from "./VpsIpAddressesPage";
import {
  AddSshKeyDialog,
  addVpsSshKey,
  CreateSnapshotDialog,
  EditVpsDialog,
  SnapshotHistoryDialog,
  SnapshotInfoSummary,
  VPS_SSH_KEYS,
} from "./VpsDialogs";
import {
  formatHistoryTimestamp,
  RESTORE_DISABLED_STATUSES,
  snapshotLimitFor,
  snapshotStatusTone,
  useVpsSnapshot,
  type Snapshot,
} from "./VpsSnapshotContext";

/* ------------------------------------------------------------------ *
 * VPS instance detail — one full root-access server per subscription,
 * same three-column shape as the Database instance page (Overview,
 * Connection) plus what's unique to a server: power controls
 * (start/stop/restart), SSH Keys, and a Network card instead of a
 * connection string. Resizing CPU/RAM/Storage is a plan change —
 * handled by the Subscribe flow's "Change Plan" step via the
 * Subscription card's "Upgrade Plan" button — not by anything on this
 * page. Snapshots — same shape as Database's Backups — get their own
 * per-instance page one level down; this card is just the entry point.
 * The web console is a real SSH session, so "Web Console" opens one in
 * a new tab rather than faking a shell inline; "Monitoring" drills into
 * its own page for the live metrics.
 * ------------------------------------------------------------------ */

// Same provisioning trail every instance actually went through (see
// CreateVpsPage), shown newest-first — a lightweight stand-in for a
// real activity log, same spirit as Hetzner Console's own Activities
// panel on its server Overview.
const INSTANCE_ACTIVITY: { label: string; time: string }[] = [
  { label: "Server started", time: "1 day ago" },
  { label: "Server created", time: "1 day ago" },
  { label: "Primary IP created", time: "1 day ago" },
  { label: "Primary IP created", time: "1 day ago" },
  { label: "Server is being created", time: "1 day ago" },
];

/* ------------------------------------------------------------------ *
 * This server's addresses. Buying happens once, on VPS → IP Address;
 * deciding what an address is *for* happens here, because that only
 * ever means a server — add a bought one alongside the current one, or
 * swap the current one out for it.
 * ------------------------------------------------------------------ */

function IpPickerDialog({
  mode,
  target,
  onServer,
  candidates,
  onOpenChange,
  onPick,
  onBuy,
}: {
  mode: "add" | "replace" | null;
  target?: string;
  onServer: string;
  candidates: VpsIpAddress[];
  onOpenChange: (open: boolean) => void;
  onPick: (id: string) => void;
  onBuy: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const replacing = mode === "replace";

  return (
    <Dialog
      open={mode != null}
      onOpenChange={(next) => {
        if (!next) setPicked(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{replacing ? `Replace ${target}` : "Attach an IP address"}</DialogTitle>
          <DialogDescription>
            {replacing
              ? `Pick the address this server should answer on instead. ${target} goes back to VPS → IP Address unattached — still yours, and still billed if you bought it — so you can put it on another server or bring it back here. You'll be asked to confirm, and the server restarts then so it comes up on the new address.`
              : "Pick an address from your account — the free one or any you've bought. You'll be asked to confirm, and the server restarts then so it comes up on it."}
          </DialogDescription>
        </DialogHeader>

        {candidates.length > 0 ? (
          <div className="space-y-2">
            {candidates.map((ip) => {
              const active = picked === ip.id;
              return (
                <button
                  key={ip.id}
                  type="button"
                  onClick={() => setPicked(ip.id)}
                  className={
                    "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors " +
                    (active
                      ? "border-[#1C75BC] bg-[#EFF6FF]/60 dark:border-[#6FA8D8] dark:bg-zinc-900"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900/60")
                  }
                >
                  <span
                    className={
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border " +
                      (active
                        ? "border-[#1C75BC] bg-[#1C75BC] text-white dark:border-[#6FA8D8] dark:bg-[#6FA8D8]"
                        : "border-zinc-300 dark:border-zinc-600")
                    }
                  >
                    {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      {ip.address}
                    </span>
                    {/* An address already doing a job on another server is
                        still offered — it just has to say so first. */}
                    <span className="block text-[12px] text-zinc-500 dark:text-zinc-400">
                      {ip.assignedTo === onServer
                        ? ip.kind === "included"
                          ? "The project's one free address — already on this server"
                          : "Already on this server"
                        : ip.assignedTo
                        ? `Currently on ${ip.assignedTo} — it loses this address`
                        : ip.kind === "included"
                        ? "The project's one free address"
                        : ip.label ?? "Not attached to a server"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center dark:border-zinc-800">
            <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
              Nothing free to move here
            </p>
            <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
              Every address you hold is already the one its server answers on. Buy another to use it
              here — {EXTRA_IP_PRICE_KHR.toLocaleString()} KHR / month each.
            </p>
            <Button variant="outline" onClick={onBuy} className="mt-3 h-8 text-xs">
              Go to IP Address
            </Button>
          </div>
        )}

        {/* Said once here and again on the confirm, both the same
            way: confirming is what restarts it. */}
        {picked && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/30">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="text-[12.5px] leading-relaxed text-amber-800 dark:text-amber-300">
              {onServer} restarts to come up on this address — you&apos;ll confirm first, and
              connections drop then.
            </p>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-9 text-sm">
            Cancel
          </Button>
          <Button
            variant="brand"
            disabled={picked == null}
            onClick={() => {
              if (picked) onPick(picked);
              setPicked(null);
            }}
            className="h-9 text-sm"
          >
            {replacing ? "Replace address" : "Attach address"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* A header chip: label, address, and a copy button — the address is
   the thing you actually came to this page for most of the time, so
   it's readable without opening a tab. */
function AddressChip({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Globe;
}) {
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 py-1 pl-2.5 pr-1 dark:border-zinc-800 dark:bg-zinc-900/60">
      <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
      <span className="text-[12px] text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className="font-mono text-[12.5px] font-medium text-[#1C75BC] dark:text-[#6FA8D8]">
        {value}
      </span>
      <CopyIconButton value={value} label={value} />
    </span>
  );
}

/* The server's one public address. Not a list: a VPS answers on a
   single public IPv4, so the only move here is swapping which one —
   adding a second would be a promise the server can't keep. */
function PublicNetworkPanel({
  instanceName,
  publicIp,
  onChanged,
  onRestart,
}: {
  instanceName: string;
  publicIp: string;
  onChanged: () => void;
  onRestart: () => void;
}) {
  const navigate = useNavigate();
  // Bumped after a swap so the row below is re-read from the store
  // rather than kept in state that a move elsewhere could outdate.
  const [version, setVersion] = useState(0);
  const [picking, setPicking] = useState(false);
  const [confirmMove, setConfirmMove] = useState<VpsIpAddress | null>(null);

  const row = useMemo(() => {
    // A server provisioned in this session isn't in the seeded list
    // yet — record what it's answering on before anything else reads
    // it. A server whose address was moved away has none, and says so.
    void version;
    return (
      VPS_IP_ADDRESSES.find((ip) => ip.assignedTo === instanceName && ip.primary) ??
      ensureVpsIp(instanceName, publicIp)
    );
  }, [instanceName, publicIp, version]);

  /* Anything owned that isn't already the address some server answers
     on — including the free one once it's been swapped off a server. */
  const candidates = VPS_IP_ADDRESSES.filter((ip) => !ip.primary && ip.id !== row?.id);

  return (
    <div>
      <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">
              Public network
            </p>
            <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
              One per server. Buy more under VPS → IP Address, then swap this one for it.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setPicking(true)}
            className="h-8 shrink-0 gap-1.5 px-3 text-xs"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {row ? "Replace" : "Attach an address"}
          </Button>
        </div>

        {row ? (
          <div className="mt-3 flex items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
            <Globe className="h-4 w-4 shrink-0 text-zinc-400" />
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                {row.address}
              </p>
              <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
                {row.kind === "included"
                  ? "Free with the project · no monthly charge"
                  : `Bought · ${EXTRA_IP_PRICE_KHR.toLocaleString()} KHR / month`}
              </p>
            </div>
            <CopyIconButton value={row.address} label={row.address} />
          </div>
        ) : (
          /* Its address was moved to another server. Nothing is broken,
             but nothing reaches it from the internet either, and that's
             worth stating outright rather than showing a blank row. */
          <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-3 dark:border-amber-900/50 dark:bg-amber-950/30">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-amber-900 dark:text-amber-200">
                No public address
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-amber-800 dark:text-amber-300">
                This server can&apos;t be reached from the internet — its address was moved to
                another server. Attach one to bring it back online.
              </p>
            </div>
          </div>
        )}

      </div>

      <IpPickerDialog
        mode={picking ? (row ? "replace" : "add") : null}
        target={row?.address}
        onServer={instanceName}
        candidates={candidates}
        onOpenChange={(open) => !open && setPicking(false)}
        // Picking an address doesn't apply it — changing the address a
        // live server answers on drops every connection to it, so it
        // gets the same confirm as anything else that interrupts
        // service, not a single click behind a dropdown. That confirm
        // is the only ask: saying yes restarts the server there and
        // then.
        onPick={(id) => {
          setPicking(false);
          setConfirmMove(VPS_IP_ADDRESSES.find((ip) => ip.id === id) ?? null);
        }}
        onBuy={() => {
          setPicking(false);
          navigate("/vps/ip-addresses");
        }}
      />

      <ConfirmDialog
        open={confirmMove != null}
        onOpenChange={(open) => !open && setConfirmMove(null)}
        title={
          row
            ? `Replace ${row.address} with ${confirmMove?.address}?`
            : `Attach ${confirmMove?.address} to ${instanceName}?`
        }
        description={(() => {
          if (!confirmMove) return "";
          const from = confirmMove.assignedTo
            ? `${confirmMove.assignedTo} loses this address and is left without a public one until you give it another. `
            : "";
          const old = row
            ? `${row.address} goes back to VPS → IP Address unattached — still yours, and still billed if you bought it. `
            : "";
          return `${from}${old}${instanceName} restarts now so it comes up on ${confirmMove.address} — open connections to it will drop.`;
        })()}
        confirmLabel={row ? "Replace & restart" : "Attach & restart"}
        onConfirm={() => {
          // Attaching and replacing are the same move when a server can
          // only hold one: whatever was there steps aside either way.
          if (confirmMove) {
            assignVpsIpAddress(confirmMove.id, instanceName);
            setVersion((v) => v + 1);
            onChanged();
            /* A server only answers on its new address after a boot,
               so the restart isn't a separate decision to make later —
               it's what finishing this one means. Asking twice for one
               intent is how a page ends up with a banner nobody acts
               on. */
            onRestart();
          }
          setConfirmMove(null);
        }}
      />
    </div>
  );
}

/* The private side is nothing like the public one: every VPS is built
   with exactly one, it belongs to that server, and it never moves — so
   it's shown, not managed. No Replace, no Move; just the number. */
function PrivateNetworkPanel({ privateIp }: { privateIp: string }) {
  return (
    <div>
      <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">
          Private network
        </p>
        <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
          Every VPS is created with one, free. It belongs to this server — it can&apos;t be
          moved, swapped, or given to another one.
        </p>

        <div className="mt-3 flex items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
          <Lock className="h-4 w-4 shrink-0 text-zinc-400" />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
              {privateIp}
            </p>
            <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
              Private IPv4 · free, and never billed
            </p>
          </div>
          <CopyIconButton value={privateIp} label={privateIp} />
        </div>
      </div>

      <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C75BC] dark:text-[#6FA8D8]" />
        <p className="text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
          Servers in this project reach each other on these addresses without going out to the
          internet — which is both faster and not billed as bandwidth.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Root password — shown exactly once.
 *
 * A real provider generates this at build time, hands it over on the
 * first look, and keeps no copy. So the panel has three states, and
 * they're one-way: never revealed → revealed right now → spent. Once
 * it's spent there is nothing left to show, and the only way back to a
 * password is a rebuild, which wipes the disk. That cost is stated
 * before the reveal, not after it, because after it is too late.
 * ------------------------------------------------------------------ */

// Module-level so the "once" survives a tab switch or a trip to another
// page and back — component state would quietly hand out a second look.
const ROOT_PASSWORDS = new Map<string, string>();
const ROOT_PASSWORD_SPENT = new Set<string>();

function rootPasswordFor(instanceName: string) {
  let pw = ROOT_PASSWORDS.get(instanceName);
  if (!pw) {
    // Sample value only — a real backend generates this at provision
    // time and never sends it twice.
    const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*";
    pw = Array.from(
      { length: 20 },
      () => alphabet[Math.floor(Math.random() * alphabet.length)]
    ).join("");
    ROOT_PASSWORDS.set(instanceName, pw);
  }
  return pw;
}

function RootPasswordPanel({
  instanceName,
  running,
  onRebuild,
}: {
  instanceName: string;
  running: boolean;
  onRebuild: () => void;
}) {
  const [spent, setSpent] = useState(() => ROOT_PASSWORD_SPENT.has(instanceName));
  const [confirming, setConfirming] = useState(false);
  const [shown, setShown] = useState<string | null>(null);

  function reveal() {
    // Let the confirm finish closing before the password dialog opens —
    // overlapping the two crossfades two sheets over each other.
    setConfirming(false);
    const pw = rootPasswordFor(instanceName);
    window.setTimeout(() => setShown(pw), 180);
  }

  function dismiss() {
    // Closing the panel is what spends it — the password is gone from
    // the screen and there is no second request that brings it back.
    ROOT_PASSWORD_SPENT.add(instanceName);
    ROOT_PASSWORDS.delete(instanceName);
    setShown(null);
    setSpent(true);
  }

  return (
    <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">
            Root password
          </p>
          <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
            Generated when this server was built, for the{" "}
            <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11.5px] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
              root
            </code>{" "}
            login. Shown once and never stored — not even by us.
          </p>
        </div>
        {!spent && (
          <Button
            variant="outline"
            disabled={!running || shown != null}
            onClick={() => setConfirming(true)}
            className="h-8 shrink-0 gap-1.5 px-3 text-xs"
          >
            <Eye className="h-3.5 w-3.5" />
            Reveal once
          </Button>
        )}
      </div>

      {/* --- Not revealed yet ------------------------------------- */}
      {!spent && (
        <div className="mt-3 flex items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 dark:border-zinc-800">
          <Lock className="h-4 w-4 shrink-0 text-zinc-400" />
          <p className="min-w-0 flex-1 font-mono text-[13px] tracking-[0.18em] text-zinc-400 dark:text-zinc-500">
            ••••••••••••••••••••
          </p>
          <span className="shrink-0 text-[12px] text-zinc-500 dark:text-zinc-400">
            {running ? "One look available" : "Server must be running"}
          </span>
        </div>
      )}

      {/* --- Spent ------------------------------------------------- */}
      {spent && (
        <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-3 dark:border-zinc-700 dark:bg-zinc-900/60">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium text-zinc-900 dark:text-zinc-100">
              Already revealed
            </p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              This password was shown once and is not stored, so it can&apos;t be shown again. If
              you no longer have it, rebuild the server to get a new one — a rebuild reinstalls
              the OS and erases everything on the disk, so take a snapshot first if there&apos;s
              anything on there you need.
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
              Still able to log in with an SSH key? You don&apos;t need a rebuild — run{" "}
              <code className="rounded bg-zinc-200 px-1 py-0.5 font-mono text-[11.5px] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                sudo passwd root
              </code>{" "}
              on the server and set one yourself.
            </p>
            <Button
              variant="outline"
              onClick={onRebuild}
              className="mt-2.5 h-8 gap-1.5 px-3 text-xs"
            >
              <Wrench className="h-3.5 w-3.5" />
              Rebuild server
            </Button>
          </div>
        </div>
      )}

      {/* The whole point of the feature is that the warning lands
          before the one look is used, not after. */}
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => !open && setConfirming(false)}
        title="Show the root password once?"
        description={`${instanceName}'s root password is shown a single time and never again — we don't keep a copy. Have your password manager open before you continue. If you lose it afterwards, the only way to a new password is rebuilding the server, which reinstalls the OS and erases its disk.`}
        confirmLabel="Show it once"
        cancelLabel="Not now"
        onConfirm={reveal}
      />

      {/* The one look is a dialog, not a block in the page: it's a
          hand-off with a deadline, so it takes over the screen until
          it's been dealt with rather than sitting in a tab the next
          scroll carries away. No outside-click or Esc dismissal — the
          only way out is saying you've saved it. */}
      <Dialog open={shown != null} onOpenChange={(open) => !open && dismiss()}>
        <DialogContent
          className="sm:max-w-[460px]"
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TriangleAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              Save this password now
            </DialogTitle>
            <DialogDescription>
              This is the only time {instanceName}&apos;s root password is shown. We keep no copy
              of it, so it cannot be shown again — and once it&apos;s gone the only way to a new
              one is rebuilding the server, which reinstalls the OS and erases its disk.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/30">
            <Key className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="min-w-0 flex-1 break-all font-mono text-[14px] font-medium text-zinc-900 dark:text-zinc-100">
              {shown}
            </p>
            {shown && <CopyIconButton value={shown} label="root password" />}
          </div>

          <p className="text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Log in with{" "}
            <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11.5px] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
              root
            </code>{" "}
            and this password. Closing this dialog is what spends the one look.
          </p>

          <DialogFooter>
            <Button variant="brand" onClick={dismiss} className="h-9 gap-1.5 text-sm">
              <Check className="h-3.5 w-3.5" />
              I&apos;ve saved it — close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function VpsInstanceDetailPage({
  instanceName,
  onBack,
  onUpgrade,
  onMonitoring,
  overrides,
  scheduledUpgrade,
  onCancelSchedule,
}: {
  instanceName: string;
  onBack: () => void;
  onUpgrade?: () => void;
  onMonitoring?: () => void;
  scheduledUpgrade?: ScheduledPlanChange | null;
  onCancelSchedule?: () => void;
  // Freshly provisioned via CreateVpsPage — its hostname/OS/region/tier
  // win over the sample template so the just-filled-in form actually
  // shows up on the instance it created.
  overrides?: {
    hostname?: string;
    os?: string;
    region?: string;
    tierId?: string;
    specs?: { cpu: string; memory: string; storage: string };
  };
}) {
  const navigate = useNavigate();
  const { isSubscribed, getTierId, snapshots, addSnapshot, setSnapshotStatus, addHistoryEntry } =
    useVpsSnapshot();
  const snapshotSubscribed = isSubscribed(instanceName);
  const instanceSnapshots = snapshots.filter((s) => s.instanceName === instanceName);
  const instanceSnapshotCount = instanceSnapshots.length;
  const snapshotTierId = getTierId(instanceName);
  const snapshotPlan = SERVICE_PRICING.vpsSnapshot.find((t) => t.id === snapshotTierId);
  const snapshotLimit = snapshotLimitFor(snapshotPlan);
  const atSnapshotLimit = snapshotLimit != null && instanceSnapshotCount >= snapshotLimit;
  const snapshotReturnTo = `/vps/${encodeURIComponent(instanceName)}`;
  const vpsTier = SERVICE_PRICING.vps.find((t) => t.id === overrides?.tierId);
  const base = {
    ...(VPS_INSTANCES[instanceName] ?? { ...makeVpsInstance(1), name: instanceName }),
    ...(overrides?.hostname ? { hostname: overrides.hostname } : {}),
    ...(overrides?.os ? { os: overrides.os } : {}),
    ...(overrides?.region ? { region: overrides.region } : {}),
    ...(vpsTier
      ? {
          resource: {
            // Subscribe's Service Specification step can scale a server
            // past its plan — what was actually bought wins over the
            // tier's bundled numbers.
            cpu: overrides?.specs?.cpu ?? vpsTier.specs.find(([label]) => label === "vCPU")?.[1] ?? "2 Core",
            memory: overrides?.specs?.memory ?? vpsTier.specs.find(([label]) => label === "RAM")?.[1] ?? "4 GB",
            storage:
              overrides?.specs?.storage ??
              vpsTier.specs.find(([label]) => label === "SSD Storage")?.[1] ??
              "80 GB",
            bandwidth: vpsTier.specs.find(([label]) => label === "Bandwidth")?.[1] ?? "4 TB",
          },
        }
      : {}),
  };
  const [d, setD] = useState(base);
  const [running, setRunning] = useState(d.status.label === "Running");
  const [editOpen, setEditOpen] = useState(false);
  const [destroyOpen, setDestroyOpen] = useState(false);
  // Bumped by the header's Refresh so the live stat ticker restarts
  // from fresh values instead of continuing its drift.
  const [, setRefreshedAt] = useState(() => 0);
  const [addKeyOpen, setAddKeyOpen] = useState(false);
  // Seeded from the shared, account-level key list — same keys a Create
  // VPS flow (or another instance's own "Add Key") already added show
  // up here too, and anything added here is reusable everywhere else.
  const [sshKeys, setSshKeys] = useState(() => [...VPS_SSH_KEYS]);
  const [createSnapshotOpen, setCreateSnapshotOpen] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<Snapshot | null>(null);
  const [historyTarget, setHistoryTarget] = useState<Snapshot | null>(null);
  const status = running ? { label: "Running", tone: "green" } : { label: "Stopped", tone: "red" };

  // Same live-sample stat panel Monitoring leads with — kept here too so
  // Overview answers "is this healthy right now" without a trip to the
  // full Monitoring page. No agent actually polls this VPS; values just
  // drift on a timer so the panel reads as live.
  const [cpu, setCpu] = useState(28);
  const [memory, setMemory] = useState(45);
  const [disk, setDisk] = useState(27);
  const [ioDelay, setIoDelay] = useState(0.45);
  const [netDown, setNetDown] = useState(12.4);
  const [netUp, setNetUp] = useState(3.1);

  useEffect(() => {
    const timer = setInterval(() => {
      setCpu((v) => drift(v, 10, 4, 96));
      setMemory((v) => drift(v, 6, 20, 90));
      setDisk((v) => drift(v, 0.6, 15, 85));
      setIoDelay((v) => drift(v, 0.4, 0, 6));
      setNetDown((v) => drift(v, 6, 0.5, 60));
      setNetUp((v) => drift(v, 2, 0.2, 20));
    }, 1800);
    return () => clearInterval(timer);
  }, []);

  const cpuCores = parseFloat(d.resource.cpu) || 2;
  const memoryTotalGiB = parseFloat(d.resource.memory) || 4;
  const storageTotalGiB = parseFloat(d.resource.storage) || 80;
  const memUsedGiB = (memory / 100) * memoryTotalGiB;

  function openTerminal() {
    // Mock web console — a real backend would issue a short-lived session
    // URL for this instance; here it's just the instance's own address so
    // "Open Terminal" still opens something instance-specific in a new tab.
    window.open(
      `https://console.cloudplus.test/vps/${encodeURIComponent(instanceName)}/terminal`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm font-medium text-[#1C75BC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:text-[#6FA8D8]"
      >
        <ChevronLeft className="h-4 w-4" animateOnHover animateOnTap />
        Back to Subscriptions
      </button>

      <div className="mt-5 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
              {instanceName}
            </h1>
            <StatusBadge label={status.label} tone={status.tone} />
          </div>

          {/* The two numbers you came for, under the name — the public
              one to reach it from outside, the private one to reach it
              from another server. A server whose address was moved away
              has no public one, and an empty chip saying so would be
              worse than the row simply not being there. */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {d.network.publicIp && (
              <AddressChip label="Public IP" value={d.network.publicIp} icon={Globe} />
            )}
            <AddressChip label="Private IP" value={d.network.privateIp} icon={Lock} />
          </div>
        </div>
        {/* Lifecycle actions live in the header rather than behind a
            Settings tab — rebuilding, resizing and destroying are all
            things you reach for while looking at the server itself. */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <Button
            variant="brand"
            onClick={() => setEditOpen(true)}
            className="h-9 gap-1.5 text-sm"
          >
            <Wrench className="h-3.5 w-3.5" />
            Rebuild
          </Button>
          <Button variant="outline" onClick={onUpgrade} className="h-9 gap-1.5 text-sm">
            <Maximize2 className="h-3.5 w-3.5" />
            Resize
          </Button>
          <Button
            variant="outline"
            onClick={() => setRefreshedAt(Date.now())}
            className="h-9 gap-1.5 text-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* VPS Controls — same shape as Run App's own Stack Controls card:
          power/console actions grouped in their own card right under the
          header instead of crowding the title row. */}
      <Card className="mt-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <CardTitle>VPS Controls</CardTitle>
            <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
              Start, stop, or restart this server, or jump into its console and monitoring.
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${running ? "bg-emerald-500" : "bg-zinc-400"}`} />
              {running ? "Server is running" : "Server is stopped"}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <Button
              variant="outline"
              disabled={running}
              onClick={() => setRunning(true)}
              className="h-9 gap-1.5 text-sm"
            >
              <Play className="h-3.5 w-3.5" animateOnHover animateOnTap />
              Start
            </Button>
            <Button
              variant="destructive"
              disabled={!running}
              onClick={() => setRunning(false)}
              className="h-9 gap-1.5 text-sm"
            >
              <Square className="h-3.5 w-3.5" animateOnHover animateOnTap />
              Stop
            </Button>
            <Button
              variant="outline"
              disabled={!running}
              onClick={() => setRunning(true)}
              className="h-9 gap-1.5 text-sm"
            >
              <RotateCw className="h-3.5 w-3.5" animateOnHover animateOnTap />
              Restart
            </Button>
            <Button variant="outline" onClick={onMonitoring} className="h-9 gap-1.5 text-sm">
              <Gauge className="h-3.5 w-3.5" animateOnHover animateOnTap />
              Monitoring
            </Button>
            <Button variant="outline" onClick={openTerminal} className="h-9 gap-1.5 text-sm">
              <Terminal className="h-3.5 w-3.5" animateOnHover animateOnTap />
              Web Console
            </Button>
          </div>
        </div>
      </Card>

      <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          {/* Same section split as Hetzner Console's own server detail
              page (Overview / Network / SSH Keys / Snapshots tabs) rather
              than one long scroll of cards — each concern gets its own
              tab, Overview keeps the resource summary plus an Activities
              panel of what's happened to this server so far. */}
          <Tabs defaultValue="overview">
            <TabsList className={PILL_TABS_LIST_CLASS}>
              <TabsTrigger value="overview" className={PILL_TAB_TRIGGER_CLASS}>
                Overview
              </TabsTrigger>
              <TabsTrigger value="network" className={PILL_TAB_TRIGGER_CLASS}>
                Network & Access
              </TabsTrigger>
              <TabsTrigger value="ssh-keys" className={PILL_TAB_TRIGGER_CLASS}>
                SSH Keys
              </TabsTrigger>
              <TabsTrigger value="snapshots" className={PILL_TAB_TRIGGER_CLASS}>
                Snapshots
              </TabsTrigger>
              <TabsTrigger value="activities" className={PILL_TAB_TRIGGER_CLASS}>
                Activities
              </TabsTrigger>
              <TabsTrigger value="settings" className={PILL_TAB_TRIGGER_CLASS}>
                Settings
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-4 space-y-5">
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle>Overview</CardTitle>
                  {/* Same live-status dot the VPS Controls card uses, so
                      "it's up" reads the same way in both places. */}
                  <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${running ? "bg-emerald-500" : "bg-zinc-400"}`}
                    />
                    Uptime: 14d 6h 22m
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-x-6 gap-y-4">
                  <StatTile
                    label={
                      <span className="flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-zinc-400" />
                        Region
                      </span>
                    }
                  >
                    {d.region}
                  </StatTile>
                  <StatTile
                    label={
                      <span className="flex items-center gap-1.5">
                        <Terminal className="h-3.5 w-3.5 text-zinc-400" />
                        Operating System
                      </span>
                    }
                  >
                    {d.os}
                  </StatTile>
                  <StatTile
                    label={
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" />
                        Created At
                      </span>
                    }
                  >
                    Nov 02, 2026 02:23 PM
                  </StatTile>
                </div>

                {/* Headline utilisation — the number you glance at, with
                    the raw figure underneath. The full per-metric panel
                    still lives on Monitoring. */}
                <p className="mt-5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Usage</p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    { icon: Cpu, label: "CPU", pct: cpu, sub: `${cpuCores} vCPU`, color: BLUE },
                    {
                      icon: MemoryStick,
                      label: "RAM",
                      pct: memory,
                      sub: `${memUsedGiB.toFixed(2)} GiB of ${memoryTotalGiB} GiB`,
                      color: TEAL,
                    },
                    {
                      icon: HardDrive,
                      label: "Disk",
                      pct: disk,
                      sub: `${((disk / 100) * storageTotalGiB).toFixed(1)} GiB of ${storageTotalGiB} GiB`,
                      color: OLIVE,
                    },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                    >
                      <span className="flex items-center gap-1.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                        <m.icon className="h-3.5 w-3.5 text-zinc-400" />
                        {m.label}
                      </span>
                      <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                        {m.pct.toFixed(1)}
                        <span className="ml-0.5 text-sm font-medium text-zinc-400">%</span>
                      </p>
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(m.pct, 100)}%`, backgroundColor: m.color }}
                        />
                      </div>
                      <p className="mt-2 text-[12px] text-zinc-500 dark:text-zinc-400">{m.sub}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                    <span className="text-[12.5px] text-zinc-500 dark:text-zinc-400">Network</span>
                    <p className="mt-1 text-[13px] text-zinc-900 dark:text-zinc-100">
                      ↓ {netDown.toFixed(1)} Mbps
                    </p>
                    <p className="text-[13px] text-zinc-900 dark:text-zinc-100">
                      ↑ {netUp.toFixed(1)} Mbps
                    </p>
                  </div>
                  <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                    <span className="text-[12.5px] text-zinc-500 dark:text-zinc-400">Disk IO</span>
                    <p className="mt-1 text-[13px] text-zinc-900 dark:text-zinc-100">
                      R {(ioDelay * 12).toFixed(0)} KB/s
                    </p>
                    <p className="text-[13px] text-zinc-900 dark:text-zinc-100">
                      W {(ioDelay * 7).toFixed(0)} KB/s
                    </p>
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-zinc-400" animateOnView />
                  <CardTitle>Activities</CardTitle>
                </div>
                <div className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
                  {INSTANCE_ACTIVITY.map((activity, i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <CircleCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                      <span className="flex-1 text-sm text-zinc-700 dark:text-zinc-300">
                        {activity.label}
                      </span>
                      <span className="shrink-0 text-[13px] text-zinc-400 dark:text-zinc-500">
                        {activity.time}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="network" className="mt-4">
              <Card>
                <div className="flex items-center gap-1.5">
                  <CardTitle>Network & Access</CardTitle>
                  <Info className="h-3.5 w-3.5 text-zinc-400" />
                </div>
                <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                  Addresses and SSH login for this instance. The public address is one you own and
                  can swap; the private one was generated with the server and stays with it.
                </p>

                {/* One view, not two tabs: a server's two addresses are
                    read together — you copy the public one to reach it
                    from outside and the private one to reach it from
                    another server, and hiding either behind a tab means
                    a click to answer "what is this box on?". */}
                <div className="mt-4">
                  <PublicNetworkPanel
                    instanceName={instanceName}
                    publicIp={d.network.publicIp}
                    // The instance record is what a replace rewrites —
                    // pull it back through so everything else on this
                    // page follows the address in the same beat.
                    onChanged={() =>
                      setD((prev) => ({
                        ...prev,
                        network: { ...prev.network, ...VPS_INSTANCES[instanceName]?.network },
                      }))
                    }
                    onRestart={() => {
                      // Same path the header's Restart control takes,
                      // so a restart means one thing on this page.
                      setRunning(false);
                      window.setTimeout(() => setRunning(true), 900);
                    }}
                  />
                </div>

                <div className="mt-3">
                  <PrivateNetworkPanel privateIp={d.network.privateIp} />
                </div>

                {/* Root password sits with the other things you need to
                    reach the box, not under Settings — it's part of
                    "how do I log in", same as the addresses above. */}
                <div className="mt-3">
                  <RootPasswordPanel
                    instanceName={instanceName}
                    running={running}
                    onRebuild={() => setEditOpen(true)}
                  />
                </div>

                {/* The thing people get wrong on first login — the key
                    authorizes the distro's own user, not root. */}
                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C75BC] dark:text-[#6FA8D8]" />
                  <p className="text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                    SSH keys log in as the {d.os.split(/[\s-]/)[0]} OS user{" "}
                    <code className="rounded bg-zinc-200 px-1 py-0.5 font-mono text-[11.5px] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                      {osUser(d.os)}
                    </code>
                    , not root. Use{" "}
                    <code className="rounded bg-zinc-200 px-1 py-0.5 font-mono text-[11.5px] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                      sudo
                    </code>{" "}
                    for root access.
                  </p>
                </div>
              </Card>
            </TabsContent>

            {/* SSH Key management — keys authorized for root login; adding
                one here is a sample of what a real backend would push into
                ~/.ssh/authorized_keys on next boot. */}
            <TabsContent value="ssh-keys" className="mt-4">
              <Card>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle>SSH Keys</CardTitle>
                    <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                      Public keys authorized for root login on this server.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => setAddKeyOpen(true)}
                    className="h-9 shrink-0 gap-1.5 text-sm"
                  >
                    <Key className="h-4 w-4" animateOnHover animateOnTap />
                    Add Key
                  </Button>
                </div>
                {sshKeys.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {sshKeys.map((key, i) => (
                      <div
                        key={`${key.name}-${i}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 dark:border-zinc-800"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {key.name}
                          </p>
                          <p className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                            {key.publicKey}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${key.name}`}
                          onClick={() => setSshKeys((prev) => prev.filter((_, idx) => idx !== i))}
                          className="h-8 w-8 shrink-0 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" animateOnHover animateOnTap />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 flex items-center gap-3 rounded-lg border border-dashed border-zinc-200 px-3 py-4 dark:border-zinc-800">
                    <Key className="h-4 w-4 shrink-0 text-zinc-400" animateOnView />
                    <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
                      No SSH keys added yet — password login only until you add one.
                    </p>
                  </div>
                )}
              </Card>
            </TabsContent>

            {/* Snapshots — plan summary first, then the full list with
                restore right here in the tab (previously its own page,
                same shape as Database's dedicated Backup List). Not
                subscribed yet: the button sends straight into the
                Subscribe flow instead of picking a plan inline here. */}
            <TabsContent value="snapshots" className="mt-4 space-y-5">
              {!snapshotSubscribed ? (
                <Card>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <CardTitle>Snapshots</CardTitle>
                      <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                        Not enabled yet — subscribe to a Snapshot plan to get started.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() =>
                        navigate(
                          `/subscribe/vpsSnapshot/basic?return=${encodeURIComponent(
                            snapshotReturnTo
                          )}&instance=${encodeURIComponent(instanceName)}`
                        )
                      }
                      className="h-9 shrink-0 gap-1.5 text-sm"
                    >
                      Enable Snapshot
                      <ChevronRight className="h-3.5 w-3.5" animateOnHover animateOnTap />
                    </Button>
                  </div>
                </Card>
              ) : (
                <>
                  <Card>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <CardTitle>Snapshot Plan</CardTitle>
                        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                          {snapshotPlan?.name ?? "Basic"} plan
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        onClick={() =>
                          navigate(
                            `/subscribe/vpsSnapshot/${snapshotTierId ?? "basic"}?upgrade=1&return=${encodeURIComponent(
                              snapshotReturnTo
                            )}&instance=${encodeURIComponent(instanceName)}`
                          )
                        }
                        className="h-9 shrink-0 text-sm"
                      >
                        Upgrade Plan
                      </Button>
                    </div>
                    <div className="mt-4 grid grid-cols-4 gap-x-6 gap-y-4">
                      <StatTile label="Frequency">{snapshotPlan?.specs[0][1] ?? "—"}</StatTile>
                      <StatTile label="Retention">{snapshotPlan?.specs[1][1] ?? "—"}</StatTile>
                      <StatTile label="Max Snapshots">
                        {snapshotLimit != null
                          ? `${instanceSnapshotCount} / ${snapshotLimit}`
                          : `${instanceSnapshotCount} (Unlimited)`}
                      </StatTile>
                      <StatTile label="Pricing">
                        {snapshotPlan
                          ? snapshotPlan.priceKHR === 0
                            ? "FREE"
                            : `${snapshotPlan.priceKHR.toLocaleString()} KHR/mo`
                          : "—"}
                      </StatTile>
                    </div>
                    {atSnapshotLimit && (
                      <p className="mt-3 text-[13px] text-amber-600 dark:text-amber-400">
                        Snapshot limit reached ({instanceSnapshotCount}/{snapshotLimit}) — restore
                        or wait for one to expire, or upgrade your plan for more.
                      </p>
                    )}
                  </Card>

                  <Card>
                    <div className="flex items-center justify-between gap-3">
                      <CardTitle>Snapshots</CardTitle>
                      <Button
                        variant="brand"
                        disabled={atSnapshotLimit}
                        onClick={() => setCreateSnapshotOpen(true)}
                        className="h-9 shrink-0 gap-1.5 text-sm"
                      >
                        <Camera className="h-4 w-4" animateOnHover animateOnTap />
                        Create Snapshot
                      </Button>
                    </div>

                    {instanceSnapshots.length === 0 ? (
                      <div className="mt-4">
                        <EmptyState
                          icon={HistoryIcon}
                          title="No snapshots yet"
                          description="Create a snapshot to capture this server's current state so you can restore it later."
                          actionLabel="Create Snapshot"
                          onAction={() => setCreateSnapshotOpen(true)}
                        />
                      </div>
                    ) : (
                      <div className="mt-4 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-zinc-50 dark:bg-zinc-900/60">
                                <TableHead>File Name</TableHead>
                                <TableHead>Date & Time</TableHead>
                                <TableHead>Size</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>History</TableHead>
                                <TableHead className="w-px text-right">
                                  <span className="sr-only sm:not-sr-only">Action</span>
                                </TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {instanceSnapshots.map((s) => (
                                <TableRow key={s.id}>
                                  <TableCell className="font-medium text-zinc-900 dark:text-zinc-50">
                                    {s.name}
                                  </TableCell>
                                  <TableCell className="text-zinc-600 dark:text-zinc-300">
                                    {s.createdOn}
                                  </TableCell>
                                  <TableCell className="text-zinc-600 dark:text-zinc-300">
                                    {s.size}
                                  </TableCell>
                                  <TableCell>
                                    <StatusBadge label={s.status} tone={snapshotStatusTone(s.status)} />
                                  </TableCell>
                                  <TableCell>
                                    <button
                                      type="button"
                                      onClick={() => setHistoryTarget(s)}
                                      className="text-sm font-medium text-[#1C75BC] hover:underline dark:text-[#6FA8D8]"
                                    >
                                      History
                                    </button>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      disabled={RESTORE_DISABLED_STATUSES.includes(s.status)}
                                      onClick={() => setRestoreTarget(s)}
                                      className="h-7 px-3 text-xs"
                                    >
                                      Restore
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}
                  </Card>
                </>
              )}
            </TabsContent>

            {/* Settings — destructive/account-level controls for this
                instance get their own tab, same as Danger Zone sitting at
                the bottom of a dedicated Settings page elsewhere. */}
            {/* Full task log for this server — the Overview card shows
                only the latest few; this is every one with its timing
                and outcome. */}
            <TabsContent value="activities" className="mt-4">
              <Card className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Activity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Started</TableHead>
                      <TableHead>Completed</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {INSTANCE_ACTIVITY.map((activity, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium text-zinc-900 dark:text-zinc-100">
                          {activity.label}
                        </TableCell>
                        <TableCell>
                          <StatusBadge label="Completed" tone="green" />
                        </TableCell>
                        <TableCell className="text-zinc-500 dark:text-zinc-400">
                          {activity.time}
                        </TableCell>
                        <TableCell className="text-zinc-500 dark:text-zinc-400">
                          {activity.time}
                        </TableCell>
                        <TableCell className="text-zinc-500 dark:text-zinc-400">—</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </TabsContent>

            {/* Irreversible actions get their own tab rather than a
                header button — destroying a server shouldn't sit one
                stray click away from Refresh. */}
            <TabsContent value="settings" className="mt-4">
              <Card className="border-red-200 dark:border-red-900/40">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-red-600 dark:text-red-400">Danger Zone</CardTitle>
                    <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                      Destroying this server is permanent and erases its disk. This can&apos;t be
                      undone.
                    </p>
                  </div>
                  <Button
                    variant="destructive"
                    onClick={() => setDestroyOpen(true)}
                    className="h-9 shrink-0 text-sm"
                  >
                    Destroy VPS
                  </Button>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right rail: this instance's subscription */}
        <div className="min-w-0 space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">Subscription</h2>
              <BillingDashboardButton compact />
            </div>
            {/* The period being paid for, so "Renews On" below has
                something to be the end of. */}
            <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">
              19 Oct – 18 Nov 2026
            </p>
          </div>

          <ServicePlanCard
            title="VPS"
            planName={vpsTier?.name ?? "Standard"}
            stats={
              vpsTier
                ? [
                    ["Status", "Active", "text-emerald-600 dark:text-emerald-400"],
                    ["Renews On", "18 November, 2026"],
                    ["Price", `${vpsTier.priceKHR.toLocaleString()} KHR /mo`],
                    ["vCPU", d.resource.cpu],
                    ["RAM", d.resource.memory],
                    ["Disk", d.resource.storage],
                    ["Network Speed", d.resource.bandwidth],
                    ["Networking", "IPv4"],
                  ]
                : VPS_PLAN_STATS
            }
            daysLeft={18}
            showFooter={false}
            onUpgrade={onUpgrade}
            scheduledUpgrade={scheduledUpgrade}
            onCancelSchedule={onCancelSchedule}
          />
        </div>
      </div>

      <EditVpsDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        hostname={d.hostname}
        os={d.os}
        onSave={(next) =>
          setD((prev) => ({ ...prev, hostname: next.hostname, os: next.os }))
        }
      />

      <AddSshKeyDialog
        open={addKeyOpen}
        onOpenChange={setAddKeyOpen}
        onAdd={(key) => setSshKeys((prev) => [...prev, addVpsSshKey(key)])}
      />

      <CreateSnapshotDialog
        open={createSnapshotOpen}
        onOpenChange={setCreateSnapshotOpen}
        instances={[instanceName]}
        onCreate={({ name }) =>
          addSnapshot({
            name,
            instanceName,
            size: d.resource.storage,
            createdOn: new Date().toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
          })
        }
      />

      <SnapshotHistoryDialog
        open={historyTarget != null}
        onOpenChange={(open) => !open && setHistoryTarget(null)}
        snapshot={historyTarget}
      />

      <ConfirmDialog
        open={restoreTarget != null}
        onOpenChange={(open) => !open && setRestoreTarget(null)}
        title={restoreTarget ? `Restore ${restoreTarget.name}?` : "Restore snapshot?"}
        description="This overwrites the server's current disk with this snapshot. This can't be undone."
        confirmLabel="Restore"
        variant="destructive"
        onConfirm={() => {
          if (restoreTarget) {
            const id = restoreTarget.id;
            const initializedAt = formatHistoryTimestamp(new Date());
            setSnapshotStatus(id, "Restoring");
            setTimeout(() => {
              setSnapshotStatus(id, "Completed");
              addHistoryEntry(id, {
                actionType: "Restore",
                status: "Success",
                initializedAt,
                finishedAt: formatHistoryTimestamp(new Date()),
              });
            }, 1500);
          }
          setRestoreTarget(null);
        }}
      >
        {restoreTarget && <SnapshotInfoSummary snapshot={restoreTarget} />}
      </ConfirmDialog>

      <ConfirmDialog
        open={destroyOpen}
        onOpenChange={setDestroyOpen}
        title={`Destroy ${instanceName}?`}
        description="This permanently destroys the server and all data on its disk. This can't be undone."
        confirmLabel="Destroy VPS"
        variant="destructive"
        onConfirm={onBack}
      />
    </div>
  );
}

export const VPS_PLAN_STATS = [
  ["Status", "Active", "text-emerald-600 dark:text-emerald-400"],
  ["Renews On", "18 November, 2026"],
  ["Price", "80,000 KHR /mo"],
  ["vCPU", "2 Core"],
  ["RAM", "4 GB"],
  ["Disk", "80 GB"],
  ["Network Speed", "4 TB"],
  ["Networking", "IPv4"],
];

/* Shown on the subscription list, one level up from a specific
   instance — leads with capacity (vCPU/RAM/Storage) rather than
   billing detail, which only matters once you're inside one. */
export const VPS_SUBSCRIPTION_STATS = [
  ["Status", "Active", "text-emerald-600 dark:text-emerald-400"],
  ["Renews On", "Aug 2, 2026"],
  ["Price", "80,000 KHR/mo"],
  ["vCPU", "2 Core"],
  ["RAM", "4 GB"],
  ["Storage", "80 GB"],
];
