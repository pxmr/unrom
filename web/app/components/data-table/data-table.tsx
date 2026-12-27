import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  type ColumnDef,
  type ColumnFiltersState,
  type PaginationState,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Table as TanStackTable,
} from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import { SearchX } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { useInitialDocument } from "@/lib/use-initial-document";

interface Props<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  /** Accessible name for the table and its horizontal scroll region. */
  label: string;
  toolbar?: (table: TanStackTable<TData>) => ReactNode;
  columnClassName?: (columnId: string) => string | undefined;
  /** Width classes per column, applied in place of the equal-share default. */
  columnWidths?: Record<string, string>;
  tableClassName?: string;
  /**
   * Render every filtered row into the HTML and hide the ones outside the
   * current page. Crawlers and no-JS readers then see the full dataset, while
   * the table still paginates for interactive use.
   */
  renderAllRows?: boolean;
  /**
   * Split the rows into pages. Detail tables turn this off: the full list is
   * short enough to read in one pass and paging only hides rows.
   */
  paginate?: boolean;
  initialState?: {
    columnVisibility?: VisibilityState;
    columnFilters?: ColumnFiltersState;
    sorting?: SortingState;
    pagination?: PaginationState;
  };
  // Optional controlled state (used to sync filters/visibility with the URL).
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: (filters: ColumnFiltersState) => void;
  columnVisibility?: VisibilityState;
  onColumnVisibilityChange?: (visibility: VisibilityState) => void;
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  pagination?: PaginationState;
  onPaginationChange?: (pagination: PaginationState) => void;
}

// Equal-share columns: a fixed layout with `width: 1%` on every column makes
// the browser scale all columns to the same width, independent of content.
const EQUAL_SHARE = "w-[1%]";

// Controlled-or-internal state. The latest value is tracked in a ref so several
// changes in one tick compose even before a controlled prop re-renders.
function useControllableState<T>(
  controlled: T | undefined,
  initial: T,
  onChange?: (value: T) => void,
): [T, (updater: T | ((prev: T) => T)) => void] {
  const [internal, setInternal] = useState(initial);
  const value = controlled ?? internal;
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);

  const set = (updater: T | ((prev: T) => T)) => {
    const next =
      typeof updater === "function"
        ? (updater as (prev: T) => T)(ref.current)
        : updater;
    ref.current = next;
    if (controlled !== undefined) onChange?.(next);
    else setInternal(next);
  };

  return [value, set];
}

export function DataTable<TData, TValue>({
  columns,
  data,
  label,
  toolbar,
  columnClassName,
  columnWidths,
  tableClassName,
  renderAllRows = false,
  paginate = true,
  initialState,
  columnFilters: controlledFilters,
  onColumnFiltersChange,
  columnVisibility: controlledVisibility,
  onColumnVisibilityChange,
  sorting: controlledSorting,
  onSortingChange,
  pagination: controlledPagination,
  onPaginationChange,
}: Props<TData, TValue>) {
  const [sorting, setSorting] = useControllableState(
    controlledSorting,
    initialState?.sorting ?? [],
    onSortingChange,
  );
  const [columnFilters, setColumnFilters] = useControllableState(
    controlledFilters,
    initialState?.columnFilters ?? [],
    onColumnFiltersChange,
  );
  const [columnVisibility, setColumnVisibility] = useControllableState(
    controlledVisibility,
    initialState?.columnVisibility ?? {},
    onColumnVisibilityChange,
  );
  const [pagination, setPagination] = useControllableState(
    controlledPagination,
    initialState?.pagination ?? { pageIndex: 0, pageSize: 10 },
    onPaginationChange,
  );

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    // Page index is owner-managed (and URL-synced) when controlled.
    autoResetPageIndex: controlledPagination === undefined,
  });

  const cellClass = (columnId: string) =>
    cn(
      columnId === "search" ? "w-0" : (columnWidths?.[columnId] ?? EQUAL_SHARE),
      columnClassName?.(columnId),
    ) || undefined;

  // On client navigations, commit the surrounding page first and mount the
  // table two frames later. The route then changes instantly instead of
  // blocking on hundreds of rows. The first document keeps rendering
  // immediately so SSR output and hydration still match.
  const initialDocument = useInitialDocument();
  const [tableReady, setTableReady] = useState(initialDocument);
  useEffect(() => {
    if (tableReady) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setTableReady(true);
    };
    // Two frames let the route paint first; the timer is the fallback for
    // background tabs, where requestAnimationFrame does not run.
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(finish);
    });
    const timer = window.setTimeout(finish, 100);
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
      window.clearTimeout(timer);
    };
  }, [tableReady]);

  if (!tableReady) {
    return (
      <div className="flex flex-col gap-4">
        {toolbar?.(table)}
        <div
          aria-hidden="true"
          className="min-h-96 rounded-2xl border border-border bg-card"
        />
      </div>
    );
  }

  const filteredRows = table.getPrePaginationRowModel().rows;
  const visibleRows = paginate ? table.getRowModel().rows : filteredRows;
  const renderedRows = paginate && !renderAllRows ? visibleRows : filteredRows;
  const hidesOffPageRows = paginate && renderAllRows;
  const pageStart = pagination.pageIndex * pagination.pageSize;
  const pageEnd = pageStart + pagination.pageSize;

  return (
    <div className="flex flex-col gap-4">
      {toolbar?.(table)}

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <Table
          aria-label={label}
          containerProps={{ role: "region", "aria-label": label, tabIndex: 0 }}
          className={cn("table-fixed", tableClassName)}
        >
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={cellClass(header.column.id)}
                    aria-sort={
                      header.column.getCanSort()
                        ? header.column.getIsSorted() === "asc"
                          ? "ascending"
                          : header.column.getIsSorted() === "desc"
                            ? "descending"
                            : undefined
                        : undefined
                    }
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          {visibleRows.length > 0 && (
            <TableBody>
              {renderedRows.map((row, index) => (
                <TableRow
                  key={row.id}
                  hidden={
                    hidesOffPageRows && (index < pageStart || index >= pageEnd)
                  }
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn("py-3", cellClass(cell.column.id))}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          )}
        </Table>
        {visibleRows.length === 0 && (
          <Empty className="h-48 border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX />
              </EmptyMedia>
              <EmptyTitle>No results</EmptyTitle>
              <EmptyDescription>
                Try adjusting your search or filters.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>

      {paginate && <DataTablePagination table={table} />}
    </div>
  );
}
