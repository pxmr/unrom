import { Fragment, type ReactNode, useMemo, useState } from "react";
import { ExternalLink, PackageOpen } from "lucide-react";
import { Link } from "react-router";
import { hasRomLogo, isFullBleedRomLogo, RomLogo } from "@/components/RomLogo";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { lifecycleLabel } from "@/lib/content";
import { formatDate, formatMonth } from "@/lib/dates";
import { installLink } from "@/lib/install";
import { pairPath } from "@/lib/pairs";
import { cn } from "@/lib/utils";
import type { RomStatus, RomSupport } from "@/lib/types";

type PropertyFilter = "relocking" | "hardened" | "verifiedBoot" | "recent";

const PROPERTY_FILTERS: Array<{
  value: PropertyFilter;
  label: string;
  title?: string;
}> = [
  { value: "relocking", label: "Relocking" },
  { value: "hardened", label: "Hardened" },
  { value: "verifiedBoot", label: "Verified boot" },
  {
    value: "recent",
    label: "Recent build",
    title: "A build published in the last 90 days",
  },
];

const SNIPPET_LINK =
  "inline-flex min-h-6 items-center text-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";
const SNIPPET_TEXT =
  "inline-flex min-h-6 items-center text-sm text-muted-foreground";
const ACTION_PILL =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-sm font-medium text-secondary-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

const PROJECT_STATUS_LABELS: Record<RomStatus, string> = {
  active: "Active",
  discontinued: "Discontinued",
  unknown: "Unknown",
};
const PROJECT_STATUS_RANK = {
  active: 2,
  unknown: 1,
  discontinued: 0,
} as const;

/** Documented facts order the list; project status and recency break ties. */
function compareRomOptions(a: RomSupport, b: RomSupport): number {
  const legacyRank = (rom: RomSupport) =>
    rom.lifecycle?.status === "unsupported" ? 0 : 1;
  const legacy = legacyRank(b) - legacyRank(a);
  if (legacy !== 0) return legacy;

  const status = PROJECT_STATUS_RANK[b.status] - PROJECT_STATUS_RANK[a.status];
  if (status !== 0) return status;

  const hardened = Number(b.hardened) - Number(a.hardened);
  if (hardened !== 0) return hardened;

  const relock =
    Number(b.relock?.status === "supported") -
    Number(a.relock?.status === "supported");
  if (relock !== 0) return relock;

  const verified =
    Number(b.verifiedBoot?.status === "supported") -
    Number(a.verifiedBoot?.status === "supported");
  if (verified !== 0) return verified;

  const aDate = a.build?.date ?? "";
  const bDate = b.build?.date ?? "";
  if (aDate && bDate && aDate !== bDate) return bDate.localeCompare(aDate);
  if (aDate && !bDate) return -1;
  if (!aDate && bDate) return 1;

  return a.name.localeCompare(b.name);
}

function referenceBreadcrumb(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname
      .split("/")
      .filter(Boolean)
      .map((segment) => decodeURIComponent(segment));
    const origin =
      parsed.protocol === "https:" || parsed.protocol === "http:"
        ? `${parsed.protocol}//${parsed.host}`
        : parsed.host;
    return [origin, ...path].join(" › ");
  } catch {
    return url;
  }
}

interface Props {
  roms: RomSupport[];
  vendor: string;
  codename: string;
  deviceName: string;
  /** `YYYY-MM-DD`; a build on or after this date is recent. */
  recentCutoff: string;
}

export default function DeviceRomList({
  roms,
  vendor,
  codename,
  deviceName,
  recentCutoff,
}: Props) {
  const [propertyFilters, setPropertyFilters] = useState<Set<PropertyFilter>>(
    () => new Set(),
  );

  const togglePropertyFilter = (value: PropertyFilter) => {
    setPropertyFilters((current) => {
      const next = new Set(current);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  const filteredRoms = useMemo(() => {
    return roms.filter((rom) => {
      if (
        propertyFilters.has("relocking") &&
        rom.relock?.status !== "supported"
      ) {
        return false;
      }
      if (propertyFilters.has("hardened") && !rom.hardened) return false;
      if (
        propertyFilters.has("verifiedBoot") &&
        rom.verifiedBoot?.status !== "supported"
      ) {
        return false;
      }
      if (propertyFilters.has("recent")) {
        const date = rom.build?.date;
        if (!date || date < recentCutoff) return false;
      }
      return true;
    });
  }, [roms, propertyFilters, recentCutoff]);

  const rankedRoms = useMemo(
    () => [...filteredRoms].sort(compareRomOptions),
    [filteredRoms],
  );
  const isFiltered = propertyFilters.size > 0;

  if (roms.length === 0) {
    return (
      <Empty className="h-64">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <PackageOpen />
          </EmptyMedia>
          <EmptyTitle>No ROM data yet</EmptyTitle>
          <EmptyDescription>
            unrom tracks this device, but no custom ROM reports a build for it
            yet.{" "}
            <Link to="/devices" prefetch="intent">
              Browse devices that have ROM data
            </Link>
            .
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <div
          role="group"
          aria-label="Filter ROMs by support"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setPropertyFilters(new Set())}
            aria-pressed={!isFiltered}
            className={cn(
              "inline-flex h-8 items-center rounded-full border px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
              !isFiltered
                ? "border-transparent bg-accent text-accent-foreground hover:bg-accent/85"
                : "border-border text-muted-foreground hover:border-foreground/25 hover:bg-muted/40 hover:text-foreground",
            )}
          >
            All
          </button>
          {PROPERTY_FILTERS.map((filter) => {
            const active = propertyFilters.has(filter.value);
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => togglePropertyFilter(filter.value)}
                aria-pressed={active}
                title={filter.title}
                className={cn(
                  "inline-flex h-8 items-center rounded-full border px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "border-transparent bg-accent text-accent-foreground hover:bg-accent/85"
                    : "border-border text-muted-foreground hover:border-foreground/25 hover:bg-muted/40 hover:text-foreground",
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className="text-sm text-muted-foreground tabular-nums"
      >
        Showing {rankedRoms.length} of {roms.length} listed custom ROMs for{" "}
        {deviceName}.
      </p>

      {rankedRoms.length === 0 ? (
        <div className="border-y border-border px-6 py-10 text-center">
          <p className="font-heading text-base font-bold">No ROMs match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Clear a filter or try a different ROM name.
          </p>
        </div>
      ) : (
        <ol
          id="roms"
          aria-label={`Custom ROMs for ${deviceName}`}
          className="flex flex-col gap-8"
        >
          {rankedRoms.map((rom) => (
            <ResultItem
              key={rom.id}
              rom={rom}
              vendor={vendor}
              codename={codename}
              deviceName={deviceName}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

function ResultItem({
  rom,
  vendor,
  codename,
  deviceName,
}: {
  rom: RomSupport;
  vendor: string;
  codename: string;
  deviceName: string;
}) {
  const install = installLink(rom);
  return (
    <li id={`rom-${rom.id}`} className="flex scroll-mt-24 flex-col gap-2.5">
      <div className="flex items-center gap-3">
        <RomIcon rom={rom} />
        <div className="flex min-w-0 flex-col justify-center">
          <span className="text-base leading-tight font-semibold text-foreground">
            {rom.name}
          </span>
          {rom.referenceUrl && (
            <a
              href={rom.referenceUrl}
              target="_blank"
              rel="noopener"
              title={rom.referenceUrl}
              aria-label={`Open reference: ${rom.referenceUrl}`}
              className="mt-0.5 inline-flex min-h-6 min-w-0 max-w-full items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              <span className="truncate">
                {referenceBreadcrumb(rom.referenceUrl)}
              </span>
            </a>
          )}
        </div>
      </div>

      <p className="min-w-0 font-heading text-lg leading-tight font-semibold sm:text-xl">
        <Link
          to={pairPath(vendor, codename, rom.id)}
          prefetch="intent"
          title={`${rom.name} for ${deviceName}`}
          className="text-foreground hover:underline"
        >
          {rom.name} for {deviceName}
        </Link>
        {rom.inheritedFrom && (
          <span className="ml-2 font-sans text-xs font-normal text-muted-foreground">
            via {rom.inheritedFrom}
          </span>
        )}
      </p>

      <div className="flex flex-col gap-1">
        <RomFacts rom={rom} />
        <BuildFacts rom={rom} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {install && (
          <a
            href={install.url}
            target="_blank"
            rel="noopener"
            title={`${install.label} for ${rom.name}`}
            aria-label={`${install.label} for ${rom.name}`}
            className={ACTION_PILL}
          >
            {install.label}
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        )}
        <Link to={pairPath(vendor, codename, rom.id)} className={ACTION_PILL}>
          Details
        </Link>
      </div>
    </li>
  );
}

function RomIcon({ rom }: { rom: RomSupport }) {
  const fullBleed = isFullBleedRomLogo(rom.id);
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card ring-1 ring-border ring-inset select-none"
    >
      {hasRomLogo(rom.id) ? (
        <RomLogo
          id={rom.id}
          className={cn(
            fullBleed ? "h-full w-full object-cover" : "max-h-8 max-w-8",
          )}
        />
      ) : (
        <span className="font-heading text-lg leading-none font-bold">
          {rom.name.charAt(0)}
        </span>
      )}
    </span>
  );
}

function RomFacts({ rom }: { rom: RomSupport }) {
  const relock = rom.relock;
  const verifiedBoot = rom.verifiedBoot;
  const relockScope =
    relock?.scope === "rom"
      ? " (the statement covers every device it builds)"
      : "";
  const verifiedScope =
    verifiedBoot?.scope === "rom"
      ? " (the statement covers every device it builds)"
      : "";
  const facts: ReactNode[] = [
    <span key="project" className="text-sm text-muted-foreground">
      <span className="font-medium text-foreground">
        {PROJECT_STATUS_LABELS[rom.status]}
      </span>{" "}
      project
    </span>,
  ];

  if (rom.lifecycle) {
    facts.push(
      <a
        key="lifecycle"
        href={rom.lifecycle.sourceUrl}
        target="_blank"
        rel="noopener"
        title={`${lifecycleLabel(rom.lifecycle.status)}: ${rom.lifecycle.summary}`}
        aria-label={`Lifecycle source for ${rom.name}`}
        className="inline-flex min-h-6 items-center text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="capitalize">
          {lifecycleLabel(rom.lifecycle.status)}
        </span>
        {rom.lifecycle.status === "unsupported"
          ? " pairing"
          : " on this device"}
        <span className="sr-only"> — source says: {rom.lifecycle.summary}</span>
      </a>,
    );
  }

  if (rom.hardened) {
    facts.push(
      rom.hardening ? (
        <a
          key="hardened"
          href={rom.hardening.mitigations.sourceUrl}
          target="_blank"
          rel="noopener"
          title={`${rom.hardening.patches.summary} ${rom.hardening.mitigations.summary}`}
          aria-label={`Hardening source for ${rom.name}`}
          className={cn(SNIPPET_LINK, "capitalize")}
        >
          hardened
        </a>
      ) : (
        <span
          key="hardened"
          title="The project documents security updates and exploit protections"
          className={cn(SNIPPET_TEXT, "capitalize")}
        >
          hardened
        </span>
      ),
    );
  }

  if (relock?.status === "supported") {
    facts.push(
      <a
        key="relock"
        href={relock.sourceUrl}
        target="_blank"
        rel="noopener"
        title={`${relock.summary}${relockScope}`}
        aria-label={`Bootloader relocking source for ${rom.name}`}
        className={cn(SNIPPET_LINK, "capitalize")}
      >
        relocking
      </a>,
    );
  } else if (relock?.status === "unsupported") {
    facts.push(
      <span
        key="relock"
        title={`${relock.summary}${relockScope}`}
        className={SNIPPET_TEXT}
      >
        no relocking
      </span>,
    );
  } else if (relock?.status === "unknown") {
    facts.push(
      <span
        key="relock"
        title={`${relock.summary}${relockScope}`}
        className={SNIPPET_TEXT}
      >
        relocking unknown
      </span>,
    );
  }

  if (verifiedBoot?.status === "supported") {
    facts.push(
      <a
        key="verified"
        href={verifiedBoot.sourceUrl}
        target="_blank"
        rel="noopener"
        title={`${verifiedBoot.summary}${verifiedScope}`}
        aria-label={`Verified boot source for ${rom.name}`}
        className={cn(SNIPPET_LINK, "capitalize")}
      >
        verified boot
      </a>,
    );
  } else if (verifiedBoot?.status === "unsupported") {
    facts.push(
      <span
        key="verified"
        title={`${verifiedBoot.summary}${verifiedScope}`}
        className={SNIPPET_TEXT}
      >
        no verified boot
      </span>,
    );
  } else if (verifiedBoot?.status === "unknown") {
    facts.push(
      <span
        key="verified"
        title={`${verifiedBoot.summary}${verifiedScope}`}
        className={SNIPPET_TEXT}
      >
        verified boot unknown
      </span>,
    );
  }

  if (rom.buildKind === "unofficial") {
    facts.push(
      <span
        key="unofficial"
        title="The source lists this as an unofficial build"
        className={SNIPPET_TEXT}
      >
        unofficial
      </span>,
    );
  }

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed">
      {facts.map((fact, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <span className="text-muted-foreground" aria-hidden="true">
              ·
            </span>
          )}
          {fact}
        </Fragment>
      ))}
    </p>
  );
}

function BuildFacts({ rom }: { rom: RomSupport }) {
  const build = rom.build;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      {build?.date ? (
        <span>
          Newest build{" "}
          <time dateTime={build.date} title={build.date}>
            {formatDate(build.date)}
          </time>
        </span>
      ) : (
        <span>No build date published</span>
      )}
      {build?.androidVersion && (
        <>
          <span aria-hidden="true">·</span>
          <span>Android {build.androidVersion}</span>
        </>
      )}
      {build?.securityPatch && (
        <>
          <span aria-hidden="true">·</span>
          <span title={build.securityPatch}>
            Security patch {formatMonth(build.securityPatch)}
          </span>
        </>
      )}
    </p>
  );
}
