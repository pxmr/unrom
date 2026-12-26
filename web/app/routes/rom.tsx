import { ExternalLink } from "lucide-react";
import { useLoaderData } from "react-router";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ROM_COLOR_MARKS, ROM_LOGOS, ROM_MARKS } from "@/components/RomPhone";
import { RomMark } from "@/components/RomMark";
import { StatusPill } from "@/components/StatusPill";
import { Badge } from "@/components/ui/badge";
import { useRomPalette } from "@/lib/use-rom-palette";
import { keepLoaderDataOnSearchChange } from "@/lib/revalidate";
import RomDevicesTable from "@/components/RomDevicesTable";
import { fetchRom } from "@/lib/data";
import {
  SITE_URL,
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { staleBuildLabel } from "@/lib/freshness";
import { formatNumber } from "@/lib/utils";
import { formatDate } from "@/lib/dates";
import type { RomDetail } from "@/lib/types";
import type { Route } from "./+types/rom";

/** A ROM we track can have no builds in the dataset (discontinued projects). */
function romDescription(rom: RomDetail): string {
  if (rom.deviceCount === 0) {
    return "No device builds in the unrom dataset yet.";
  }

  const vendorCount = new Set(rom.devices.map((device) => device.vendor)).size;

  return `Supports ${formatNumber(rom.deviceCount)} ${
    rom.deviceCount === 1 ? "device" : "devices"
  } across ${formatNumber(vendorCount)} vendor${vendorCount === 1 ? "" : "s"}.`;
}

/**
 * How current this ROM's builds are. Stated only where devices report build
 * metadata: most sources publish none, and silence is not a verdict.
 */
function buildSummary(rom: RomDetail): string | null {
  if (!rom.build) return null;

  const newest = `Newest build ${formatDate(rom.build.newest)}`;
  if (rom.build.devicesWithBuild >= rom.deviceCount) return newest;

  return `${newest} · build dates for ${formatNumber(
    rom.build.devicesWithBuild,
  )} of ${formatNumber(rom.deviceCount)} devices`;
}

/** The pipeline's last successful read of the sources behind this ROM. */
function sourceReached(rom: RomDetail): string | null {
  const successes = rom.sourceHealth
    .map((source) => source.lastSuccessAt)
    .filter((value): value is string => Boolean(value))
    .sort();
  const newest = successes.at(-1);
  return newest ? `Last source fetch ${formatDate(newest.slice(0, 10))}` : null;
}

/** The newest commit in the project's roster repository, when tracked. */
function rosterUpdated(rom: RomDetail): string | null {
  return rom.rosterUpdatedAt
    ? `Roster last updated ${formatDate(rom.rosterUpdatedAt)}`
    : null;
}

/** The page stays quiet about it, but a search result should say so. */
function romMetaDescription(rom: RomDetail): string {
  const discontinued =
    rom.status === "discontinued" ? " Discontinued upstream." : "";
  if (rom.deviceCount === 0) {
    return `No ${rom.name} builds in the unrom dataset yet.${discontinued}`;
  }

  const vendorCount = new Set(rom.devices.map((device) => device.vendor)).size;
  const lead = rom.tagline ? `${rom.tagline}. ` : "";
  return `${lead}${rom.name} supports ${formatNumber(rom.deviceCount)} ${
    rom.deviceCount === 1 ? "device" : "devices"
  } across ${formatNumber(vendorCount)} vendor${
    vendorCount === 1 ? "" : "s"
  }, with the codename and model name of each.${discontinued}`;
}

export async function loader({ params }: Route.LoaderArgs) {
  return { rom: await fetchRom(params.id) };
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  return { rom: await fetchRom(params.id) };
}

// The device table's sort and column state live in the query string; the ROM
// payload does not depend on it.
export const shouldRevalidate = keepLoaderDataOnSearchChange;

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  const rom = loaderData?.rom;
  if (error || !rom) return errorMeta("ROM not found | unrom");

  const updatedAt = updatedAtFromMatches(matches);
  const description = romMetaDescription(rom);

  return [
    ...pageMeta({
      title:
        rom.deviceCount === 0
          ? `${rom.name} | unrom`
          : `${rom.name} supported devices | unrom`,
      description,
      path: `/roms/${rom.id}`,
    }),
    ...modifiedMeta(updatedAt),
    ...(rom.deviceCount === 0 ? [{ name: "robots", content: "noindex" }] : []),
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: rom.name,
        description,
        applicationCategory: "OperatingSystem",
        operatingSystem: "Android",
        isAccessibleForFree: true,
        url: `${SITE_URL}/roms/${rom.id}`,
        ...(updatedAt ? { dateModified: updatedAt } : {}),
      },
    },
    ...(rom.devices.length > 0
      ? [
          {
            "script:ld+json": itemListLd(
              `${rom.name} supported devices`,
              rom.devices.map((device) => ({
                name: device.name ?? device.codename,
                path: `/devices/${device.vendor}/${device.codename}`,
              })),
            ),
          },
        ]
      : []),
  ];
};

export default function RomRoute() {
  const { rom } = useLoaderData<typeof loader>();

  const description = romDescription(rom);
  const build = buildSummary(rom);
  const reached = sourceReached(rom);
  const roster = rosterUpdated(rom);
  const failed = rom.sourceHealth.filter((source) => source.lastError);
  const stale = staleBuildLabel(rom.build?.newest, rom.status);
  const mark = ROM_MARKS[rom.id] ?? ROM_LOGOS[rom.id];
  useRomPalette(rom.id);

  return (
    <div className="rom-page flex flex-col gap-8" data-rom={rom.id}>
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Custom ROMs", to: "/roms" },
          { label: rom.name },
        ]}
      />

      <div className="hero-panel relative flex flex-col gap-6 overflow-hidden rounded-4xl bg-panel px-6 py-8 text-panel-foreground sm:px-8 sm:py-10">
        <div className="relative z-10 flex min-w-0 flex-col gap-6">
          <div className="flex min-w-0 flex-col gap-3">
            <h1 className="font-heading text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
              {rom.name}
            </h1>
            {rom.tagline && (
              <p className="max-w-[62ch] text-sm leading-relaxed text-panel-foreground/75">
                {rom.tagline}
              </p>
            )}
            {rom.sourceUrl && (
              <a
                href={rom.sourceUrl}
                target="_blank"
                rel="noopener"
                className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-panel-foreground underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-3 focus-visible:ring-panel-foreground"
              >
                Project source
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </div>
        </div>

        {mark &&
          (ROM_COLOR_MARKS.has(rom.id) ? (
            <img
              src={mark}
              alt=""
              aria-hidden="true"
              className="order-last h-24 w-24 self-end object-contain sm:absolute sm:top-1/2 sm:right-8 sm:order-none sm:-translate-y-1/2 md:h-28 md:w-28"
            />
          ) : (
            <RomMark
              id={rom.id}
              src={mark}
              className="order-last h-24 w-60 self-end sm:absolute sm:top-1/2 sm:right-6 sm:order-none sm:h-24 sm:w-40 sm:-translate-y-1/2 md:h-28 md:w-56"
            />
          ))}
      </div>

      <div className="-mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <p>
          {description}
          {build && <span aria-hidden="true"> · </span>}
          {build}
          {reached && (
            <>
              {" · "}
              <span title="A successful fetch means the roster was read, not that the project published a new build.">
                {reached}
              </span>
            </>
          )}
          {roster && (
            <>
              {" · "}
              {rom.rosterUrl ? (
                <a
                  href={rom.rosterUrl}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-foreground hover:underline"
                  title="Latest commit in the project's roster repository."
                >
                  {roster}
                </a>
              ) : (
                <span title="Latest commit in the project's roster repository.">
                  {roster}
                </span>
              )}
            </>
          )}
          {rom.build?.sourceUrl && (
            <>
              {" · "}
              <a
                href={rom.build.sourceUrl}
                target="_blank"
                rel="noopener"
                className="font-medium text-foreground hover:underline"
              >
                Build feed
              </a>
            </>
          )}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {failed.length > 0 && (
            <Badge
              variant="outline"
              className="text-xs font-normal"
              title={failed
                .map((source) => `${source.file}: ${source.lastError}`)
                .join("\n")}
            >
              Last source fetch failed
            </Badge>
          )}
          {stale && (
            <Badge variant="outline" className="text-xs font-normal">
              {stale}
            </Badge>
          )}
          <StatusPill status={rom.status} />
        </div>
      </div>

      <RomDevicesTable devices={rom.devices} />
    </div>
  );
}
