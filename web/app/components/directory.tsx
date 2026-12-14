import { Form, Link, useNavigate } from "react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { fetchSearch } from "@/lib/data";
import { deviceName } from "@/lib/devices";
import { cn, formatNumber } from "@/lib/utils";
import type { BrandSummary, BrowseDevice } from "@/lib/types";

/**
 * Brand is a navigation facet, not an in-page filter: choosing a brand opens
 * that brand's device page. The form falls back to a plain GET + redirect when
 * JavaScript is off.
 */
export function BrandPicker({
  action = "/devices",
  brands,
  current,
  q,
  roms,
  relock,
  updated,
  hardened,
  hideLabel = false,
}: {
  action?: string;
  brands: BrandSummary[];
  /** The surrounding filter group already names the control. */
  hideLabel?: boolean;
  current?: string | null;
  q?: string;
  roms?: boolean;
  relock?: boolean;
  updated?: boolean;
  hardened?: boolean;
}) {
  return (
    <Form method="get" action={action} className="flex items-center gap-2">
      {q && <input type="hidden" name="q" value={q} />}
      {roms && <input type="hidden" name="roms" value="1" />}
      {relock && <input type="hidden" name="relock" value="supported" />}
      {updated && <input type="hidden" name="updated" value="90" />}
      {hardened && <input type="hidden" name="hardened" value="1" />}
      {hideLabel ? null : (
        <label
          htmlFor="brand-picker"
          className="text-sm font-medium text-muted-foreground"
        >
          Brand
        </label>
      )}
      <select
        id="brand-picker"
        aria-label={hideLabel ? "Brand" : undefined}
        name="vendor"
        defaultValue={current ?? ""}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
        className="h-8 rounded-full border border-border bg-card px-3 text-sm font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="">All brands</option>
        {brands.map((brand) => (
          <option key={brand.vendor} value={brand.vendor}>
            {brand.vendorName} ({formatNumber(brand.deviceCount)})
          </option>
        ))}
      </select>
      <noscript>
        <Button type="submit" variant="outline" size="sm">
          Go
        </Button>
      </noscript>
    </Form>
  );
}

export function DirectorySearch({
  action,
  q,
  placeholder = "Name, codename or brand",
  ariaLabel = "Search devices",
  hidden = {},
  prominent = false,
}: {
  action: string;
  q: string;
  placeholder?: string;
  ariaLabel?: string;
  hidden?: Record<string, string | undefined>;
  /** The page's main control: the home page's field shape, with suggestions. */
  prominent?: boolean;
}) {
  const navigate = useNavigate();
  const [value, setValue] = useState(q);
  const [dirty, setDirty] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [options, setOptions] = useState<BrowseDevice[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef<HTMLFormElement>(null);
  // The field itself, so the "/" shortcut, the clear control and an arriving
  // query can focus it without a page having to agree on a DOM hook.
  const fieldRef = useRef<HTMLInputElement>(null);
  const listId = "device-search-options";
  const optionId = (index: number) => `device-search-option-${index}`;

  // Suggestions are for the page's main field. They load only after the reader
  // types, so a query arriving in the URL does not open a panel on load.
  useEffect(() => {
    if (!prominent || !dirty) return;
    const term = value.trim();
    if (term.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchSearch(term)
        .then((response) => {
          if (cancelled) return;
          setOptions(response.devices.slice(0, 6));
          setOpen(true);
          setActive(-1);
        })
        .catch(() => {
          if (!cancelled) {
            setOptions([]);
            setOpen(false);
          }
        });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, dirty, prominent]);

  // The engines show their field's focus only for keyboard users: the caret is
  // the pointer's indicator. Track the last input so a click leaves the border
  // alone and a Tab darkens it, without green and without an outer ring.
  useEffect(() => {
    if (!prominent) return;
    const onPointer = () => setKeyboardFocus((value) => value && false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab") setKeyboardFocus((value) => value || true);
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [prominent]);

  // A click elsewhere closes the panel without stealing the field's focus.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Arriving with a query means the reader came to type. On a touch screen the
  // keyboard would cover the results, so leave it be.
  useEffect(() => {
    if (!prominent || !q) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches)
      return;
    fieldRef.current?.focus({ preventScroll: true });
  }, [prominent, q]);

  // "/" focuses the field, as on the search engines, unless the reader is
  // already typing somewhere.
  useEffect(() => {
    if (!prominent) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("input, textarea, select, [contenteditable='true']") ||
        document.querySelector('[role="dialog"]')
      ) {
        return;
      }
      event.preventDefault();
      fieldRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prominent]);

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open && options.length > 0) {
        setOpen(true);
        setActive(0);
        return;
      }
      setActive((index) => Math.min(index + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, -1));
    } else if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        close();
      }
    } else if (event.key === "Enter" && open && active >= 0) {
      const option = options[active];
      if (option) {
        event.preventDefault();
        close();
        navigate(`/devices/${option.vendor}/${option.codename}`);
      }
    }
  };

  const visible = prominent ? value : q;

  return (
    <Form
      ref={wrapRef}
      method="get"
      action={action}
      className={
        prominent
          ? "relative flex w-full max-w-[680px] items-center gap-2"
          : "flex items-center gap-2"
      }
    >
      {Object.entries(hidden).map(([name, hiddenValue]) =>
        hiddenValue ? (
          <input key={name} type="hidden" name={name} value={hiddenValue} />
        ) : null,
      )}
      <InputGroup
        className={
          prominent
            ? cn(
                "h-[54px] flex-1 rounded-full border-border bg-card pr-1.5 pl-[18px]",
                "has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-[[data-slot=input-group-control]:focus-visible]:border-border",
                keyboardFocus &&
                  "has-[[data-slot=input-group-control]:focus-visible]:border-foreground/50 has-[[data-slot=input-group-control]:focus-visible]:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_50%,transparent)]",
              )
            : "flex-1"
        }
      >
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          key={q}
          ref={fieldRef}
          name="q"
          type="search"
          autoComplete="off"
          spellCheck={false}
          defaultValue={prominent ? undefined : q}
          value={prominent ? value : undefined}
          onChange={
            prominent
              ? (event) => {
                  const next = event.currentTarget.value;
                  setValue(next);
                  setDirty(true);
                  if (next.trim().length < 2) {
                    setOptions([]);
                    setOpen(false);
                    setActive(-1);
                  }
                }
              : undefined
          }
          onKeyDown={prominent ? onKeyDown : undefined}
          onBlur={
            prominent
              ? (event) => {
                  if (!wrapRef.current?.contains(event.relatedTarget as Node)) {
                    close();
                  }
                }
              : undefined
          }
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-keyshortcuts={prominent ? "/" : undefined}
          role={prominent ? "combobox" : undefined}
          aria-expanded={prominent ? open : undefined}
          aria-controls={prominent && open ? listId : undefined}
          aria-autocomplete={prominent ? "list" : undefined}
          aria-activedescendant={
            prominent && open && active >= 0 ? optionId(active) : undefined
          }
          className={prominent ? "h-full text-base md:text-base" : undefined}
        />
        {prominent && visible ? (
          <Button
            type="button"
            variant="ghost"
            aria-label="Clear search"
            onClick={() => {
              setValue("");
              setDirty(false);
              close();
              fieldRef.current?.focus();
            }}
            className="size-9 shrink-0 rounded-full p-0 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        ) : null}
        {prominent && (
          <Button
            type="submit"
            aria-label="Search"
            className="ml-1 inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-brand p-0 text-brand-foreground hover:bg-brand/90 sm:w-auto sm:px-4"
          >
            <Search className="size-4 sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline">Search</span>
          </Button>
        )}
      </InputGroup>
      {prominent && open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Device suggestions"
          className="absolute top-full right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_18px_40px_-20px_rgba(23,24,21,0.35)]"
        >
          {options.length === 0 ? (
            <li
              role="presentation"
              className="px-4 py-3 text-sm text-muted-foreground"
            >
              No devices match “{value.trim()}”.
            </li>
          ) : (
            options.map((device, index) => (
              <li
                key={`${device.vendor}/${device.codename}`}
                role="presentation"
              >
                <Link
                  to={`/devices/${device.vendor}/${device.codename}`}
                  role="option"
                  id={optionId(index)}
                  aria-selected={index === active}
                  tabIndex={-1}
                  onPointerDown={(event) => event.preventDefault()}
                  className={cn(
                    "flex items-baseline justify-between gap-3 px-4 py-2.5 outline-none",
                    index === active ? "bg-muted" : "hover:bg-muted/60",
                    index > 0 && "border-t border-border",
                  )}
                >
                  <span className="truncate text-sm font-semibold">
                    {deviceName(device)}
                  </span>
                  <span className="shrink-0 truncate text-sm text-muted-foreground">
                    {device.vendorName}{" "}
                    <span className="font-mono">({device.codename})</span>
                  </span>
                </Link>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </Form>
  );
}

export function CoverageToggle({
  allHref,
  romsHref,
  roms,
}: {
  allHref: string;
  romsHref: string;
  roms: boolean;
}) {
  const item = (active: boolean) =>
    cn(
      "inline-flex h-7 items-center rounded-full px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-border bg-card p-px">
      <Link
        to={allHref}
        prefetch="intent"
        aria-current={!roms ? "page" : undefined}
        className={item(!roms)}
      >
        All devices
      </Link>
      <Link
        to={romsHref}
        prefetch="intent"
        aria-current={roms ? "page" : undefined}
        className={item(roms)}
      >
        With ROMs
      </Link>
    </div>
  );
}

export function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-semibold text-muted-foreground">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function FilterToggle({
  href,
  active,
  label,
  hint,
  variant = "pill",
}: {
  href: string;
  active: boolean;
  label: string;
  /** What the filter means, shown on hover and to assistive tech. */
  hint?: string;
  /** "text" keeps inactive filters quiet where search is the main control. */
  variant?: "pill" | "text";
}) {
  return (
    <Link
      to={href}
      prefetch="intent"
      aria-current={active ? "page" : undefined}
      title={hint}
      className={cn(
        "inline-flex h-8 items-center rounded-full text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
        active
          ? "border border-accent bg-accent px-3 text-accent-foreground hover:bg-accent/90"
          : variant === "text"
            ? "px-1 text-muted-foreground hover:text-foreground"
            : "border border-border bg-card px-3 text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}

/** Two orders, rendered as links so the URL stays the source of truth. */
/** Page numbers with a gap on each side of the current page. */
function pageWindow(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);

  const numbers = [...new Set([1, pages, page - 1, page, page + 1])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);

  const out: (number | null)[] = [];
  for (const [index, number] of numbers.entries()) {
    if (index > 0 && number - numbers[index - 1] > 1) out.push(null);
    out.push(number);
  }
  return out;
}

export function DirectoryPager({
  page,
  pages,
  hrefForPage,
}: {
  page: number;
  pages: number;
  hrefForPage: (page: number) => string;
}) {
  if (pages <= 1) return null;

  const link =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2.5 text-sm font-semibold outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50";

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-center gap-1 border-t border-border pt-4"
    >
      {page > 1 ? (
        <Link to={hrefForPage(page - 1)} prefetch="intent" className={link}>
          Previous
        </Link>
      ) : (
        <span className="inline-flex h-8 items-center px-2.5 text-sm text-muted-foreground">
          Previous
        </span>
      )}
      {pageWindow(page, pages).map((number, index) =>
        number === null ? (
          <span
            key={`gap-${index}`}
            aria-hidden="true"
            className="px-1 text-sm text-muted-foreground"
          >
            …
          </span>
        ) : (
          <Link
            key={number}
            to={hrefForPage(number)}
            prefetch="intent"
            aria-label={`Page ${number}`}
            aria-current={number === page ? "page" : undefined}
            className={cn(
              link,
              number === page && "bg-accent text-accent-foreground",
            )}
          >
            {number}
          </Link>
        ),
      )}
      {page < pages ? (
        <Link to={hrefForPage(page + 1)} prefetch="intent" className={link}>
          Next
        </Link>
      ) : (
        <span className="inline-flex h-8 items-center px-2.5 text-sm text-muted-foreground">
          Next
        </span>
      )}
    </nav>
  );
}
