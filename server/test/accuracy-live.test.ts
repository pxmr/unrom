import assert from "node:assert/strict";
import { test } from "node:test";

import {
  accuracyClaimHash,
  accuracyReviewKey,
  verifyLiveSamples,
} from "../src/build/accuracy-live.ts";
import type { AccuracySample } from "../src/build/accuracy.ts";

const sample = (securityPatch: string): AccuracySample => ({
  field: "mapping.securityPatch",
  key: "lineageos/google/tokay",
  claim: {
    rom: "lineageos",
    device: "google/tokay",
    buildDate: "2026-12-21",
    securityPatch,
  },
  source: "source",
  sourceUrl: "https://wiki.lineageos.org/devices/tokay/",
  referenceUrl: "https://wiki.lineageos.org/devices/tokay/",
});

async function withFetch(
  response: Response,
  run: () => Promise<void>,
): Promise<void> {
  const original = globalThis.fetch;
  globalThis.fetch = async () => response.clone();
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

test("live sample check matches a live LineageOS build and catches drift", async () => {
  const body = [
    {
      date: "2026-12-21",
      datetime: 1797831943,
      files: [
        {
          date: "2026-12-21",
          datetime: 1797831943,
          os_patch_level: "2026-12-01",
          os_sdk_level: 37,
        },
      ],
    },
  ];
  await withFetch(new Response(JSON.stringify(body)), async () => {
    const matched = await verifyLiveSamples([sample("2026-12-01")]);
    assert.equal(matched.summary.match, 1);
    assert.equal(matched.summary.mismatch, 0);

    const drifted = await verifyLiveSamples([sample("2026-11-01")]);
    assert.equal(drifted.summary.mismatch, 1);
    assert.match(drifted.checks[0]?.detail ?? "", /securityPatch/);
  });
});

test("live sample check verifies a source-published relock statement", async () => {
  const html = "<p>Bootloader not lockable</p><p>Installation instructions</p>";
  await withFetch(new Response(html), async () => {
    const report = await verifyLiveSamples([
      {
        field: "mapping.relockUnsupported",
        key: "eos/google/cheetah",
        claim: {
          rom: "eos",
          device: "google/cheetah",
          relock: {
            status: "unsupported",
            summary: '/e/OS lists the bootloader as "not lockable".',
            sourceUrl: "https://doc.e.foundation/devices/cheetah",
            verifiedAt: "2026-12-25",
            scope: "device",
          },
        },
        source: "source",
        sourceUrl: "https://doc.e.foundation/devices/cheetah",
        referenceUrl: "https://doc.e.foundation/devices/cheetah",
      },
    ]);
    assert.equal(report.summary.match, 1);
    assert.equal(report.summary.mismatch, 0);
  });
});

test("live sample check reports unsupported samples as unverified", async () => {
  const report = await verifyLiveSamples([
    {
      field: "device.catalog",
      key: "google/tokay",
      claim: { vendor: "google", codename: "tokay" },
      source: "catalog",
      sourceUrl: null,
      referenceUrl: null,
    },
  ]);
  assert.equal(report.summary.unverified, 1);
});

test("manual review accepts a matching claim and expires when it changes", async () => {
  const claim = { vendor: "google", codename: "tokay" };
  const sample: AccuracySample = {
    field: "device.catalog",
    key: "google/tokay",
    claim,
    source: "catalog",
    sourceUrl: null,
    referenceUrl: null,
  };
  const reviews = {
    reviewedAt: "2026-12-25",
    entries: {
      [accuracyReviewKey(sample)]: {
        claimHash: accuracyClaimHash(claim),
        status: "accepted" as const,
        reviewedAt: "2026-12-25",
        note: "matches the Play catalogue row",
      },
    },
  };
  const reviewed = await verifyLiveSamples([sample], [], reviews);
  assert.equal(reviewed.summary.reviewed, 1);
  assert.equal(reviewed.summary.unverified, 0);

  const changed = await verifyLiveSamples(
    [{ ...sample, claim: { ...claim, vendor: "other" } }],
    [],
    reviews,
  );
  assert.equal(changed.summary.unverified, 1);
  assert.equal(changed.summary.reviewed, 0);
});
