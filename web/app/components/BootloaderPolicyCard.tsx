import { Badge } from "@/components/ui/badge";
import { Link } from "react-router";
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
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="bootloader-policy"
            className="font-heading text-base font-bold"
          >
            Bootloader unlock
          </h2>
          <Badge variant="outline">Unknown</Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          No vendor policy on unlocking is recorded, so unrom has no answer
          here. That is not a statement that this bootloader cannot be unlocked.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="bootloader-policy"
      className="rounded-2xl border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="bootloader-policy" className="font-heading text-base font-bold">
          Bootloader unlock
        </h2>
        {deviceUnlock ? (
          <>
            <Badge variant="outline">
              {STATUS_LABELS[deviceUnlock.status]}
            </Badge>
            <span className="text-xs text-muted-foreground">Device record</span>
          </>
        ) : (
          policy && (
            <>
              <Badge variant="outline">{STATUS_LABELS[policy.status]}</Badge>
              <span className="text-xs text-muted-foreground">
                {SCOPE_LABELS[policy.scope]}
              </span>
            </>
          )
        )}
      </div>

      {deviceUnlock && (
        <div className="mt-2">
          <p className="text-sm text-muted-foreground">
            {deviceUnlock.summary}
          </p>
          {deviceUnlock.guideUrl && (
            <p className="mt-2 text-sm">
              <a
                href={deviceUnlock.guideUrl}
                target="_blank"
                rel="noopener"
                className="font-medium underline underline-offset-4 hover:text-muted-foreground"
              >
                Unlock guide
              </a>
            </p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Device source:{" "}
            <a
              href={deviceUnlock.sourceUrl}
              target="_blank"
              rel="noopener"
              className="font-medium text-foreground hover:underline"
            >
              {deviceUnlock.sourceName}
            </a>{" "}
            · checked{" "}
            <time dateTime={deviceUnlock.checkedAt}>
              {deviceUnlock.checkedAt}
            </time>
          </p>
        </div>
      )}

      {policy && (
        <div
          className={
            deviceUnlock ? "mt-3 border-t border-border pt-3" : undefined
          }
        >
          {deviceUnlock && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">Vendor policy</span>
              <Badge variant="outline">{STATUS_LABELS[policy.status]}</Badge>
              <span className="text-xs text-muted-foreground">
                {SCOPE_LABELS[policy.scope]}
              </span>
            </div>
          )}

          <p className="mt-2 text-sm text-muted-foreground">{policy.summary}</p>

          {policy.conditions.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              {policy.conditions.map((condition) => (
                <li key={condition}>{condition}</li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-xs text-muted-foreground">
            Vendor-level policy; carrier, region, variant and firmware can
            change the result. Verified{" "}
            <time dateTime={policy.verifiedAt}>{policy.verifiedAt}</time> ·{" "}
            <a
              href={policy.sourceUrl}
              target="_blank"
              rel="noopener"
              className="font-medium text-foreground hover:underline"
            >
              Official source
            </a>
          </p>
        </div>
      )}

      {relock.length > 0 && (
        <p className="mt-3 border-t border-border pt-3 text-sm">
          Relocking after a custom ROM:{" "}
          {relock.map((rom, index) => (
            <span key={rom.id}>
              {index > 0 && ", "}
              <Link
                to={`/roms/${rom.id}`}
                prefetch="intent"
                className="font-medium hover:underline"
              >
                {rom.name}
              </Link>{" "}
              <a
                href={rom.sourceUrl}
                target="_blank"
                rel="noopener"
                className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                source
              </a>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
