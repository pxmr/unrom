import { Link, useLoaderData } from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FaqSection } from "@/components/FaqSection";
import { PageHeader } from "@/components/PageHeader";
import { datasetDate, deviceDisplayName, isTabletName } from "@/lib/content";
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
import type { Route } from "./+types/best-custom-roms-for-tablets";

const PATH = "/best-custom-roms-for-tablets";

async function load() {
  const [options, meta] = await Promise.all([fetchAllOptions(), fetchMeta()]);
  const tabletOptions = options.filter((option) => isTabletName(option.name));

  const romMap = new Map<
    string,
    {
      id: string;
      name: string;
      devices: Map<
        string,
        {
          vendor: string;
          vendorName: string;
          codename: string;
          name: string | null;
        }
      >;
      latestBuild: string | null;
    }
  >();
  const allDevices = new Map<string, string>();
  for (const option of tabletOptions) {
    const key = `${option.vendor}/${option.codename}`;
    allDevices.set(key, option.name ?? option.codename);
    let rom = romMap.get(option.romId);
    if (!rom) {
      rom = {
        id: option.romId,
        name: option.romName,
        devices: new Map(),
        latestBuild: null,
      };
      romMap.set(option.romId, rom);
    }
    if (!rom.devices.has(key)) {
      rom.devices.set(key, {
        vendor: option.vendor,
        vendorName: option.vendorName,
        codename: option.codename,
        name: option.name,
      });
    }
    const date = option.build?.date ?? null;
    if (date && (rom.latestBuild === null || date > rom.latestBuild)) {
      rom.latestBuild = date;
    }
  }

  const romRows = [...romMap.values()]
    .map((rom) => {
      const devices = [...rom.devices.entries()]
        .map(([key, device]) => ({
          key,
          ...device,
          displayName: deviceDisplayName(device),
        }))
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
      return {
        id: rom.id,
        name: rom.name,
        deviceCount: devices.length,
        samples: devices.slice(0, 5),
        latestBuild: rom.latestBuild,
      };
    })
    .sort(
      (a, b) => b.deviceCount - a.deviceCount || a.name.localeCompare(b.name),
    );

  return {
    optionCount: tabletOptions.length,
    deviceCount: allDevices.size,
    romRows,
    checked: datasetDate(meta.generatedAt),
  };
}

export async function loader() {
  return load();
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const title = "Custom ROMs for tablets: supported devices and ROMs | unrom";
  const description =
    "Tablet candidates inferred from device names, grouped by the custom ROM projects that list them, with device counts and source links.";
  return [
    ...pageMeta({ title, description, path: PATH }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    {
      "script:ld+json": webPageLd({
        name: "Custom ROMs for tablets",
        description,
        path: PATH,
      }),
    },
    {
      "script:ld+json": itemListLd(
        "Custom ROMs with compatible tablet candidates",
        loaderData.romRows.slice(0, 50).map((rom) => ({
          name: rom.name,
          path: `/roms/${rom.id}`,
        })),
      ),
    },
  ];
};

export default function TabletsRoute() {
  const { optionCount, deviceCount, romRows, checked } =
    useLoaderData<typeof loader>();

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Custom ROMs", to: "/roms" },
          { label: "Tablets" },
        ]}
      />

      <PageHeader
        title="Custom ROMs for tablets"
        description="Tablet candidates inferred from device names, grouped by the projects whose device lists include them."
      />

      <AnswerCard title="How tablet candidates are found">
        <p>
          Tablet classification is inferred from the device name; unrom does not
          have a dedicated tablet field. Use the checker for exact models and
          report gaps. The current names match {formatNumber(deviceCount)}{" "}
          {deviceCount === 1 ? "device" : "devices"} across{" "}
          {formatNumber(optionCount)} device–ROM{" "}
          {optionCount === 1 ? "option" : "options"}.
        </p>
        <p>
          The heuristic looks for words such as tablet, tab or pad, and known
          Fire and Nexus tablet names. It is deliberately stated so the limit is
          visible, not hidden behind a completeness claim.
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
          <Link
            to="/device-groups/recently-updated"
            className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
          >
            Recently updated devices
          </Link>
        </p>
      </AnswerCard>

      <section aria-labelledby="tablet-roms" className="flex flex-col gap-4">
        <h2
          id="tablet-roms"
          className="font-heading text-2xl font-bold tracking-tight"
        >
          Projects list these tablet candidates
        </h2>
        {romRows.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
            No current device name matches the tablet heuristic.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Custom ROMs grouped by matching tablet-candidate device names
              </caption>
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-4 py-3">
                    ROM
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Matching devices
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Sample devices
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Newest build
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
                    <td className="px-4 py-3">
                      <span className="flex flex-wrap gap-x-2 gap-y-1">
                        {rom.samples.map((device) => (
                          <Link
                            key={device.key}
                            to={`/devices/${device.vendor}/${device.codename}`}
                            className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                          >
                            {device.displayName}
                          </Link>
                        ))}
                        {rom.deviceCount > rom.samples.length && (
                          <span className="text-muted-foreground">
                            and {rom.deviceCount - rom.samples.length} more
                          </span>
                        )}
                      </span>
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
        )}
      </section>

      <FaqSection
        id="tablets-faq"
        items={[
          {
            question: "Can I install a custom ROM on a tablet?",
            answer:
              "It depends on whether a project publishes a build for the exact tablet model or codename. Search the device name or codename in the compatibility checker and confirm the project's install guide before flashing.",
          },
          {
            question: "Which tablets does unrom list?",
            answer:
              "There is no dedicated tablet field, so this page shows an estimate from device names. The list can miss tablets with unusual names and include devices whose names merely contain tab, pad or tablet.",
          },
          {
            question: "How do I check my tablet model?",
            answer: (
              <>
                Search by the model name on the device or in system settings, or
                by its codename, in the{" "}
                <Link
                  to="/rom-compatibility"
                  className="underline hover:text-foreground"
                >
                  compatibility checker
                </Link>{" "}
                or{" "}
                <Link to="/devices" className="underline hover:text-foreground">
                  the device directory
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
