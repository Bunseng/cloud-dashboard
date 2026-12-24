import { Settings } from "lucide-react";

import type { NavIconComponent } from "../../data/nav";

/* The animate-ui set has no gear, so the one Manage row that needs one
   borrows lucide's. Every other nav icon is an animate-ui component
   that takes `animate`/`animateOnHover`/etc.; lucide forwards whatever
   it's given straight to the <svg>, where React warns about each of
   them by name. This adapter takes the same props and drops the ones
   only an animated icon can act on. */
export const SettingsIcon: NavIconComponent = ({ className }) => (
  <Settings className={className} />
);
