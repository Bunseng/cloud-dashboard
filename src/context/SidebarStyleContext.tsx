import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

/* Two sidebars ship in this app and the choice is the person's, not the
   product's: "rail" is the dashed backbone that hooks into the active
   row, "contour" is the glass panel whose outline opens around whatever
   you're pointing at. Neither is a mode — they show the same pages. */
export type SidebarStyle = "classic" | "rail" | "contour";

export const SIDEBAR_STYLES: { id: SidebarStyle; label: string; description: string }[] = [
  {
    id: "classic",
    label: "Classic",
    description: "Each service folds away until you're in it, so the list stays short.",
  },
  {
    id: "rail",
    label: "Rail",
    description: "A dashed guide down the left edge that hooks into the page you're on.",
  },
  {
    id: "contour",
    label: "Contour",
    description: "A glass panel whose outline opens around the row under your pointer.",
  },
];

const STORAGE_KEY = "cloudplus.sidebarStyle";

function read(): SidebarStyle {
  /* Reading in the initializer rather than an effect keeps the first
     paint on the chosen sidebar — switching one frame later is a visible
     flash of the wrong chrome on every page load. */
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "classic" || stored === "rail" || stored === "contour") return stored;
  } catch {
    /* Private browsing and blocked storage both throw here; the default
       is a fine answer, so there's nothing to report. */
  }
  return "rail";
}

type SidebarStyleValue = { style: SidebarStyle; setStyle: (next: SidebarStyle) => void };

const SidebarStyleContext = createContext<SidebarStyleValue | null>(null);

export function SidebarStyleProvider({ children }: { children: ReactNode }) {
  const [style, setStyle] = useState<SidebarStyle>(read);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, style);
    } catch {
      /* Same as above — the preference just won't outlive the tab. */
    }
  }, [style]);

  const value = useMemo(() => ({ style, setStyle }), [style]);
  return <SidebarStyleContext.Provider value={value}>{children}</SidebarStyleContext.Provider>;
}

export function useSidebarStyle() {
  const ctx = useContext(SidebarStyleContext);
  if (!ctx) throw new Error("useSidebarStyle must be used within a SidebarStyleProvider");
  return ctx;
}
