import { SearchIcon } from "lucide-react";
import { Link } from "react-router";

/**
 * The hero's way into the one search surface. It looks like a field but is a
 * link to the device directory, whose field is the search: with or without
 * scripts it lands on the same page, so there is only one search to learn.
 */
export default function DeviceSearch() {
  return (
    <Link
      to="/devices"
      prefetch="intent"
      aria-label="Search devices"
      className="flex h-[54px] w-full items-center gap-2.5 rounded-full border border-[color-mix(in_srgb,var(--panel-foreground)_8%,transparent)] bg-card pr-2 pl-[18px] text-base text-muted-foreground outline-none transition-colors hover:border-[color-mix(in_srgb,var(--panel-foreground)_22%,transparent)] hover:text-panel-foreground focus-visible:border-[color-mix(in_srgb,var(--panel-foreground)_55%,transparent)] focus-visible:ring-3 focus-visible:ring-panel-foreground/40"
    >
      <SearchIcon
        className="size-[18px] shrink-0 opacity-60"
        aria-hidden="true"
      />
      <span className="truncate">Search devices</span>
      {/* The whole field is the target; on phones the pill would squeeze the
          label, so it is desktop-only. */}
      <span className="ml-auto hidden h-[38px] shrink-0 items-center rounded-full bg-brand px-4 text-[14px] font-[650] text-brand-foreground sm:inline-flex">
        Search
      </span>
    </Link>
  );
}
