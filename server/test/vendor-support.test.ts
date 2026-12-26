import assert from "node:assert/strict";
import { test } from "node:test";

import {
  matchVendorSupport,
  matchVendorSupportForNames,
  auditVendorSupport,
} from "../src/data/vendor-support.ts";
import type { VendorSupportSnapshot } from "../src/data/vendor-support.ts";

const snapshot: VendorSupportSnapshot = {
  fetchedAt: "2026-11-30T12:00:00.000Z",
  source: "https://endoflife.date",
  products: {
    fairphone: [
      {
        label: "Fairphone 6",
        eol: "2033-06-25",
        link: "https://support.fairphone.com/6",
      },
      {
        label: "Fairphone 5",
        eol: "2031-09-14",
        link: "https://support.fairphone.com/5",
      },
    ],
    oneplus: [
      {
        label: "11",
        eol: "2028-02-07",
        link: "https://service.oneplus.com/11",
      },
    ],
    google: [
      {
        label: "Pixel 9",
        eol: "2031-10-01",
        link: "https://en.wikipedia.org/wiki/Pixel_9",
      },
    ],
    samsung: [
      {
        label: "Galaxy A16",
        eol: "2030-11-20",
        link: "https://doc.samsungmobile.com/a16",
      },
      {
        label: "Galaxy A16",
        eol: "2031-11-20",
        link: "https://doc.samsungmobile.com/a16-other",
      },
    ],
    motorola: [
      {
        label: "Moto G",
        eol: "2029-04-30",
        link: "https://en-us.support.motorola.com/g",
      },
    ],
    nokia: [
      {
        label: "Nokia C210",
        eol: "2025-09-14",
        link: "https://www.nokia.com/phones/en_us/nokia-c-210",
      },
    ],
  },
};

test("a vendor-stated date is matched to the model", () => {
  assert.deepEqual(matchVendorSupport(snapshot, "fairphone", "Fairphone 5"), {
    endsAt: "2031-09-14",
    sourceUrl: "https://support.fairphone.com/5",
    checkedAt: "2026-11-30",
  });
});

test("the catalogue's brand words and Gen. do not block a match", () => {
  assert.equal(
    matchVendorSupport(snapshot, "fairphone", "The Fairphone (Gen. 6)")?.endsAt,
    "2033-06-25",
  );
});

test("a 5G device falls back to the one model entry without a 5G label", () => {
  assert.equal(
    matchVendorSupport(snapshot, "oneplus", "OnePlus 11 5G")?.endsAt,
    "2028-02-07",
  );
});

test("a non-vendor citation is not evidence the vendor stated the date", () => {
  assert.equal(matchVendorSupport(snapshot, "google", "Pixel 9"), null);
});

test("a reviewed variant alias matches the model entry", () => {
  const withAlias: VendorSupportSnapshot = {
    ...snapshot,
    products: {
      ...snapshot.products,
      samsung: [
        {
          label: "Galaxy S20 FE",
          eol: "2025-11-04",
          link: "https://doc.samsungmobile.com/SM-G781B/XEO/doc.html",
        },
      ],
    },
  };
  assert.equal(
    matchVendorSupport(withAlias, "samsung", "Galaxy S20 FE (Exynos)")?.endsAt,
    "2025-11-04",
  );
});

test("Nokia's own product page supports a model match", () => {
  assert.equal(
    matchVendorSupport(snapshot, "nokia", "Nokia C210")?.endsAt,
    "2025-09-14",
  );
});

test("a device alias can match when its names agree on the date", () => {
  const withAlias: VendorSupportSnapshot = {
    ...snapshot,
    products: {
      ...snapshot.products,
      motorola: [
        {
          label: "Moto G77 power",
          eol: "2029-04-30",
          link: "https://en-us.support.motorola.com/g77-power",
        },
        {
          label: "Moto G34 5G",
          eol: "2027-01-31",
          link: "https://en-us.support.motorola.com/g34",
        },
        {
          label: "Moto G45 5G",
          eol: "2026-09-30",
          link: "https://en-us.support.motorola.com/g45",
        },
      ],
    },
  };
  assert.equal(
    matchVendorSupportForNames(withAlias, "motorola", [
      "moto g37j",
      "moto g77 power",
    ])?.support.endsAt,
    "2029-04-30",
  );
  assert.equal(
    matchVendorSupportForNames(withAlias, "motorola", [
      "Moto G34 5G / G45 5G",
      "Moto G45 5G",
    ]),
    null,
  );
});

test("Nokia 9 matches the Nokia 9 Pureview entry", () => {
  const withNokia: VendorSupportSnapshot = {
    ...snapshot,
    products: {
      ...snapshot.products,
      nokia: [
        {
          label: "Nokia 9 Pureview",
          eol: "2022-03-01",
          link: "https://www.nokia.com/phones/en_int/nokia-9-pureview",
        },
      ],
    },
  };
  assert.equal(
    matchVendorSupport(withNokia, "nokia", "Nokia 9")?.endsAt,
    "2022-03-01",
  );
});

test("two entries that disagree leave the date unrecorded", () => {
  assert.equal(matchVendorSupport(snapshot, "samsung", "Galaxy A16"), null);
});

test("a name that does not match exactly is not guessed", () => {
  assert.equal(matchVendorSupport(snapshot, "fairphone", "Fairphone 4"), null);
  assert.equal(matchVendorSupport(snapshot, "fairphone", null), null);
});

test("a non-Latin variant is left unrecorded rather than stripped to a match", () => {
  assert.equal(
    matchVendorSupport(snapshot, "oneplus", "OnePlus 11 5G 中国版"),
    null,
  );
});

test("the snapshot audit accepts a fresh, complete snapshot", () => {
  const audit = auditVendorSupport(
    snapshot,
    new Date("2026-12-05T00:00:00.000Z"),
    30,
  );
  assert.deepEqual(audit.problems, []);
  assert.equal(audit.ageDays, 4);
});

test("the snapshot audit fails when it goes stale or loses a product", () => {
  const stale = auditVendorSupport(
    snapshot,
    new Date("2027-02-01T00:00:00.000Z"),
    30,
  );
  assert.ok(stale.problems.some((problem) => problem.includes("days old")));

  const missing = auditVendorSupport(
    { ...snapshot, products: { ...snapshot.products, fairphone: [] } },
    new Date("2026-12-05T00:00:00.000Z"),
    30,
  );
  assert.ok(missing.problems.some((problem) => problem.includes("fairphone")));
});
