import { Link, redirect, useLoaderData } from "react-router";
import DeviceDirectoryList from "@/components/DeviceDirectoryList";
import { DirectoryPager, DirectorySearch } from "@/components/directory";
import { DIRECTORY_PAGE_SIZE, fetchBrands, fetchDevicesPage } from "@/lib/data";
import {
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { formatNumber } from "@/lib/utils";
import type { Route } from "./+types/devices";

/** One title style for both states, so the page does not change size on a query. */
const TITLE =
  "font-heading text-4xl leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-[2.5rem]";

/** The only state this page keeps is the query and the page number. */
function pageHref(q: string, page: number): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/devices?${search}` : "/devices";
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { q, total, isIndexable, href } = loaderData;

  return [
    ...pageMeta({
      title: q
        ? `Devices matching “${q}” | unrom`
        : "Android devices and ROM support | unrom",
      description: q
        ? `${formatNumber(total)} devices match “${q}” in the unrom directory.`
        : `${formatNumber(total)} Android devices and the custom ROMs recorded for them. Search by name or codename.`,
      path: href,
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(isIndexable ? [] : [{ name: "robots", content: "noindex" }]),
    ...(q && loaderData.devices.length > 0
      ? [
          {
            "script:ld+json": itemListLd(
              q ? `Devices matching ${q}` : "Devices",
              loaderData.devices.map((device) => ({
                name: device.name ?? device.codename,
                path: `/devices/${device.vendor}/${device.codename}`,
              })),
            ),
          },
        ]
      : []),
  ];
};

async function load(request: URL) {
  const q = (request.searchParams.get("q") ?? "").trim();
  const page = Math.max(
    1,
    Math.trunc(Number(request.searchParams.get("page")) || 1),
  );

  // Letter pages used to be their own route.
  if (request.searchParams.has("letter")) {
    throw redirect("/devices", 301);
  }

  const rawVendor = (request.searchParams.get("vendor") ?? "").trim();
  if (rawVendor) {
    const brands = await fetchBrands();
    const brand = brands.find(
      (entry) => entry.vendor === rawVendor.toLowerCase(),
    );
    if (!brand) throw new Response("Not found", { status: 404 });
    throw redirect(
      `/devices/${brand.vendor}${q ? `?q=${encodeURIComponent(q)}` : ""}`,
      301,
    );
  }

  // The property filters and the ROM order belong to the device page, the
  // ranking and the device groups. A URL that used to narrow this list must
  // not silently show every device instead.
  if (
    ["roms", "relock", "updated", "hardened", "sort"].some((param) =>
      request.searchParams.has(param),
    )
  ) {
    throw redirect(pageHref(q, 1), 301);
  }

  // Nothing to page through until a query asks for a list.
  if (!q && page > 1) throw redirect("/devices", 301);

  const { devices, total } = await fetchDevicesPage({
    q: q || undefined,
    sort: "name",
    limit: q ? DIRECTORY_PAGE_SIZE : 1,
    offset: q ? (page - 1) * DIRECTORY_PAGE_SIZE : 0,
  });

  const pages = q ? Math.max(1, Math.ceil(total / DIRECTORY_PAGE_SIZE)) : 1;
  if (q && page > pages) throw new Response("Not found", { status: 404 });

  return {
    q,
    page,
    pages,
    total,
    devices,
    href: pageHref(q, page),
    isIndexable: page === 1 && !q,
  };
}

export async function loader({ request }: Route.LoaderArgs) {
  return load(new URL(request.url));
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  return load(new URL(request.url));
}

export default function DevicesRoute() {
  const { q, page, pages, total, devices } = useLoaderData<typeof loader>();

  // With no query the field is the page: centre the pair so the space reads as
  // deliberate rather than as a page that failed to load. Results return the
  // field to the top-left, where it shares its edge with the rows.
  if (!q) {
    return (
      <div className="flex flex-col items-center gap-6 sm:min-h-[60svh] sm:justify-center">
        <div className="flex flex-col items-center gap-2">
          <h1 className={`text-center ${TITLE}`}>Find your device</h1>
          <p className="text-center text-base text-muted-foreground">
            See which custom ROMs support your device
          </p>
        </div>
        <div className="w-full max-w-[680px]">
          <DirectorySearch action="/devices" q={q} prominent />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className={TITLE}>Find your device</h1>

      <div className="flex flex-col gap-4">
        <DirectorySearch action="/devices" q={q} prominent />
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-heading text-xl leading-tight font-extrabold tracking-[-0.025em]">
            Results for “{q}”
          </h2>
          {total > 0 ? (
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatNumber(total)} {total === 1 ? "device" : "devices"}
            </p>
          ) : null}
        </div>
      </div>

      {devices.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <p className="font-heading text-lg font-bold">No devices match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Nothing in the directory matches “{q}”. Try a codename such as{" "}
            <Link
              to="/devices?q=shiba"
              className="font-medium text-foreground hover:underline"
            >
              shiba
            </Link>
            .
          </p>
        </div>
      ) : (
        <>
          <DeviceDirectoryList devices={devices} />
          <DirectoryPager
            page={page}
            pages={pages}
            hrefForPage={(target) => pageHref(q, target)}
          />
        </>
      )}
    </div>
  );
}
