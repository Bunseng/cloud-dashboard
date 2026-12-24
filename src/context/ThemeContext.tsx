import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

/* Dark mode used to be a `useState` inside DashboardPage, reachable
   only by the Topbar toggle that sat beside it. Settings needs it too,
   and Settings renders *below* DashboardPage, so it moved up here —
   above the router, where both can read the same switch. */

type ThemeValue = { dark: boolean; setDark: (next: boolean) => void; toggle: () => void };

const STORAGE_KEY = "cloudplus.theme";

function read(): boolean {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "dark") return true;
    if (stored === "light") return false;
  } catch {
    /* Blocked storage: fall through to the system preference. */
  }
  /* No stored choice means the operating system's is the best guess. */
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(read);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      window.localStorage.setItem(STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      /* The choice just won't outlive the tab. */
    }
  }, [dark]);

  const value = useMemo(
    () => ({ dark, setDark, toggle: () => setDark((d) => !d) }),
    [dark]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within a ThemeProvider");
  return ctx;
}
