import kbach08 from "@/assets/kbach/kbach-08.svg";
import kbach11 from "@/assets/kbach/kbach-11.svg";
import kbach15 from "@/assets/kbach/kbach-15.svg";
import kbach16 from "@/assets/kbach/kbach-16.svg";
import kbach36 from "@/assets/kbach/kbach-36.svg";
import kbach38 from "@/assets/kbach/kbach-38.svg";
import kbach39 from "@/assets/kbach/kbach-39.svg";
import kbach40 from "@/assets/kbach/kbach-40.svg";
import kbach41 from "@/assets/kbach/kbach-41.svg";
import kbach42 from "@/assets/kbach/kbach-42.svg";
import kbach43 from "@/assets/kbach/kbach-43.svg";
import kbach45 from "@/assets/kbach/kbach-45.svg";
import kbach46 from "@/assets/kbach/kbach-46.svg";

/* ------------------------------------------------------------------ *
 * Avatar appearance — the icon and background an organization or a
 * person is drawn with.
 *
 * The artwork is kbach khmer: traditional Khmer ornament, which is
 * both a better mark than a letter in a circle and the right thing for
 * a Cambodian product to be made of. Each one is a single silhouette,
 * so it's drawn as a CSS mask over a solid background rather than as
 * an image — that way one file recolours to any of the swatches below
 * instead of needing thirteen copies per colour.
 * ------------------------------------------------------------------ */

export interface KbachIcon {
  id: string;
  /** What it is, for the picker's tooltip and screen readers. */
  label: string;
  src: string;
}

export const KBACH_ICONS: KbachIcon[] = [
  { id: "kbach-08", label: "Lotus medallion", src: kbach08 },
  { id: "kbach-11", label: "Blossom wheel", src: kbach11 },
  { id: "kbach-15", label: "Flame vine", src: kbach15 },
  { id: "kbach-16", label: "Twin naga", src: kbach16 },
  { id: "kbach-36", label: "Lotus bud", src: kbach36 },
  { id: "kbach-38", label: "Temple gate", src: kbach38 },
  { id: "kbach-39", label: "Hamsa bird", src: kbach39 },
  { id: "kbach-40", label: "Kinnari", src: kbach40 },
  { id: "kbach-41", label: "Guardian", src: kbach41 },
  { id: "kbach-42", label: "Prasat tower", src: kbach42 },
  { id: "kbach-43", label: "Apsara", src: kbach43 },
  { id: "kbach-45", label: "Stupa", src: kbach45 },
  { id: "kbach-46", label: "Sacred tree", src: kbach46 },
];

export function kbachIcon(id?: string): KbachIcon | undefined {
  return KBACH_ICONS.find((i) => i.id === id);
}

export interface AvatarColor {
  id: string;
  label: string;
  /** Background. The art sits on it in white, so these all stay dark
      enough to carry white at the sizes an avatar is drawn. */
  hex: string;
}

export const AVATAR_COLORS: AvatarColor[] = [
  { id: "blue", label: "Cloud blue", hex: "#1C75BC" },
  { id: "teal", label: "Teal", hex: "#0E8C8C" },
  { id: "emerald", label: "Emerald", hex: "#0F9D58" },
  { id: "amber", label: "Amber", hex: "#D97706" },
  { id: "crimson", label: "Crimson", hex: "#C2344D" },
  { id: "violet", label: "Violet", hex: "#7C3AED" },
  { id: "indigo", label: "Indigo", hex: "#4338CA" },
  { id: "slate", label: "Slate", hex: "#475569" },
];

export function avatarColor(id?: string): AvatarColor {
  return AVATAR_COLORS.find((c) => c.id === id) ?? AVATAR_COLORS[0];
}

/* ------------------------------------------------------------------ *
 * Your own avatar. Same shape as an organization's, kept in a module
 * store so every place that draws you — the corner, the account menu,
 * the Profile hero — reads one answer rather than three.
 * ------------------------------------------------------------------ */

export interface Appearance {
  iconId?: string;
  colorId?: string;
}

export const PROFILE_APPEARANCE: Appearance = {};

let appearanceVersion = 0;
const listeners = new Set<() => void>();

export function subscribeAppearance(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function appearanceSnapshot() {
  return appearanceVersion;
}

export function setProfileAppearance(next: Appearance) {
  PROFILE_APPEARANCE.iconId = next.iconId;
  PROFILE_APPEARANCE.colorId = next.colorId;
  appearanceVersion += 1;
  for (const fn of listeners) fn();
}
