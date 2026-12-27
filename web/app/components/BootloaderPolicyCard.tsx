import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/dates";
import type { BootloaderPolicy, DeviceBootloaderUnlock } from "@/lib/types";

const STATUS_LABELS = {
  supported: "Supported",
  conditional: "Conditional",
  unsupported: "Not supported",
  unknown: "Unknown",
} as const;

const SCOPE_LABELS = {
  all: "All models",
  most: "Most models",
  some: "Some models",
  unknown: "Scope unknown",
} as const;

const FACT_LABELS = "text-muted-foreground";

export function BootloaderPolicyCard({
  policy,
  deviceUnlock = null,
  relock = [],
}: {
  /** Null when the vendor publishes no policy we can cite. */
  policy: BootloaderPolicy | null;
  /** A source's device-specific statement, when one exists. */
  deviceUnlock?: DeviceBootloaderUnlock | null;
  /** ROMs that document relocking after installation on this device. */
  relock?: Array<{ id: string; name: string; sourceUrl: string }>;
}) {
  // Silence is not evidence: with no vendor policy and no device statement the
  // answer is unknown, and saying so is the point of the card.
  if (!policy && !deviceUnlock) {
    return (
      <section
        aria-labelledby="bootloader-policy"
        className="rounded-2xl border border-border bg-card p-5"
      >
        <h2 id="bootloader-policy" className="font-heading text-base font-bold">
          Bootloader unlock
        </h2>
        <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[7.5rem_1fr]">
          <dt className={FACT_LABELS}>Status</dt>
          <dd>
            <Badge variant="outline">Unknown</Badge>
          </dd>
          <dt className={FACT_LABELS}>Summary</dt>
          <dd className="text-muted-foreground">
            No vendor policy on unlocking is recorded, so unrom has no answer
            here. That is not a statement that this bootloader cannot be
            unlocked.
          </dd>
        </dl>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="bootloader-policy"
      className="rounded-2xl border border-border bg-card p-5"
    >
      <h2 id="bootloader-policy" className="font-heading text-base font-bold">
        Bootloader unlock
      </h2>

      <div className="mt-4 flex flex-col gap-5">
        {deviceUnlock && (
          <section
            aria-labelledby="device-unlock-record"
            className="flex flex-col gap-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="device-unlock-record" className="text-sm font-semibold">
                Device record
              </h3>
              <Badge variant="outline">
                {STATUS_LABELS[deviceUnlock.status]}
              </Badge>
            </div>
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[7.5rem_1fr]">
              <dt className={FACT_LABELS}>Summary</dt>
              <dd className="text-muted-foreground">{deviceUnlock.summary}</dd>
              {deviceUnlock.guideUrl && (
                <>
                  <dt className={FACT_LABELS}>Guide</dt>
                  <dd>
                    <a
                      href={deviceUnlock.guideUrl}
                      target="_blank"
                      rel="noopener"
                      className="font-medium underline underline-offset-4 hover:text-muted-foreground"
                    >
                      Unlock guide
                    </a>
                  </dd>
                </>
              )}
              <dt className={FACT_LABELS}>Source</dt>
              <dd>
                <a
                  href={deviceUnlock.sourceUrl}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
                >
                  {deviceUnlock.sourceName}
                </a>
              </dd>
              <dt className={FACT_LABELS}>Checked</dt>
              <dd className="text-muted-foreground">
                <time dateTime={deviceUnlock.checkedAt}>
                  {formatDate(deviceUnlock.checkedAt)}
                </time>
              </dd>
            </dl>
          </section>
        )}

        {policy && (
          <section
            aria-labelledby="vendor-unlock-policy"
            className={
              deviceUnlock
                ? "flex flex-col gap-2 border-t border-border pt-4"
                : "flex flex-col gap-2"
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="vendor-unlock-policy" className="text-sm font-semibold">
                Vendor policy
              </h3>
              <Badge variant="outline">{STATUS_LABELS[policy.status]}</Badge>
              <span className="text-xs text-muted-foreground">
                {SCOPE_LABELS[policy.scope]}
              </span>
            </div>
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[7.5rem_1fr]">
              <dt className={FACT_LABELS}>Summary</dt>
              <dd className="text-muted-foreground">{policy.summary}</dd>
              {policy.conditions.length > 0 && (
                <>
                  <dt className={FACT_LABELS}>Conditions</dt>
                  <dd>
                    <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                      {policy.conditions.map((condition) => (
                        <li key={condition}>{condition}</li>
                      ))}
                    </ul>
                  </dd>
                </>
              )}
              <dt className={FACT_LABELS}>Source</dt>
              <dd>
                <a
                  href={policy.sourceUrl}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-foreground underline underline-offset-4 hover:no-underline"
                >
                  Official source
                </a>
              </dd>
              <dt className={FACT_LABELS}>Verified</dt>
              <dd className="text-muted-foreground">
                <time dateTime={policy.verifiedAt}>
                  {formatDate(policy.verifiedAt)}
                </time>
              </dd>
              <dt className={FACT_LABELS}>Note</dt>
              <dd className="text-muted-foreground">
                Vendor-level policy; carrier, region, variant and firmware can
                change the result.
              </dd>
            </dl>
          </section>
        )}

        {relock.length > 0 && (
          <section
            aria-labelledby="relock-after-rom"
            className="flex flex-col gap-2 border-t border-border pt-4"
          >
            <h3 id="relock-after-rom" className="text-sm font-semibold">
              Relocking after a custom ROM
            </h3>
            <ul className="flex flex-col gap-1 text-sm">
              {relock.map((rom) => (
                <li
                  key={rom.id}
                  className="flex flex-wrap items-baseline gap-x-2"
                >
                  <Link
                    to={`/roms/${rom.id}`}
                    prefetch="intent"
                    className="font-medium text-foreground hover:underline"
                  >
                    {rom.name}
                  </Link>
                  <a
                    href={rom.sourceUrl}
                    target="_blank"
                    rel="noopener"
                    aria-label={`${rom.name} relocking source`}
                    className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    source
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
}
