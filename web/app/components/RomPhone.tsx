import { RomGlyph } from "@/components/RomMark";

export interface RomPhoneSlide {
  id: string;
  name: string;
}

/** Marks for the ROMs that have one, from their own projects. */
export const ROM_LOGOS: Record<string, string> = {
  alphadroid: "/brand/alphadroid.svg",
  "axp-os": "/brand/axpos.png",
  calyxos: "/brand/calyxos.png",
  crdroid: "/brand/crdroid.svg",
  derpfest: "/brand/derpfest.png",
  eos: "/brand/eos.png",
  evolutionx: "/brand/evolutionx.svg",
  grapheneos: "/brand/grapheneos.svg",
  iode: "/brand/iode.svg",
  "kali-nethunter": "/brand/kali-nethunter.png",
  lineageos: "/brand/lineageos.png",
  "lineageos-microg": "/brand/lineageos.png",
  pixelos: "/brand/pixelos.svg",
  projectinfinityx: "/brand/projectinfinityx.svg",
};

/**
 * Heavier variants for the all-ROMs banner, where a row of marks sits at the
 * same optical weight as the solid ones (CalyxOS, /e/OS). The exact artwork is
 * kept for the small menu tiles, where thinner strokes read better.
 */
export const ROM_BOLD_MARKS: Record<string, string> = {
  grapheneos: "/brand/grapheneos-bold.png",
  iode: "/brand/iode-bold.svg",
  lineageos: "/brand/lineageos-bold.png",
};

/** Vector marks for large decorative uses such as the ROM page watermark. */
export const ROM_MARKS: Record<string, string> = {
  lineageos: "/brand/lineageos.svg",
  "lineageos-microg": "/brand/lineageos.svg",
};

/**
 * Illustrated marks that lose their identity when reduced to a one-colour
 * silhouette; the ROM banner keeps them in their published colours.
 */
export const ROM_COLOR_MARKS = new Set(["axp-os"]);

/**
 * The phone used by the home hero and ROM pages. Device geometry, not a UI
 * surface, so the radii and shadow sit outside the interface's shape scale.
 */
export function RomPhone({
  slides,
  index,
  label,
}: {
  slides: RomPhoneSlide[];
  index: number;
  /** When the phone is the content (a slide picker steps it), name it. */
  label?: string;
}) {
  return (
    <div
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="relative w-[15.625rem] shrink-0 select-none"
    >
      <div className="relative flex h-[28.4375rem] w-full flex-col overflow-hidden rounded-[2.75rem] bg-[#101318] p-[7px] shadow-[0_34px_60px_-30px_rgba(8,10,16,0.75)] ring-1 ring-black/30">
        <div className="relative h-full overflow-hidden rounded-[2.3125rem] bg-[#07090e] text-white">
          {slides.map((rom, position) => (
            <div
              key={rom.id}
              data-motion
              className={`absolute inset-0 flex flex-col items-center justify-center gap-[22px] transition-opacity ${
                position === index ? "opacity-100" : "opacity-0"
              }`}
            >
              {ROM_LOGOS[rom.id] &&
                (rom.id === "eos" ? (
                  // /e/OS ships a colour mark; mask it so the screen stays
                  // monochrome like the other slides.
                  <RomGlyph
                    id={rom.id}
                    src={ROM_LOGOS[rom.id]}
                    className="size-[38px]"
                  />
                ) : (
                  <img
                    src={ROM_LOGOS[rom.id]}
                    alt=""
                    className="h-[38px] w-auto"
                  />
                ))}
              <span className="max-w-[85%] text-center font-heading text-[21px] leading-[1.1] font-bold tracking-[-0.025em]">
                {rom.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
