import { Link, useLoaderData } from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import DeviceDirectoryList from "@/components/DeviceDirectoryList";
import { DirectoryChips } from "@/components/DirectoryChips";
import { PageHeader } from "@/components/PageHeader";
import { DirectoryPager, DirectorySearch } from "@/components/directory";
import { fetchDevicesPage } from "@/lib/data";
import { GROUP_PAGE_SIZE, deviceGroup, groupHref } from "@/lib/device-groups";
import {
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { formatNumber } from "@/lib/utils";
import type { Route } from "./+types/device-group";

async function load(groupId: string, request: URL) {
  const group = deviceGroup(groupId);
  if (!group) throw new Response("Not found", { status: 404 });

  const q = (request.searchParams.get("q") ?? "").trim();
  const page = Math.max(
    1,
    Math.trunc(Number(request.searchParams.get("page")) || 1),
  );

  const { devices, total } = await fetchDevicesPage({
    ...group.filters,
    q: q || undefined,
    sort: "roms",
    limit: GROUP_PAGE_SIZE,
    offset: (page - 1) * GROUP_PAGE_SIZE,
  });

  const pages = Math.max(1, Math.ceil(total / GROUP_PAGE_SIZE));
  if (page > pages) throw new Response("Not found", { status: 404 });

  return {
    group,
    q,
    page,
    pages,
    total,
    devices,
    href: groupHref(group, { q: q || undefined, page }),
    isIndexable: page === 1 && !q && total > 0,
  };
}

export async function loader({ params, request }: Route.LoaderArgs) {
  return load(params.group, new URL(request.url));
}

export async function clientLoader({
  params,
  request,
}: Route.ClientLoaderArgs) {
  return load(params.group, new URL(request.url));
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { group, q, total, devices, isIndexable } = loaderData;

  return [
    ...pageMeta({
      title: q ? `${group.heading} matching “${q}” | unrom` : group.title,
      description: q
        ? `${formatNumber(total)} devices match “${q}” in the ${group.name} group of the unrom directory.`
        : group.description,
      // Search and page 2+ views are not canonical; the group page is.
      path: group.path,
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(isIndexable ? [] : [{ name: "robots", content: "noindex" }]),
    ...(devices.length > 0
      ? [
          {
            "script:ld+json": itemListLd(
              group.heading,
              devices.map((device) => ({
                name: device.name ?? device.codename,
                path: `/devices/${device.vendor}/${device.codename}`,
              })),
            ),
          },
        ]
      : []),
  ];
};

export default function DeviceGroupRoute() {
  const { group, q, page, pages, total, devices } =
    useLoaderData<typeof loader>();

  const allDevicesHref = q
    ? `/devices?${new URLSearchParams({ q }).toString()}`
    : "/devices";

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Device groups", to: "/device-groups" },
          { label: group.name },
        ]}
      />

      <PageHeader title={group.heading} description={group.description} />

      <AnswerCard title={`What the ${group.name} group means`}>
        <p>
          {group.summary} Group membership is a documented property of a
          device–ROM pair, not a rating of the device or project. Read{" "}
          <Link to="/methodology" className="underline hover:text-foreground">
            the methodology
          </Link>{" "}
          for how facts are sourced, and use the{" "}
          <Link
            to="/rom-compatibility"
            className="underline hover:text-foreground"
          >
            compatibility checker
          </Link>{" "}
          to search every option.
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {group.id === "hardened" && (
            <>
              <li>
                <Link
                  to="/best-custom-roms-for-privacy"
                  className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
                >
                  ROMs with documented hardening
                </Link>
              </li>
              <li>
                <Link
                  to="/choose-device"
                  className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
                >
                  Best-supported devices
                </Link>
              </li>
            </>
          )}
          {group.id === "relock-supported" && (
            <li>
              <Link
                to="/custom-roms-with-relockable-bootloader"
                className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
              >
                Custom ROMs with relockable bootloaders
              </Link>
            </li>
          )}
          {(group.id === "recently-updated" || group.id === "with-roms") && (
            <>
              <li>
                <Link
                  to="/best-custom-roms"
                  className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
                >
                  Best custom ROMs by coverage
                </Link>
              </li>
              <li>
                <Link
                  to="/best-custom-roms-for-old-phones"
                  className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
                >
                  Custom ROMs for old phones
                </Link>
              </li>
            </>
          )}
        </ul>
      </AnswerCard>

      <div className="flex flex-col gap-4">
        <DirectorySearch action={group.path} q={q} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <DirectoryChips
            chips={[{ label: group.name, href: allDevicesHref }]}
          />

          <p
            role="status"
            aria-live="polite"
            className="text-sm text-muted-foreground tabular-nums"
          >
            {formatNumber(total)} {total === 1 ? "device" : "devices"}
            {page > 1 && ` · page ${page} of ${pages}`}
          </p>
        </div>
      </div>

      {devices.length === 0 ? (
        <div className="index-frame px-6 py-16 text-center">
          <p className="font-heading text-lg font-bold">No devices match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {q
              ? `Nothing in this group matches “${q}”.`
              : "This group is empty."}{" "}
            <Link
              to={group.path}
              className="font-medium text-foreground hover:underline"
            >
              Clear the search
            </Link>
            .
          </p>
        </div>
      ) : (
        <DeviceDirectoryList devices={devices} />
      )}

      <DirectoryPager
        page={page}
        pages={pages}
        hrefForPage={(target) =>
          groupHref(group, { q: q || undefined, page: target })
        }
      />
    </div>
  );
}
