import { useMemo, useState } from "react";
import type {
  ColumnDef,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table";
import { ExternalLink, PackageOpen } from "lucide-react";
import { Link } from "react-router";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { SearchInput } from "@/components/SearchInput";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { formatDate, formatMonth } from "@/lib/dates";
import { installLink } from "@/lib/install";
import { bySortKey, referenceLabel } from "@/lib/sort";
import { useTableUrlState } from "@/lib/use-table-url-state";
import { pairPath } from "@/lib/pairs";
import { cn } from "@/lib/utils";
import type { RomSupport } from "@/lib/types";

const MOBILE_HIDDEN = new Set(["referenceUrl"]);
const columnClassName = (id: string) =>
  MOBILE_HIDDEN.has(id) ? "hidden md:table-cell" : undefined;

// Module-level so the table state keeps its identity between renders.
const DEFAULT_SORTING: SortingState = [{ id: "name", desc: false }];
const SORTABLE = ["name", "build", "support"] as const;
const HIDEABLE = ["name", "build", "support", "referenceUrl"] as const;
const ALWAYS_HIDDEN: VisibilityState = { search: false };

type SupportFilter = "all" | "relock" | "hardened" | "recent";

const SUPPORT_FILTERS: Array<{
  value: SupportFilter;
  label: string;
  title?: string;
}> = [
  { value: "all", label: "All" },
  { value: "relock", label: "Relocking" },
  { value: "hardened", label: "Hardened" },
  {
    value: "recent",
    label: "Recent",
    title: "A build published in the last 90 days",
  },
];

interface Props {
  roms: RomSupport[];
  vendor: string;
  codename: string;
  /** `YYYY-MM-DD`; a build on or after this date is recent. */
  recentCutoff: string;
}

export default function DeviceRomsTable({
  roms,
  vendor,
  codename,
  recentCutoff,
}: Props) {
  const {
    sorting,
    onSortingChange,
    columnVisibility,
    onColumnVisibilityChange,
  } = useTableUrlState({
    sortable: SORTABLE,
    hideable: HIDEABLE,
    defaultSorting: DEFAULT_SORTING,
    alwaysHidden: ALWAYS_HIDDEN,
  });

  const [supportFilter, setSupportFilter] = useState<SupportFilter>("all");
  const filteredRoms = useMemo(() => {
    if (supportFilter === "all") return roms;
    if (supportFilter === "relock") {
      return roms.filter((rom) => rom.relock?.status === "supported");
    }
    if (supportFilter === "hardened") {
      return roms.filter((rom) => rom.hardened);
    }
    return roms.filter((rom) => {
      const date = rom.build?.date;
      return date !== null && date !== undefined && date >= recentCutoff;
    });
  }, [roms, supportFilter, recentCutoff]);

  const columns = useMemo<ColumnDef<RomSupport>[]>(
    () => [
      {
        id: "search",
        accessorFn: (row) => row.name,
        filterFn: "includesString",
        enableSorting: false,
        enableHiding: false,
        cell: () => null,
      },
      {
        accessorKey: "name",
        meta: { title: "ROM" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="ROM" />
        ),
        sortingFn: (a, b) => bySortKey(a.original.name, b.original.name),
        cell: ({ row }) => (
          <span
            id={`rom-${row.original.id}`}
            className="flex min-w-0 scroll-mt-24 flex-col gap-0.5"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Link
                to={pairPath(vendor, codename, row.original.id)}
                prefetch="intent"
                title={`${row.original.name} on this device`}
                className="w-fit max-w-full truncate font-medium hover:underline"
              >
                {row.original.name}
              </Link>
              {row.original.inheritedFrom && (
                <span
                  className="shrink-0 text-xs text-muted-foreground"
                  title={`Supports this device via its ${row.original.inheritedFrom} build`}
                >
                  via {row.original.inheritedFrom}
                </span>
              )}
              {row.original.status === "discontinued" && (
                <StatusPill status="discontinued" />
              )}
            </span>
            {row.original.referenceUrl && (
              <a
                href={row.original.referenceUrl}
                target="_blank"
                rel="noopener"
                title={row.original.referenceUrl}
                className="inline-flex max-w-full items-center gap-1 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground md:hidden"
              >
                <span className="truncate">
                  {referenceLabel(row.original.referenceUrl)}
                </span>
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </a>
            )}
          </span>
        ),
      },
      {
        id: "build",
        accessorFn: (row) => row.build?.date ?? undefined,
        meta: { title: "Build" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Build" />
        ),
        // A date is a fact; "not published" is unknown, not the oldest. Keep
        // the unknown rows last whichever direction the column is sorted.
        sortUndefined: "last",
        sortDescFirst: true,
        cell: ({ row }) => <BuildCell build={row.original.build} />,
      },
      {
        id: "support",
        meta: { title: "Support" },
        accessorFn: (row) =>
          row.lifecycle?.status === "unsupported"
            ? 0
            : row.hardened
              ? 3
              : row.relock?.status === "supported"
                ? 2
                : 1,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Support" />
        ),
        sortDescFirst: true,
        cell: ({ row }) => <SupportCell rom={row.original} />,
      },
      {
        accessorKey: "referenceUrl",
        meta: { title: "Reference" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Reference" />
        ),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex min-w-0 max-w-full items-center gap-1.5">
            {row.original.referenceUrl ? (
              <a
                href={row.original.referenceUrl}
                target="_blank"
                rel="noopener"
                title={row.original.referenceUrl}
                aria-label={`Open reference: ${row.original.referenceUrl}`}
                className="inline-flex min-w-0 max-w-full items-center gap-1 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                <span className="truncate">
                  {referenceLabel(row.original.referenceUrl)}
                </span>
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">
                No reference
              </span>
            )}
            {row.original.referenceUrl &&
              row.original.referenceKind === "derived" && (
                <Link
                  to="/methodology"
                  aria-label="Derived link: how this works"
                  className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  derived
                </Link>
              )}
          </span>
        ),
      },
    ],
    [vendor, codename],
  );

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
    <DataTable
      label="Custom ROMs for this device"
      columns={columns}
      data={filteredRoms}
      columnClassName={columnClassName}
      columnWidths={{
        name: "md:w-[28%]",
        build: "md:w-[22%]",
        support: "md:w-[26%]",
        referenceUrl: "md:w-[24%]",
      }}
      paginate={false}
      tableClassName="md:min-w-[44rem]"
      sorting={sorting}
      onSortingChange={onSortingChange}
      columnVisibility={columnVisibility}
      onColumnVisibilityChange={onColumnVisibilityChange}
      toolbar={(table) => (
        <DataTableToolbar>
          <div
            role="group"
            aria-label="Filter ROMs by support"
            className="flex flex-wrap items-center gap-1.5"
          >
            {SUPPORT_FILTERS.map((filter) => {
              const active = supportFilter === filter.value;
              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setSupportFilter(filter.value)}
                  aria-pressed={active}
                  title={filter.title}
                  className={cn(
                    "inline-flex h-8 items-center rounded-full border px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                    active
                      ? "border-transparent bg-accent text-accent-foreground"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {filter.label}
                </button>
              );
            })}
            {supportFilter !== "all" && (
              <span
                role="status"
                aria-live="polite"
                className="text-xs text-muted-foreground tabular-nums"
              >
                {filteredRoms.length} of {roms.length} ROMs
              </span>
            )}
          </div>
          <SearchInput
            id="device-roms-search"
            value={
              (table.getColumn("search")?.getFilterValue() as string) ?? ""
            }
            onValueChange={(value) =>
              table.getColumn("search")?.setFilterValue(value)
            }
            placeholder="Filter ROMs…"
            ariaLabel="Filter ROMs"
          />
          {table.getState().columnFilters.length > 0 && (
            <Button variant="ghost" onClick={() => table.resetColumnFilters()}>
              Reset
            </Button>
          )}
          <DataTableViewOptions table={table} />
          {table.getFilteredRowModel().rows.length <
            table.getCoreRowModel().rows.length && (
            <CountStatus
              count={table.getFilteredRowModel().rows.length}
              total={table.getCoreRowModel().rows.length}
              noun="ROM"
            />
          )}
        </DataTableToolbar>
      )}
    />
  );
}

/**
 * Filtered row count for the toolbar. Only shown while a filter is active, so
 * it never repeats the page's own total and always says something new.
 */
function CountStatus({
  count,
  total,
  noun,
}: {
  count: number;
  total: number;
  noun: string;
}) {
  const label = (value: number) =>
    `${value} ${value === 1 ? noun : `${noun}s`}`;
  return (
    <span
      role="status"
      aria-live="polite"
      className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums"
    >
      {count} of {label(total)}
    </span>
  );
}

/**
 * The pair facts behind a ROM option: documented relocking, hardening and the
 * source's own official/unofficial statement. Relock is a link to the project's
 * statement because that is the claim being shown; hardening is the
 * project-level fact applied to a relockable pair.
 */
function SupportCell({ rom }: { rom: RomSupport }) {
  const relock = rom.relock;
  const scope =
    relock?.scope === "rom"
      ? " (the statement covers every device it builds)"
      : "";
  const install = installLink(rom);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {install && (
        <a
          href={install.url}
          target="_blank"
          rel="noopener"
          title={`${install.label} for ${rom.name}`}
          aria-label={`${install.label} for ${rom.name}`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {install.label}
          <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
        </a>
      )}
      {rom.lifecycle && (
        <a
          href={rom.lifecycle.sourceUrl}
          target="_blank"
          rel="noopener"
          title={rom.lifecycle.summary}
          aria-label={`Lifecycle source for ${rom.name}`}
          className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {rom.lifecycle.summary}
        </a>
      )}
      {rom.buildKind === "unofficial" && (
        <span
          title="The source lists this as an unofficial build"
          className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground"
        >
          unofficial
        </span>
      )}
      {rom.hardened &&
        (rom.hardening ? (
          <a
            href={rom.hardening.mitigations.sourceUrl}
            target="_blank"
            rel="noopener"
            title={`${rom.hardening.patches.summary} ${rom.hardening.mitigations.summary}`}
            aria-label={`Hardening source for ${rom.name}`}
            className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            hardened
          </a>
        ) : (
          <span
            title="The project documents security updates and exploit protections"
            className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground"
          >
            hardened
          </span>
        ))}
      {relock?.status === "supported" && (
        <a
          href={relock.sourceUrl}
          target="_blank"
          rel="noopener"
          title={`${relock.summary}${scope}`}
          aria-label={`Bootloader relocking source for ${rom.name}`}
          className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          relocking
        </a>
      )}
      {rom.verifiedBoot?.status === "supported" && (
        <a
          href={rom.verifiedBoot.sourceUrl}
          target="_blank"
          rel="noopener"
          title={`${rom.verifiedBoot.summary}${
            rom.verifiedBoot.scope === "rom"
              ? " (the statement covers every device it builds)"
              : ""
          }`}
          aria-label={`Verified boot source for ${rom.name}`}
          className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          verified boot
        </a>
      )}
      {relock?.status === "unsupported" && (
        <span
          title={`${relock.summary}${scope}`}
          className="text-xs text-muted-foreground"
        >
          no relocking
        </span>
      )}
      {relock?.status === "unknown" && (
        <span
          title={`${relock.summary}${scope}`}
          className="text-xs text-muted-foreground"
        >
          relocking unknown
        </span>
      )}
      {!rom.hardened &&
        !rom.lifecycle &&
        !relock &&
        rom.buildKind !== "unofficial" &&
        rom.verifiedBoot?.status !== "supported" && (
          <span className="text-xs text-muted-foreground">—</span>
        )}
    </span>
  );
}

/**
 * The newest build the source lists, with the patch level its build reports.
 * The exact `YYYY-MM-DD` stays in `dateTime`/`title`; the visible label is
 * formatted for reading. "Not published" is a fact about the source, never a
 * verdict on the build.
 */
function BuildCell({ build }: { build: RomSupport["build"] }) {
  if (!build?.date && !build?.securityPatch && !build?.androidVersion) {
    return <span className="text-xs text-muted-foreground">Not published</span>;
  }

  return (
    <span className="flex flex-col gap-0.5 text-xs tabular-nums">
      {build.date && (
        <time dateTime={build.date} title={build.date}>
          {formatDate(build.date)}
        </time>
      )}
      <span
        className="text-muted-foreground"
        title={build.securityPatch ?? undefined}
      >
        {build.securityPatch
          ? `patch ${formatMonth(build.securityPatch)}`
          : "patch not published"}
      </span>
      {build.androidVersion && (
        <span className="text-muted-foreground">
          Android {build.androidVersion}
        </span>
      )}
    </span>
  );
}
