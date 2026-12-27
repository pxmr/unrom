import { Link, useLoaderData } from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FaqSection } from "@/components/FaqSection";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { datasetDate, romFacts } from "@/lib/content";
import { fetchAllOptions, fetchMeta, fetchRom } from "@/lib/data";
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
import type { RomDetail, RomStatus } from "@/lib/types";
import type { Route } from "./+types/compare";

interface Comparison {
  a: string;
  b: string;
  h1: string;
  title: string;
  description: string;
  intro: string;
}

const COMPARISONS: Record<string, Comparison> = {
  "lineageos-vs-crdroid": {
    a: "lineageos",
    b: "crdroid",
    h1: "LineageOS vs crDroid",
    title:
      "LineageOS vs crDroid: supported devices and documented facts | unrom",
    description:
      "Compare LineageOS and crDroid by recorded device support, newest build date, documented hardening, relocking and verified boot, with sources.",
    intro:
      "Both LineageOS and crDroid are active projects with broad device coverage. The table reports recorded facts from each project's sources, not a performance benchmark.",
  },
  "grapheneos-vs-calyxos": {
    a: "grapheneos",
    b: "calyxos",
    h1: "GrapheneOS vs CalyxOS",
    title:
      "GrapheneOS vs CalyxOS: supported devices and documented facts | unrom",
    description:
      "Compare GrapheneOS and CalyxOS by recorded devices, newest build date, documented hardening, relocking and verified boot, with project sources.",
    intro:
      "GrapheneOS and CalyxOS both describe security or privacy aims and publish their own sources. This page compares the documented facts unrom records, not a verdict about either project.",
  },
  "lineageos-vs-pixel-experience": {
    a: "lineageos",
    b: "pixelexperience",
    h1: "LineageOS vs Pixel Experience",
    title:
      "LineageOS vs Pixel Experience: supported devices and status | unrom",
    description:
      "Compare LineageOS and Pixel Experience by recorded device support, maintenance status, newest build and documented security facts, with sources.",
    intro:
      "LineageOS and Pixel Experience have different recorded lifecycle states and device coverage. The table shows what each project's source publishes at the current data check.",
  },
};

async function load(slug: string) {
  const config = COMPARISONS[slug];
  if (!config) throw new Response("Not found", { status: 404 });

  const [romA, romB, options, meta] = await Promise.all([
    fetchRom(config.a),
    fetchRom(config.b),
    fetchAllOptions(),
    fetchMeta(),
  ]);
  const facts = romFacts(options);
  const side = (rom: RomDetail) => {
    const fact = facts.get(rom.id);
    const devices = options
      .filter((option) => option.romId === rom.id)
      .map((option) => ({
        vendor: option.vendor,
        codename: option.codename,
        name: option.name ?? option.codename,
        date: option.build?.date ?? null,
      }))
      .sort(
        (a, b) =>
          (b.date ?? "").localeCompare(a.date ?? "") ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 5);
    return {
      id: rom.id,
      name: rom.name,
      status: rom.status,
      deviceCount: rom.deviceCount,
      newest: rom.build?.newest ?? null,
      hardenedCount: fact?.hardenedCount ?? 0,
      relockCount: fact?.relockCount ?? 0,
      verifiedBootCount: fact?.verifiedBootCount ?? 0,
      sourceUrl: rom.sourceUrl,
      tagline: rom.tagline,
      devices,
    };
  };

  return {
    slug,
    config,
    a: side(romA),
    b: side(romB),
    checked: datasetDate(meta.generatedAt),
  };
}

export async function loader({ params }: Route.LoaderArgs) {
  return load(params.pair);
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta("Comparison not found | unrom");
  const { slug, config, a, b } = loaderData;
  const path = `/compare/${slug}`;
  return [
    ...pageMeta({
      title: config.title,
      description: config.description,
      path,
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    {
      "script:ld+json": webPageLd({
        name: config.h1,
        description: config.description,
        path,
      }),
    },
    {
      "script:ld+json": itemListLd(`${config.h1} compared projects`, [
        { name: a.name, path: `/roms/${a.id}` },
        { name: b.name, path: `/roms/${b.id}` },
      ]),
    },
  ];
};

const STATUS_LABELS: Record<RomStatus, string> = {
  active: "Active",
  discontinued: "Discontinued",
  unknown: "Unknown",
};

export default function CompareRoute() {
  const { config, a, b, checked } = useLoaderData<typeof loader>();

  const rows = [
    {
      label: "Status",
      a: (
        <span className="flex flex-wrap items-center gap-2">
          <StatusPill status={a.status} />
          <span>{STATUS_LABELS[a.status]}</span>
        </span>
      ),
      b: (
        <span className="flex flex-wrap items-center gap-2">
          <StatusPill status={b.status} />
          <span>{STATUS_LABELS[b.status]}</span>
        </span>
      ),
    },
    {
      label: "Supported devices",
      a: formatNumber(a.deviceCount),
      b: formatNumber(b.deviceCount),
    },
    {
      label: "Newest build",
      a: a.newest ? formatDate(a.newest) : "Not published",
      b: b.newest ? formatDate(b.newest) : "Not published",
    },
    {
      label: "Hardened device-pair options",
      a: formatNumber(a.hardenedCount),
      b: formatNumber(b.hardenedCount),
    },
    {
      label: "Relockable device-pair options",
      a: formatNumber(a.relockCount),
      b: formatNumber(b.relockCount),
    },
    {
      label: "Verified-boot device-pair options",
      a: formatNumber(a.verifiedBootCount),
      b: formatNumber(b.verifiedBootCount),
    },
    {
      label: "Project source link",
      a: a.sourceUrl ? (
        <a
          href={a.sourceUrl}
          target="_blank"
          rel="noopener"
          className="underline underline-offset-4 hover:no-underline"
        >
          Project source
        </a>
      ) : (
        "Not recorded"
      ),
      b: b.sourceUrl ? (
        <a
          href={b.sourceUrl}
          target="_blank"
          rel="noopener"
          className="underline underline-offset-4 hover:no-underline"
        >
          Project source
        </a>
      ) : (
        "Not recorded"
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Custom ROMs", to: "/roms" },
          { label: config.h1 },
        ]}
      />

      <PageHeader title={config.h1} description={config.intro} />

      <AnswerCard title="Neutral summary">
        <p>
          {config.intro} Both projects publish their own source and install
          documentation, and every figure below comes from the recorded device
          rows. This is not a performance or safety benchmark.
        </p>
        <p>
          {a.name} is marked {STATUS_LABELS[a.status].toLowerCase()} with{" "}
          {formatNumber(a.deviceCount)} recorded{" "}
          {a.deviceCount === 1 ? "device" : "devices"}; {b.name} is marked{" "}
          {STATUS_LABELS[b.status].toLowerCase()} with{" "}
          {formatNumber(b.deviceCount)} recorded{" "}
          {b.deviceCount === 1 ? "device" : "devices"}.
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
        aria-labelledby="comparison-table"
        className="flex flex-col gap-4"
      >
        <h2
          id="comparison-table"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          Documented differences
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Recorded facts for {a.name} and {b.name}
            </caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  Fact
                </th>
                <th scope="col" className="px-4 py-3">
                  <Link
                    to={`/roms/${a.id}`}
                    className="underline underline-offset-4 hover:no-underline"
                  >
                    {a.name}
                  </Link>
                </th>
                <th scope="col" className="px-4 py-3">
                  <Link
                    to={`/roms/${b.id}`}
                    className="underline underline-offset-4 hover:no-underline"
                  >
                    {b.name}
                  </Link>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.label}
                  className="border-b border-border last:border-0"
                >
                  <th scope="row" className="px-4 py-3 font-semibold">
                    {row.label}
                  </th>
                  <td className="px-4 py-3">{row.a}</td>
                  <td className="px-4 py-3">{row.b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Option counts are recorded device–ROM pairs, not an unrom rating.
          Missing facts mean the source does not state them, not that the
          property is absent.
        </p>
      </section>

      <section
        aria-labelledby="compare-sources"
        className="flex max-w-[72ch] flex-col gap-2 text-sm leading-relaxed text-muted-foreground"
      >
        <h2
          id="compare-sources"
          className="font-heading text-2xl font-bold tracking-tight text-foreground"
        >
          Where the facts come from
        </h2>
        <p>
          Each project page lists its recorded devices and build facts with
          source links. Open{" "}
          <Link
            to={`/roms/${a.id}`}
            className="underline hover:text-foreground"
          >
            {a.name}
          </Link>
          ,{" "}
          <Link
            to={`/roms/${b.id}`}
            className="underline hover:text-foreground"
          >
            {b.name}
          </Link>{" "}
          or the{" "}
          <Link
            to="/rom-compatibility"
            className="underline hover:text-foreground"
          >
            compatibility checker
          </Link>{" "}
          to check your exact device.
        </p>
        {(a.tagline || b.tagline) && (
          <p>
            {a.name}: {a.tagline ?? "no project tagline is curated"}. {b.name}:{" "}
            {b.tagline ?? "no project tagline is curated"}.
          </p>
        )}
      </section>

      <section
        aria-labelledby="compare-devices"
        className="flex flex-col gap-3"
      >
        <h2
          id="compare-devices"
          className="font-heading text-xl font-bold tracking-tight"
        >
          Recent recorded devices
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {[a, b].map((side) => (
            <div
              key={side.id}
              className="rounded-2xl border border-border bg-card p-4"
            >
              <h3 className="font-heading text-base font-bold">
                <Link
                  to={`/roms/${side.id}`}
                  className="underline underline-offset-4 hover:no-underline"
                >
                  {side.name}
                </Link>
              </h3>
              {side.devices.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  No device links are recorded.
                </p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1 text-sm">
                  {side.devices.map((device) => (
                    <li key={`${device.vendor}/${device.codename}`}>
                      <Link
                        to={`/devices/${device.vendor}/${device.codename}`}
                        className="underline underline-offset-4 hover:no-underline"
                      >
                        {device.name}
                      </Link>
                      {device.date && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {formatDate(device.date)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>

      <FaqSection
        id="compare-faq"
        items={[
          {
            question: `Which is better, ${a.name} or ${b.name}?`,
            answer: (
              <>
                It depends on your exact device and what you need. The table
                shows documented differences in status, coverage and security
                facts, not a benchmark or quality ranking. Check{" "}
                <Link
                  to="/rom-compatibility"
                  className="underline hover:text-foreground"
                >
                  the compatibility checker
                </Link>{" "}
                for your model.
              </>
            ),
          },
          {
            question: `Is ${a.name} still maintained?`,
            answer: `${a.name} is marked ${STATUS_LABELS[a.status].toLowerCase()} in the recorded sources.${
              a.newest
                ? ` The newest recorded build date is ${formatDate(a.newest)}.`
                : " No newest build date is published by its recorded sources."
            }`,
          },
          {
            question: `Which devices support ${a.name} or ${b.name}?`,
            answer: (
              <>
                Open{" "}
                <Link
                  to={`/roms/${a.id}`}
                  className="underline hover:text-foreground"
                >
                  {a.name} supported devices
                </Link>{" "}
                or{" "}
                <Link
                  to={`/roms/${b.id}`}
                  className="underline hover:text-foreground"
                >
                  {b.name} supported devices
                </Link>
                .
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
