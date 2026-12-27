import { memo, useCallback, useMemo, useState, type ReactNode } from "react";
import {
  CalendarClock,
  CalendarRange,
  Check,
  Clock,
  FileCheck2,
  FilterX,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import {
  Link,
  redirect,
  useLoaderData,
  useRouteLoaderData,
} from "react-router";
import { AnswerCard } from "@/components/AnswerCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { FaqSection } from "@/components/FaqSection";
import { PageHeader } from "@/components/PageHeader";
import { RomLogo } from "@/components/RomLogo";
import { dataCheckedLabel, datasetDate } from "@/lib/content";
import { fetchAllSupportRanking, fetchQualityPairs } from "@/lib/data";
import { lifecycleLabel } from "@/lib/content";
import { formatDate } from "@/lib/dates";
import { brandedDeviceName } from "@/lib/devices";
import { pairPath } from "@/lib/pairs";
import {
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { formatNumber } from "@/lib/utils";
import type { DeviceOption, SupportRankingDevice } from "@/lib/types";
import type { Route } from "./+types/choose-device";

/** The device table is a comparison too; the directory has the rest. */
const OTHERS_SIZE = 50;

type PropertyFilter = "relocking" | "verified-boot" | "patches" | "mitigations";

const PROPERTY_LABELS: Record<PropertyFilter, string> = {
  relocking: "Relocking",
  "verified-boot": "Verified boot",
  patches: "Security patches",
  mitigations: "Mitigations",
};

const PROPERTY_FILTERS = Object.keys(PROPERTY_LABELS) as PropertyFilter[];

const PROPERTY_BITS = {
  relocking: 1 << 0,
  "verified-boot": 1 << 1,
  patches: 1 << 2,
  mitigations: 1 << 3,
} satisfies Record<PropertyFilter, number>;

/**
 * The view opens on relocking: every pair in the list is one whose project
 * documents it, and the other properties narrow that list rather than define
 * it. A visitor who wants only hardened projects adds patches and mitigations.
 */
const INITIAL_MASK = PROPERTY_BITS.relocking;

/** Whether a mask documents every property the selection requires. */
function matchesAll(mask: number, selectedMask: number): boolean {
  return (mask & selectedMask) === selectedMask;
}

/** The properties one option documents, as a bitmask. */
function optionMask(option: DeviceOption): number {
  let mask = 0;
  if (option.relock?.status === "supported") mask |= PROPERTY_BITS.relocking;
  if (option.verifiedBoot?.status === "supported") {
    mask |= PROPERTY_BITS["verified-boot"];
  }
  if (option.hardening !== null) {
    mask |= PROPERTY_BITS.patches | PROPERTY_BITS.mitigations;
  }
  return mask;
}

async function load(request: URL) {
  const view = request.searchParams.get("view") === "all" ? "all" : "pairs";
  // The old page paginated and filtered; both are now columns in the table.
  // Send stale parameters to the clean URL instead of rendering a duplicate.
  if (request.searchParams.has("page") || request.searchParams.has("filter")) {
    throw redirect(
      view === "all" ? "/choose-device?view=all" : "/choose-device",
    );
  }

  if (view === "pairs") {
    const pairs = await fetchQualityPairs();
    const total = pairs.hardened.length + pairs.relock.length;
    return {
      view,
      pairs,
      hardened: [] as SupportRankingDevice[],
      relockOnly: [] as SupportRankingDevice[],
      rest: [] as SupportRankingDevice[],
      restTotal: 0,
      total,
    };
  }

  const { devices, total } = await fetchAllSupportRanking();
  const hardened = devices.filter((device) => device.hardened > 0);
  const relockOnly = devices.filter(
    (device) => device.hardened === 0 && device.relock > 0,
  );
  const rest = devices
    .filter((device) => device.hardened === 0 && device.relock === 0)
    .slice(0, OTHERS_SIZE);

  return {
    view,
    pairs: { hardened: [] as DeviceOption[], relock: [] as DeviceOption[] },
    hardened,
    relockOnly,
    rest,
    restTotal: Math.max(0, total - hardened.length - relockOnly.length),
    total,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { view, pairs, hardened, relockOnly, rest } = loaderData;
  const listed =
    view === "all"
      ? [...hardened, ...relockOnly, ...rest].map((device) => ({
          name: device.name ?? device.codename,
          path: `/devices/${device.vendor}/${device.codename}`,
        }))
      : [...pairs.hardened, ...pairs.relock].map((option) => ({
          name: `${option.romName} for ${brandedDeviceName(option)}`,
          path: pairPath(option.vendor, option.codename, option.romId),
        }));

  return [
    ...pageMeta({
      title: "Best devices for custom ROM support (documented facts) | unrom",
      description:
        view === "all"
          ? "Every device with a current custom ROM build, ranked by documented hardening, then bootloader relocking and recent builds. Support facts, not a phone review: price, hardware and availability are not covered."
          : "The best-supported device–ROM combinations, not every ROM: each pair has a project that documents hardening or bootloader relocking. Support facts, not a phone review: price, hardware and availability are not covered.",
      path: "/choose-device",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(view === "all" ? [{ name: "robots", content: "noindex" }] : []),
    ...(listed.length > 0
      ? [
          {
            "script:ld+json": itemListLd(
              "Best-supported device–ROM combinations",
              listed,
            ),
          },
        ]
      : []),
  ];
};

export async function loader({ request }: Route.LoaderArgs) {
  return load(new URL(request.url));
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  return load(new URL(request.url));
}

/** A count that reads as a fact: zero is muted, not a warning. */
function Count({ value }: { value: number }) {
  return (
    <span
      className={
        value === 0
          ? "font-mono text-sm text-muted-foreground tabular-nums"
          : "font-mono text-sm tabular-nums"
      }
    >
      {formatNumber(value)}
    </span>
  );
}

/** A date the current projects report, or a dash when none does. */
function DateCell({ value }: { value: string | null }) {
  if (!value) {
    return (
      <span
        className="font-mono text-sm text-muted-foreground"
        aria-label="none reported"
      >
        —
      </span>
    );
  }
  return (
    <time dateTime={value} className="font-mono text-sm tabular-nums">
      {value}
    </time>
  );
}

/**
 * A column label with its unit on a second line. The ranking counts ROMs, not
 * devices, and a bare 6 or 2 under a date-looking header does not say so.
 */
function HeaderLabel({
  icon,
  label,
  unit,
}: {
  icon: ReactNode;
  label: string;
  unit: string;
}) {
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="inline-flex items-center gap-1">
        {icon}
        {label}
      </span>
      <span className="text-sm font-normal tracking-normal normal-case text-muted-foreground">
        {unit}
      </span>
    </span>
  );
}

function RankingTable({
  devices,
  caption,
}: {
  devices: SupportRankingDevice[];
  caption: string;
}) {
  return (
    <div className="index-frame overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border bg-secondary/45 text-sm font-[650] tracking-[0.06em] text-muted-foreground uppercase">
            <th scope="col" className="px-4 py-3 sm:px-5">
              Device
            </th>
            <th
              scope="col"
              className="px-2 py-3 text-right sm:px-3"
              title="Current ROMs with a build in the last 30 days"
            >
              <HeaderLabel
                icon={
                  <CalendarClock
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                }
                label="30d"
                unit="ROMs"
              />
            </th>
            <th
              scope="col"
              className="hidden px-2 py-3 text-right sm:table-cell sm:px-3"
              title="Current ROMs with a build in the last 90 days"
            >
              <HeaderLabel
                icon={
                  <CalendarRange
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                }
                label="90d"
                unit="ROMs"
              />
            </th>
            <th
              scope="col"
              className="px-2 py-3 text-right sm:px-3"
              title="Current ROMs that document relocking after installation"
            >
              <HeaderLabel
                icon={
                  <LockKeyhole
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                }
                label="Relocking"
                unit="ROMs"
              />
            </th>
            <th
              scope="col"
              className="hidden px-5 py-3 text-right lg:table-cell"
              title="Newest security patch date a current ROM reports"
            >
              <HeaderLabel
                icon={
                  <FileCheck2
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                }
                label="Patch"
                unit="date"
              />
            </th>
            <th
              scope="col"
              className="hidden px-5 py-3 text-right lg:table-cell"
              title="Newest build date a current ROM reports"
            >
              <HeaderLabel
                icon={
                  <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                }
                label="Newest"
                unit="date"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          {devices.map((device) => (
            <tr
              key={`${device.vendor}/${device.codename}`}
              className="border-b border-border last:border-0"
            >
              <td className="px-4 py-3 sm:px-5">
                <Link
                  to={`/devices/${device.vendor}/${device.codename}`}
                  prefetch="intent"
                  className="text-[14.5px] font-[650] hover:underline"
                >
                  {brandedDeviceName(device)}
                </Link>{" "}
                <span className="hidden font-mono text-sm text-muted-foreground sm:inline">
                  ({device.codename})
                </span>
              </td>
              <td className="px-2 py-3 text-right sm:px-3">
                <Count value={device.updated30} />
              </td>
              <td className="hidden px-2 py-3 text-right sm:table-cell sm:px-3">
                <Count value={device.updated90} />
              </td>
              <td className="px-2 py-3 text-right sm:px-3">
                <Count value={device.relock} />
              </td>
              <td className="hidden px-5 py-3 text-right lg:table-cell">
                <DateCell value={device.latestPatch} />
              </td>
              <td className="hidden px-5 py-3 text-right lg:table-cell">
                <DateCell value={device.newestBuild} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionHeading({
  id,
  title,
  description,
  icon,
}: {
  id: string;
  title: string;
  description?: string;
  /** Keeps the property's mark when the column itself is gone. */
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <h2
        id={id}
        className="flex items-center gap-2 font-heading text-xl leading-[1.1] font-extrabold tracking-[-0.03em]"
      >
        {icon}
        {title}
      </h2>
      {description && (
        <p className="max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  );
}

export default function ChooseDeviceRoute() {
  const { view, pairs, hardened, relockOnly, rest, restTotal, total } =
    useLoaderData<typeof loader>();
  const root = useRouteLoaderData("root") as { updatedAt?: string } | undefined;
  const checked = dataCheckedLabel(root?.updatedAt);
  const checkedDate = datasetDate(root?.updatedAt);

  return (
    <div
      className={`flex flex-col gap-8 ${
        view === "all" ? "" : "mx-auto w-full max-w-4xl"
      }`}
    >
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Best devices for custom ROM support" },
        ]}
      />

      <PageHeader
        title="Best devices for custom ROM support"
        description={
          view === "all"
            ? "Every device with a current custom ROM build, ranked by documented hardening, bootloader relocking and recent builds."
            : "The best-supported device–ROM combinations, ranked by documented hardening, bootloader relocking and recent builds."
        }
      />

      <AnswerCard title="What “best custom ROM support” means here">
        <p>
          Devices with a current build, ordered by documented hardening, then
          bootloader relocking and recent builds.
        </p>
        <p>
          Support here means a current project publishes a build for the device
          and documents the listed properties. It is not a judgement of quality,
          safety or performance. unrom has no price, hardware, camera or
          availability data.
        </p>
        {checked && (
          <p>
            {checkedDate ? (
              <time dateTime={checkedDate}>{checked}</time>
            ) : (
              checked
            )}
            . Read{" "}
            <Link to="/methodology" className="underline hover:text-foreground">
              the methodology
            </Link>{" "}
            for how facts and sources are checked.
          </p>
        )}
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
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
              to="/best-custom-roms-for-privacy"
              className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
            >
              ROMs with documented hardening
            </Link>
          </li>
          <li>
            <Link
              to="/custom-roms-with-relockable-bootloader"
              className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
            >
              ROMs with relockable bootloaders
            </Link>
          </li>
        </ul>
      </AnswerCard>

      {view === "all" ? (
        <RankingView
          hardened={hardened}
          relockOnly={relockOnly}
          rest={rest}
          restTotal={restTotal}
          total={total}
        />
      ) : (
        <PairListView pairs={pairs} />
      )}

      <FaqSection
        id="choose-device-faq"
        items={[
          {
            question: "What does “best custom ROM support” mean on this page?",
            answer:
              "It means a device has a current build from a project that documents more of the listed facts: security patches, exploit mitigations, bootloader relocking and recent builds. The order is computed from those documented facts, not from an unrom opinion about quality or safety.",
          },
          {
            question: "Why are Google Pixels at the top?",
            answer: (
              <>
                Google Pixel devices often have current projects, such as{" "}
                <Link
                  to="/roms/grapheneos"
                  className="underline hover:text-foreground"
                >
                  GrapheneOS
                </Link>
                , that document hardening, relocking and verified boot. The
                ranking reflects those sourced facts. See{" "}
                <Link
                  to="/device-groups/hardened"
                  className="underline hover:text-foreground"
                >
                  devices with hardened ROMs
                </Link>
                .
              </>
            ),
          },
          {
            question: "Which non-Pixel devices have good documented support?",
            answer: (
              <>
                The full comparison shows every device with documented hardening
                or relocking, including non-Pixel models.{" "}
                <Link
                  to="/choose-device?view=all"
                  className="underline hover:text-foreground"
                >
                  Open the full device list
                </Link>{" "}
                or browse{" "}
                <Link to="/devices" className="underline hover:text-foreground">
                  all devices
                </Link>
                .
              </>
            ),
          },
          {
            question:
              "Does this ranking include price, hardware or availability?",
            answer: (
              <>
                No. unrom records custom ROM support facts only. Price,
                hardware, cameras and availability are outside the dataset; see{" "}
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
            question: "Is “supported” the same as “safe” or “best quality”?",
            answer:
              "No. Supported means a project publishes a build for the device. Hardened, relock and verified-boot flags are documented claims with sources; they are not an unrom rating or guarantee.",
          },
        ]}
      />
    </div>
  );
}

function PairListView({
  pairs,
}: {
  pairs: { hardened: DeviceOption[]; relock: DeviceOption[] };
}) {
  const [selectedMask, setSelectedMask] = useState(INITIAL_MASK);

  // The data is immutable per load: group it and mask each option once.
  const masks = useMemo(() => {
    const value = new Map<DeviceOption, number>();
    for (const option of [...pairs.hardened, ...pairs.relock]) {
      value.set(option, optionMask(option));
    }
    return value;
  }, [pairs]);
  const groups = useMemo(() => buildDeviceGroups(pairs), [pairs]);

  // The list stays mounted; only visibility changes. A card whose own mask
  // did not change is skipped by memo, so a toggle is a class update, not a
  // remount and image decode. A device stays only if one of its options
  // documents every selected property.
  const visibleCount = useMemo(() => {
    let count = 0;
    for (const group of groups) {
      const visible = group.options.some((option) =>
        matchesAll(masks.get(option) ?? 0, selectedMask),
      );
      if (visible) count++;
    }
    return count;
  }, [groups, masks, selectedMask]);

  const toggle = useCallback((bit: number) => {
    setSelectedMask((mask) => mask ^ bit);
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <FilterRow selectedMask={selectedMask} onToggle={toggle} />
      <div className="flex flex-col gap-3">
        {visibleCount === 0 ? (
          <div className="flex flex-col items-center gap-2 py-14 text-center">
            <FilterX
              className="size-6 text-muted-foreground"
              aria-hidden="true"
            />
            <p role="status" className="text-sm text-muted-foreground">
              No devices match the selected properties.
            </p>
          </div>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">
            {formatNumber(visibleCount)}{" "}
            {visibleCount === 1 ? "device" : "devices"}.
          </p>
        )}
        <DeviceGrid groups={groups} selectedMask={selectedMask} masks={masks} />
      </div>
    </div>
  );
}

/** Property toggles for the pair-card view; every selected one is required. */
function FilterRow({
  selectedMask,
  onToggle,
}: {
  selectedMask: number;
  onToggle: (bit: number) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Filter by documented property"
      className="flex flex-wrap items-center gap-2"
    >
      {PROPERTY_FILTERS.map((property) => (
        <FilterPill
          key={property}
          label={PROPERTY_LABELS[property]}
          selected={(selectedMask & PROPERTY_BITS[property]) !== 0}
          onClick={() => onToggle(PROPERTY_BITS[property])}
        />
      ))}
    </div>
  );
}

function FilterPill({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={
        selected
          ? "inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent bg-brand px-3 text-sm font-semibold text-brand-foreground outline-none transition-colors hover:bg-brand/90 focus-visible:ring-3 focus-visible:ring-ring/50"
          : "inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-border bg-transparent px-3 text-sm font-semibold text-muted-foreground outline-none transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      }
    >
      {selected ? (
        <Check aria-hidden="true" className="size-3.5" />
      ) : (
        <span
          aria-hidden="true"
          className="size-3.5 rounded-full border border-current opacity-40"
        />
      )}
      {label}
    </button>
  );
}

interface DeviceGroup {
  device: DeviceOption;
  options: DeviceOption[];
  /** The device's best documented tier; the section it belongs to. */
  bestTier: "hardened" | "relock";
}

/**
 * One group per device, across both quality tiers. A device with a hardened
 * ROM belongs to the hardened section even when it also has relock-only ROMs;
 * this keeps the device on one card as the data grows.
 */
function buildDeviceGroups(pairs: {
  hardened: DeviceOption[];
  relock: DeviceOption[];
}): DeviceGroup[] {
  const groups = new Map<string, DeviceGroup>();
  const order: string[] = [];
  const add = (option: DeviceOption, tier: DeviceGroup["bestTier"]): void => {
    const key = `${option.vendor}/${option.codename}`;
    const group = groups.get(key);
    if (group) {
      if (tier === "hardened") group.bestTier = "hardened";
      group.options.push(option);
    } else {
      groups.set(key, {
        device: option,
        options: [option],
        bestTier: tier,
      });
      order.push(key);
    }
  };
  for (const option of pairs.hardened) add(option, "hardened");
  for (const option of pairs.relock) add(option, "relock");

  const byQuality = (a: DeviceOption, b: DeviceOption): number =>
    (b.build?.date ?? "").localeCompare(a.build?.date ?? "") ||
    (b.build?.securityPatch ?? "").localeCompare(
      a.build?.securityPatch ?? "",
    ) ||
    a.romName.localeCompare(b.romName);
  for (const group of groups.values()) {
    group.options.sort((a, b) => {
      if (a.hardened !== b.hardened) return a.hardened ? -1 : 1;
      return byQuality(a, b);
    });
  }

  const list = order.map((key) => groups.get(key)!);
  return [
    ...list.filter((group) => group.bestTier === "hardened"),
    ...list.filter((group) => group.bestTier === "relock"),
  ];
}

function DeviceGrid({
  groups,
  selectedMask,
  masks,
}: {
  groups: DeviceGroup[];
  selectedMask: number;
  masks: Map<DeviceOption, number>;
}) {
  return (
    <ul
      className="grid items-start gap-3"
      aria-label="Devices with documented support"
    >
      {groups.map((group) => {
        const visibleRows = group.options.reduce((bits, option, index) => {
          const visible = matchesAll(masks.get(option) ?? 0, selectedMask);
          return visible ? bits | (1 << index) : bits;
        }, 0);
        return (
          <DeviceGroupCard
            key={`${group.device.vendor}/${group.device.codename}`}
            group={group}
            visibleRows={visibleRows}
          />
        );
      })}
    </ul>
  );
}

const DeviceGroupCard = memo(function DeviceGroupCard({
  group,
  visibleRows,
}: {
  group: DeviceGroup;
  visibleRows: number;
}) {
  const { device, options } = group;
  return (
    <li
      className={
        visibleRows === 0
          ? "hidden"
          : "flex flex-col gap-3 rounded-2xl border border-border bg-card p-5"
      }
    >
      <Link
        to={`/devices/${device.vendor}/${device.codename}`}
        prefetch="intent"
        className="font-heading text-lg leading-tight font-extrabold tracking-[-0.02em] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {brandedDeviceName(device)}
      </Link>
      <ul className="flex flex-col gap-3">
        {options.map((option, index) => (
          <PairOption
            key={option.romId}
            option={option}
            visible={((visibleRows >> index) & 1) !== 0}
          />
        ))}
      </ul>
    </li>
  );
});

const PairOption = memo(function PairOption({
  option,
  visible,
}: {
  option: DeviceOption;
  visible: boolean;
}) {
  const build = option.build;
  const relock = option.relock;
  const hardening = option.hardening;
  const relockScope =
    relock?.scope === "rom"
      ? " (the statement covers every device it builds)"
      : "";
  const verifiedScope =
    option.verifiedBoot?.scope === "rom"
      ? " (the statement covers every device it builds)"
      : "";
  return (
    <li className={visible ? undefined : "hidden"}>
      <Link
        to={pairPath(option.vendor, option.codename, option.romId)}
        prefetch="intent"
        className="-mx-2 flex gap-3 rounded-lg px-2 py-1 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="sr-only">
          Support and sources for {brandedDeviceName(option)}:{" "}
        </span>
        <span
          aria-hidden="true"
          className="flex size-5 shrink-0 items-start justify-center pt-0.5"
        >
          <RomLogo id={option.romId} className="max-h-5 max-w-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[14.5px] font-[650]">{option.romName}</span>
          {/* Each row states its own documented facts, the same way the device
              table does; the card's tier is not a substitute for them. */}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {option.lifecycle && (
              <OptionFact
                label={lifecycleLabel(option.lifecycle.status)}
                title={option.lifecycle.summary}
              />
            )}
            {option.buildKind === "unofficial" && (
              <OptionFact
                label="unofficial"
                title="The source lists this as an unofficial build"
              />
            )}
            {option.hardened && hardening && (
              <>
                <OptionFact label="patches" title={hardening.patches.summary} />
                <OptionFact
                  label="mitigations"
                  title={hardening.mitigations.summary}
                />
              </>
            )}
            {relock?.status === "supported" && (
              <OptionFact
                label="relocking"
                title={`${relock.summary}${relockScope}`}
              />
            )}
            {option.verifiedBoot?.status === "supported" && (
              <OptionFact
                label="verified boot"
                title={`${option.verifiedBoot.summary}${verifiedScope}`}
              />
            )}
            {relock?.status === "unsupported" && (
              <span title={`${relock.summary}${relockScope}`}>
                no relocking
              </span>
            )}
            {relock?.status === "unknown" && (
              <span title={`${relock.summary}${relockScope}`}>
                relocking unknown
              </span>
            )}
            {build?.date ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" />
                <span className="sr-only">Updated </span>
                <time dateTime={build.date}>{formatDate(build.date)}</time>
              </span>
            ) : (
              <span>build date not published</span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
});

/** A compact fact pill; the title carries the source's own wording. */
function OptionFact({ label, title }: { label: string; title: string }) {
  return (
    <span
      title={title}
      className="rounded-full bg-secondary px-2.5 py-0.5 text-sm font-medium text-muted-foreground"
    >
      {label}
    </span>
  );
}

function RankingView({
  hardened,
  relockOnly,
  rest,
  restTotal,
  total,
}: {
  hardened: SupportRankingDevice[];
  relockOnly: SupportRankingDevice[];
  rest: SupportRankingDevice[];
  restTotal: number;
  total: number;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm text-muted-foreground">
        <p role="status" aria-live="polite" className="tabular-nums">
          {formatNumber(total)} {total === 1 ? "device" : "devices"} with a
          current build · {formatNumber(hardened.length)} hardened ·{" "}
          {formatNumber(relockOnly.length)} relock only
        </p>
        <Link
          to="/choose-device"
          className="text-muted-foreground hover:text-foreground"
        >
          Back to the best combinations
        </Link>
      </div>

      {hardened.length === 0 && relockOnly.length === 0 && rest.length === 0 ? (
        <div className="index-frame px-6 py-16 text-center">
          <p className="font-heading text-lg font-bold">No devices match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            No device has a current build right now.
          </p>
        </div>
      ) : (
        <>
          {hardened.length > 0 && (
            <section
              aria-labelledby="hardened-support"
              className="flex flex-col gap-3"
            >
              <SectionHeading
                id="hardened-support"
                title="Hardened support"
                description="A current project documents security patches, exploit mitigations and relocking."
                icon={<ShieldCheck className="size-5" aria-hidden="true" />}
              />
              <RankingTable
                devices={hardened}
                caption="Devices with documented hardening, ordered by recent builds and relocking"
              />
            </section>
          )}

          {relockOnly.length > 0 && (
            <section
              aria-labelledby="relock-support"
              className="flex flex-col gap-3"
            >
              <SectionHeading
                id="relock-support"
                title="Bootloader relocking"
                description="No current project documents the full hardening claim; at least one documents relocking."
                icon={<LockKeyhole className="size-5" aria-hidden="true" />}
              />
              <RankingTable
                devices={relockOnly}
                caption="Devices with documented relocking and no hardened project, ordered by recent builds"
              />
            </section>
          )}

          {rest.length > 0 && (
            <section
              aria-labelledby="other-support"
              className="flex flex-col gap-3"
            >
              <SectionHeading
                id="other-support"
                title="Other current support"
                description="No current project documents hardening or bootloader relocking in our data. Ordered by builds in the last 30 and 90 days."
              />
              <RankingTable
                devices={rest}
                caption="Other devices with a current build, ordered by recent builds"
              />
              <p className="text-sm text-muted-foreground">
                Top {formatNumber(rest.length)} of {formatNumber(restTotal)}{" "}
                shown.{" "}
                <Link
                  to="/devices?updated=1"
                  className="text-muted-foreground hover:text-foreground"
                >
                  See every device with current support
                </Link>
                .
              </p>
            </section>
          )}

          <div className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
            <p>
              <strong className="font-semibold text-foreground">
                Hardened
              </strong>{" "}
              lists devices where a current project documents security patches,
              exploit mitigations and relocking.{" "}
              <strong className="font-semibold text-foreground">
                Relock support
              </strong>{" "}
              lists devices where a current project documents relocking, but
              none meets the full hardening claim.{" "}
              <strong className="font-semibold text-foreground">
                30d / 90d
              </strong>{" "}
              count current ROMs with a build in the last 30 or 90 days.{" "}
              <strong className="font-semibold text-foreground">Relock</strong>{" "}
              counts current ROMs that document relocking.{" "}
              <strong className="font-semibold text-foreground">Patch</strong>{" "}
              and{" "}
              <strong className="font-semibold text-foreground">Newest</strong>{" "}
              are the newest dates a current project reports. A zero or dash
              means no current project documents it in our data, not that the
              property is absent.
            </p>
            <p>
              Hardened devices come first, then devices with documented
              relocking, then the rest. Within each section, ordered by builds
              in the last 30 days, then 90 days, then documented relocking, with
              the newest patch and build as tiebreaks.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
