import { useEffect, useState } from "react";
import { Search } from "lucide-react";

import { Check } from "@/components/animate-ui/icons/check";
import { Ellipsis } from "@/components/animate-ui/icons/ellipsis";
import { Plus } from "@/components/animate-ui/icons/plus";
import { Power } from "@/components/animate-ui/icons/power";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ChevronsUpDown, CornerDownRight } from "lucide-react";

import { ClassicNav } from "@/components/ClassicNav";
import { GlassSidebar } from "@/components/ui/glass-sidebar";
import { RailNav, type RailNavHeading, type RailNavItem } from "@/components/ui/rail-nav";

import { FEATURES, HOME_NAV, MANAGE_NAV, PROJECT_NAV } from "../data/nav";
import type { NavIconComponent, NavItem } from "../data/nav";
import type { ManageId } from "../data/groupAccess";
import { useProject } from "../context/ProjectContext";
import { useAccess } from "../context/AccessContext";
import { useSidebarStyle } from "../context/SidebarStyleContext";
import type { Project } from "../data/projects";
import { CreateProjectDialog, ProjectSettingsDialog } from "../pages/ProjectDialogs";
import { DEFAULT_ACCOUNT } from "../pages/ProfilePage";
import logoIcon from "@/assets/sidebar/logo-icon.svg";

// A Notion/Cloudflare-style initial-letter avatar chip, colored
// deterministically by position so the list stays visually distinct
// without needing per-project color data.
const PROJECT_AVATAR_COLORS = [
  "bg-indigo-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-sky-500",
  "bg-violet-500",
];

function ProjectAvatar({ name, index }: { name: string; index: number }) {
  return (
    <span
      className={
        "flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-medium text-white " +
        PROJECT_AVATAR_COLORS[index % PROJECT_AVATAR_COLORS.length]
      }
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/* Both sidebar sections wear the same panel: one faint tint, one
   border, same radius. Kept low-opacity so it groups the rows without
   competing with the rail drawn on top of it. */
const PANEL =
  "rounded-xl border border-zinc-200/70 bg-zinc-100/50 px-2 py-2.5 " +
  "dark:border-zinc-800/70 dark:bg-zinc-900/30";

/* A service's own pages had nothing in their icon slot, which left
   them reading as peers of the services above them rather than as
   pages belonging to one. A branch glyph says "this hangs off the row
   above" without pretending each page has an icon of its own — and it
   is the same mark in every sidebar, so the relationship survives a
   change of style. */
function SubRowGlyph() {
  return <CornerDownRight className="h-3.5 w-3.5 opacity-50" />;
}

/* glass-sidebar is built to be the whole chrome: it brings its own
   brand row and its own padding. Nested inside our panel both have to
   go, or the rows sit double-indented and the labels truncate. */
const GLASS_TRIM =
  /* glass-sidebar is built to be a whole sidebar: a brand row, a search
     box, and padding to stand them off its own edges. Nested inside our
     panel it supplies none of those, so what's left is 20px of empty
     space between the project name and the first row. The header is
     hidden outright and the list's top padding zeroed, which puts the
     first row the same distance below the switcher as the rail's. */
  "[&_[data-slot=sidebar-header]]:hidden " +
  "[&_[data-slot=sidebar-scroll]]:px-0 [&_[data-slot=sidebar-scroll]]:pt-0 " +
  "[&_nav]:pt-0 [&_ul]:pl-3";

/* A Feature's secondary pages are identified by route, not by an id of
   their own, so the rail gets a namespaced one — "sec:/vps/ssh-keys" —
   that can't collide with a page id. */
function secondaryId(path: string) {
  return `sec:${path}`;
}

/* ------------------------------------------------------------------ *
 * Sidebar
 * ------------------------------------------------------------------ */

export function Sidebar({
  collapsed,
  page,
  pathname,
  onNavigateMain,
  onSelectDetailPage,
  onSelectSecondary,
  onLogOut,
}: {
  collapsed?: boolean;
  page?: string;
  pathname?: string;
  onNavigateMain: (id: string) => void;
  onSelectDetailPage: (id: string) => void;
  onSelectSecondary?: (path: string) => void;
  onLogOut: () => void;
}) {
  const [logOutConfirmOpen, setLogOutConfirmOpen] = useState(false);

  // Which Project is "active" — shown at the top of the sidebar and read
  // by each Feature's resource list to filter down to that project's
  // rows. Lives in ProjectContext (above the Router) so Sidebar and the
  // Feature pages share one source of truth.
  const {
    projects,
    activeProjectId,
    activeProject,
    setActiveProjectId,
    addProject,
    removeProject,
    renameProjectById,
  } = useProject();
  /* Whose eyes the app is being seen through — picked in the account
     menu up in the Topbar. Yourself by default, at which point nothing
     below is filtered at all. */
  const { viewAsGroup, allowedProjectIds, allowsFeature, allowsManage } = useAccess();
  /* Which chrome to draw the same nav in — chosen on the Settings page,
     kept per browser. Only the list rendering differs; the brand, the
     switcher, the dialogs and every handler below are shared. */
  const { style } = useSidebarStyle();
  const visibleFeatures = FEATURES.filter((f) => allowsFeature(f.id));
  const visibleManage = MANAGE_NAV.filter(
    /* Settings is a preference of this browser's, not of the
       organization, so no policy gates it; every other row here is one
       of the ManageIds a policy grants. */
    (m) => m.id === "settings" || allowsManage(m.id as ManageId)
  );

  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [settingsProject, setSettingsProject] = useState<Project | null>(null);
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<Project | null>(null);
  /* An organization only hands you the projects its policies name, so
     the switcher can't offer the rest of the account while you're
     acting as one — and when it names none, there's no project to be
     standing in at all. Showing the one you happened to be on before
     would put its name over resources this organization has no claim
     on. */
  const reachableProjects = allowedProjectIds
    ? projects.filter((p) => allowedProjectIds.includes(p.id))
    : projects;
  const shownProject = allowedProjectIds && reachableProjects.length === 0 ? null : activeProject;
  const noProjectGranted = Boolean(allowedProjectIds) && reachableProjects.length === 0;
  const filteredProjects = reachableProjects.filter((p) =>
    p.name.toLowerCase().includes(projectSearch.trim().toLowerCase())
  );

  /* One description of the nav, from which the rail's items, the
     collapsed icon list and the click handlers are all derived — three
     readings of one list rather than three lists that drift.

     A Feature's own row goes to its resource list (VPS → Instances), so
     the list isn't repeated as a child; what sits under it, one indent
     in, are the pages that stand beside that list — VPS's SSH Keys,
     Database's Backups. */
  type RailRow = {
    id: string;
    label: string;
    Icon?: NavIconComponent;
    depth?: number;
    onSelect: () => void;
  };
  type RailEntry = { heading: string } | RailRow;

  /* Two rails, because the sidebar answers two different questions.
     The first is everything the Project switcher above it governs; the
     second is the account itself, which no project owns. Splitting
     them means the dashed line stops where the scope does instead of
     running straight through the boundary. */
  const projectEntries: RailEntry[] = [
    ...PROJECT_NAV.map((item) => ({
      id: item.id,
      label: item.label,
      Icon: item.icon,
      onSelect: () => onNavigateMain(item.id),
    })),
    ...(visibleFeatures.length > 0 ? [{ heading: "Cloud Service" }] : []),
    ...visibleFeatures.flatMap((feature): RailRow[] => [
      {
        id: feature.id,
        label: feature.navLabel,
        Icon: feature.icon,
        onSelect: () => onSelectDetailPage(feature.id),
      },
      ...(feature.secondaryNav ?? []).map((nav) => ({
        id: secondaryId(nav.path),
        label: nav.label,
        depth: 1,
        onSelect: () => onSelectSecondary?.(nav.path),
      })),
    ]),
  ];

  const accountEntries: RailEntry[] = [
    { heading: "Manage" },
    ...visibleManage.map((item) => ({
      id: item.id,
      label: item.label,
      Icon: item.icon,
      onSelect: () => onNavigateMain(item.id),
    })),
    {
      id: "logout",
      label: "Log out",
      Icon: Power,
      onSelect: () => setLogOutConfirmOpen(true),
    },
  ];

  const railActions = new Map(
    [...projectEntries, ...accountEntries]
      .filter((e): e is RailRow => !("heading" in e))
      .map((row) => [row.id, row.onSelect])
  );

  function isRow(entry: RailEntry): entry is RailRow {
    return !("heading" in entry);
  }

  /* Collapsed there's no label to hook a rail into, so each row is just
     its icon. A secondary page has no icon of its own, so it shows the
     dot the rail would otherwise have put beside it. */
  function renderCollapsedRow(row: RailRow) {
    const isActive = activeRailId === row.id;
    return (
      <li key={row.id}>
        <button
          type="button"
          onClick={row.onSelect}
          aria-current={isActive ? "page" : undefined}
          title={row.label}
          className={
            menuButtonBase +
            " justify-center p-0 " +
            (isActive ? menuButtonActive : menuButtonInactive)
          }
        >
          {row.Icon ? (
            <row.Icon className="h-4 w-4 shrink-0" animateOnHover animateOnTap />
          ) : (
            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" />
          )}
        </button>
      </li>
    );
  }

  function toRailItems(entries: RailEntry[]): (RailNavItem | RailNavHeading)[] {
    return entries.map((entry) =>
      "heading" in entry
        ? entry
        : {
            id: entry.id,
            label: entry.label,
            depth: entry.depth,
            icon: entry.Icon ? <entry.Icon /> : entry.depth ? <SubRowGlyph /> : undefined,
          }
    );
  }

  /* The contour sidebar takes the same flat list, minus `depth` — its
     outline wraps a row rather than running beside one, so an indent
     would push the label away from the outline that frames it. It gets
     the sub-page's parent as a keyword instead, so searching "vps"
     still turns up SSH Keys. */
  function toGlassItems(entries: RailEntry[]) {
    let parent = "";
    return entries.map((entry) => {
      if ("heading" in entry) return entry;
      if (entry.depth)
        return { id: entry.id, label: entry.label, keywords: parent, icon: <SubRowGlyph /> };
      parent = entry.label;
      return {
        id: entry.id,
        label: entry.label,
        /* Bare, as the rail's are: the row plays the gesture when it
           lights up, so an icon that also animated on its own hover
           would fire a second time for the last 16px of the row. */
        icon: entry.Icon ? <entry.Icon /> : undefined,
      };
    });
  }

  /* Which row the rail hooks into. A Feature's secondary page (VPS's
     Snapshots) wins over the Feature itself, since `page` is still the
     Feature's id while you're on one. Home lives outside the rail, so
     there it matches nothing and the hook rests at the top. */
  const detailFeature = FEATURES.find((f) => f.id === page);
  const matchedSecondary = detailFeature?.secondaryNav?.find(
    (n) => pathname && pathname.startsWith(n.path)
  );
  const activeRailId = matchedSecondary ? secondaryId(matchedSecondary.path) : (page ?? "home");

  const menuButtonBase =
    "flex h-8 w-full items-center gap-2 rounded-lg p-2 text-sm " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
    "motion-safe:transition-colors";
  const menuButtonInactive =
    "text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900";
  const menuButtonActive =
    "bg-[#EFF6FF] font-medium text-[#1C75BC] dark:bg-zinc-900 dark:text-[#6FA8D8]";

  // Home, the project rows and the Manage rows are the same button with
  // a different label, so they share one renderer rather than three
  // copies that drift apart.
  function renderNavRow(item: NavItem) {
    const isActive = page === item.id;
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => onNavigateMain(item.id)}
          aria-current={isActive ? "page" : undefined}
          title={collapsed ? item.label : undefined}
          className={
            menuButtonBase +
            " " +
            (collapsed ? "justify-center p-0 " : "") +
            (isActive ? menuButtonActive : menuButtonInactive)
          }
        >
          <item.icon className="h-4 w-4 shrink-0" animateOnHover animateOnTap />
          {!collapsed && <span>{item.label}</span>}
        </button>
      </li>
    );
  }

  /* Both the panelled sidebars and the classic one open the same
     switcher and the same dialogs, so it's built once here rather
     than duplicated per chrome. */
  const projectSwitcher = (
        <DropdownMenu
          open={projectMenuOpen}
          onOpenChange={(open) => {
            setProjectMenuOpen(open);
            if (!open) setProjectSearch("");
          }}
        >
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              title={collapsed ? (shownProject?.name ?? "No project") : undefined}
              className={
                menuButtonBase +
                " mb-2 " +
                (collapsed ? "justify-center p-0 " : "") +
                menuButtonInactive
              }
            >
              {shownProject ? (
                <ProjectAvatar name={shownProject.name} index={projects.indexOf(shownProject)} />
              ) : (
                <span className="h-5 w-5 shrink-0 rounded bg-zinc-200 dark:bg-zinc-700" />
              )}
              {!collapsed && (
                <span
                  className={
                    "flex-1 truncate text-left font-medium " +
                    (shownProject ? "" : "text-zinc-400 dark:text-zinc-500")
                  }
                >
                  {shownProject?.name ?? (noProjectGranted ? "No project" : "Select Project")}
                </span>
              )}
              {!collapsed && (
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[240px] overflow-hidden rounded-xl p-0">
            <p className="truncate px-3 pt-2.5 text-[12px] text-zinc-400 dark:text-zinc-500">
              {DEFAULT_ACCOUNT.email}
            </p>

            <div className="flex items-center gap-2 px-3 py-2.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <Input
                autoFocus
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Search projects..."
                className="h-5 border-0 p-0 text-sm shadow-none focus-visible:ring-0"
              />
            </div>
            <DropdownMenuSeparator className="my-0" />

            <p className="px-3 pt-2 text-[11px] font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
              Projects
            </p>
            <div className="max-h-64 overflow-y-auto p-1.5 pt-1">
              {filteredProjects.map((project) => {
                const isActive = project.id === activeProjectId;
                return (
                  <DropdownMenuItem
                    key={project.id}
                    onSelect={(e) => {
                      if ((e.target as HTMLElement).closest("[data-project-settings-trigger]")) {
                        e.preventDefault();
                        return;
                      }
                      setActiveProjectId(project.id);
                    }}
                    className={
                      "flex items-center gap-2 rounded-md py-1.5 focus:bg-[#EFF6FF] dark:focus:bg-zinc-800 " +
                      (isActive ? "bg-[#EFF6FF] dark:bg-zinc-800" : "")
                    }
                  >
                    <ProjectAvatar name={project.name} index={projects.indexOf(project)} />
                    <span className={"flex-1 truncate " + (isActive ? "font-medium text-[#1C75BC] dark:text-[#6FA8D8]" : "")}>
                      {project.name}
                    </span>
                    {isActive && <Check className="h-4 w-4 shrink-0 text-[#1C75BC] dark:text-[#6FA8D8]" />}
                    {!viewAsGroup && (
                    <button
                      type="button"
                      data-project-settings-trigger
                      aria-label={`${project.name} settings`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onPointerUp={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSettingsProject(project);
                        setProjectMenuOpen(false);
                      }}
                      className="shrink-0 rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                    >
                      <Ellipsis className="h-3.5 w-3.5" animateOnHover animateOnTap />
                    </button>
                    )}
                  </DropdownMenuItem>
                );
              })}
              {filteredProjects.length === 0 && (
                <p className="px-2 py-3 text-center text-[13px] leading-snug text-zinc-400">
                  {noProjectGranted
                    ? `${viewAsGroup?.name ?? "This organization"} hasn't been granted any project yet.`
                    : "No projects found."}
                </p>
              )}
            </div>

            {/* Creating one would land it outside every policy the
                organization holds — a project you'd immediately not be
                able to see. Yours to make as yourself, not as them. */}
            {!viewAsGroup && (
            <DropdownMenuSeparator className="my-0" />
            )}
            {!viewAsGroup && (
            <div className="p-1.5">
              <DropdownMenuItem
                onSelect={() => setCreateProjectOpen(true)}
                className="gap-2 rounded-md py-1.5 text-[#1C75BC] focus:bg-[#EFF6FF] focus:text-[#1C75BC] dark:text-[#6FA8D8] dark:focus:bg-zinc-800 dark:focus:text-[#6FA8D8]"
              >
                <Plus className="h-4 w-4 shrink-0" />
                Create Project
              </DropdownMenuItem>
            </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
);

  return (
    <aside
      className={
        "flex shrink-0 flex-col border-r border-zinc-200 bg-[#fafafa] " +
        "dark:border-zinc-800 dark:bg-zinc-950 " +
        "motion-safe:transition-[width] motion-safe:duration-200 " +
        (collapsed ? "w-[72px]" : "w-[254px]")
      }
    >
      {/* Brand — icon badge + wordmark, per Figma's Sidebar component
          (node 286:732), rather than the text-only Logo atom used on
          marketing/log-out screens whose own Figma exports are plain text. */}
      <div
        className={
          "flex h-16 items-center gap-2 " +
          (collapsed ? "justify-center" : "px-4")
        }
      >
        {/* 24px, not 32: beside a 14px wordmark a 32px badge is more
            than twice its cap height, which reads as an oversized mark
            rather than a lockup. Collapsed it's the only thing in the
            row, so it keeps a little more size to stay legible. */}
        <img
          src={logoIcon}
          alt=""
          className={"shrink-0 " + (collapsed ? "h-7 w-7" : "h-6 w-6")}
        />
        {!collapsed && (
          <span className="text-sm text-zinc-950 dark:text-zinc-50">Cloud+</span>
        )}
      </div>

      <nav className="scrollbar-none flex flex-1 flex-col overflow-y-auto px-3 pb-4">
        {style === "classic" ? (
          /* The original chrome — group labels and collapsible
             services — inside the same two panels the other styles
             use, so what is grouped with what doesn't change when the
             style does. */
          <ClassicNav
            collapsed={collapsed}
            page={page}
            pathname={pathname}
            homeNav={HOME_NAV}
            projectNav={PROJECT_NAV}
            switcher={projectSwitcher}
            panelClass={PANEL}
            features={visibleFeatures}
            manage={visibleManage}
            onNavigateMain={onNavigateMain}
            onSelectDetailPage={onSelectDetailPage}
            onSelectSecondary={onSelectSecondary}
            onLogOut={() => setLogOutConfirmOpen(true)}
          />
        ) : (
          <>
          {/* Home stays out of the rail and above it: it belongs to no
              project and to no service, so it has nothing to hook onto.
              The left padding matches a rail row's so the labels line
              up. */}
          <ul className="space-y-0.5">{HOME_NAV.map(renderNavRow)}</ul>

          {/* Two panels, same tint and same treatment, one per scope:
              what the project you picked governs, and what the account
              does. Faint enough to group without competing with the rail
              drawn inside it. */}
          <div className={PANEL + " mt-4"}>
            {/* The switcher stands where a "Project" heading used to:
                the name of the project IS the label for everything under
                it, so a word saying "Project" above it only repeated
                itself. */}

            {/* Project switcher. Acting as an organization it still
                switches — but only between the projects that organization
                was granted, because the Feature list below is filtered per
                project and the ones it holds nothing on aren't yours to
                stand in. */}
            {projectSwitcher}

            {collapsed ? (
              <ul className="mt-2 space-y-0.5">
                {projectEntries.filter(isRow).map(renderCollapsedRow)}
              </ul>
            ) : (
              /* The nav proper, as a flat rail (afterglow's rail-nav): a
                 dashed line runs its length, a solid one hooks into the
                 row you're on, and a quieter one reaches toward whatever
                 you're pointing at. The component takes a flat list, so
                 the Feature groups no longer collapse — every service's
                 own pages are simply always on show, one indent in. */
              style === "contour" ? (
                /* Afterglow's glass-sidebar: one continuous outline that
                   opens around the row under the pointer and flows back
                   to the selection when you leave. Its own filter is
                   off: the list is a dozen rows under a switcher that
                   already narrows them. */
                <GlassSidebar
                  className={
                    "mt-3 min-h-0 w-full max-w-none rounded-xl border-0 bg-transparent shadow-none backdrop-blur-none " +
                    GLASS_TRIM
                  }
                  aria-label="Project"
                  header={<></>}
                  searchable={false}
                    items={toGlassItems(projectEntries)}
                  value={activeRailId}
                  onValueChange={(id) => railActions.get(id)?.()}
                />
              ) : (
                <RailNav
                  className="mt-3"
                  aria-label="Project"
                  items={toRailItems(projectEntries)}
                  value={activeRailId}
                  onValueChange={(id) => railActions.get(id)?.()}
                />
              )
            )}
          </div>

          {/* The account panel follows straight on — same tint, so the
              two read as siblings rather than one being chrome for the
              other. Collapsed there's no label to hook a rail into, so
              every row falls back to a centred icon. */}
          <div className={PANEL + " mt-3"}>
            {collapsed ? (
              <ul className="space-y-0.5">
                {accountEntries.filter(isRow).map(renderCollapsedRow)}
              </ul>
            ) : (
              style === "contour" ? (
                <GlassSidebar
                  className={
                    "min-h-0 w-full max-w-none rounded-xl border-0 bg-transparent shadow-none backdrop-blur-none " +
                    GLASS_TRIM
                  }
                  aria-label="Account"
                  header={<></>}
                  searchable={false}
                  items={toGlassItems(accountEntries)}
                  value={activeRailId}
                  onValueChange={(id) => railActions.get(id)?.()}
                />
              ) : (
                <RailNav
                  aria-label="Account"
                  items={toRailItems(accountEntries)}
                  value={activeRailId}
                  onValueChange={(id) => railActions.get(id)?.()}
                />
              )
            )}
          </div>
          </>
        )}
      </nav>


      <ConfirmDialog
        open={logOutConfirmOpen}
        onOpenChange={setLogOutConfirmOpen}
        title="Log out?"
        description="You'll need to sign back in to access your dashboard."
        confirmLabel="Log out"
        variant="destructive"
        onConfirm={onLogOut}
      />

      <CreateProjectDialog
        open={createProjectOpen}
        onOpenChange={setCreateProjectOpen}
        onCreate={addProject}
      />

      <ProjectSettingsDialog
        project={settingsProject}
        open={settingsProject !== null}
        onOpenChange={(open) => {
          if (!open) setSettingsProject(null);
        }}
        onRename={renameProjectById}
        onDelete={(id) => {
          setSettingsProject(null);
          setDeleteProjectTarget(projects.find((p) => p.id === id) ?? null);
        }}
      />

      <ConfirmDialog
        open={deleteProjectTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteProjectTarget(null);
        }}
        title={`Delete "${deleteProjectTarget?.name ?? ""}"?`}
        description="This removes the project and can't be undone."
        confirmLabel="Delete Project"
        variant="destructive"
        onConfirm={() => {
          if (deleteProjectTarget) removeProject(deleteProjectTarget.id);
          setDeleteProjectTarget(null);
        }}
      />
    </aside>
  );
}
