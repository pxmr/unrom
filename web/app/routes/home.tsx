import { useState, type ReactNode } from "react";
import { ArrowRight, Clock, LayoutGrid, ShieldCheck } from "lucide-react";
import { Link, useLoaderData } from "react-router";
import BrandGrid from "@/components/BrandGrid";
import DeviceSearch from "@/components/DeviceSearch";
import { RomLogo } from "@/components/RomLogo";
import { RomPhone, ROM_LOGOS } from "@/components/RomPhone";
import { MENU_ROMS } from "@/lib/nav";
import { FEATURED_BRANDS } from "@/lib/featured-brands";
import { StatusPill } from "@/components/StatusPill";
import {
  fetchBrands,
  fetchSupportRanking,
  fetchRecentBuilds,
  fetchRomSummaries,
  fetchSummary,
} from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { brandedDeviceName } from "@/lib/devices";
import {
  errorMeta,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { formatNumber } from "@/lib/utils";
import type {
  BrandSummary,
  SupportRankingDevice,
  RecentBuild,
  RomSummary,
} from "@/lib/types";
import type { Route } from "./+types/home";

async function load() {
  const [summary, roms, brands, recentBuilds, mostSupported] =
    await Promise.all([
      fetchSummary(),
      fetchRomSummaries().catch(() => [] as RomSummary[]),
      fetchBrands().catch(() => [] as BrandSummary[]),
      fetchRecentBuilds(3).catch(() => [] as RecentBuild[]),
      fetchSupportRanking({ limit: 3 }).catch(() => ({
        devices: [] as SupportRankingDevice[],
        total: 0,
      })),
    ]);

  // The ROMs the hero phone steps through, led by the hardened build.
  const slides = ["grapheneos", "eos", "lineageos"]
    .map((id) => roms.find((rom) => rom.id === id))
    .filter((rom): rom is RomSummary => rom !== undefined);

  // The brands people reach for, not the largest catalogues: the device
  // pages' traffic leans to these names, and a catalogue-ordered strip would
  // lead with ZTE and LG.
  const featuredBrands = FEATURED_BRANDS.map((vendor) =>
    brands.find((brand) => brand.vendor === vendor),
  ).filter((brand): brand is BrandSummary => brand !== undefined);

  // The same five shortcuts as the Custom ROMs mega menu, so the menu and the
  // home page never disagree about which projects are pinned.
  const browseRoms = MENU_ROMS.map((rom) =>
    roms.find((entry) => entry.id === rom.id),
  ).filter((rom): rom is RomSummary => rom !== undefined);

  return {
    counts: {
      devices: summary.deviceCount,
      brands: summary.brandCount,
      roms: summary.romCount,
      coveredRoms: summary.coveredRomCount,
    },
    slides,
    roms: browseRoms,
    featuredBrands,
    recentBuilds,
    mostSupported,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error) return errorMeta();
  const counts = loaderData?.counts;

  return [
    ...pageMeta({
      title: "Custom ROMs for your device, with sources | unrom",
      description: counts
        ? `Custom ROM support for ${formatNumber(counts.devices)} Android devices, ${formatNumber(counts.brands)} brands and ${formatNumber(counts.roms)} ROMs (${formatNumber(counts.coveredRoms)} with device data). Every match links its source.`
        : "Custom ROM support data, with the source behind every match.",
      path: "/",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
  ];
};

export async function loader() {
  return load();
}

// The summary is small and cached client-side; search itself is server-side.
export async function clientLoader() {
  return load();
}

export default function Home() {
  const { counts, slides, roms, featuredBrands, recentBuilds, mostSupported } =
    useLoaderData<typeof loader>();

  const [slideIndex, setSlideIndex] = useState(0);

  // The feed and its directory link share one card, so they share one grid:
  // the index is what decides the row and column rules.
  const recentCells: Array<{ key: string; build: RecentBuild | null }> = [
    ...recentBuilds.map((build) => ({
      key: `${build.vendor}/${build.codename}`,
      build,
    })),
    { key: "all", build: null },
  ];

  return (
    <section className="flex flex-col gap-10 lg:gap-14">
      <div
        data-motion
        className="hero-panel relative overflow-hidden rounded-3xl bg-panel p-[clamp(24px,4vw,52px)] text-panel-foreground transition-colors sm:rounded-4xl lg:flex lg:min-h-[400px] lg:items-center"
      >
        <div className="grid w-full gap-8 lg:grid-cols-[minmax(0,590px)_minmax(0,1fr)]">
          <div className="flex w-full min-w-0 max-w-[590px] flex-col gap-6">
            <h1 className="max-sm:order-1 text-balance font-heading text-[clamp(2.2rem,4.4vw,3.35rem)] leading-[0.98] font-extrabold tracking-[-0.045em]">
              Find the ROMs your device can run
            </h1>
            <p className="max-sm:order-3 max-w-[44ch] text-[15.5px] leading-relaxed text-panel-foreground/75 sm:text-[1.06rem]">
              Custom ROMs for your device, taken from each project&apos;s own
              build pages — with a source link you can check.
            </p>
            {/* On phones the field follows the headline: at 320px wide the lead
                paragraph pushed it to the bottom of the first screen. From
                640px up the copy reads in its natural order, headline then
                search. */}
            <div className="max-sm:order-2 max-w-[540px]">
              <DeviceSearch />
            </div>
            {/* The second question is an alternative to the one above it, so it
                is a control with a 44px target, not a sentence: fine print
                under the field reads as help text. On phones the field follows
                the headline and this follows the lead paragraph. */}
            <div className="max-sm:order-4 flex flex-wrap items-center gap-2">
              <Link
                to="/choose-device"
                prefetch="intent"
                className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-full border border-panel-foreground/25 px-5 text-[14px] font-[650] text-panel-foreground outline-none transition-colors hover:border-panel-foreground/45 hover:bg-panel-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Most supported devices
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                to="/rom-compatibility"
                prefetch="intent"
                className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-full px-3 text-[14px] font-[650] text-panel-foreground/80 underline-offset-4 outline-none transition-colors hover:text-panel-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Check custom ROM compatibility
              </Link>
            </div>
          </div>

          {slides.length > 0 && (
            <div className="relative hidden lg:block">
              <HeroIllustration
                slides={slides}
                index={slideIndex}
                onSelect={setSlideIndex}
              />
            </div>
          )}
        </div>

        {slides.length > 0 && (
          <HeroPhoneBelow
            slides={slides}
            index={slideIndex}
            onSelect={setSlideIndex}
          />
        )}
      </div>

      <MostSupportedSection devices={mostSupported.devices} />

      {/* The first step after the promise: a brand grid catches the visitor
          who cannot recall the name or codename the search wants. */}
      {featuredBrands.length > 0 && (
        <section
          aria-labelledby="find-device"
          className="grid gap-x-3 gap-y-5 lg:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)]"
        >
          <div className="flex flex-col gap-2 self-start">
            <h2
              id="find-device"
              className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em]"
            >
              Find your device
            </h2>
            <p className="max-w-[26ch] text-[14px] leading-relaxed text-muted-foreground">
              Pick your brand, then your model.
            </p>
          </div>
          <BrandGrid brands={featuredBrands} allBrands={counts.brands} />
        </section>
      )}

      {recentBuilds.length > 0 && (
        <section
          aria-labelledby="recently-updated"
          className="grid gap-x-3 gap-y-5 lg:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)]"
        >
          <div className="flex flex-col gap-2 self-start">
            <h2
              id="recently-updated"
              className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em]"
            >
              Recently updated
            </h2>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <ul className="grid grid-cols-1 sm:grid-cols-2">
              {recentCells.map(({ key, build }, index) => {
                // Borders draw the row and column dividers: every row but the
                // last has a bottom rule, and the left column a right rule.
                const lastRowStart =
                  (Math.ceil(recentCells.length / 2) - 1) * 2;
                const rule =
                  index === recentCells.length - 1
                    ? ""
                    : index >= lastRowStart
                      ? "border-b border-border sm:border-b-0"
                      : "border-b border-border";
                const divider =
                  index % 2 === 0 && index + 1 < recentCells.length
                    ? " sm:border-r sm:border-border"
                    : "";
                return (
                  <li key={key} className={`${rule}${divider}`}>
                    {build ? (
                      <div className="group relative flex h-full min-h-[56px] items-center gap-3 px-4 transition-colors hover:bg-muted/40 focus-within:ring-3 focus-within:ring-ring/50 focus-within:ring-inset">
                        <Link
                          to={`/devices/${build.vendor}/${build.codename}`}
                          prefetch="intent"
                          className="min-w-0 flex-1 truncate font-[650] outline-none after:absolute after:inset-0"
                        >
                          {brandedDeviceName({
                            name: build.deviceName,
                            vendorName: build.vendorName,
                            codename: build.codename,
                          })}
                        </Link>
                        <Link
                          to={`/roms/${build.romId}`}
                          prefetch="intent"
                          className="relative z-10 shrink-0 text-[14px] text-muted-foreground outline-none hover:text-brand focus-visible:underline"
                        >
                          {build.romName}
                        </Link>
                      </div>
                    ) : (
                      <Link
                        to="/device-groups/recently-updated"
                        prefetch="intent"
                        className="group flex h-full min-h-[56px] items-center justify-between gap-3 px-4 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                      >
                        <span className="text-[14.5px] font-[650]">
                          Updated in the last 90 days
                        </span>
                        <ArrowRight
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {roms.length > 0 && (
        <section aria-labelledby="browse-roms" className="flex flex-col gap-5">
          <SectionHeader id="browse-roms" title="Custom ROMs" />
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {roms.map((rom) => (
              <li key={rom.id}>
                <Link
                  to={`/roms/${rom.id}`}
                  prefetch="intent"
                  data-rom={rom.id}
                  className="rom-card group relative flex h-full min-h-[150px] flex-col overflow-hidden rounded-2xl border border-border outline-none transition-colors hover:border-brand/40 focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-[178px]"
                >
                  {ROM_LOGOS[rom.id] && (
                    <img
                      src={ROM_LOGOS[rom.id]}
                      alt=""
                      aria-hidden="true"
                      className="rom-card-watermark"
                    />
                  )}
                  {rom.status !== "active" && (
                    <span className="rom-card-status">
                      <StatusPill status={rom.status} />
                    </span>
                  )}
                  <span className="rom-card-body">
                    <RomIcon rom={rom} />
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-base leading-[1.3] font-[650]">
                        {rom.name}
                      </span>
                      <span className="mt-0.5 block text-[14px] text-muted-foreground tabular-nums">
                        {formatNumber(rom.deviceCount)} devices
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
            {/* The sixth tile fills the grid and is the section's link to the
                full index, so the list does not end in half a row. */}
            <li>
              <Link
                to="/roms"
                prefetch="intent"
                className="rom-card rom-card-all group relative flex h-full min-h-[150px] flex-col overflow-hidden rounded-2xl border border-border outline-none transition-colors hover:border-brand/40 focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-[178px]"
              >
                <span className="rom-card-body">
                  <span
                    aria-hidden="true"
                    className="rom-card-mark flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-foreground ring-1 ring-border ring-inset sm:size-[42px]"
                  >
                    <LayoutGrid className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base leading-[1.3] font-[650]">
                      All {formatNumber(counts.roms)} ROMs
                    </span>
                    <span className="mt-0.5 block text-[14px] text-muted-foreground">
                      Every project in the index
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          </ul>
        </section>
      )}

      <section aria-labelledby="provenance">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-2xl border border-border bg-card px-6 py-5">
          <div className="max-w-[62ch]">
            <h2
              id="provenance"
              className="font-heading text-[1.5rem] leading-[1.15] font-extrabold tracking-[-0.035em]"
            >
              Where this data comes from
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">
              Every match links the page it came from, so you can check it. The
              list is rebuilt from each project's own sources.
            </p>
          </div>
          <Link
            to="/methodology"
            prefetch="intent"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium outline-none hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            How the data works
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-brand/20 bg-accent px-6 py-8 sm:px-[38px] sm:py-[34px]">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-[52ch]">
            <h2 className="font-heading text-[1.8rem] font-extrabold tracking-[-0.03em]">
              The dataset is open
            </h2>
            <p className="mt-1 text-[14px] text-muted-foreground">
              The whole dataset downloads as JSON or SQLite.
            </p>
          </div>
          <Link
            to="/data"
            prefetch="intent"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand px-5 text-[14px] font-[650] text-brand-foreground outline-none hover:bg-brand/90 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Get the data
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </section>
  );
}

/** A section header with the title, optional copy and one action. */
function SectionHeader({
  id,
  title,
  description,
  action,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id={id}
            className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em] sm:text-[1.95rem]"
          >
            {title}
          </h2>
          {description && (
            <p className="max-w-[62ch] text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action && (
          <div className="flex shrink-0 items-center gap-4">{action}</div>
        )}
      </div>
    </div>
  );
}

/** The mark for a ROM card, inline where possible. */
function RomIcon({ rom }: { rom: RomSummary }) {
  return (
    <span
      aria-hidden="true"
      className="rom-card-mark flex size-9 shrink-0 items-center justify-center rounded-full ring-1 ring-border ring-inset sm:size-[42px]"
    >
      {ROM_LOGOS[rom.id] ? (
        <RomLogo id={rom.id} className="size-[18px] sm:size-[21px]" />
      ) : (
        <span className="text-sm font-bold">{rom.name.charAt(0)}</span>
      )}
    </span>
  );
}

/** The second job on the home page: a preview of the support ranking. */
function MostSupportedSection({
  devices,
}: {
  devices: SupportRankingDevice[];
}) {
  if (devices.length === 0) return null;

  return (
    <section
      aria-labelledby="most-supported"
      className="grid gap-x-3 gap-y-5 lg:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)]"
    >
      <div className="flex flex-col gap-2 self-start">
        <h2
          id="most-supported"
          className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em]"
        >
          Most supported devices
        </h2>
        <p className="max-w-[26ch] text-[14px] leading-relaxed text-muted-foreground">
          Ordered by documented hardening, then recent builds.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {devices.map((device) => (
          <li key={`${device.vendor}/${device.codename}`}>
            <Link
              to={`/devices/${device.vendor}/${device.codename}`}
              prefetch="intent"
              className="group flex h-full min-h-[56px] items-center rounded-2xl border border-border bg-card px-4 py-2.5 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[14.5px] font-[650]">
                  {brandedDeviceName(device)}{" "}
                  <span className="font-mono text-[14px] font-normal text-muted-foreground">
                    ({device.codename})
                  </span>
                </span>
                <span className="text-[14px] text-muted-foreground">
                  {device.hardened > 0 && (
                    <>
                      <ShieldCheck
                        className="mr-0.5 inline size-3.5 align-[-2px]"
                        aria-hidden="true"
                      />
                      {formatNumber(device.hardened)} hardened {"· "}
                    </>
                  )}
                  {formatNumber(device.updated90)} current{" "}
                  {device.updated90 === 1 ? "ROM" : "ROMs"}
                </span>
                {device.newestBuild && (
                  <span className="inline-flex items-center gap-1 text-[14px] text-muted-foreground">
                    <Clock className="size-3.5" aria-hidden="true" />
                    <span>
                      Newest build{" "}
                      <time dateTime={device.newestBuild}>
                        {formatDate(device.newestBuild)}
                      </time>
                    </span>
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
        <li>
          <Link
            to="/choose-device"
            prefetch="intent"
            className="group flex h-full min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="text-[14.5px] font-[650]">
              See the best-supported combinations
            </span>
            <ArrowRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </Link>
        </li>
      </ul>
    </section>
  );
}

/**
 * The hero visual: a phone running a custom ROM, not a screenshot of unrom.
 *
 * The slides switch by hand from controls inside the screen; nothing advances
 * on its own, so the page's palette never moves while it is being read. The
 * phone itself is decorative and hidden from assistive tech, while the dot
 * buttons are real controls.
 */
function HeroIllustration({
  slides,
  index,
  onSelect,
}: {
  slides: RomSummary[];
  index: number;
  onSelect: (position: number) => void;
}) {
  return (
    <div className="pointer-events-auto absolute top-0 right-0 xl:right-3">
      <div className="relative w-[15.625rem]">
        <RomPhone
          slides={slides}
          index={index}
          label={`${slides[index]?.name ?? "Custom ROM"} home screen`}
        />

        {slides.length > 1 && (
          <div
            role="group"
            aria-label="Slideshow controls"
            className="absolute bottom-16 left-1/2 flex -translate-x-1/2 items-center"
          >
            <SlideDots
              slides={slides}
              index={index}
              onSelect={onSelect}
              tone="screen"
            />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The hero below `lg`: the same phone, smaller and below the copy, cropped by
 * the panel exactly like the large illustration. The negative bottom margin is
 * what lets the panel clip it; the dots step the slide by hand, while the page
 * palette stays on the single CalyxOS accent.
 *
 * Phones keep the copy and the search alone: at 390px the illustration added a
 * full extra screen of green before the first mapping, and it carries no data.
 */
function HeroPhoneBelow({
  slides,
  index,
  onSelect,
}: {
  slides: RomSummary[];
  index: number;
  onSelect: (position: number) => void;
}) {
  return (
    <div className="relative mx-auto mt-8 -mb-[4.5rem] hidden h-[13.5rem] w-32 sm:-mb-[5.5rem] sm:block sm:h-[16.5rem] lg:hidden">
      <div className="origin-top-left scale-[0.5] sm:scale-[0.55]">
        <RomPhone
          slides={slides}
          index={index}
          label={`${slides[index]?.name ?? "Custom ROM"} home screen`}
        />
      </div>
      {slides.length > 1 && (
        <div
          role="group"
          aria-label="Slideshow controls"
          className="absolute bottom-16 left-1/2 flex -translate-x-1/2 items-center"
        >
          <SlideDots
            slides={slides}
            index={index}
            onSelect={onSelect}
            buttonClassName="size-8"
            tone="screen"
          />
        </div>
      )}
    </div>
  );
}

/** The dot buttons, shared by the large illustration and the phone below. */
function SlideDots({
  slides,
  index,
  onSelect,
  buttonClassName = "size-6",
  tone = "panel",
}: {
  slides: RomSummary[];
  index: number;
  onSelect: (position: number) => void;
  buttonClassName?: string;
  tone?: "panel" | "screen";
}) {
  const active =
    tone === "screen"
      ? "bg-white/90 group-hover:bg-white"
      : "bg-panel-foreground/90 group-hover:bg-panel-foreground";
  const idle =
    tone === "screen"
      ? "bg-white/30 group-hover:bg-white/70"
      : "bg-panel-foreground/60 group-hover:bg-panel-foreground/90";

  return (
    <>
      {slides.map((rom, position) => (
        <button
          key={rom.id}
          type="button"
          onClick={() => onSelect(position)}
          aria-label={`Show ${rom.name}`}
          aria-current={position === index ? "true" : undefined}
          className={`group flex ${buttonClassName} items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50`}
        >
          <span
            data-motion
            className={`h-1.5 rounded-full transition-all ${
              position === index ? `w-4 ${active}` : `w-1.5 ${idle}`
            }`}
          />
        </button>
      ))}
    </>
  );
}
