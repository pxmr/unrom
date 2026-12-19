import { Link, useLoaderData } from "react-router";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/PageHeader";
import {
  DirectoryPager,
  DirectorySearch,
  FilterGroup,
  FilterToggle,
} from "@/components/directory";
import { fetchOptionsPage } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { brandedDeviceName } from "@/lib/devices";
import {
  errorMeta,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { cn, formatNumber } from "@/lib/utils";
import type { DeviceOption } from "@/lib/types";
import type { Route } from "./+types/rom-compatibility";

const PAGE_SIZE = 50;
const RECENT_DAYS = 90;

type Sort = "build" | "device" | "rom";

interface Filters {
  q: string;
  hardened: boolean;
  relock: boolean;
  updated: boolean;
  patch: boolean;
  sort: Sort;
  page: number;
}

function parseFilters(request: URL): Filters {
  const sortRaw = request.searchParams.get("sort");
  return {
    q: (request.searchParams.get("q") ?? "").trim(),
    hardened: request.searchParams.get("hardened") === "1",
    relock: request.searchParams.get("relock") === "supported",
    updated: request.searchParams.get("updated") === "1",
    patch: request.searchParams.get("patch") === "1",
    sort: sortRaw === "device" || sortRaw === "rom" ? sortRaw : "build",
    page: Math.max(
      1,
      Math.trunc(Number(request.searchParams.get("page")) || 1),
    ),
  };
}

function optionsHref(
  filters: Filters,
  overrides: Partial<Filters> = {},
): string {
  const next = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.hardened) params.set("hardened", "1");
  if (next.relock) params.set("relock", "supported");
  if (next.updated) params.set("updated", "1");
  if (next.patch) params.set("patch", "1");
  if (next.sort !== "build") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const search = params.toString();
  return search ? `/rom-compatibility?${search}` : "/rom-compatibility";
}

function isFiltered(filters: Filters): boolean {
  return Boolean(
    filters.q ||
    filters.hardened ||
    filters.relock ||
    filters.updated ||
    filters.patch,
  );
}

async function load(request: URL) {
  const filters = parseFilters(request);
  const { options, total } = await fetchOptionsPage({
    q: filters.q || undefined,
    hardened: filters.hardened || undefined,
    relock: filters.relock ? "supported" : undefined,
    updatedWithinDays: filters.updated ? RECENT_DAYS : undefined,
    patchWithinDays: filters.patch ? RECENT_DAYS : undefined,
    sort: filters.sort,
    limit: PAGE_SIZE,
    offset: (filters.page - 1) * PAGE_SIZE,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (filters.page > pages) throw new Response("Not found", { status: 404 });

  return {
    filters,
    options,
    total,
    pages,
    isIndexable: filters.page === 1 && !isFiltered(filters),
  };
}

export async function loader({ request }: Route.LoaderArgs) {
  return load(new URL(request.url));
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  return load(new URL(request.url));
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { filters, total, isIndexable } = loaderData;

  return [
    ...pageMeta({
      title: filters.q
        ? `ROM compatibility for “${filters.q}” | unrom`
        : "Android ROM compatibility: which ROMs work on which devices | unrom",
      description: filters.q
        ? `${formatNumber(total)} device–ROM options match “${filters.q}”, each with its build, bootloader relocking and source.`
        : "Browse device–ROM compatibility by device, ROM, build recency, bootloader relocking and documented hardening. Every match links its source.",
      path: "/rom-compatibility",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(isIndexable ? [] : [{ name: "robots", content: "noindex" }]),
  ];
};

function Chip({
  label,
  title,
  href,
  ariaLabel,
}: {
  label: string;
  title: string;
  href?: string;
  ariaLabel?: string;
}) {
  const className =
    "rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground";
  if (!href) {
    return (
      <span title={title} className={className}>
        {label}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      title={title}
      aria-label={ariaLabel}
      className={cn(
        className,
        "underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      {label}
    </a>
  );
}

function OptionRow({ option }: { option: DeviceOption }) {
  const device = brandedDeviceName({
    name: option.name,
    vendorName: option.vendorName,
    codename: option.codename,
  });
  return (
    <li className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3">
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
        <Link
          to={`/devices/${option.vendor}/${option.codename}`}
          prefetch="intent"
          className="font-[650] hover:underline"
        >
          {device}
        </Link>
        <span aria-hidden="true" className="text-muted-foreground">
          ·
        </span>
        <Link
          to={`/roms/${option.romId}`}
          prefetch="intent"
          className="hover:underline"
        >
          {option.romName}
        </Link>
        {option.inheritedFrom && (
          <span className="text-xs text-muted-foreground">
            via {option.inheritedFrom}
          </span>
        )}
      </span>
      <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:ml-auto">
        {option.build?.date ? (
          <span>updated {formatDate(option.build.date)}</span>
        ) : (
          <span>no build published</span>
        )}
        {option.lifecycle && (
          <Chip
            label={option.lifecycle.summary}
            href={option.lifecycle.sourceUrl}
            ariaLabel={`Lifecycle source for ${option.romName}`}
            title={option.lifecycle.summary}
          />
        )}
        {option.buildKind === "unofficial" && (
          <Chip
            label="unofficial"
            title="The source lists this as an unofficial build"
          />
        )}
        {option.relock?.status === "supported" && (
          <Chip
            label="relocking"
            href={option.relock.sourceUrl}
            ariaLabel={`Bootloader relocking source for ${option.romName}`}
            title="The project documents locking the bootloader again"
          />
        )}
        {option.hardened && (
          <Chip
            label="hardened"
            href={option.hardening?.mitigations.sourceUrl}
            ariaLabel={`Hardening source for ${option.romName}`}
            title={
              option.hardening
                ? `${option.hardening.patches.summary} ${option.hardening.mitigations.summary}`
                : "The project documents security updates and exploit protections"
            }
          />
        )}
        {option.referenceUrl && (
          <a
            href={option.referenceUrl}
            target="_blank"
            rel="noopener"
            aria-label={`Source for ${option.romName} on ${device}`}
            className="underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            source
          </a>
        )}
      </span>
    </li>
  );
}

export default function RomCompatibilityRoute() {
  const { filters, options, total, pages } = useLoaderData<typeof loader>();
  const first = total === 0 ? 0 : (filters.page - 1) * PAGE_SIZE + 1;
  const last = total === 0 ? 0 : first + options.length - 1;
  const clearHref = optionsHref({
    ...filters,
    q: "",
    hardened: false,
    relock: false,
    updated: false,
    patch: false,
    page: 1,
  });

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ label: "Home", to: "/" }, { label: "ROM compatibility" }]}
      />

      <PageHeader
        title="ROM compatibility"
        description="Which custom ROMs work on which devices, with the source behind every match."
      />

      <DirectorySearch
        action="/rom-compatibility"
        q={filters.q}
        placeholder="Search device, codename or ROM"
        ariaLabel="Search device, codename or ROM"
        hidden={{
          hardened: filters.hardened ? "1" : undefined,
          relock: filters.relock ? "supported" : undefined,
          updated: filters.updated ? "1" : undefined,
          patch: filters.patch ? "1" : undefined,
          sort: filters.sort !== "build" ? filters.sort : undefined,
        }}
      />

      <div className="flex flex-col gap-3">
        <FilterGroup label="Filter">
          <FilterToggle
            href={optionsHref(filters, {
              hardened: !filters.hardened,
              page: 1,
            })}
            active={filters.hardened}
            label="Hardened"
            hint="A ROM documents security updates, exploit protections and bootloader relocking"
          />
          <FilterToggle
            href={optionsHref(filters, { relock: !filters.relock, page: 1 })}
            active={filters.relock}
            label="Relocking"
            hint="A ROM documents locking the bootloader again after installation"
          />
          <FilterToggle
            href={optionsHref(filters, { updated: !filters.updated, page: 1 })}
            active={filters.updated}
            label="Recent build"
            hint="A build published in the last 90 days"
          />
          <FilterToggle
            href={optionsHref(filters, { patch: !filters.patch, page: 1 })}
            active={filters.patch}
            label="Recent patch"
            hint="A build whose security patch level is from the last 90 days"
          />
        </FilterGroup>
        <FilterGroup label="Sort">
          <FilterToggle
            href={optionsHref(filters, { sort: "build", page: 1 })}
            active={filters.sort === "build"}
            label="Newest build"
          />
          <FilterToggle
            href={optionsHref(filters, { sort: "device", page: 1 })}
            active={filters.sort === "device"}
            label="Device"
          />
          <FilterToggle
            href={optionsHref(filters, { sort: "rom", page: 1 })}
            active={filters.sort === "rom"}
            label="ROM"
          />
        </FilterGroup>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-muted-foreground tabular-nums"
        >
          {formatNumber(total)} {total === 1 ? "option" : "options"}
          {total > 0 && (
            <>
              {" "}
              · showing {formatNumber(first)}–{formatNumber(last)}
            </>
          )}
        </p>
        {isFiltered(filters) && (
          <Link
            to={clearHref}
            prefetch="intent"
            className="text-sm font-medium text-foreground underline-offset-4 hover:text-brand"
          >
            Clear filters
          </Link>
        )}
      </div>

      {options.length === 0 ? (
        <div className="index-frame px-6 py-16 text-center">
          <p className="font-heading text-lg font-bold">No options match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a different device or ROM, or clear the filters.
          </p>
        </div>
      ) : (
        <ul className="index-frame divide-y divide-border">
          {options.map((option) => (
            <OptionRow
              key={`${option.vendor}/${option.codename}/${option.romId}`}
              option={option}
            />
          ))}
        </ul>
      )}

      <DirectoryPager
        page={filters.page}
        pages={pages}
        hrefForPage={(page) => optionsHref(filters, { page })}
      />
    </div>
  );
}
