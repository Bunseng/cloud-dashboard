import { Check } from "lucide-react";

import { AvatarArt } from "./AvatarArt";
import { AVATAR_COLORS, KBACH_ICONS } from "../data/appearance";

/* ------------------------------------------------------------------ *
 * Pick a background colour and a kbach icon, with the result drawn
 * full size beside the choices — the picker and the preview are the
 * same component because choosing one without seeing the other is how
 * you end up with white art on a colour it disappears into.
 * ------------------------------------------------------------------ */

export function AppearancePicker({
  name,
  iconId,
  colorId,
  onChange,
}: {
  /** Whose avatar this is — its initial stands in until an icon is picked. */
  name: string;
  iconId?: string;
  colorId?: string;
  onChange: (next: { iconId?: string; colorId?: string }) => void;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      {/* Centred against the choices rather than pinned to the top:
          it's what they produce, so it should sit level with them. */}
      <div className="flex shrink-0 flex-col items-center gap-2">
        <AvatarArt
          iconId={iconId}
          colorId={colorId}
          fallback={initial}
          className="h-[88px] w-[88px] rounded-full text-3xl"
        />
        <p className="text-[11.5px] text-zinc-400 dark:text-zinc-500">Preview</p>
      </div>

      <div className="min-w-0 flex-1 space-y-4">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-zinc-400">
            Background
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.label}
                aria-label={c.label}
                aria-pressed={colorId === c.id}
                onClick={() => onChange({ iconId, colorId: c.id })}
                className={
                  "flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 ring-offset-white motion-safe:transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:ring-offset-zinc-950 " +
                  (colorId === c.id ? "ring-2 ring-zinc-900 dark:ring-zinc-100" : "")
                }
                style={{ backgroundColor: c.hex }}
              >
                {colorId === c.id && <Check className="h-4 w-4 text-white" />}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-zinc-400">
            Icon
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {/* No icon is a real choice, not an absence — some names
                read better as a letter. */}
            <button
              type="button"
              title="No icon — use the initial"
              aria-label="No icon"
              aria-pressed={!iconId}
              onClick={() => onChange({ iconId: undefined, colorId })}
              className={
                "flex h-14 w-14 items-center justify-center rounded-lg border text-base font-medium text-zinc-500 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 dark:text-zinc-400 " +
                (!iconId
                  ? "border-[#1C75BC] bg-[#EFF6FF] dark:border-[#6FA8D8] dark:bg-zinc-800"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
              }
            >
              {initial}
            </button>

            {KBACH_ICONS.map((icon) => (
              <button
                key={icon.id}
                type="button"
                title={icon.label}
                aria-label={icon.label}
                aria-pressed={iconId === icon.id}
                onClick={() => onChange({ iconId: icon.id, colorId })}
                className={
                  "flex h-14 w-14 items-center justify-center rounded-lg border p-2 motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C75BC]/40 " +
                  (iconId === icon.id
                    ? "border-[#1C75BC] bg-[#EFF6FF] dark:border-[#6FA8D8] dark:bg-zinc-800"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900")
                }
              >
                {/* Shown in ink rather than its final colour: this grid
                    is about the shape, and the preview beside it is
                    about the colour. */}
                <span
                  aria-hidden
                  className="block h-full w-full bg-zinc-700 dark:bg-zinc-200"
                  style={{
                    WebkitMaskImage: `url(${icon.src})`,
                    maskImage: `url(${icon.src})`,
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
