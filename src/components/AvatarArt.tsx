import { avatarColor, kbachIcon } from "../data/appearance";

/* ------------------------------------------------------------------ *
 * The avatar itself — a kbach silhouette over a solid colour, or the
 * initial when nothing's been picked yet.
 *
 * The art files are cropped to a square around their own drawing, so
 * `contain` centres the artwork rather than the empty canvas it was
 * exported on — several of them sat low or off to one side inside a
 * 1080×1080 box, which read as a misaligned avatar.
 *
 * Drawn as a CSS mask rather than an <img>: the artwork is one shape
 * per file, so masking lets a single file take any of the palette's
 * colours. An <img> would need the colour baked in, which is thirteen
 * icons times eight colours of files nobody wants to maintain.
 * ------------------------------------------------------------------ */

export function AvatarArt({
  iconId,
  colorId,
  fallback,
  className = "",
  padding = "14%",
}: {
  iconId?: string;
  colorId?: string;
  /** Shown when no icon is picked — a name's first letter, usually. */
  fallback: string;
  className?: string;
  /** How much air the art gets inside the circle. */
  padding?: string;
}) {
  const icon = kbachIcon(iconId);
  const color = avatarColor(colorId);

  return (
    <span
      className={
        "relative flex shrink-0 items-center justify-center overflow-hidden " + className
      }
      style={{ backgroundColor: color.hex }}
    >
      {icon ? (
        <span
          aria-hidden
          className="absolute"
          style={{
            inset: padding,
            backgroundColor: "white",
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
      ) : (
        <span className="font-medium leading-none text-white">{fallback}</span>
      )}
    </span>
  );
}
