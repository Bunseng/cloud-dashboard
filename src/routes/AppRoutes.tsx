import { useEffect, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Box } from "@/components/animate-ui/icons/box";
import { ChevronLeft } from "@/components/animate-ui/icons/chevron-left";
import { Database } from "@/components/animate-ui/icons/database";
import { Layers } from "@/components/animate-ui/icons/layers";
import { Plus } from "@/components/animate-ui/icons/plus";
import { Server } from "@/components/animate-ui/icons/server";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { Layout } from "../components/Layout";
import { PILL_TABS_LIST_CLASS, PILL_TAB_TRIGGER_CLASS } from "../components/atoms";
import { MultiSubscriptionView, SubscriptionPlanView } from "../components/PlanCards";
import { EmptyState } from "../firstusersrc/EmptyState";
import { useFirstUser } from "../firstusersrc/FirstUserContext";
import { useSubscribeNavigate } from "../firstusersrc/useSubscribeNavigate";
import { FEATURES } from "../data/nav";
import { PLACEHOLDER_SUBSCRIPTION_COUNT, WALLET_TABS } from "../data/billing";
import { usePlanSchedule } from "../context/PlanScheduleContext";

import { DashboardOverview } from "../pages/DashboardOverview";
import { HomePage } from "../pages/HomePage";
import ProjectsPage from "../pages/ProjectsPage";
import { PlanningPage } from "../pages/PlanningPage";
import { BillingPage } from "../pages/BillingPage";
import { PaymentPage } from "../pages/PaymentPage";
import { ProfilePage } from "../pages/ProfilePage";
import { ApiTokensPage } from "../pages/ApiTokensPage";
import { SettingsPage } from "../pages/SettingsPage";
import { useTheme } from "../context/ThemeContext";
import { TopUpPage } from "../pages/TopUpPage";
import { SubscribePage } from "../pages/SubscribePage";
import { LogOutPage } from "../pages/LogOutPage";
import { PublicPricingPage } from "../pages/PublicPricingPage";
import { PRICING_CATEGORIES, SERVICE_PRICING, type PricingCategory, type PricingServiceKey } from "../data/pricing";

// Database Backup isn't a real service tab (not in PRICING_CATEGORIES),
// so its icon is typed the same loose way PricingCategory.icon is —
// otherwise Database's own narrow animation-trigger type doesn't line up
// with SubscribePage's broader `icon` prop type.
const DATABASE_BACKUP_ICON: PricingCategory["icon"] = Database;
// Same workaround, same reason, for VPS Snapshot's add-on subscription.
const VPS_SNAPSHOT_ICON: PricingCategory["icon"] = Server;

import { StoragePanel, StorageUsagePanel } from "../pages/storage/StoragePanel";
import { CreateBucketDialog } from "../pages/storage/BucketDialogs";
import { BucketDetailPage } from "../pages/storage/BucketDetailPage";

import {
  RUNAPP_PLAN_STATS,
  SERVICE_ROWS,
  ServiceListPage,
  StackListPage,
  STACK_ROWS,
} from "../pages/runapp/RunAppComponents";
import { ServiceDetailPage } from "../pages/runapp/ServiceDetailPage";
import { CreateRunAppPage, type RunAppServiceSeed } from "../pages/runapp/CreateRunAppPage";
import { RESOURCE_PRESETS } from "../pages/runapp/RunAppDialogs";

import {
  DATABASE_INSTANCES,
  DATABASE_SUBSCRIPTION_STATS,
  DatabaseInstanceDetailPage,
} from "../pages/database/DatabaseInstanceDetailPage";
import { DatabaseBackupsPage } from "../pages/database/DatabaseBackupsPage";
import { DatabaseInstanceBackupsPage } from "../pages/database/DatabaseInstanceBackupsPage";
import { useDatabaseBackup } from "../pages/database/DatabaseBackupContext";

import {
  VPS_INSTANCES,
  VpsInstanceDetailPage,
} from "../pages/vps/VpsInstanceDetailPage";
import { VPS_SEEDED_INSTANCE_COUNT } from "../pages/vps/vpsInstances";
import { VpsSubscriptionList } from "../pages/vps/VpsSubscriptionCards";
import { VpsCardSamplesPage } from "../pages/vps/VpsCardSamples";
import { VpsMonitoringPage } from "../pages/vps/VpsMonitoringPage";
import { VpsSnapshotsPage } from "../pages/vps/VpsSnapshotsPage";
import { VpsSshKeysPage } from "../pages/vps/VpsSshKeysPage";
import { VpsCloudConfigsPage } from "../pages/vps/VpsCloudConfigsPage";
import { assignVpsIpAddress, VpsIpAddressesPage } from "../pages/vps/VpsIpAddressesPage";
import { useVpsSnapshot } from "../pages/vps/VpsSnapshotContext";
import {
  addVpsSubscription,
  CreateVpsPage,
  VPS_PROVISIONED,
  VPS_SUBSCRIPTION_COUNT,
  type VpsCreateResult,
} from "../pages/vps/CreateVpsPage";

/* Canned "days left" per card — fixture data like the renewal date
   itself, not counted from today, so it doesn't drift negative. */
const VPS_DAYS_LEFT_CYCLE = [18, 8, 25, 12, 30];

/* Every seeded subscription has a server behind it. A subscription
   added later via "New Subscription" doesn't — it shows CreateVpsPage
   (same idea as Run App's empty Stack List prompting "Create Stack")
   until its own Create VPS form is filled in. */
const BASE_VPS_SUBSCRIPTION_COUNT = VPS_SEEDED_INSTANCE_COUNT;

import { GroupsListPage } from "../pages/groups/GroupsListPage";
import { CreateOrganizationPage } from "../pages/groups/CreateOrganizationPage";
import { GroupDetailPage } from "../pages/groups/GroupDetailPage";

import { MediaLayout } from "../media/MediaLayout";
import { RoomsPage } from "../pages/media/RoomsPage";
import { RoomDetailPage } from "../pages/media/RoomDetailPage";
import { AnalyticsPage as MediaAnalyticsPage } from "../pages/media/AnalyticsPage";
import { PlansPage as MediaPlansPage } from "../pages/media/PlansPage";

/* ------------------------------------------------------------------ *
 * Page
 * ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ *
 * Routing shell — every page and drill-down below is a real URL rather
 * than sibling `open*` state, so back/forward, refresh, and sharing a
 * link all just work. `Layout` renders the persistent Sidebar/Topbar
 * frame around whatever route matched into its <Outlet/>; the small
 * *Route wrapper components below it translate between useParams/
 * useNavigate and the existing page components' plain props, so none of
 * those components needed to know routing exists.
 * ------------------------------------------------------------------ */

function tierNameFor(categoryKey: PricingServiceKey, tierId: string): string {
  return SERVICE_PRICING[categoryKey].find((t) => t.id === tierId)?.name ?? tierId;
}

function HomeRoute() {
  const navigate = useNavigate();
  return (
    <HomePage
      onOpenService={(id: string) => navigate(`/${id}`)}
      onOpenPlanning={() => navigate("/planning")}
    />
  );
}

function DashboardOverviewRoute() {
  const navigate = useNavigate();
  const subscribeNavigate = useSubscribeNavigate();
  return (
    <DashboardOverview
      onOpenService={(id) => navigate(`/${id}`)}
      onOpenBilling={(tab) => navigate(`/billing/${tab ?? WALLET_TABS[0].key}`)}
      onOpenTopUp={() => navigate("/topup")}
      onSubscribe={() => subscribeNavigate("/planning")}
    />
  );
}

function VpsIpAddressesRoute() {
  const navigate = useNavigate();
  return (
    <VpsIpAddressesPage
      onOpenInstance={(name) => navigate(`/vps/${encodeURIComponent(name)}`)}
    />
  );
}

function LegacyDashboardTabRedirect() {
  const { tab } = useParams<{ tab: string }>();
  const target = FEATURES.some((f) => f.id === tab) ? `/${tab}` : "/dashboard";
  return <Navigate to={target} replace />;
}

function BillingRoute() {
  const { tab } = useParams<{ tab: string }>();
  const navigate = useNavigate();
  const activeTab = WALLET_TABS.some((t) => t.key === tab) ? tab : WALLET_TABS[0].key;
  return (
    <BillingPage
      tab={activeTab}
      onTabChange={(key: string) => navigate(`/billing/${key}`)}
    />
  );
}

function PaymentRoute() {
  const navigate = useNavigate();
  return (
    <PaymentPage onViewBilling={() => navigate("/billing")} onTopUp={() => navigate("/topup")} />
  );
}

function ProfileRoute() {
  return <ProfilePage />;
}

function TopUpRoute() {
  const navigate = useNavigate();
  return <TopUpPage onDone={() => navigate("/payment")} />;
}

function SubscribeRoute() {
  const { category, tierId } = useParams<{ category: string; tierId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { subscribe, addBackup } = useDatabaseBackup();
  const { subscribe: subscribeSnapshot } = useVpsSnapshot();
  const { schedule, cancelSchedule } = usePlanSchedule();

  // Database Backup is its own add-on subscription, not one of the real
  // services listed on Planning/Public Pricing — same Plan → Payment →
  // Success flow (SubscribePage), but it isn't in PRICING_CATEGORIES.
  // It's also always scoped to one specific database instance (?instance=
  // — every entry point into this flow is a specific instance's own
  // Backups page auto-redirecting here), not one blanket subscription
  // for every database, so finishing it only enables Backup for that
  // instance and lands back on ?return= (that instance's Backups page).
  // Backups are automatic once subscribed — no manual "Create Backup"
  // step anywhere — so the plan's first backup is captured right here.
  if (category === "databaseBackup") {
    const returnTo = searchParams.get("return") || "/database/backups";
    const instanceForBackup = searchParams.get("instance");
    const isBackupUpgrade = Boolean(searchParams.get("upgrade"));
    return (
      <SubscribePage
        categoryKey="databaseBackup"
        categoryLabel="Database Backup"
        icon={DATABASE_BACKUP_ICON}
        initialTierId={tierId ?? "basic"}
        mode={isBackupUpgrade ? "upgrade" : "new"}
        onDone={(purchasedTierId, scheduledDate) => {
          if (instanceForBackup) {
            const key = `databaseBackup:${instanceForBackup}`;
            if (scheduledDate) {
              // Scheduled — leave the current plan (if any) running as-is
              // and just record when it'll change; nothing to subscribe/
              // backup yet.
              schedule(key, {
                tierId: purchasedTierId,
                tierName: tierNameFor("databaseBackup", purchasedTierId),
                date: scheduledDate,
              });
            } else {
              cancelSchedule(key);
              subscribe(instanceForBackup, purchasedTierId);
              // Upgrading an existing plan changes the tier only — it
              // doesn't produce a fresh backup the way first subscribing
              // does.
              if (!isBackupUpgrade) {
                addBackup({
                  name: `${instanceForBackup}-backup`,
                  instanceName: instanceForBackup,
                  size: DATABASE_INSTANCES[instanceForBackup]?.resource.storage ?? "60 GB",
                  createdOn: new Date().toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }),
                });
              }
            }
          }
          navigate(returnTo);
        }}
        onCancel={() => navigate(returnTo)}
      />
    );
  }

  // VPS Snapshot — its own add-on subscription, not one of the real
  // services listed on Planning/Public Pricing, always scoped to one
  // specific VPS instance (?instance= — every entry point into this
  // flow is that instance's own Snapshots page auto-redirecting here).
  // Unlike Database's Backup, subscribing only unlocks the ability to
  // take a snapshot — it doesn't capture one for you; the user still
  // creates each one deliberately via "Create Snapshot".
  if (category === "vpsSnapshot") {
    const returnTo = searchParams.get("return") || "/vps/snapshots";
    const instanceForSnapshot = searchParams.get("instance");
    const isSnapshotUpgrade = Boolean(searchParams.get("upgrade"));
    return (
      <SubscribePage
        categoryKey="vpsSnapshot"
        categoryLabel="VPS Snapshot"
        icon={VPS_SNAPSHOT_ICON}
        initialTierId={tierId ?? "basic"}
        mode={isSnapshotUpgrade ? "upgrade" : "new"}
        onDone={(purchasedTierId, scheduledDate) => {
          if (instanceForSnapshot) {
            const key = `vpsSnapshot:${instanceForSnapshot}`;
            if (scheduledDate) {
              // Scheduled — leave the current plan (if any) running as-is
              // and just record when it'll change; nothing to subscribe
              // yet.
              schedule(key, {
                tierId: purchasedTierId,
                tierName: tierNameFor("vpsSnapshot", purchasedTierId),
                date: scheduledDate,
              });
            } else {
              cancelSchedule(key);
              subscribeSnapshot(instanceForSnapshot, purchasedTierId);
            }
          }
          navigate(returnTo);
        }}
        onCancel={() => navigate(returnTo)}
      />
    );
  }

  const cat =
    PRICING_CATEGORIES.find((c) => c.key === category) ?? PRICING_CATEGORIES[0];
  // Scoped to one instance (Database/VPS/Run App detail rail) when
  // present, otherwise the category's own single/summary subscription
  // (Storage, or a category-level "Upgrade Plan").
  const instanceForUpgrade = searchParams.get("instance");
  const scheduleKey = instanceForUpgrade ? `${cat.key}:${instanceForUpgrade}` : cat.key;

  return (
    <SubscribePage
      categoryKey={cat.key as PricingServiceKey}
      categoryLabel={cat.label}
      icon={cat.icon}
      initialTierId={tierId ?? ""}
      mode={searchParams.get("upgrade") ? "upgrade" : "new"}
      onDone={(purchasedTierId, scheduledDate, server) => {
        if (scheduledDate) {
          schedule(scheduleKey, {
            tierId: purchasedTierId,
            tierName: tierNameFor(cat.key as PricingServiceKey, purchasedTierId),
            date: scheduledDate,
          });
        } else {
          cancelSchedule(scheduleKey);
        }
        // A brand-new VPS subscription collects its hostname/OS right in
        // Subscribe (see VpsServerDetailsStep) — provision the server
        // immediately instead of landing back on the dashboard with a
        // numbered-but-empty subscription still waiting on Create VPS.
        if (cat.key === "vps" && server) {
          const n = addVpsSubscription();
          const name = `VPS Instance ${n}`;
          VPS_PROVISIONED[name] = {
            hostname: server.hostname,
            os: server.os,
            region: server.region,
            tierId: purchasedTierId,
            // Snapshot protection is bought in the same checkout, so the
            // server arrives with it already on instead of needing a
            // second trip through /subscribe/vpsSnapshot.
            snapshotEnabled: server.snapshotEnabled,
            snapshotTierId: server.snapshotTierId,
            specs: server.specs,
          };
          // The instance page reads snapshot state from VpsSnapshotContext,
          // not from VPS_PROVISIONED — register it there too, exactly as
          // the Create VPS path does.
          if (server.snapshotEnabled) {
            subscribeSnapshot(name, server.snapshotTierId ?? "basic");
          }
          // Extra IP addresses were bought in the Network step before
          // the server had a name — attach them now that it has one.
          for (const ipId of server.extraIpIds ?? []) {
            assignVpsIpAddress(ipId, name);
          }
          navigate(`/vps/${encodeURIComponent(name)}`);
          return;
        }
        navigate(FEATURES.some((f) => f.id === cat.key) ? `/dashboard/${cat.key}` : "/planning");
      }}
      onCancel={() => navigate(-1)}
    />
  );
}

/* Storage — feature page header (title + Create Bucket) lives here since
   it's the one Feature with a create action; the bucket list and detail
   view are separate routes so each bucket gets its own URL. */
function StorageRoute() {
  const navigate = useNavigate();
  const [createBucketOpen, setCreateBucketOpen] = useState(false);
  const { isFirstUser } = useFirstUser();
  const subscribeNavigate = useSubscribeNavigate();
  const { getSchedule, cancelSchedule } = usePlanSchedule();

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
          Storage
        </h1>
        {!isFirstUser && (
          <Button
            variant="brand"
            onClick={() => setCreateBucketOpen(true)}
            className="h-9 shrink-0 px-4 text-sm"
          >
            <Plus className="mr-1.5 h-4 w-4" strokeWidth={2.5} animateOnHover animateOnTap />
            Create Bucket
          </Button>
        )}
      </div>

      <div className="mt-7">
        {isFirstUser ? (
          <EmptyState
            icon={Box}
            title="No Storage subscriptions yet"
            description="Subscribe to a Storage plan to create your first bucket."
            actionLabel="Subscribe Plan"
            onAction={() => subscribeNavigate("/subscribe/storage/free")}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2">
              <StoragePanel
                onViewBucket={(name: string) => navigate(`/storage/${encodeURIComponent(name)}`)}
              />
            </div>
            <StorageUsagePanel
              onUpgrade={() => navigate("/subscribe/storage/free?upgrade=1")}
              scheduledUpgrade={getSchedule("storage")}
              onCancelSchedule={() => cancelSchedule("storage")}
            />
          </div>
        )}
      </div>

      <CreateBucketDialog open={createBucketOpen} onOpenChange={setCreateBucketOpen} />
    </>
  );
}

function BucketDetailRoute() {
  const { bucketName } = useParams<{ bucketName: string }>();
  const navigate = useNavigate();
  return (
    <BucketDetailPage
      bucketName={decodeURIComponent(bucketName ?? "")}
      onBack={() => navigate("/storage")}
    />
  );
}

function RunAppRoute() {
  const navigate = useNavigate();
  const { isFirstUser } = useFirstUser();
  const subscribeNavigate = useSubscribeNavigate();
  const { getSchedule, cancelSchedule } = usePlanSchedule();
  return (
    <>
      <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
        Run App
      </h1>
      <div className="mt-7">
        {isFirstUser ? (
          <EmptyState
            icon={Layers}
            title="No Run App subscriptions yet"
            description="Subscribe to a Stack plan to deploy your first app."
            actionLabel="Subscribe Plan"
            onAction={() => subscribeNavigate("/subscribe/runapp/basic")}
          />
        ) : (
          <MultiSubscriptionView
            resourceLabel="Stack"
            serviceLabel="Run App"
            description={`${PLACEHOLDER_SUBSCRIPTION_COUNT} active — each stack can carry its own plan.`}
            footerLabel="View Stack List"
            planName="Basic"
            stats={RUNAPP_PLAN_STATS}
            getSubscriptionName={() => "No stack"}
            getSubscriptionTags={(n) =>
              STACK_ROWS.filter((s) => s.subscriptionNumber === n).map((s) => s.name)
            }
            onSelectSubscription={(n: number) => navigate(`/runapp/${n}`)}
            onNewSubscription={() => navigate("/planning")}
            onUpgrade={(n: number) =>
              navigate(`/subscribe/runapp/basic?upgrade=1&instance=${n}`)
            }
            getScheduledUpgrade={(n: number) => getSchedule(`runapp:${n}`)}
            onCancelSchedule={(n: number) => cancelSchedule(`runapp:${n}`)}
          />
        )}
      </div>
    </>
  );
}

function StackListRoute() {
  const { subNumber } = useParams<{ subNumber: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { getSchedule, cancelSchedule } = usePlanSchedule();
  // A stack just created or renamed on the full-page Create/Edit Run
  // App flow arrives via router state (see CreateRunAppRoute /
  // EditRunAppRoute) since this list has no shared store of its own.
  const { createdStack, renamedStack } =
    (location.state as {
      createdStack?: (typeof STACK_ROWS)[number];
      renamedStack?: { from: string; to: string };
    } | null) ?? {};
  return (
    <StackListPage
      subscriptionNumber={subNumber ?? ""}
      onBack={() => navigate("/runapp")}
      onViewStack={(stackName: string) =>
        navigate(`/runapp/${subNumber}/${encodeURIComponent(stackName)}`)
      }
      onUpgrade={() => navigate(`/subscribe/runapp/basic?upgrade=1&instance=${subNumber}`)}
      scheduledUpgrade={getSchedule(`runapp:${subNumber}`)}
      onCancelSchedule={() => cancelSchedule(`runapp:${subNumber}`)}
      onCreateStack={() => navigate(`/runapp/${subNumber}/create`)}
      onEditStack={(stackName: string) =>
        navigate(`/runapp/${subNumber}/${encodeURIComponent(stackName)}/edit`)
      }
      createdStack={createdStack}
      renamedStack={renamedStack}
    />
  );
}

function CreateRunAppRoute() {
  const { subNumber } = useParams<{ subNumber: string }>();
  const navigate = useNavigate();
  return (
    <CreateRunAppPage
      onBack={() => navigate(`/runapp/${subNumber}`)}
      onCreate={(stack) =>
        navigate(`/runapp/${subNumber}`, {
          replace: true,
          state: { createdStack: { ...stack, subscriptionNumber: Number(subNumber) } },
        })
      }
    />
  );
}

function EditRunAppRoute() {
  const { subNumber, stackName } = useParams<{ subNumber: string; stackName: string }>();
  const navigate = useNavigate();
  const decodedName = decodeURIComponent(stackName ?? "");
  // Same 3 sample services every stack's Service List shows today (this
  // mock has no real per-stack service store) — seeded into the same
  // "Create Run App" fields so editing shows exactly what creating did.
  const initialServices: RunAppServiceSeed[] = SERVICE_ROWS.map((row) => ({
    name: row.name,
    image: row.detail.containerImage,
    hostName: row.detail.hostName === "NONE" ? "" : row.detail.hostName,
    registryAuth: row.detail.registryAuth,
    registryId: row.detail.registryId,
    env: row.detail.env,
    resourcePreset:
      RESOURCE_PRESETS.find(
        (p) => p.cpu === row.detail.resource.cpu && p.memory === row.detail.resource.memory
      )?.label ?? RESOURCE_PRESETS[0].label,
    replica: row.detail.replica,
  }));
  return (
    <CreateRunAppPage
      mode="edit"
      initialStackName={decodedName}
      initialServices={initialServices}
      onBack={() => navigate(`/runapp/${subNumber}`)}
      onSave={(nextName) =>
        navigate(`/runapp/${subNumber}`, {
          replace: true,
          state: { renamedStack: { from: decodedName, to: nextName } },
        })
      }
    />
  );
}

function ServiceListRoute() {
  const { subNumber, stackName } = useParams<{ subNumber: string; stackName: string }>();
  const navigate = useNavigate();
  const decodedName = decodeURIComponent(stackName ?? "");
  return (
    <ServiceListPage
      stackName={decodedName}
      onBack={() => navigate(`/runapp/${subNumber}`)}
      onViewService={(serviceName: string) =>
        navigate(`/runapp/${subNumber}/${stackName}/${encodeURIComponent(serviceName)}`)
      }
      onEditStack={() => navigate(`/runapp/${subNumber}/${encodeURIComponent(decodedName)}/edit`)}
      onDeleteStack={() => navigate(`/runapp/${subNumber}`)}
    />
  );
}

function ServiceDetailRoute() {
  const { subNumber, stackName, serviceName } = useParams<{
    subNumber: string;
    stackName: string;
    serviceName: string;
  }>();
  const navigate = useNavigate();
  return (
    <ServiceDetailPage
      stackName={decodeURIComponent(stackName ?? "")}
      serviceName={decodeURIComponent(serviceName ?? "")}
      onBack={() => navigate(`/runapp/${subNumber}/${stackName}`)}
    />
  );
}

function ProjectsRoute() {
  const navigate = useNavigate();
  return (
    <ProjectsPage
      onViewProject={(projectName: string) => navigate(`/projects/${encodeURIComponent(projectName)}`)}
    />
  );
}

function ProjectServiceListRoute() {
  const { projectName } = useParams<{ projectName: string }>();
  const navigate = useNavigate();
  return (
    <ServiceListPage
      stackName={decodeURIComponent(projectName ?? "")}
      onBack={() => navigate("/projects")}
      onViewService={(serviceName: string) =>
        navigate(`/projects/${projectName}/${encodeURIComponent(serviceName)}`)
      }
    />
  );
}

function ProjectServiceDetailRoute() {
  const { projectName, serviceName } = useParams<{ projectName: string; serviceName: string }>();
  const navigate = useNavigate();
  return (
    <ServiceDetailPage
      stackName={decodeURIComponent(projectName ?? "")}
      serviceName={decodeURIComponent(serviceName ?? "")}
      onBack={() => navigate(`/projects/${projectName}`)}
    />
  );
}

function DatabaseRoute() {
  const navigate = useNavigate();
  const { isFirstUser } = useFirstUser();
  const subscribeNavigate = useSubscribeNavigate();
  const { getSchedule, cancelSchedule } = usePlanSchedule();
  return (
    <>
      <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
        Databases
      </h1>
      <div className="mt-7">
        {isFirstUser ? (
          <EmptyState
            icon={Database}
            title="No Database subscriptions yet"
            description="Subscribe to a Database plan to create your first instance."
            actionLabel="Subscribe Plan"
            onAction={() => subscribeNavigate("/subscribe/database/standard")}
          />
        ) : (
          <MultiSubscriptionView
            resourceLabel="Database"
            description={`${PLACEHOLDER_SUBSCRIPTION_COUNT} active — each subscription runs one database instance.`}
            footerLabel="View Instance"
            planName="Standard"
            stats={DATABASE_SUBSCRIPTION_STATS}
            /* Per-card rather than one shared array: an instance can be
               resized or moved to another cluster from its own page, and
               the list should show what that instance actually is. */
            getStats={(n) => {
              const instance = DATABASE_INSTANCES[`DB Instance ${n}`];
              if (!instance) return undefined;
              return [
                ["Status", "Active", "text-emerald-600 dark:text-emerald-400"],
                ["Renews On", "Aug 2, 2026"],
                ["Price", "240,000 KHR/mo"],
                ["CPU", instance.resource.cpu],
                ["RAM", instance.resource.memory],
                ["Storage", instance.resource.storage],
                ["Cluster", instance.cluster],
              ];
            }}
            getSubscriptionName={(n) => {
              const instance = DATABASE_INSTANCES[`DB Instance ${n}`];
              return instance
                ? `${instance.name} · ${instance.engine.language} ${instance.engine.version}`
                : "No Database Instance";
            }}
            onSelectSubscription={(n: number) =>
              navigate(`/database/${encodeURIComponent(`DB Instance ${n}`)}`)
            }
            onNewSubscription={() => navigate("/planning")}
            onUpgrade={(n: number) =>
              navigate(
                `/subscribe/database/standard?upgrade=1&instance=${encodeURIComponent(`DB Instance ${n}`)}`
              )
            }
            getScheduledUpgrade={(n: number) => getSchedule(`database:DB Instance ${n}`)}
            onCancelSchedule={(n: number) => cancelSchedule(`database:DB Instance ${n}`)}
          />
        )}
      </div>
    </>
  );
}

function DatabaseInstanceRoute() {
  const { instanceName } = useParams<{ instanceName: string }>();
  const navigate = useNavigate();
  const decodedName = decodeURIComponent(instanceName ?? "");
  const { getSchedule, cancelSchedule } = usePlanSchedule();
  const scheduleKey = `database:${decodedName}`;
  return (
    <DatabaseInstanceDetailPage
      instanceName={decodedName}
      onBack={() => navigate("/database")}
      onUpgrade={() =>
        navigate(`/subscribe/database/standard?upgrade=1&instance=${encodeURIComponent(decodedName)}`)
      }
      onOpenBackups={() => navigate(`/database/${encodeURIComponent(decodedName)}/backups`)}
      scheduledUpgrade={getSchedule(scheduleKey)}
      onCancelSchedule={() => cancelSchedule(scheduleKey)}
    />
  );
}

function DatabaseInstanceBackupsRoute() {
  const { instanceName } = useParams<{ instanceName: string }>();
  const navigate = useNavigate();
  const decodedName = decodeURIComponent(instanceName ?? "");
  return (
    <DatabaseInstanceBackupsPage
      instanceName={decodedName}
      onBack={() => navigate(`/database/${encodeURIComponent(decodedName)}`)}
    />
  );
}

function VpsRoute() {
  const navigate = useNavigate();
  const { isFirstUser } = useFirstUser();
  const subscribeNavigate = useSubscribeNavigate();
  const { getSchedule, cancelSchedule } = usePlanSchedule();
  // Seeded once from the shared counter — Subscribe (Plan → Server
  // Details → Payment) is what actually grows it now, same as every
  // other entry point into a new VPS subscription; remounting this
  // route (navigating away to Subscribe and back) picks up the new
  // count.
  const [subscriptionCount] = useState(() => VPS_SUBSCRIPTION_COUNT);
  return (
    <>
      <h1 className="text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
        VPS
      </h1>
      <div className="mt-7">
        {isFirstUser ? (
          <EmptyState
            icon={Server}
            title="No VPS subscriptions yet"
            description="Subscribe to a VPS plan to provision your first server."
            actionLabel="Subscribe Plan"
            onAction={() => subscribeNavigate("/subscribe/vps/standard")}
          />
        ) : (
          <VpsSubscriptionList
            cards={Array.from({ length: subscriptionCount }, (_, i) => {
              const n = i + 1;
              const name = `VPS Instance ${n}`;
              const built = VPS_PROVISIONED[name];
              const seeded = VPS_INSTANCES[name];
              const plan = built ? tierNameFor("vps", built.tierId) : "Standard";
              const specs = built?.specs ?? seeded?.resource;
              return {
                instanceName: name,
                index: n,
                hostname: built?.hostname ?? seeded?.hostname ?? "Not set up yet",
                os: built?.os ?? seeded?.os ?? "No operating system",
                region: built?.region ?? seeded?.region,
                planName: plan,
                priceKHR: SERVICE_PRICING.vps.find((t) => t.name === plan)?.priceKHR ?? 80000,
                cpu: specs?.cpu ?? "—",
                memory: specs?.memory ?? "—",
                storage: specs?.storage ?? "—",
                provisioned: Boolean(built ?? seeded),
                renewsOn: "Aug 2, 2026",
                daysLeft: VPS_DAYS_LEFT_CYCLE[i % VPS_DAYS_LEFT_CYCLE.length],
              };
            })}
            onOpen={(n: number) => navigate(`/vps/${encodeURIComponent(`VPS Instance ${n}`)}`)}
            // Same route Run App and Database take: a new subscription
            // starts on the Plan page, where you pick the tier, and
            // Try Now carries that pick into the create flow — rather
            // than dropping you into the wizard already on Standard.
            onNewSubscription={() => navigate("/planning?service=vps")}
            getScheduledUpgrade={(n: number) => getSchedule(`vps:VPS Instance ${n}`)}
            onCancelSchedule={(n: number) => cancelSchedule(`vps:VPS Instance ${n}`)}
          />
        )}
      </div>
    </>
  );
}

function GroupsRoute() {
  const navigate = useNavigate();
  return (
    <GroupsListPage
      onViewGroup={(id) => navigate(`/groups/${id}`)}
      onCreateOrganization={() => navigate("/groups/new")}
    />
  );
}

function CreateOrganizationRoute() {
  const navigate = useNavigate();
  return (
    <CreateOrganizationPage
      onCancel={() => navigate("/groups")}
      // Straight into the thing you just made — its members tab is
      // where the next decision lives.
      onCreated={(id) => navigate(`/groups/${id}`)}
    />
  );
}

function GroupDetailRoute() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  return <GroupDetailPage groupId={groupId ?? ""} onBack={() => navigate("/groups")} />;
}

function VpsInstanceRoute() {
  const { instanceName } = useParams<{ instanceName: string }>();
  const navigate = useNavigate();
  const decodedName = decodeURIComponent(instanceName ?? "");
  const { getSchedule, cancelSchedule } = usePlanSchedule();
  const scheduleKey = `vps:${decodedName}`;
  const [provisioned, setProvisioned] = useState<VpsCreateResult | null>(
    () => VPS_PROVISIONED[decodedName] ?? null
  );
  const [creating, setCreating] = useState(false);
  const { subscribe: subscribeSnapshot } = useVpsSnapshot();

  const instanceNumber = Number(decodedName.replace("VPS Instance ", ""));
  const isUnprovisionedByDefault =
    Number.isFinite(instanceNumber) && instanceNumber > BASE_VPS_SUBSCRIPTION_COUNT;

  if (isUnprovisionedByDefault && !provisioned) {
    if (creating) {
      return (
        <CreateVpsPage
          instanceName={decodedName}
          onBack={() => setCreating(false)}
          onCreate={(result) => {
            VPS_PROVISIONED[decodedName] = result;
            setProvisioned(result);
            if (result.snapshotEnabled) {
              subscribeSnapshot(decodedName, result.snapshotTierId ?? "basic");
            }
          }}
        />
      );
    }
    return (
      <div>
        <button
          type="button"
          onClick={() => navigate("/vps")}
          className="flex items-center gap-1.5 text-sm font-medium text-[#1C75BC] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:text-[#6FA8D8]"
        >
          <ChevronLeft className="h-4 w-4" animateOnHover animateOnTap />
          Back to Subscriptions
        </button>
        <h1 className="mt-5 text-[30px] font-bold leading-none tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
          {decodedName}
        </h1>
        <div className="mt-7">
          <EmptyState
            icon={Server}
            title="No server yet"
            description={`${decodedName}'s subscription is active, but its server hasn't been created yet.`}
            actionLabel="Create VPS"
            onAction={() => setCreating(true)}
          />
        </div>
      </div>
    );
  }

  return (
    <VpsInstanceDetailPage
      instanceName={decodedName}
      onBack={() => navigate("/vps")}
      onUpgrade={() =>
        navigate(`/subscribe/vps/standard?upgrade=1&instance=${encodeURIComponent(decodedName)}`)
      }
      onMonitoring={() => navigate(`/vps/${encodeURIComponent(decodedName)}/monitoring`)}
      overrides={provisioned ?? undefined}
      scheduledUpgrade={getSchedule(scheduleKey)}
      onCancelSchedule={() => cancelSchedule(scheduleKey)}
    />
  );
}

function VpsMonitoringRoute() {
  const { instanceName } = useParams<{ instanceName: string }>();
  const navigate = useNavigate();
  const decodedName = decodeURIComponent(instanceName ?? "");
  const instance = VPS_INSTANCES[decodedName];
  return (
    <VpsMonitoringPage
      instanceName={decodedName}
      publicIp={instance?.network.publicIp ?? "103.56.1.11"}
      hostname={instance?.hostname}
      os={instance?.os}
      region={instance?.region}
      cpuCores={instance ? parseFloat(instance.resource.cpu) : undefined}
      memoryTotalGiB={instance ? parseFloat(instance.resource.memory) : undefined}
      storageTotalGiB={instance ? parseFloat(instance.resource.storage) : undefined}
      onBack={() => navigate(`/vps/${encodeURIComponent(decodedName)}`)}
    />
  );
}

export default function DashboardPage() {
  /* The switch itself lives above the router now, so the Settings page
     below can reach the same one the Topbar toggles. */
  const { dark, toggle: toggleTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <Routes>
      {/* Logging out swaps the whole dashboard shell for the public
          landing page — no sidebar, its own top bar and footer — so it
          sits outside Layout entirely rather than being a page inside it. */}
      <Route
        path="/logout"
        element={<LogOutPage dark={dark} onToggleTheme={toggleTheme} onLogIn={() => navigate("/")} />}
      />

      {/* Public Pricing — reachable from the Log Out page's "View
          Plans"/"Pricing" links without signing in, so it sits outside
          Layout too, using the same public top bar/footer as Log Out
          (PublicShell) instead of the dashboard sidebar. */}
      <Route
        path="/pricing"
        element={<PublicPricingPage dark={dark} onToggleTheme={toggleTheme} onLogIn={() => navigate("/")} />}
      />

      <Route element={<Layout dark={dark} onToggleTheme={toggleTheme} />}>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/dashboard" element={<DashboardOverviewRoute />} />
        {/* The per-service tab page is gone — each service's own page
            already shows that same subscription list, so old links land
            there instead of 404ing. */}
        <Route path="/dashboard/:tab" element={<LegacyDashboardTabRedirect />} />
        <Route path="/projects" element={<ProjectsRoute />} />
        <Route path="/projects/:projectName" element={<ProjectServiceListRoute />} />
        <Route path="/projects/:projectName/:serviceName" element={<ProjectServiceDetailRoute />} />
        <Route path="/planning" element={<PlanningPage />} />
        <Route path="/payment" element={<PaymentRoute />} />
        <Route path="/profile" element={<ProfileRoute />} />
        <Route path="/api-tokens" element={<ApiTokensPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/billing" element={<Navigate to={`/billing/${WALLET_TABS[0].key}`} replace />} />
        <Route path="/billing/:tab" element={<BillingRoute />} />
        <Route path="/topup" element={<TopUpRoute />} />
        <Route path="/subscribe/:category/:tierId" element={<SubscribeRoute />} />
        <Route path="/storage" element={<StorageRoute />} />
        <Route path="/storage/:bucketName" element={<BucketDetailRoute />} />
        <Route path="/runapp" element={<RunAppRoute />} />
        <Route path="/runapp/:subNumber" element={<StackListRoute />} />
        <Route path="/runapp/:subNumber/create" element={<CreateRunAppRoute />} />
        <Route path="/runapp/:subNumber/:stackName/edit" element={<EditRunAppRoute />} />
        <Route path="/runapp/:subNumber/:stackName" element={<ServiceListRoute />} />
        <Route path="/runapp/:subNumber/:stackName/:serviceName" element={<ServiceDetailRoute />} />
        <Route path="/database" element={<DatabaseRoute />} />
        <Route path="/database/backups" element={<DatabaseBackupsPage />} />
        <Route path="/database/:instanceName" element={<DatabaseInstanceRoute />} />
        <Route path="/database/:instanceName/backups" element={<DatabaseInstanceBackupsRoute />} />
        <Route path="/vps" element={<VpsRoute />} />
        <Route path="/vps/snapshots" element={<VpsSnapshotsPage />} />
        {/* Account-level, so these sit above /vps/:instanceName —
            otherwise "ssh-keys" would be read as an instance name. */}
        <Route path="/vps/ssh-keys" element={<VpsSshKeysPage />} />
        <Route path="/vps/ip-addresses" element={<VpsIpAddressesRoute />} />
        <Route path="/vps/cloud-configs" element={<VpsCloudConfigsPage />} />
        <Route path="/vps/card-samples" element={<VpsCardSamplesPage />} />
        {/* Layout comparison for the VPS subscribe flow — not linked
            from the nav; it's a design sample, not a product page. */}
        <Route path="/vps/:instanceName" element={<VpsInstanceRoute />} />
        <Route path="/vps/:instanceName/monitoring" element={<VpsMonitoringRoute />} />
        <Route path="/groups" element={<GroupsRoute />} />
        <Route path="/groups/new" element={<CreateOrganizationRoute />} />
        <Route path="/groups/:groupId" element={<GroupDetailRoute />} />
      </Route>

      {/* Media — its own Sidebar/header (MediaLayout), separate from the
          main dashboard's Layout, the way /logout and /pricing already
          sit outside it. Reached from the account menu's "Media" item. */}
      <Route element={<MediaLayout dark={dark} onToggleTheme={toggleTheme} />}>
        <Route path="/media" element={<Navigate to="/media/rooms" replace />} />
        <Route path="/media/rooms" element={<RoomsPage />} />
        <Route path="/media/rooms/:roomId" element={<RoomDetailPage />} />
        <Route path="/media/analytics" element={<MediaAnalyticsPage />} />
        <Route path="/media/plans" element={<MediaPlansPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
