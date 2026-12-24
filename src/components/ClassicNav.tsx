import { useEffect, useState } from "react";

import { ChevronRight } from "@/components/animate-ui/icons/chevron-right";
import { Power } from "@/components/animate-ui/icons/power";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

import type { ReactNode } from "react";

import type { Feature, NavItem } from "../data/nav";

/* ------------------------------------------------------------------ *
 * The original sidebar nav, kept as one of the three styles Settings
 * offers. Its distinguishing idea is the opposite of the other two:
 * a service's pages are folded away until you're in that service, so
 * the list stays short. Rail and Contour both show everything at once.
 *
 * It renders the current nav structure — Home, the project's rows, then
 * Cloud Service and Manage — not the one that shipped with it, so
 * switching style changes the chrome and nothing else.
 * ------------------------------------------------------------------ */

const BUTTON_BASE =
  "flex h-8 w-full items-center gap-2 rounded-lg p-2 text-sm " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/40 " +
  "motion-safe:transition-colors";
const BUTTON_INACTIVE =
  "text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900";
const BUTTON_ACTIVE =
  "bg-glow/10 font-medium text-glow";

export function ClassicNav({
  collapsed,
  page,
  pathname,
  homeNav,
  projectNav,
  features,
  manage,
  switcher,
  panelClass,
  onNavigateMain,
  onSelectDetailPage,
  onSelectSecondary,
  onLogOut,
}: {
  collapsed?: boolean;
  page?: string;
  pathname?: string;
  homeNav: NavItem[];
  projectNav: NavItem[];
  features: Feature[];
  manage: NavItem[];
  /* The project switcher and the panel treatment both come from the
     sidebar shell, so all three styles group the same things the same
     way and only the rows inside differ. */
  switcher: ReactNode;
  panelClass: string;
  onNavigateMain: (id: string) => void;
  onSelectDetailPage: (id: string) => void;
  onSelectSecondary?: (path: string) => void;
  onLogOut: () => void;
}) {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [activeChild, setActiveChild] = useState<string | null>(null);

  /* Only a service's own page opens its group. Any other route closes
     every group, so exactly one row reads as active at a time instead
     of a stale group staying lit after you've navigated away. */
  useEffect(() => {
    const detail = features.find((f) => f.id === page);
    if (!detail) {
      setOpenGroup(null);
      setActiveChild(null);
      return;
    }
    setOpenGroup(detail.id);
    const matched = detail.secondaryNav?.find((n) => pathname && pathname.startsWith(n.path));
    setActiveChild(matched ? matched.label : detail.resourceListLabel);
  }, [features, page, pathname]);

  function groupLabel(label: string) {
    return (
      <div
        className={
          "mt-5 flex h-8 w-full items-center text-xs text-zinc-900/70 dark:text-zinc-50/70 " +
          (collapsed ? "justify-center px-0" : "px-2")
        }
      >
        <span>{collapsed ? "···" : label}</span>
      </div>
    );
  }

  function flatRow(item: NavItem) {
    const active = page === item.id;
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => onNavigateMain(item.id)}
          aria-current={active ? "page" : undefined}
          title={collapsed ? item.label : undefined}
          className={
            BUTTON_BASE +
            " " +
            (collapsed ? "justify-center p-0 " : "") +
            (active ? BUTTON_ACTIVE : BUTTON_INACTIVE)
          }
        >
          <item.icon className="h-4 w-4 shrink-0" animateOnHover animateOnTap />
          {!collapsed && <span>{item.label}</span>}
        </button>
      </li>
    );
  }

  return (
    <>
      {/* Home sits outside both panels, as in the other two styles: it
          belongs to no project and to no service. */}
      <ul className="space-y-0.5">{homeNav.map(flatRow)}</ul>

      <div className={panelClass + " mt-4"}>
        {switcher}

        <ul className="mt-2 space-y-0.5">{projectNav.map(flatRow)}</ul>

      {/* Hidden outright when an organization reaches no service here,
          rather than labelling an empty list. */}
      {features.length > 0 && groupLabel("Cloud Service")}

      <ul className="space-y-0.5">
        {features.map((item) => {
          const open = openGroup === item.id && !collapsed;
          const children = [
            { label: item.resourceListLabel, onSelect: () => onSelectDetailPage(item.id) },
            ...(item.secondaryNav ?? []).map((nav) => ({
              label: nav.label,
              onSelect: () => onSelectSecondary?.(nav.path),
            })),
          ];
          /* The group reads as selected whenever you're somewhere
             inside it — which is exactly when a child is active. */
          const inside = openGroup === item.id && Boolean(activeChild);
          return (
            <li key={item.id}>
              <Collapsible open={open} onOpenChange={(o) => setOpenGroup(o ? item.id : null)}>
                <CollapsibleTrigger
                  title={collapsed ? item.navLabel : undefined}
                  onClick={() => onSelectDetailPage(item.id)}
                  className={
                    BUTTON_BASE +
                    " " +
                    (collapsed ? "justify-center p-0 " : "") +
                    (inside ? BUTTON_ACTIVE : BUTTON_INACTIVE)
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" animateOnHover animateOnTap />
                  {!collapsed && (
                    <>
                      <span className="flex-1 text-left">{item.navLabel}</span>
                      <ChevronRight
                        className={
                          "h-4 w-4 shrink-0 text-zinc-400 motion-safe:transition-transform " +
                          (open ? "rotate-90" : "")
                        }
                        animateOnHover
                        animateOnTap
                      />
                    </>
                  )}
                </CollapsibleTrigger>

                <CollapsibleContent className="overflow-hidden">
                  <ul className="mt-0.5 ml-[30px] space-y-0.5 border-l border-zinc-200 pl-3 dark:border-zinc-800">
                    {children.map((child) => {
                      const active = item.id === openGroup && child.label === activeChild;
                      return (
                        <li key={child.label}>
                          <button
                            type="button"
                            onClick={child.onSelect}
                            aria-current={active ? "page" : undefined}
                            className={
                              "w-full rounded-md px-2 py-1.5 text-left text-[13px] " +
                              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/40 " +
                              (active
                                ? "font-medium text-glow"
                                : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100")
                            }
                          >
                            {child.label}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
            </li>
          );
        })}
      </ul>

      </div>

      <div className={panelClass + " mt-3"}>
      {/* No top margin on the first label in a panel — the panel's own
          padding already stands it off its edge. */}
      <div
        className={
          "flex h-8 w-full items-center text-xs text-zinc-900/70 dark:text-zinc-50/70 " +
          (collapsed ? "justify-center px-0" : "px-2")
        }
      >
        <span>{collapsed ? "···" : "Manage"}</span>
      </div>

      <ul className="space-y-0.5">
        {manage.map(flatRow)}
        <li>
          <button
            type="button"
            onClick={onLogOut}
            title={collapsed ? "Log out" : undefined}
            className={
              BUTTON_BASE +
              " " +
              (collapsed ? "justify-center p-0 " : "") +
              BUTTON_INACTIVE
            }
          >
            <Power className="h-4 w-4 shrink-0" animateOnHover animateOnTap />
            {!collapsed && <span>Log out</span>}
          </button>
        </li>
      </ul>
      </div>
    </>
  );
}
