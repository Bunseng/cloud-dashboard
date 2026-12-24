import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

/* Whether the floating assistant sits in the corner. It can be sent
   away from the corner itself — but a corner that's gone has no control
   left on it, so the way back has to live somewhere else, and Settings
   is where someone would look. */

type AssistantValue = { shown: boolean; setShown: (next: boolean) => void };

const STORAGE_KEY = "cloudplus.assistant";

function read(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "hidden";
  } catch {
    return true;
  }
}

const AssistantContext = createContext<AssistantValue | null>(null);

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(read);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, shown ? "shown" : "hidden");
    } catch {
      /* The choice just won't outlive the tab. */
    }
  }, [shown]);

  const value = useMemo(() => ({ shown, setShown }), [shown]);
  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error("useAssistant must be used within an AssistantProvider");
  return ctx;
}
