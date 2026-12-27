import { Link, useLoaderData } from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FaqSection } from "@/components/FaqSection";
import { PageHeader } from "@/components/PageHeader";
import { datasetDate, deviceDisplayName } from "@/lib/content";
import { fetchAllOptions, fetchMeta } from "@/lib/data";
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
import type { Route } from "./+types/custom-roms-with-relockable-bootloader";

const PATH = "/custom-roms-with-relockable-bootloader";

async function load() {
  const [options, meta] = await Promise.all([fetchAllOptions(), fetchMeta()]);
  const relockOptions = options.filter(
    (option) => option.relock?.status === "supported",
  );

  const romMap = new Map<
    string,
    {
      id: string;
      name: string;
      devices: Set<string>;
      optionCount: number;
      latestBuild: string | null;
      sourceUrl: string | null;
    }
  >();
  const deviceMap = new Map<
    string,
    {
      vendor: string;
      vendorName: string;
      codename: string;
      name: string | null;
      latestBuild: string | null;
      roms: Map<string, string>;
    }
  >();

  for (const option of relockOptions) {
    const romKey = option.romId;
    let rom = romMap.get(romKey);
    if (!rom) {
      rom = {
        id: option.romId,
        name: option.romName,
        devices: new Set<string>(),
        optionCount: 0,
        latestBuild: null,
        sourceUrl: option.relock?.sourceUrl ?? null,
      };
      romMap.set(romKey, rom);
    }
    rom.devices.add(`${option.vendor}/${option.codename}`);
    rom.optionCount += 1;
    rom.sourceUrl ??= option.relock?.sourceUrl ?? null;
    const date = option.build?.date ?? null;
    if (date && (rom.latestBuild === null || date > rom.latestBuild)) {
      rom.latestBuild = date;
    }

    const deviceKey = `${option.vendor}/${option.codename}`;
    let device = deviceMap.get(deviceKey);
    if (!device) {
      device = {
        vendor: option.vendor,
        vendorName: option.vendorName,
        codename: option.codename,
        name: option.name,
        latestBuild: null,
        roms: new Map<string, string>(),
      };
      deviceMap.set(deviceKey, device);
    }
    device.roms.set(option.romId, option.romName);
    if (date && (device.latestBuild === null || date > device.latestBuild)) {
      device.latestBuild = date;
    }
  }

  const romRows = [...romMap.values()]
    .map((rom) => ({
      id: rom.id,
      name: rom.name,
      deviceCount: rom.devices.size,
      optionCount: rom.optionCount,
      latestBuild: rom.latestBuild,
      sourceUrl: rom.sourceUrl,
    }))
    .sort(
      (a, b) => b.optionCount - a.optionCount || a.name.localeCompare(b.name),
    );

  const deviceRows = [...deviceMap.values()]
    .map((device) => ({
      vendor: device.vendor,
      codename: device.codename,
      name: deviceDisplayName(device),
      latestBuild: device.latestBuild,
      roms: [...device.roms.entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort(
      (a, b) =>
        (b.latestBuild ?? "").localeCompare(a.latestBuild ?? "") ||
        a.name.localeCompare(b.name),
    );

  return {
    optionCount: relockOptions.length,
    romCount: romRows.length,
    deviceCount: deviceRows.length,
    romRows,
    deviceRows: deviceRows.slice(0, 100),
    checked: datasetDate(meta.generatedAt),
  };
}

export async function loader() {
  return load();
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const title =
    "Custom ROMs with relockable bootloaders: documented devices | unrom";
  const description =
    "Device–ROM options whose projects document locking the bootloader again after installing a custom ROM, with sources and the number of devices.";
  return [
    ...pageMeta({ title, description, path: PATH }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    {
      "script:ld+json": webPageLd({
        name: "Custom ROMs with relockable bootloaders",
        description,
        path: PATH,
      }),
    },
    {
      "script:ld+json": itemListLd(
        "Custom ROMs with documented bootloader relocking",
        loaderData.romRows.map((rom) => ({
          name: rom.name,
          path: `/roms/${rom.id}`,
        })),
      ),
    },
  ];
};

export default function RelockableBootloaderRoute() {
  const { optionCount, romCount, deviceCount, romRows, deviceRows, checked } =
    useLoaderData<typeof loader>();

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Custom ROMs", to: "/roms" },
          { label: "Relockable bootloaders" },
        ]}
      />

      <PageHeader
        title="Custom ROMs with relockable bootloaders"
        description="Device–ROM options whose projects document relocking the bootloader after installation, with the source behind each claim."
      />

      <AnswerCard title="How many options document relocking?">
        <p>
          {formatNumber(optionCount)} recorded device–ROM{" "}
          {optionCount === 1 ? "option documents" : "options document"}{" "}
          relocking after install, across {formatNumber(romCount)}{" "}
          {romCount === 1 ? "ROM" : "ROMs"} and {formatNumber(deviceCount)}{" "}
          {deviceCount === 1 ? "device" : "devices"}.
        </p>
        <p>
          Relocking is not the same as verified boot or hardening: a project can
          document relocking while verified boot or hardening is unstated. Every
          row links the project statement.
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
            to="/device-groups/relock-supported"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            Devices with a relock-capable ROM
          </Link>
          <Link
            to="/best-custom-roms-for-privacy"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            ROMs with documented security facts
          </Link>
        </p>
      </AnswerCard>

      <section aria-labelledby="relock-roms" className="flex flex-col gap-4">
        <h2
          id="relock-roms"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          ROMs that document relocking
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Custom ROMs with documented bootloader relocking
            </caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  ROM
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Devices
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Relock options
                </th>
                <th scope="col" className="px-4 py-3">
                  Source
                </th>
              </tr>
            </thead>
            <tbody>
              {romRows.map((rom) => (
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
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(rom.optionCount)}
                  </td>
                  <td className="px-4 py-3">
                    {rom.sourceUrl ? (
                      <a
                        href={rom.sourceUrl}
                        target="_blank"
                        rel="noopener"
                        className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      >
                        Relocking source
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
      </section>

      <section aria-labelledby="relock-devices" className="flex flex-col gap-4">
        <h2
          id="relock-devices"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          Devices with documented relocking
        </h2>
        <p className="text-sm text-muted-foreground">
          Showing the newest{" "}
          {formatNumber(Math.min(deviceCount, deviceRows.length))} of{" "}
          {formatNumber(deviceCount)} devices.{" "}
          <Link
            to="/device-groups/relock-supported"
            className="underline hover:text-foreground"
          >
            See the complete device list
          </Link>
          .
        </p>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Devices with a ROM that documents bootloader relocking
            </caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="px-4 py-3">
                  Device
                </th>
                <th scope="col" className="px-4 py-3">
                  ROMs with relocking
                </th>
                <th scope="col" className="px-4 py-3">
                  Newest build
                </th>
              </tr>
            </thead>
            <tbody>
              {deviceRows.map((device) => (
                <tr
                  key={`${device.vendor}/${device.codename}`}
                  className="border-b border-border last:border-0"
                >
                  <th scope="row" className="px-4 py-3 font-semibold">
                    <Link
                      to={`/devices/${device.vendor}/${device.codename}`}
                      className="underline underline-offset-4 hover:no-underline"
                    >
                      {device.name}
                    </Link>
                  </th>
                  <td className="px-4 py-3">
                    <span className="flex flex-wrap gap-x-2 gap-y-1">
                      {device.roms.map((rom) => (
                        <Link
                          key={rom.id}
                          to={`/roms/${rom.id}`}
                          className="underline underline-offset-4 hover:no-underline"
                        >
                          {rom.name}
                        </Link>
                      ))}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {device.latestBuild
                      ? formatDate(device.latestBuild)
                      : "Not published"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FaqSection
        id="relock-faq"
        items={[
          {
            question:
              "Can a bootloader be relocked after installing a custom ROM?",
            answer:
              "Yes for the options listed here: each project documents locking the bootloader again after installation. Check your exact device and variant and follow the project's guide; relocking with the wrong keys can make a device unbootable.",
          },
          {
            question: "Is relocking the same as verified boot?",
            answer:
              "No. Relocking is whether the bootloader accepts the ROM's keys again; verified boot is whether firmware and OS images are checked before use. They are separate documented facts on unrom.",
          },
          {
            question: "Where do these claims come from?",
            answer: (
              <>
                Each claim comes from the project&apos;s own statement, linked
                from the option row and the ROM page. Read{" "}
                <Link
                  to="/methodology"
                  className="underline hover:text-foreground"
                >
                  the methodology
                </Link>{" "}
                for how sources are recorded.
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
