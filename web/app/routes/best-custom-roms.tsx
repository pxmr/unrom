import { Link, useLoaderData } from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FaqSection } from "@/components/FaqSection";
import { PageHeader } from "@/components/PageHeader";
import {
  datasetDate,
  latestBuildDate,
  recentDevices,
  romFacts,
} from "@/lib/content";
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
import type { Route } from "./+types/best-custom-roms";

const PATH = "/best-custom-roms";

async function load() {
  const [roms, options, meta] = await Promise.all([
    fetchRoms(),
    fetchAllOptions(),
    fetchMeta(),
  ]);
  const facts = romFacts(options);
  const counts = {
    total: roms.length,
    covered: roms.filter((rom) => rom.deviceCount > 0).length,
    active: roms.filter((rom) => rom.status === "active").length,
    discontinued: roms.filter((rom) => rom.status === "discontinued").length,
    unknown: roms.filter((rom) => rom.status === "unknown").length,
  };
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
  const discontinuedNames = roms
    .filter((rom) => rom.status === "discontinued")
    .map((rom) => rom.name);

  return {
    counts,
    active,
    discontinuedNames: discontinuedNames.slice(0, 8),
    discontinuedTotal: discontinuedNames.length,
    latestBuild: latestBuildDate(options),
    recent: recentDevices(options),
    checked: datasetDate(meta.generatedAt),
  };
}

export async function loader() {
  return load();
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { counts, active } = loaderData;
  const title =
    "Best custom ROMs in 2026: active projects and how to choose | unrom";
  const description = `Compare ${formatNumber(counts.active)} active custom ROM projects by recorded device coverage, newest build date and official source. ${formatNumber(counts.discontinued)} tracked projects are marked discontinued.`;
  return [
    ...pageMeta({ title, description, path: PATH }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    {
      "script:ld+json": webPageLd({
        name: "Best custom ROMs in 2026",
        description,
        path: PATH,
      }),
    },
    {
      "script:ld+json": itemListLd(
        "Best custom ROMs by documented device coverage",
        active.map((rom) => ({ name: rom.name, path: `/roms/${rom.id}` })),
      ),
    },
  ];
};

export default function BestCustomRomsRoute() {
  const {
    counts,
    active,
    discontinuedNames,
    discontinuedTotal,
    latestBuild,
    recent,
    checked,
  } = useLoaderData<typeof loader>();

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Custom ROMs", to: "/roms" },
          { label: "Best custom ROMs in 2026" },
        ]}
      />

      <PageHeader
        title="Best custom ROMs in 2026"
        description="Active projects ordered by recorded device coverage, with newest build dates and official sources."
      />

      <AnswerCard title="How to read “best” here">
        <p>
          There is no single best custom ROM: the right project depends on your
          exact device and what you need. Active status and documented device
          support are the first filter.
        </p>
        <p>
          unrom tracks {formatNumber(counts.total)} ROM projects,{" "}
          {formatNumber(counts.covered)} with device data, and{" "}
          {formatNumber(counts.active)} marked active by their projects. This
          page uses documented facts only.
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

      <section
        aria-labelledby="widest-active-roms"
        className="flex flex-col gap-4"
      >
        <h2
          id="widest-active-roms"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          Most widely supported active ROMs
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Active custom ROMs ordered by recorded device count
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
                  <td className="px-4 py-3 tabular-nums">
                    {formatNumber(rom.deviceCount)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {rom.newest ? formatDate(rom.newest) : "Not published"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {rom.sourceUrl ? (
                      <a
                        href={rom.sourceUrl}
                        target="_blank"
                        rel="noopener"
                        className="underline underline-offset-4 hover:no-underline"
                      >
                        Official source
                      </a>
                    ) : (
                      "Not recorded"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {latestBuild && (
          <p className="text-sm text-muted-foreground">
            Newest build date across all recorded data:{" "}
            <time dateTime={latestBuild}>{formatDate(latestBuild)}</time>.
          </p>
        )}
      </section>

      {recent.length > 0 && (
        <section
          aria-labelledby="recent-devices"
          className="flex flex-col gap-3"
        >
          <h2
            id="recent-devices"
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

      <section aria-labelledby="use-cases" className="flex flex-col gap-3">
        <h2
          id="use-cases"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          Choose by use case
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[
            {
              to: "/best-custom-roms-for-privacy",
              title: "Privacy and documented hardening",
              body: "Which projects document hardening, relocking and verified boot.",
            },
            {
              to: "/custom-roms-with-relockable-bootloader",
              title: "Relockable bootloaders",
              body: "Devices and ROMs whose projects document relocking after install.",
            },
            {
              to: "/best-custom-roms-for-old-phones",
              title: "Old phones",
              body: "How to check whether an older model still gets current builds.",
            },
            {
              to: "/best-custom-roms-for-tablets",
              title: "Tablets",
              body: "Tablet candidates inferred from device names, with sources.",
            },
          ].map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                prefetch="intent"
                className="flex h-full flex-col gap-1 rounded-2xl border border-border bg-card p-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="font-semibold">{item.title}</span>
                <span className="text-sm text-muted-foreground">
                  {item.body}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="how-this-decides"
        className="flex max-w-[72ch] flex-col gap-2 text-sm leading-relaxed text-muted-foreground"
      >
        <h2
          id="how-this-decides"
          className="font-heading text-2xl font-bold tracking-tight text-foreground"
        >
          How this page decides
        </h2>
        <p>
          The table orders active projects by recorded device count, then by
          name. It does not score performance, battery life, privacy or safety.
          Device counts and build dates come from the project rosters unrom
          records; follow the source link before flashing.
        </p>
        <p>
          Read{" "}
          <Link to="/methodology" className="underline hover:text-foreground">
            the methodology
          </Link>
          , compare{" "}
          <Link to="/choose-device" className="underline hover:text-foreground">
            documented device support
          </Link>{" "}
          and open{" "}
          <Link to="/data" className="underline hover:text-foreground">
            the data and API
          </Link>
          .
        </p>
      </section>

      <FaqSection
        id="best-roms-faq"
        items={[
          {
            question: "Which custom ROM is best?",
            answer:
              "No single ROM is best for everyone. Check which projects publish a build for your exact device and what each project documents, then read the project's own guide.",
          },
          {
            question: "Which ROMs are discontinued?",
            answer:
              discontinuedTotal === 0
                ? "No tracked ROM is marked discontinued in the current dataset."
                : `${formatNumber(discontinuedTotal)} tracked ${
                    discontinuedTotal === 1 ? "ROM is" : "ROMs are"
                  } marked discontinued upstream, including ${discontinuedNames.join(", ")}${
                    discontinuedTotal > discontinuedNames.length
                      ? ` and ${discontinuedTotal - discontinuedNames.length} more`
                      : ""
                  }. Browse them in the ROM catalogue.`,
          },
          {
            question: "How do I check if a ROM supports my device?",
            answer: (
              <>
                Search by model or codename in the{" "}
                <Link
                  to="/rom-compatibility"
                  className="underline hover:text-foreground"
                >
                  compatibility checker
                </Link>
                , then open the device page for sources.
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
