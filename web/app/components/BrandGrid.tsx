import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { VendorGlyph } from "@/components/VendorGlyph";
import { VENDOR_MARKS } from "@/lib/vendor-marks";
import { formatNumber } from "@/lib/utils";
import type { BrandSummary } from "@/lib/types";

/**
 * The brand cards shared by the home page and the device directory, so the two
 * entries into a brand keep the same shape, order and type.
 */
export default function BrandGrid({
  brands,
  allBrands,
}: {
  brands: BrandSummary[];
  allBrands: number;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {brands.map((brand) => (
        <li key={brand.vendor}>
          <Link
            to={`/devices/${brand.vendor}`}
            prefetch="intent"
            data-vendor={brand.vendor}
            className="brand-card group h-full"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="brand-mark flex size-8 shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold"
              >
                {VENDOR_MARKS[brand.vendor] ? (
                  <VendorGlyph vendor={brand.vendor} />
                ) : (
                  brand.vendorName.charAt(0)
                )}
              </span>
              <span className="truncate text-[14.5px] font-[650]">
                {brand.vendorName}
              </span>
            </span>
          </Link>
        </li>
      ))}
      <li>
        <Link
          to="/brands"
          prefetch="intent"
          className="group flex h-full min-h-[64px] flex-col justify-center gap-3 rounded-2xl border border-border bg-card p-3 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-4"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground"
            >
              <ArrowRight className="size-4" />
            </span>
            <span className="text-balance text-[14.5px] leading-tight font-[650]">
              All {formatNumber(allBrands)} brands
            </span>
          </span>
        </Link>
      </li>
    </ul>
  );
}
