import { ROM_LOGOS } from "@/components/RomPhone";
import { cn } from "@/lib/utils";

/**
 * Marks that ship white or near-white, so they would disappear on a light
 * chip. The rest keep their own colours: a project's logo is its identity, and
 * flattening every one of them into the interface ink makes unrelated projects
 * look like one family.
 */
const WHITE_ARTWORK = new Set([
  "derpfest",
  "evolutionx",
  "grapheneos",
  "iode",
  "lineageos",
  "lineageos-microg",
  "pixelos",
  "projectinfinityx",
]);

// Original coloured marks for UI identity tiles. The white cuts in ROM_LOGOS
// stay for panels, watermarks and masks that explicitly need one colour.
const ORIGINAL_LOGOS: Record<string, string> = {
  alphadroid: "/brand/originals/alphadroid.svg",
  crdroid: "/brand/originals/crdroid.png",
};

// Dark-only artwork: black on transparent needs inverting on a dark surface.
const DARK_ARTWORK = new Set(["alphadroid", "crdroid"]);

// Transparent marks that sit inside the tile instead of filling it.
const CONTAINED_ORIGINALS = new Set(["alphadroid", "crdroid"]);

export function hasRomLogo(id: string): boolean {
  return Boolean(ORIGINAL_LOGOS[id] ?? ROM_LOGOS[id]);
}

export function isFullBleedRomLogo(id: string): boolean {
  return Boolean(ORIGINAL_LOGOS[id]) && !CONTAINED_ORIGINALS.has(id);
}

/** The project's own mark, at its own colours. Decorative: the name sits beside it. */
export function RomLogo({ id, className }: { id: string; className?: string }) {
  const original = ORIGINAL_LOGOS[id];
  const src = original ?? ROM_LOGOS[id];
  if (!src) return null;

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      loading="lazy"
      decoding="async"
      className={cn(
        "pointer-events-none object-contain select-none",
        original && "rounded-md",
        !original &&
          WHITE_ARTWORK.has(id) &&
          "brightness-0 opacity-[0.72] dark:invert dark:opacity-85",
        original && DARK_ARTWORK.has(id) && "dark:invert",
        className,
      )}
    />
  );
}
