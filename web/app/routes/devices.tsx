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
        : "Find custom ROMs for your device by name or codename | unrom",
      description: q
        ? `${formatNumber(total)} devices match “${q}” in the unrom directory.`
        : `Search ${formatNumber(total)} Android devices and see which custom ROMs have a recorded build for each, with sources.`,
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
      <div className="flex flex-col gap-10">
        <div className="flex flex-col items-center gap-6 sm:min-h-[60svh] sm:justify-center">
          <div className="flex flex-col items-center gap-2">
            <h1 className={`text-center ${TITLE}`}>
              Find custom ROMs for your device
            </h1>
            <p className="text-center text-base text-muted-foreground">
              See which custom ROMs support your device
            </p>
          </div>
          <div className="w-full max-w-[680px]">
            <DirectorySearch action="/devices" q={q} prominent />
          </div>
        </div>

        <section
          aria-labelledby="find-device-help"
          className="flex flex-col gap-5"
        >
          <div className="flex max-w-[72ch] flex-col gap-2">
            <h2
              id="find-device-help"
              className="font-heading text-2xl font-bold tracking-tight"
            >
              How to find your device
            </h2>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li>Search by the model name on the box or by its codename.</li>
              <li>
                Results show which custom ROMs have a recorded build for the
                device, with source links.
              </li>
              <li>
                Check the bootloader unlock and relocking facts on the device
                page before choosing a ROM.
              </li>
              <li>
                Use the compatibility checker for a cross-device view by ROM or
                support fact.
              </li>
            </ul>
          </div>

          <nav aria-label="More ways to browse">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  to: "/rom-compatibility",
                  title: "Custom ROM compatibility checker",
                  description:
                    "Search device–ROM options by model, codename or documented support fact.",
                },
                {
                  to: "/choose-device",
                  title: "Best devices for custom ROM support",
                  description:
                    "Devices ranked by documented hardening, relocking and recent builds.",
                },
                {
                  to: "/brands",
                  title: "Browse by brand",
                  description: "Start from a vendor and its device list.",
                },
                {
                  to: "/roms",
                  title: "Browse custom ROMs",
                  description:
                    "Every project in the catalogue and its devices.",
                },
                {
                  to: "/device-groups",
                  title: "Device groups",
                  description:
                    "Hardened, relock-capable, recently updated and ROM-covered devices.",
                },
                {
                  to: "/data",
                  title: "Open data & API",
                  description: "JSON, SQLite and the API behind these results.",
                },
              ].map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    prefetch="intent"
                    className="flex h-full flex-col gap-1 rounded-2xl border border-border bg-card p-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="font-semibold text-foreground">
                      {item.title}
                    </span>
                    <span className="text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className={TITLE}>Find custom ROMs for your device</h1>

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
        <p className="text-sm text-muted-foreground">
          Need another view?{" "}
          <Link
            to="/rom-compatibility"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            Check compatibility across devices
          </Link>{" "}
          ·{" "}
          <Link
            to="/choose-device"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            Best-supported devices
          </Link>
        </p>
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
