import { Link, useLoaderData } from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FaqSection } from "@/components/FaqSection";
import { PageHeader } from "@/components/PageHeader";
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
import type { Route } from "./+types/best-custom-roms-for-old-phones";

const PATH = "/best-custom-roms-for-old-phones";

async function load() {
  const [roms, options, meta] = await Promise.all([
    fetchRoms(),
    fetchAllOptions(),
    fetchMeta(),
  ]);
  const facts = romFacts(options);
  const active = roms
    .filter((rom) => rom.status === "active" && rom.deviceCount > 0)
    .map((rom) => ({
      id: rom.id,
      name: rom.name,
      deviceCount: rom.deviceCount,
      newest: rom.build?.newest ?? facts.get(rom.id)?.latestBuild ?? null,
      sourceUrl: rom.sourceUrl,
    }))
    .sort(
      (a, b) => b.deviceCount - a.deviceCount || a.name.localeCompare(b.name),
    )
    .slice(0, 10);
  return {
    active,
    recent: recentDevices(options),
    checked: datasetDate(meta.generatedAt),
  };
}

export async function loader() {
  return load();
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const title = "Best custom ROMs for old phones: how to check support | unrom";
  const description =
    "How to check whether an older Android phone still gets custom ROM builds: search by model or codename, read the build date and confirm the project source.";
  return [
    ...pageMeta({ title, description, path: PATH }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    {
      "script:ld+json": webPageLd({
        name: "Custom ROMs for old phones",
        description,
        path: PATH,
      }),
    },
    {
      "script:ld+json": itemListLd(
        "Active custom ROMs with the broadest device coverage",
        loaderData.active.map((rom) => ({
          name: rom.name,
          path: `/roms/${rom.id}`,
        })),
      ),
    },
  ];
};

export default function OldPhonesRoute() {
  const { active, recent, checked } = useLoaderData<typeof loader>();

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Custom ROMs", to: "/roms" },
          { label: "Old phones" },
        ]}
      />

      <PageHeader
        title="Custom ROMs for old phones"
        description="How to check whether an older model still gets builds, with active projects ordered by recorded device coverage."
      />

      <AnswerCard title="Old phones are not a single list">
        <p>
          unrom does not store device release dates, so it cannot label a model
          as old. What it records is which devices projects still build for.
          Search your exact model or codename, then check project status, the
          newest build date, the Android version and the project&apos;s install
          guide.
        </p>
        <p>
          An older phone can still have current builds when a project keeps it
          in its roster. Absence of a date is not a verdict either: many sources
          publish no build metadata.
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
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link
            to="/device-groups/recently-updated"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            Recently updated devices
          </Link>
          <Link
            to="/device-groups/hardened"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            Devices with hardened ROMs
          </Link>
          <Link
            to="/rom-compatibility"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            Compatibility checker
          </Link>
          <Link
            to="/devices"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            Search all devices
          </Link>
        </p>
      </AnswerCard>

      <section aria-labelledby="old-phone-roms" className="flex flex-col gap-4">
        <h2
          id="old-phone-roms"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          Active ROMs with the broadest device coverage
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Active custom ROM projects ordered by recorded device count
            </caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  ROM
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Devices
                </th>
                <th scope="col" className="px-4 py-3">
                  Newest build
                </th>
                <th scope="col" className="px-4 py-3">
                  Source
                </th>
              </tr>
            </thead>
            <tbody>
              {active.map((rom) => (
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
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(rom.deviceCount)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {rom.newest ? formatDate(rom.newest) : "Not published"}
                  </td>
                  <td className="px-4 py-3">
                    {rom.sourceUrl ? (
                      <a
                        href={rom.sourceUrl}
                        target="_blank"
                        rel="noopener"
                        className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      >
                        Official source
                      </a>
                    ) : (
                      <span className="text-muted-foreground">
                        Not recorded
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Broad coverage is a starting point, not a guarantee for your model.
          Open the ROM page and the device page for the exact codename and
          source.
        </p>
      </section>

      {recent.length > 0 && (
        <section
          aria-labelledby="old-phones-recent"
          className="flex flex-col gap-3"
        >
          <h2
            id="old-phones-recent"
            className="font-heading text-2xl font-bold tracking-tight"
          >
            Devices with recent recorded builds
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
        id="old-phones-faq"
        items={[
          {
            question: "What is the best custom ROM for an old phone?",
            answer:
              "Check which active projects still publish a build for your exact model, then compare their documented status and build dates. unrom does not rank performance or claim a ROM is lightweight.",
          },
          {
            question: "Can older phones still get current builds?",
            answer: (
              <>
                Sometimes. A project may keep an older device in its roster.{" "}
                <Link
                  to="/device-groups/recently-updated"
                  className="underline hover:text-foreground"
                >
                  Devices with a build in the last 90 days
                </Link>{" "}
                lists the current examples with sources.
              </>
            ),
          },
          {
            question: "How do I check my exact model?",
            answer: (
              <>
                Search by model name or codename in{" "}
                <Link
                  to="/rom-compatibility"
                  className="underline hover:text-foreground"
                >
                  the compatibility checker
                </Link>{" "}
                or{" "}
                <Link to="/devices" className="underline hover:text-foreground">
                  the device directory
                </Link>
                . Variants can share a codename or differ by region.
              </>
            ),
          },
          {
            question: "Do I need the latest Android version?",
            answer:
              "Not necessarily. A project may ship an older Android base with newer security patches, or the source may not report a version. Read the ROM page and the project's own notes before deciding.",
          },
        ]}
      />
    </div>
  );
}
