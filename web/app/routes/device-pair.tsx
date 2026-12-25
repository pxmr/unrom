import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { Link, redirect, useLoaderData } from "react-router";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { fetchDevice } from "@/lib/data";
import { formatDate, formatMonth } from "@/lib/dates";
import { brandedDeviceName } from "@/lib/devices";
import { isIndexablePair, pairPath } from "@/lib/pairs";
import {
  SITE_URL,
  errorMeta,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import type { RomSupport } from "@/lib/types";
import type { Route } from "./+types/device-pair";

async function load(params: { vendor: string; codename: string; rom: string }) {
  const device = await fetchDevice(params.vendor, params.codename);
  // An alias resolves to the canonical device; keep one pair address.
  if (device.vendor !== params.vendor || device.codename !== params.codename) {
    throw redirect(pairPath(device.vendor, device.codename, params.rom), 301);
  }
  const rom = device.roms.find((entry) => entry.id === params.rom);
  if (!rom) throw new Response("Not found", { status: 404 });
  return { device, rom };
}

export async function loader({ params }: Route.LoaderArgs) {
  return load(params);
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  return load(params);
}

function installLink(rom: RomSupport): { url: string; label: string } | null {
  if (rom.installUrl)
    return { url: rom.installUrl, label: "Official install guide" };
  if (rom.projectInstallUrl) {
    return { url: rom.projectInstallUrl, label: "Project install guide" };
  }
  return null;
}

function pairFacts(rom: RomSupport, deviceName: string): string {
  if (rom.lifecycle?.status === "unsupported") {
    return `${rom.name} lists ${deviceName} as ${rom.lifecycle.summary}. Source linked.`;
  }
  const facts: string[] = [];
  if (rom.lifecycle) facts.push(rom.lifecycle.summary);
  if (rom.build?.date) facts.push(`newest build ${formatDate(rom.build.date)}`);
  if (rom.build?.securityPatch) {
    facts.push(`security patch ${formatMonth(rom.build.securityPatch)}`);
  }
  if (rom.build?.androidVersion) {
    facts.push(`Android ${rom.build.androidVersion}`);
  }
  if (rom.relock?.status === "supported") {
    facts.push("documented bootloader relocking");
  }
  if (rom.verifiedBoot?.status === "supported") {
    facts.push("documented verified boot");
  }
  if (rom.hardened) {
    facts.push("documented security updates and exploit protections");
  }
  return facts.length > 0
    ? `${rom.name} publishes a build for ${deviceName}: ${facts.join(", ")}. Source linked.`
    : `${rom.name} reports a build for ${deviceName}. Only the source link is published for this pairing.`;
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta("Pair not found | unrom");
  const { device, rom } = loaderData;
  const name = brandedDeviceName(device);
  const pair = pairPath(device.vendor, device.codename, rom.id);
  const devicePath = `/devices/${device.vendor}/${device.codename}`;
  const indexable = isIndexablePair(rom);
  const description = pairFacts(rom, name);

  return [
    ...pageMeta({
      title: `${rom.name} on ${name} | unrom`,
      description,
      // A reference-only pairing is not its own canonical page.
      path: indexable ? pair : devicePath,
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(indexable ? [] : [{ name: "robots", content: "noindex" }]),
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: `${rom.name} on ${name}`,
        description,
        url: `${SITE_URL}${pair}`,
      },
    },
  ];
};

export default function DevicePairRoute() {
  const { device, rom } = useLoaderData<typeof loader>();
  const name = brandedDeviceName(device);
  const devicePath = `/devices/${device.vendor}/${device.codename}`;
  const install = installLink(rom);

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Devices", to: "/devices" },
          { label: device.vendorName, to: `/devices/${device.vendor}` },
          { label: device.name ?? device.codename, to: devicePath },
          { label: rom.name },
        ]}
      />

      <PageHeader
        title={`${rom.name} on ${name}`}
        badge={
          rom.status !== "active" ? (
            <StatusPill status={rom.status} />
          ) : undefined
        }
        description={
          rom.lifecycle?.status === "unsupported"
            ? `${rom.name} lists ${name} (${device.codename}) as ${rom.lifecycle.summary}.`
            : isIndexablePair(rom)
              ? `${rom.name} publishes a build for ${name} (${device.codename}).`
              : `${rom.name} is listed as supporting ${name} (${device.codename}), but no build date or support statement is published.`
        }
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Fact title="Newest build">
          {rom.build?.date ? (
            <div className="flex flex-col gap-1">
              <time dateTime={rom.build.date} title={rom.build.date}>
                {formatDate(rom.build.date)}
              </time>
              <span>
                {rom.build.securityPatch
                  ? `Security patch ${formatMonth(rom.build.securityPatch)}`
                  : "Security patch not published"}
              </span>
              {rom.build.androidVersion && (
                <span>Android {rom.build.androidVersion}</span>
              )}
            </div>
          ) : (
            <p>No build date published for this pairing.</p>
          )}
        </Fact>

        <Fact title="Project support">
          {rom.lifecycle ? (
            <div className="flex flex-col gap-2">
              <p className="font-medium text-foreground">
                {rom.lifecycle.status === "supported"
                  ? "Supported"
                  : rom.lifecycle.status === "unsupported"
                    ? "Not supported"
                    : "Unknown"}
              </p>
              <blockquote className="border-l-2 border-border pl-3">
                {rom.lifecycle.summary}
              </blockquote>
              <a
                href={rom.lifecycle.sourceUrl}
                target="_blank"
                rel="noopener"
                className="inline-flex w-fit items-center gap-1 underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Project statement
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            </div>
          ) : (
            <p>No project lifecycle statement covers this pairing.</p>
          )}
        </Fact>

        <Fact title="Bootloader relocking">
          {rom.relock ? (
            <div className="flex flex-col gap-2">
              <p className="font-medium text-foreground">
                {rom.relock.status === "supported"
                  ? "Supported"
                  : rom.relock.status === "unsupported"
                    ? "Not supported"
                    : "Unknown"}
              </p>
              <blockquote className="border-l-2 border-border pl-3">
                {rom.relock.summary}
              </blockquote>
              <a
                href={rom.relock.sourceUrl}
                target="_blank"
                rel="noopener"
                className="inline-flex w-fit items-center gap-1 underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Project statement
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
              {rom.relock.scope === "rom" && (
                <p className="text-xs">
                  The statement covers every device this project builds.
                </p>
              )}
            </div>
          ) : (
            <p>No project statement covers this pairing.</p>
          )}
        </Fact>

        <Fact title="Verified boot">
          {rom.verifiedBoot ? (
            <div className="flex flex-col gap-2">
              <p className="font-medium text-foreground">
                {rom.verifiedBoot.status === "supported"
                  ? "Supported"
                  : rom.verifiedBoot.status === "unsupported"
                    ? "Not supported"
                    : "Unknown"}
              </p>
              <blockquote className="border-l-2 border-border pl-3">
                {rom.verifiedBoot.summary}
              </blockquote>
              <a
                href={rom.verifiedBoot.sourceUrl}
                target="_blank"
                rel="noopener"
                className="inline-flex w-fit items-center gap-1 underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Project statement
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
              {rom.verifiedBoot.scope === "rom" && (
                <p className="text-xs">
                  The statement covers every device this project builds.
                </p>
              )}
            </div>
          ) : (
            <p>No project statement covers verified boot for this pairing.</p>
          )}
        </Fact>

        <Fact title="Hardening">
          {rom.hardening ? (
            <div className="flex flex-col gap-3">
              <div>
                <p>{rom.hardening.patches.summary}</p>
                <a
                  href={rom.hardening.patches.sourceUrl}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1 underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Security updates source
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              </div>
              <div>
                <p>{rom.hardening.mitigations.summary}</p>
                <a
                  href={rom.hardening.mitigations.sourceUrl}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1 underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Exploit protections source
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              </div>
              {!rom.hardened && (
                <p className="text-xs">
                  This pairing has no documented relocking, so it does not
                  qualify as hardened.
                </p>
              )}
            </div>
          ) : (
            <p>No hardening statement recorded for this project.</p>
          )}
        </Fact>

        <Fact title="Source">
          <div className="flex flex-col gap-2">
            {rom.referenceUrl ? (
              <a
                href={rom.referenceUrl}
                target="_blank"
                rel="noopener"
                className="inline-flex max-w-full items-center gap-1 underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="truncate">{rom.referenceUrl}</span>
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              <p>No source link recorded for this pairing.</p>
            )}
            {rom.inheritedFrom && (
              <p>
                Supported through the <code>{rom.inheritedFrom}</code> build
                target.
              </p>
            )}
            <p>Project status: {rom.status}.</p>
            {rom.buildKind !== "unknown" && (
              <p>
                {rom.buildKind === "official"
                  ? "Official build"
                  : "Unofficial build"}{" "}
                as the source lists it.
              </p>
            )}
            {install && (
              <a
                href={install.url}
                target="_blank"
                rel="noopener"
                className="inline-flex w-fit items-center gap-1 font-medium text-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {install.label}
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </Fact>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Link
          to={devicePath}
          prefetch="intent"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          All ROMs for {name}
        </Link>
        <Link
          to={`/roms/${rom.id}`}
          prefetch="intent"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          All devices for {rom.name}
        </Link>
      </div>
    </div>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
      <h2 className="font-heading text-base font-bold text-foreground">
        {title}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}
