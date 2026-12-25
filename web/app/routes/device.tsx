import { Link, redirect, useLoaderData } from "react-router";
import { ExternalLink } from "lucide-react";
import { BootloaderPolicyCard } from "@/components/BootloaderPolicyCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import DeviceRomsTable from "@/components/DeviceRomsTable";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { fetchBootloaderPolicy, fetchDevice } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { brandedDeviceName } from "@/lib/devices";
import {
  SITE_URL,
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  summarizeNames,
  updatedAtFromMatches,
} from "@/lib/seo";
import type { DeviceDetail } from "@/lib/types";
import { keepLoaderDataOnSearchChange } from "@/lib/revalidate";
import type { Route } from "./+types/device";

// An alternate codename (alias) resolves to the canonical device; redirect so
// the URL and every generated link agree on one canonical address.
async function loadDevice(params: { vendor: string; codename: string }) {
  const [device, bootloaderPolicy] = await Promise.all([
    fetchDevice(params.vendor, params.codename),
    fetchBootloaderPolicy(params.vendor),
  ]);
  if (device.vendor !== params.vendor || device.codename !== params.codename) {
    throw redirect(`/devices/${device.vendor}/${device.codename}`, 301);
  }
  // The table's "recent" filter compares against this date. Computing it in
  // the loader keeps the render pure and stable across hydration.
  const recentCutoff = new Date(Date.now() - 90 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return { device, bootloaderPolicy, recentCutoff };
}

export async function loader({ params }: Route.LoaderArgs) {
  return loadDevice(params);
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  return loadDevice(params);
}

// The table's sort and column state live in the query string; the device
// payload does not depend on it.
export const shouldRevalidate = keepLoaderDataOnSearchChange;

/** Rows a project still lists as supported, excluding legacy/unsupported pairs. */
function currentRoms(roms: DeviceDetail["roms"]): DeviceDetail["roms"] {
  return roms.filter((rom) => rom.lifecycle?.status !== "unsupported");
}

/** Every current ROM belongs to a project that stopped shipping builds. */
function allRomsDiscontinued(roms: DeviceDetail["roms"]): boolean {
  return roms.length > 0 && roms.every((rom) => rom.status === "discontinued");
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  const device = loaderData?.device;
  if (error || !device) return errorMeta("Device not found | unrom");

  const updatedAt = updatedAtFromMatches(matches);
  const name = brandedDeviceName(device);
  const current = currentRoms(device.roms);
  const discontinued = allRomsDiscontinued(current);
  const count = current.length;
  const description =
    device.roms.length === 0
      ? `The ${name} (${device.codename}). unrom tracks this device but holds no custom ROM build data for it yet.`
      : count === 0
        ? `The ${name} (${device.codename}) is listed only as legacy or unsupported by the recorded ROM projects.`
        : discontinued
          ? `Every custom ROM listed for the ${name} (${device.codename}) is marked discontinued upstream.`
          : `The ${name} (${device.codename}) is supported by ${count} custom ${
              count === 1 ? "ROM" : "ROMs"
            }, including ${summarizeNames(
              current.map((rom) => rom.name),
              3,
            )}.`;

  return [
    ...pageMeta({
      title:
        device.roms.length === 0
          ? `${name} (${device.codename}) | unrom`
          : `${name} (${device.codename}) custom ROMs | unrom`,
      description,
      path: `/devices/${device.vendor}/${device.codename}`,
    }),
    ...modifiedMeta(updatedAt),
    ...(device.roms.length === 0
      ? [{ name: "robots", content: "noindex" }]
      : []),
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "Product",
        name,
        description,
        model: device.codename,
        url: `${SITE_URL}/devices/${device.vendor}/${device.codename}`,
        brand: { "@type": "Brand", name: device.vendorName },
        ...(updatedAt ? { dateModified: updatedAt } : {}),
      },
    },
    ...(device.roms.length > 0
      ? [
          {
            "script:ld+json": itemListLd(
              `${name} supported ROMs`,
              device.roms.map((rom) => ({
                name: rom.name,
                path: `/roms/${rom.id}`,
              })),
            ),
          },
        ]
      : []),
  ];
};

export default function DeviceRoute() {
  const { device, bootloaderPolicy, recentCutoff } =
    useLoaderData<typeof loader>();
  const current = currentRoms(device.roms);
  const discontinued = allRomsDiscontinued(current);
  const count = current.length;
  const description =
    device.roms.length === 0
      ? "No custom ROM data yet."
      : count === 0
        ? "Listed only as legacy or unsupported by the recorded ROM projects."
        : discontinued
          ? count === 1
            ? "The only custom ROM listed is marked discontinued upstream."
            : `Supported by ${count} custom ROMs, all marked discontinued upstream.`
          : `Supported by ${count} custom ${count === 1 ? "ROM" : "ROMs"}.`;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Breadcrumbs
          items={[
            { label: "Home", to: "/" },
            { label: "Devices", to: "/devices" },
            { label: device.vendorName, to: `/devices/${device.vendor}` },
            { label: device.name ?? device.codename },
          ]}
        />

        <PageHeader
          title={device.name ?? device.codename}
          badge={
            <Badge
              variant="outline"
              className="border-0 bg-accent font-mono text-xs text-accent-foreground"
            >
              {device.codename}
            </Badge>
          }
          description={description}
        />
      </div>

      <BootloaderPolicyCard
        policy={bootloaderPolicy}
        deviceUnlock={device.bootloaderUnlock}
        relock={device.roms.flatMap((rom) =>
          rom.relock?.status === "supported"
            ? [
                {
                  id: rom.id,
                  name: rom.name,
                  sourceUrl: rom.relock.sourceUrl,
                },
              ]
            : [],
        )}
      />

      {device.vendorSupport && (
        <VendorSupportCard support={device.vendorSupport} />
      )}

      <div className="flex flex-col gap-4">
        <SupportSummary roms={device.roms} />
        <DeviceRomsTable
          roms={device.roms}
          vendor={device.vendor}
          codename={device.codename}
          recentCutoff={recentCutoff}
        />
      </div>

      <DeviceIdentity device={device} />
    </div>
  );
}

/**
 * The vendor's own support end date. Stated only where a vendor page does:
 * the aggregator's date is not published when it cites Wikipedia or no page at
 * all, so a device with no line is untracked, not unsupported.
 */
function VendorSupportCard({
  support,
}: {
  support: NonNullable<DeviceDetail["vendorSupport"]>;
}) {
  return (
    <section
      aria-labelledby="vendor-support"
      className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground"
    >
      <h2
        id="vendor-support"
        className="font-heading text-base font-bold text-foreground"
      >
        Vendor support
      </h2>
      <p className="mt-2">
        The vendor states security support through{" "}
        <time dateTime={support.endsAt} className="font-medium text-foreground">
          {formatDate(support.endsAt)}
        </time>
        .
      </p>
      <p className="mt-2 text-xs">
        <a
          href={support.sourceUrl}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Vendor source
          <ExternalLink className="size-3" aria-hidden="true" />
        </a>
        {" · "}checked {formatDate(support.checkedAt)}. Region, carrier and
        model variant can change the result.
      </p>
    </section>
  );
}

/** The support facts at a glance, before the full option table. */
function SupportSummary({ roms }: { roms: DeviceDetail["roms"] }) {
  if (roms.length === 0) return null;
  const hardened = roms.filter((rom) => rom.hardened).length;
  const relock = roms.filter(
    (rom) => rom.relock?.status === "supported",
  ).length;
  const verifiedBoot = roms.filter(
    (rom) => rom.verifiedBoot?.status === "supported",
  ).length;
  const legacy = roms.filter(
    (rom) => rom.lifecycle?.status === "unsupported",
  ).length;
  return (
    <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-muted-foreground">
      <span>
        <strong className="font-semibold text-foreground tabular-nums">
          {hardened}
        </strong>{" "}
        hardened
      </span>
      <span aria-hidden="true">·</span>
      <span>
        <strong className="font-semibold text-foreground tabular-nums">
          {relock}
        </strong>{" "}
        can relock
      </span>
      <span aria-hidden="true">·</span>
      <span>
        <strong className="font-semibold text-foreground tabular-nums">
          {verifiedBoot}
        </strong>{" "}
        verified boot
      </span>
      {legacy > 0 && (
        <>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-foreground tabular-nums">
              {legacy}
            </strong>{" "}
            legacy
          </span>
        </>
      )}
    </p>
  );
}

const CONFIDENCE_LABELS = {
  verified: "Verified",
  inferred: "Inferred",
  manual: "Manual",
  unverified: "Unverified",
} as const;

/** Curated identity and provenance, folded in from the old registry page. */
function DeviceIdentity({ device }: { device: DeviceDetail }) {
  return (
    <section
      aria-labelledby="device-identity"
      className="rounded-2xl border border-border bg-card p-5"
    >
      <h2
        id="device-identity"
        className="mb-3 font-heading text-base font-bold"
      >
        Identity
      </h2>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
        {device.names.length > 1 && (
          <>
            <dt className="text-muted-foreground">Model names</dt>
            <dd>{device.names.join(" / ")}</dd>
          </>
        )}
        {device.aliases.length > 0 && (
          <>
            <dt className="text-muted-foreground">Also known as</dt>
            <dd className="font-mono text-xs">{device.aliases.join(", ")}</dd>
          </>
        )}
        {device.group.length > 1 && (
          <>
            <dt className="text-muted-foreground">Build covers</dt>
            <dd className="font-mono text-xs">{device.group.join(", ")}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Curation</dt>
        <dd className="flex flex-wrap items-center gap-2">
          {device.confidence ? (
            <>
              <Badge variant="outline">
                {CONFIDENCE_LABELS[device.confidence]}
              </Badge>
              {device.sources.length > 0 && (
                <span className="text-muted-foreground">
                  Sources:{" "}
                  {device.sources.map((id, index) => (
                    <span key={id}>
                      {index > 0 && ", "}
                      <Link
                        to={`/roms/${id}`}
                        prefetch="intent"
                        className="font-mono text-xs hover:text-foreground hover:underline"
                      >
                        {device.roms.find((rom) => rom.id === id)?.name ?? id}
                      </Link>
                    </span>
                  ))}
                </span>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">
              Not in the name registry yet
            </span>
          )}
        </dd>
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        <Link
          to="/methodology"
          className="underline underline-offset-4 hover:text-foreground"
        >
          How names and source links are checked
        </Link>
      </p>
    </section>
  );
}
