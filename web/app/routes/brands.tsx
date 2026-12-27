import { useMemo, useState } from "react";
import { Link, useLoaderData } from "react-router";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { brandRanking, type Brand } from "@/lib/brands";
import { fetchBrands } from "@/lib/data";
import {
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { formatNumber } from "@/lib/utils";
import type { Route } from "./+types/brands";

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error) return errorMeta();
  const brands = brandRanking(loaderData?.brands ?? []);
  const devices = brands.reduce((sum, brand) => sum + brand.deviceCount, 0);
  const withRoms = brands.reduce((sum, brand) => sum + brand.withRoms, 0);

  return [
    ...pageMeta({
      title: "Android brands and ROM coverage | unrom",
      description: `Browse ${brands.length} Android brands and the ${formatNumber(devices)} devices they make, ${formatNumber(withRoms)} with custom ROM compatibility data.`,
      path: "/brands",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    {
      "script:ld+json": itemListLd(
        "Brands",
        brands.map((brand) => ({
          name: brand.vendorName,
          path: `/devices/${brand.vendor}`,
        })),
      ),
    },
  ];
};

export async function loader() {
  return { brands: await fetchBrands() };
}

export async function clientLoader() {
  return { brands: await fetchBrands() };
}

function BrandRow({ brand }: { brand: Brand }) {
  return (
    <Link
      to={`/devices/${brand.vendor}`}
      prefetch="intent"
      className="index-row"
    >
      <span className="min-w-0 flex-1 truncate font-semibold">
        {brand.vendorName}
      </span>
      <span className="w-24 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        {formatNumber(brand.withRoms)} with{" "}
        {brand.withRoms === 1 ? "ROM" : "ROMs"}
      </span>
      <span className="w-24 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        {formatNumber(brand.deviceCount)}{" "}
        {brand.deviceCount === 1 ? "device" : "devices"}
      </span>
    </Link>
  );
}

export default function BrandsRoute() {
  const { brands: rawBrands } = useLoaderData<typeof loader>();
  const [query, setQuery] = useState("");

  const brands = useMemo(() => brandRanking(rawBrands), [rawBrands]);
  const needle = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      needle
        ? brands.filter((brand) =>
            brand.vendorName.toLowerCase().includes(needle),
          )
        : brands,
    [brands, needle],
  );
  const devices = brands.reduce((sum, brand) => sum + brand.deviceCount, 0);
  const withRoms = brands.reduce((sum, brand) => sum + brand.withRoms, 0);

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Brands" }]} />

      <PageHeader
        title="Brands"
        description={`${brands.length} brands and ${formatNumber(devices)} devices, ${formatNumber(withRoms)} with custom ROM data. Ranked by ROM coverage.`}
      />

      <section
        aria-labelledby="brands-coverage"
        className="flex max-w-[72ch] flex-col gap-2 text-sm leading-relaxed text-muted-foreground"
      >
        <h2
          id="brands-coverage"
          className="font-heading text-xl font-bold tracking-tight text-foreground"
        >
          Brands with custom ROM coverage
        </h2>
        <p>
          {brands.length} brands and {formatNumber(devices)} devices are
          tracked, {formatNumber(withRoms)} of them with custom ROM
          compatibility data. Brands are listed by how many devices have ROM
          data, not by volume of phones. Start from{" "}
          <Link to="/devices" className="underline hover:text-foreground">
            all devices
          </Link>{" "}
          or use the{" "}
          <Link
            to="/rom-compatibility"
            className="underline hover:text-foreground"
          >
            compatibility checker
          </Link>{" "}
          to search by model or codename.
        </p>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          id="brands-search"
          value={query}
          onValueChange={setQuery}
          placeholder="Filter brands…"
          ariaLabel="Filter brands"
          className="max-w-md"
        />
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-muted-foreground tabular-nums"
        >
          {filtered.length} of {brands.length} brands
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No brands match “{query.trim()}”.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div
            aria-hidden="true"
            className="flex items-center gap-3 px-4 text-xs font-medium text-muted-foreground"
          >
            <span className="flex-1">Brand</span>
            <span className="w-24 text-right">With ROM data</span>
            <span className="w-24 text-right">Devices</span>
          </div>
          <ul className="index-frame">
            {filtered.map((brand) => (
              <li key={brand.vendor}>
                <BrandRow brand={brand} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
