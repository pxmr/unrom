import { Link, useLoaderData } from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FaqSection } from "@/components/FaqSection";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { datasetDate, recentDevices, romFacts } from "@/lib/content";
import { fetchAllOptions, fetchMeta, fetchRoms } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import {
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
  webPageLd,
} from "@/lib/seo";
import { formatNumber } from "@/lib/utils";
import type { Route } from "./+types/best-custom-roms-for-privacy";

const PATH = "/best-custom-roms-for-privacy";

async function load() {
  const [roms, options, meta] = await Promise.all([
    fetchRoms(),
    fetchAllOptions(),
    fetchMeta(),
  ]);
  const facts = romFacts(options);
  const rows = roms
    .filter((rom) => rom.status === "active")
    .map((rom) => {
      const fact = facts.get(rom.id);
      return {
        id: rom.id,
        name: rom.name,
        status: rom.status,
        deviceCount: rom.deviceCount,
        sourceUrl: rom.sourceUrl,
        hardenedCount: fact?.hardenedCount ?? 0,
        relockCount: fact?.relockCount ?? 0,
        verifiedBootCount: fact?.verifiedBootCount ?? 0,
        latestBuild: rom.build?.newest ?? fact?.latestBuild ?? null,
      };
    })
    .filter(
      (rom) =>
        rom.hardenedCount > 0 ||
        rom.relockCount > 0 ||
        rom.verifiedBootCount > 0,
    )
    .sort(
      (a, b) =>
        b.hardenedCount - a.hardenedCount ||
        b.relockCount - a.relockCount ||
        b.deviceCount - a.deviceCount ||
        a.name.localeCompare(b.name),
    );

  return {
    rows,
    recent: recentDevices(
      options.filter(
        (option) =>
          option.hardened ||
          option.relock?.status === "supported" ||
          option.verifiedBoot?.status === "supported",
      ),
    ),
    checked: datasetDate(meta.generatedAt),
  };
}

export async function loader() {
  return load();
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const title =
    "Best custom ROMs for privacy and security: documented facts | unrom";
  const description =
    "Active custom ROMs with documented hardening, bootloader relocking and verified boot statements, with device counts and project sources.";
  return [
    ...pageMeta({ title, description, path: PATH }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    {
      "script:ld+json": webPageLd({
        name: "Best custom ROMs for privacy and security",
        description,
        path: PATH,
      }),
    },
    {
      "script:ld+json": itemListLd(
        "Custom ROMs with documented security facts",
        loaderData.rows.map((rom) => ({
          name: rom.name,
          path: `/roms/${rom.id}`,
        })),
      ),
    },
  ];
};

export default function BestCustomRomsForPrivacyRoute() {
  const { rows, recent, checked } = useLoaderData<typeof loader>();

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Custom ROMs", to: "/roms" },
          { label: "Privacy and security" },
        ]}
      />

      <PageHeader
        title="Best custom ROMs for privacy and security"
        description="Active projects with documented hardening, relocking or verified-boot statements, ordered by those sourced facts."
      />

      <AnswerCard title="What this page can and cannot claim">
        <p>
          unrom does not rate privacy or security subjectively. It reports what
          projects document about hardening, bootloader relocking and verified
          boot, with sources. Privacy (de-Googling, apps, accounts) and security
          (patches, mitigations, verified boot) are different questions; check
          the project&apos;s own documentation.
        </p>
        <p>
          {rows.length === 0
            ? "No active ROM has a documented hardening, relocking or verified-boot fact in the current dataset."
            : `${formatNumber(rows.length)} active ${
                rows.length === 1 ? "project has" : "projects have"
              } at least one documented hardening, relocking or verified-boot statement.`}
        </p>
        {checked && (
          <p>
            <time dateTime={checked}>Data checked {formatDate(checked)}</time>.{" "}
            <Link to="/methodology" className="underline hover:text-foreground">
              Read the methodology
            </Link>
            .
          </p>
        )}
      </AnswerCard>

      <section aria-labelledby="privacy-table" className="flex flex-col gap-4">
        <h2
          id="privacy-table"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          ROMs with documented security facts
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Active custom ROMs with documented hardening, relocking or
              verified boot facts
            </caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  ROM
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Devices
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Hardened pairs
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Relock pairs
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Verified boot pairs
                </th>
                <th scope="col" className="px-4 py-3">
                  Newest build
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((rom) => (
                <tr
                  key={rom.id}
                  className="border-b border-border last:border-0"
                >
                  <th scope="row" className="px-4 py-3 font-semibold">
                    <Link
                      to={`/roms/${rom.id}`}
                      className="underline underline-offset-4 hover:no-underline"
                    >
                      {rom.name}
                    </Link>
                    {rom.sourceUrl && (
                      <>
                        {" "}
                        <a
                          href={rom.sourceUrl}
                          target="_blank"
                          rel="noopener"
                          className="text-xs font-normal text-muted-foreground underline underline-offset-4 hover:text-foreground"
                        >
                          Project source
                        </a>
                      </>
                    )}
                  </th>
                  <td className="px-4 py-3">
                    <StatusPill status={rom.status} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(rom.deviceCount)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(rom.hardenedCount)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(rom.relockCount)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(rom.verifiedBootCount)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {rom.latestBuild
                      ? formatDate(rom.latestBuild)
                      : "Not published"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Pair counts are recorded device–ROM options. Hardened means the
          project documents security updates and exploit mitigations on a
          relockable pair; relocking and verified boot are separate facts. A
          zero means no recorded option documents it, not that the feature is
          absent.
        </p>
      </section>

      <section
        aria-labelledby="privacy-explore"
        className="flex max-w-[72ch] flex-col gap-2 text-sm leading-relaxed text-muted-foreground"
      >
        <h2
          id="privacy-explore"
          className="font-heading text-2xl font-bold tracking-tight text-foreground"
        >
          Explore the documented facts
        </h2>
        <p>
          See every device in{" "}
          <Link
            to="/device-groups/hardened"
            className="underline hover:text-foreground"
          >
            devices with hardened ROMs
          </Link>{" "}
          and{" "}
          <Link
            to="/device-groups/relock-supported"
            className="underline hover:text-foreground"
          >
            devices with relock-capable bootloaders
          </Link>
          , or read{" "}
          <Link
            to="/custom-roms-with-relockable-bootloader"
            className="underline hover:text-foreground"
          >
            custom ROMs with relockable bootloaders
          </Link>
          . The{" "}
          <Link
            to="/rom-compatibility"
            className="underline hover:text-foreground"
          >
            compatibility checker
          </Link>{" "}
          has the per-pair source links.
        </p>
      </section>

      {recent.length > 0 && (
        <section
          aria-labelledby="privacy-recent-devices"
          className="flex flex-col gap-3"
        >
          <h2
            id="privacy-recent-devices"
            className="font-heading text-xl font-bold tracking-tight"
          >
            Devices with recent documented facts
          </h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {recent.map((device) => (
              <li key={`${device.vendor}/${device.codename}`}>
                <Link
                  to={`/devices/${device.vendor}/${device.codename}`}
                  className="underline underline-offset-4 hover:no-underline"
                >
                  {device.name}
                </Link>{" "}
                <span className="text-muted-foreground">
                  · {formatDate(device.date)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FaqSection
        id="privacy-faq"
        items={[
          {
            question: "Which custom ROM is best for privacy?",
            answer:
              "There is no single answer that fits every device. Check which projects publish a build for your exact model, then read the documented hardening, relocking and verified-boot facts and the project's own privacy documentation.",
          },
          {
            question:
              "What do hardened, relocked and verified boot mean on unrom?",
            answer: (
              <>
                Hardened is a documented project statement about security
                updates and exploit mitigations on a relockable pair. Relocking
                means the project documents locking the bootloader again after
                installation. Verified boot is the separate statement that
                firmware and OS images are checked before use. See{" "}
                <Link
                  to="/methodology"
                  className="underline hover:text-foreground"
                >
                  the methodology
                </Link>
                .
              </>
            ),
          },
          {
            question: "Does unrom test privacy or security?",
            answer:
              "No. unrom records what projects publish and links the source. It does not audit builds, test apps or guarantee security properties.",
          },
          {
            question: "Which devices support documented hardening?",
            answer: (
              <>
                Open{" "}
                <Link
                  to="/device-groups/hardened"
                  className="underline hover:text-foreground"
                >
                  the hardened device group
                </Link>{" "}
                for the current list with sources.
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
