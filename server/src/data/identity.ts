// Device identity. A codename is only unique per vendor (manufacturer), not
// globally. For example, `sirius` is both a Sony and a Xiaomi device, so devices are
// keyed by `(vendor, codename)`. Vendors are derived from the marketing brand
// sources report; `null` means the source omitted it and it is inherited from
// the same codename elsewhere.
//
// Canonical casing follows the most authoritative source for each device
// (LineageOS / PixelExperience / Evolution X where available).
export const CANONICAL_CODENAMES: Record<string, string> = {
  dubai: "dubai",
  Dubai: "dubai",
  f62: "f62",
  F62: "f62",
  miami: "miami",
  Miami: "miami",
  Pong: "Pong",
  pong: "Pong",
  Spacewar: "Spacewar",
  spacewar: "Spacewar",
  drg: "DRG",
  DRG: "DRG",
  pl2: "PL2",
  PL2: "PL2",
  rmx1971: "RMX1971",
  RMX1971: "RMX1971",
  Mi439: "Mi439",
  mi439: "Mi439",
  Tetris: "Tetris",
  tetris: "Tetris",
  asteroids: "asteroids",
  Asteroids: "asteroids",
};

// Marketing brand (as reported by sources) → manufacturer. Casing variants are
// folded here rather than in the data so brand casing stays canonical.
const VENDOR_BY_BRAND: Record<string, string> = {
  "10.or": "10or",
  "10or": "10or",
  amazon: "amazon",
  ark: "ark",
  asus: "asus",
  ayn: "ayn",
  "banana pi": "bananapi",
  bluefox: "bluefox",
  bq: "bq",
  daylight: "daylight",
  droidlogic: "droidlogic",
  dynalink: "dynalink",
  essential: "essential",
  "f(x)tec": "fxtec",
  fairphone: "fairphone",
  fcnt: "fcnt",
  freebox: "freebox",
  genric: "generic",
  gm: "gm",
  google: "google",
  hardkernel: "hardkernel",
  honor: "huawei",
  htc: "htc",
  huawei: "huawei",
  infinix: "infinix",
  itel: "itel",
  jiayu: "jiayu",
  leeco: "leeco",
  lenovo: "lenovo",
  lg: "lg",
  lge: "lg",
  meizu: "meizu",
  mi: "xiaomi",
  micromax: "micromax",
  mobvoi: "mobvoi",
  motorola: "motorola",
  moto: "motorola",
  nextbit: "nextbit",
  nintendo: "nintendo",
  nokia: "nokia",
  nothing: "nothing",
  nubia: "nubia",
  nvidia: "nvidia",
  "onn.": "walmart",
  onn: "walmart",
  oneplus: "oneplus",
  oppo: "oppo",
  osom: "osom",
  poco: "xiaomi",
  "poco & redmi": "xiaomi",
  pocophone: "xiaomi",
  "planet computers": "planetcomputers",
  qualcomm: "qualcomm",
  rabbit: "rabbit",
  radxa: "radxa",
  rakuten: "rakuten",
  "rakuten / tinno": "rakuten",
  razer: "razer",
  realme: "realme",
  redmi: "xiaomi",
  "retroid pocket": "retroid",
  samsung: "samsung",
  sdmc: "sdmc",
  shift: "shift",
  smartisan: "smartisan",
  smartron: "smartron",
  solana: "solana",
  sony: "sony",
  tecno: "tecno",
  teracube: "teracube",
  ticwatch: "mobvoi",
  ulefone: "ulefone",
  vsmart: "vsmart",
  walmart: "walmart",
  wileyfox: "wileyfox",
  wingtech: "wingtech",
  xiaomi: "xiaomi",
  yandex: "yandex",
  yu: "yu",
  zinwa: "zinwa",
  zte: "zte",
  zuk: "lenovo",

  // Play catalogue brands beyond the original set. Only brands whose product
  // identity is clear are mapped; unknown retail/carrier names stay excluded
  // rather than becoming guessed vendors.
  "tct (alcatel)": "tcl",
  "sony ericsson": "sony",
  "sky devices": "skydevices",
  "cherry mobile": "cherrymobile",
  "advan digital": "advan",
  advan: "advan",
  bqru: "bq",
  "g-tab": "gtab",
  "kruger&matz": "krugerandmatz",
  "x-tigi": "xtigi",
  acer: "acer",
  advance: "advance",
  alcatel: "tcl",
  aiwa: "aiwa",
  alldocube: "alldocube",
  allview: "allview",
  anydata: "anydata",
  archos: "archos",
  auchan: "auchan",
  azumi: "azumi",
  benq: "benq",
  blaupunkt: "blaupunkt",
  blackview: "blackview",
  blu: "blu",
  bmax: "bmax",
  bmobile: "bmobile",
  casper: "casper",
  coolpad: "coolpad",
  condor: "condor",
  cubot: "cubot",
  danew: "danew",
  dexp: "dexp",
  digma: "digma",
  doogee: "doogee",
  evercoss: "evercoss",
  fly: "fly",
  fujitsu: "fujitsu",
  ghia: "ghia",
  gigaset: "gigaset",
  gionee: "gionee",
  haier: "haier",
  hisense: "hisense",
  honeywell: "honeywell",
  hotwav: "hotwav",
  hp: "hp",
  hurricane: "hurricane",
  hyundai: "hyundai",
  ihunt: "ihunt",
  infocus: "infocus",
  inoi: "inoi",
  intex: "intex",
  irbis: "irbis",
  jvc: "jvc",
  kalley: "kalley",
  kenshi: "kenshi",
  klipad: "klipad",
  kyocera: "kyocera",
  lanix: "lanix",
  lava: "lava",
  logicom: "logicom",
  maxwest: "maxwest",
  mediacom: "mediacom",
  medion: "medion",
  mintt: "mintt",
  mobicell: "mobicell",
  mobiwire: "mobiwire",
  multilaser: "multilaser",
  myphone: "myphone",
  nec: "nec",
  nuu: "nuu",
  orange: "orange",
  oscal: "oscal",
  oukitel: "oukitel",
  panasonic: "panasonic",
  pantech: "pantech",
  philips: "philips",
  plimpton: "plimpton",
  polaroid: "polaroid",
  positivo: "positivo",
  premio: "premio",
  prestigio: "prestigio",
  pritom: "pritom",
  qmobile: "qmobile",
  rca: "rca",
  reeder: "reeder",
  relndoo: "relndoo",
  sharp: "sharp",
  stylo: "stylo",
  symphony: "symphony",
  tcl: "tcl",
  teclast: "teclast",
  thomson: "thomson",
  umidigi: "umidigi",
  vestel: "vestel",
  vertex: "vertex",
  vivo: "vivo",
  vodafone: "vodafone",
  vonino: "vonino",
  vortex: "vortex",
  walton: "walton",
  wiko: "wiko",
  zebra: "zebra",
  zuum: "zuum",

  // Next Play catalogue tier, ordered by excluded group count at the time of
  // addition. Each brand is a distinct vendor/retailer with clear identity;
  // parent aliases (iQOO, Onn (Walmart), General Mobile) fold to their
  // manufacturer/platform vendor instead of becoming separate vendors.
  "general mobile": "gm",
  "onn (walmart)": "walmart",
  iqoo: "vivo",
  karbonn: "karbonn",
  ipro: "ipro",
  peicheng: "peicheng",
  cwowdefu: "cwowdefu",
  "logic mobility": "logicmobility",
  digiland: "digiland",
  corn: "corn",
  fossibot: "fossibot",
  masstel: "masstel",
  spc: "spc",
  epikone: "epikone",
  ikumobile: "ikumobile",
  techpad: "techpad",
  veidoo: "veidoo",
  "vgo tel": "vgotel",
  atozee: "atozee",
  compaq: "compaq",
  foxxd: "foxxd",
  awow: "awow",
  iris_ohyama: "irisohyama",
  vankyo: "vankyo",
  dragontouch: "dragontouch",
  kodak: "kodak",
  konka: "konka",
  toshiba: "toshiba",
  "elo touch": "elotouch",
  ematic: "ematic",
  gtel: "gtel",
  hipstreet: "hipstreet",
  navon: "navon",
  starlight: "starlight",
  svitoo: "svitoo",
  kogan: "kogan",
  "packard bell": "packardbell",
  raemond: "raemond",
  ruio: "ruio",
  apolosign: "apolosign",
  contixo: "contixo",
  iris: "iris",
  leagoo: "leagoo",
  movitel: "movitel",
  philco: "philco",
  qilive: "qilive",
  "sigma mobile": "sigmamobile",
  benco: "benco",
  colorroom: "colorroom",
  kenxinda: "kenxinda",
  vasoun: "vasoun",
  yestel: "yestel",

  // Next Play catalogue tier (brands with at least 25 excluded groups).
  // Same-brand spelling variants (ACE France/Global, SPC Mobile) fold into one
  // vendor; the rest keep their own identity.
  "ace france": "ace",
  "ace (global)": "ace",
  "spc mobile": "spc",
  hiking: "hiking",
  "ngm italia srl": "ngm",
  sparx: "sparx",
  weelikeit: "weelikeit",
  xgody: "xgody",
  "ag mobile": "agmobile",
  fusion5: "fusion5",
  "hot pepper": "hotpepper",
  iget: "iget",
  konrow: "konrow",
  "vid(cn)": "vid",
  "agm mobile": "agmmobile",
  altice: "altice",
  eko: "eko",
  explay: "explay",
  kazam: "kazam",
  lt_mobile: "ltmobile",
  nomi: "nomi",
  pioneer: "pioneer",
  atmpc: "atmpc",
  bluebird: "bluebird",
  neffos: "neffos",
  plaisio: "plaisio",
  sego: "sego",
  siragon: "siragon",
  tesla: "tesla",
  yezz: "yezz",
  goodtel: "goodtel",
  ibrit: "ibrit",
  invens: "invens",
  remdun: "remdun",
  toscido: "toscido",
  zonko: "zonko",
  azeyou: "azeyou",
  cepter: "cepter",
  hometech: "hometech",
  imin: "imin",
  imuz: "imuz",
  "pcd argentina": "pcd",
  peaq: "peaq",
  "point mobile": "pointmobile",
  anyreal: "anyreal",
  artel: "artel",
  clementoni: "clementoni",
  dialn: "dialn",
  evertek: "evertek",
  headwolf: "headwolf",
  hozoo: "hoozo",
  "ira (explore more)": "ira",
  krono: "krono",
  mobicel: "mobicel",
  mobiistar: "mobiistar",
  noblex: "noblex",
  proscan: "proscan",
  quantum: "quantum",
  umax: "umax",
  viewsonic: "viewsonic",
  gigabyte: "gigabyte",
  onerugged: "onerugged",
  rebecco: "rebecco",
  "stk(santok)": "stk",
  supersonic: "supersonic",
  "x-view": "xview",
  ziovo: "ziovo",
  laser: "laser",
  lexibook: "lexibook",
  lyf: "lyf",
  meize: "meize",
  mlab: "mlab",
  rebotai: "rebotai",
  sunmax: "sunmax",
  venturer: "venturer",
  verykool: "verykool",
  dmoao: "dmoao",
  energizer: "energizer",
  ergo: "ergo",
  "g-tide": "gtide",
  iball: "iball",
  krip: "krip",
  mecer: "mecer",
  "nyx mobile": "nyxmobile",
  sansui: "sansui",

  // Next Play catalogue tier (brands with 20-24 excluded groups). Same-brand
  // strings fold into one vendor; the rest keep their own identity.
  "mls innovation": "mls",
  "making life simple": "mls",
  "myphone (pl)": "myphone",
  aspera: "aspera",
  majestic: "majestic",
  newland: "newland",
  qsmart: "qsmart",
  skyworth: "skyworth",
  "sourcing creation": "sourcingcreation",
  suaat: "suaat",
  sugar: "sugar",
  tabwee: "tabwee",
  urovo: "urovo",
  blackfox: "blackfox",
  cidea: "cidea",
  crosscall: "crosscall",
  "denso wave": "densowave",
  elephone: "elephone",
  gsmart: "gsmart",
  helio: "helio",
  highscreen: "highscreen",
  idata: "idata",
  "kempler strauss": "kemplerstrauss",
  lesia: "lesia",
  "m-horse": "mhorse",
  opelmobile: "opelmobile",
  "tjd(sz)": "tjd",
  true: "true",
  aligator: "aligator",
  aoc: "aoc",
  byybuo: "byybuo",
  chainway: "chainway",
  chuwi: "chuwi",
  daewoo: "daewoo",
  deertime: "deertime",
  innjoo: "innjoo",
  proton: "proton",
  ruggear: "ruggear",
  "stf mobile": "stfmobile",
  vulcan: "vulcan",
  yuho: "yuho",
  "denver electronics": "denver",
  estar: "estar",
  figi: "figi",
  "m3 mobile": "m3mobile",
  maze_speed: "mazespeed",
  meanit: "meanit",
  mito: "mito",
  orbic: "orbic",
  polytron: "polytron",
  rhino: "rhino",
  sebbe: "sebbe",
  seuic: "seuic",
  stream: "stream",
  "t-mobile": "tmobile",
  winnovoo: "winnovoo",
  accent: "accent",
  "at&t": "att",
  athesi: "athesi",
  bush: "bush",
  dixon: "dixon",
  dl: "dl",
  doopro: "doopro",
  "future mobile technology": "futuremobile",
  homtom: "homtom",
  "i-buddie": "ibuddie",
  icraig: "icraig",
  iiif150: "iiif150",
  lephone: "lephone",
  mecool: "mecool",
  miray: "miray",
  paitanry: "paitanry",
  pixus: "pixus",
  ravoz: "ravoz",
  senwa: "senwa",
  "ujj(sz)": "ujj",
  unitech: "unitech",
  villaon: "villaon",
  vivax: "vivax",
};

// Manufacturer for a brand, or null when the source omitted/uses an unknown
// brand (the caller inherits it from the same codename elsewhere).
export function vendorForBrand(brand: string | null): string | null {
  if (!brand) return null;
  return VENDOR_BY_BRAND[brand.trim().toLowerCase()] ?? null;
}

// Fallback when a source omits the brand: derive it from the device name's
// leading token(s) (e.g. "Samsung Galaxy A53 5G" → samsung).
export function vendorForName(name: string | null): string | null {
  if (!name) return null;
  const words = name.trim().split(/\s+/);
  for (const count of [2, 1]) {
    const key = words.slice(0, count).join(" ").toLowerCase();
    const vendor = VENDOR_BY_BRAND[key];
    if (vendor) return vendor;
  }
  return null;
}

// A few codenames only ever appear without a brand. Seed their vendor so they
// do not fall into the `unknown` bucket. (Confirmed against the /e/OS device
// docs, LineageOS wiki, iodéOS and the ArrowOS build targets.)
const VENDOR_BY_CODENAME: Record<string, string> = {
  "2e": "teracube",
  "6781": "advan",
  a12nseea: "samsung",
  ansuz: "volla",
  beyond0qlte: "samsung",
  beyond1qlte: "samsung",
  beyond2qlte: "samsung",
  brax3: "brax",
  certus: "xiaomi",
  dream2lte: "samsung",
  dreamlte: "samsung",
  elish: "xiaomi",
  emerald: "teracube",
  ferrarri: "realme",
  // The Google Pixel 4; Xiaomi's POCO M7 5G also ships as `flame`, but its
  // rosters report the brand, so only the brand-less records inherit this.
  flame: "google",
  gm8_sprout: "gm",
  gs290: "gigaset",
  gs6_venus: "gigaset",
  katyusha: "xiaomi",
  lilac: "sony",
  m40dd: "samsung",
  maple_dsds: "sony",
  mimir: "volla",
  moonstone: "xiaomi",
  nashc: "realme",
  one: "murena",
  onyx: "xiaomi",
  oscar: "realme",
  patriot: "xiaomi",
  poplar_dsds: "sony",
  rimo02a: "smartron",
  rmp6768: "realme",
  rmx1901: "realme",
  rmx2081: "realme",
  rmx3371: "realme",
  sapphire: "xiaomi",
  sirius: "sony",
  tulip: "xiaomi",
  two: "murena",
  ulysse: "xiaomi",
  x2: "leeco",
  z3tc: "sony",
  z3tcw: "sony",
  zirconia: "teracube",
};

export function vendorForCodename(codename: string): string | null {
  return VENDOR_BY_CODENAME[codename.toLowerCase()] ?? null;
}

// Build targets that are not real devices: emulator images and the system
// images a project publishes for any Treble device. Dropping them keeps
// phantom rows out of `devices`.
export const EXCLUDED_CODENAMES = new Set<string>([
  "sdk_phone_x86_64",
  "opkona",
  // CipherOS's "Cipher Single System Image".
  "cssi",
]);

// Generic System Images run on any Project Treble device, so they are build
// targets, not devices. Sources spell them many ways (`gsi`, `gsi_gapps`,
// `gsi_arm64`, `treble_gsi`, ...), so match the shape rather than a fixed list.
const NON_DEVICE_PATTERN = /(^|[_-])gsi([_-]|$)|^treble([_-]|$)/i;

// Emulator images come from Play's catalogue as well as from rosters:
// `generic_x86_64`, `generic_x86_arm`, `emu64xa`, `sdk_gphone64_x86_64`.
const EMULATOR_PATTERN = /^(generic_|emu\d|sdk_gphone|sdk_phone)/i;

/** True for emulator images, GSIs and other unified build targets. */
export function isExcludedCodename(codename: string): boolean {
  const value = codename.trim();
  return (
    EXCLUDED_CODENAMES.has(value.toLowerCase()) ||
    NON_DEVICE_PATTERN.test(value) ||
    EMULATOR_PATTERN.test(value)
  );
}

export const UNKNOWN_VENDOR = "unknown";

// Some sources pack several codenames into one entry with "/", because one
// build covers several variants (e.g. `ginkgo/willow` = Redmi Note 8 / 8T).
// Every part is a device of its own, so keep them all. Only tokens that are not
// codenames (`in`, a region marker in `raphael/in`) are dropped.
const COMBINED_CODENAMES: Record<string, string[]> = {
  "ginkgo/willow": ["ginkgo", "willow"],
  "haydnin/haydn": ["haydnin", "haydn"],
  "mojito/sunny": ["mojito", "sunny"],
  "raphael/in": ["raphael"],
  "sapphire/sapphiren": ["sapphire", "sapphiren"],
  "vayu/bhima": ["vayu", "bhima"],
};

export function expandCodename(codename: string): string[] {
  const combined = COMBINED_CODENAMES[codename.trim()];
  if (combined) return combined;
  if (!codename.includes("/")) return [codename];
  return codename
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);
}

const CODENAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function isValidCodename(codename: string): boolean {
  return CODENAME_PATTERN.test(codename);
}

// A compatibility group is the set of codenames a single build is valid for.
// It is symmetric by construction: `TARGET_OTA_ASSERT_DEVICE := sweet,sweetin`
// in the unified device tree means a build named either codename accepts both.
// Groups below are verified from the build tree, so they do not depend on a
// roster mentioning every member. A build named any member covers the group.
export interface CoverageGroup {
  vendor: string;
  members: string[];
  source: "verified" | "declared";
  evidence: string;
}

export const VERIFIED_GROUPS: CoverageGroup[] = [
  {
    vendor: "xiaomi",
    members: ["sweet", "sweetin"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_sweet BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := sweet,sweetin",
  },
  {
    vendor: "xiaomi",
    members: ["mojito", "sunny"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_mojito BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := mojito,sunny",
  },
  {
    vendor: "xiaomi",
    members: ["ginkgo", "willow"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_ginkgo BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := ginkgo,willow",
  },
  {
    vendor: "xiaomi",
    members: ["vayu", "bhima"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_vayu BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := vayu,bhima",
  },
  {
    vendor: "xiaomi",
    members: ["haydn", "haydnin"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_haydn BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := haydn,haydnin",
  },
  {
    vendor: "xiaomi",
    members: ["alioth", "aliothin"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_alioth BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := alioth,aliothin",
  },
  {
    vendor: "xiaomi",
    members: ["davinci", "davinciin"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_davinci BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := davinci,davinciin",
  },
  {
    vendor: "xiaomi",
    members: ["sky", "skyin"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_sky BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := sky, skyin",
  },
  {
    vendor: "xiaomi",
    members: ["marble", "marblein"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_marble BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := marble,marblein",
  },
  {
    vendor: "xiaomi",
    members: ["phoenix", "phoenixin"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_phoenix BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := phoenix,phoenixin",
  },
  {
    vendor: "xiaomi",
    members: ["surya", "karna"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_surya BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := surya,karna",
  },
  {
    vendor: "xiaomi",
    members: ["miatoll", "curtana", "joyeuse", "excalibur", "gram"],
    source: "verified",
    evidence:
      "crdroidandroid/android_device_xiaomi_miatoll BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := curtana,excalibur,gram,joyeuse,miatoll",
  },
  {
    vendor: "xiaomi",
    members: ["lime", "lemon", "pomelo", "citrus"],
    source: "verified",
    evidence:
      "aospa-lime/android_device_xiaomi_lime BoardConfig.mk: TARGET_OTA_ASSERT_DEVICE := lime,lemon,pomelo,citrus",
  },
];

// Groups a source declares (its roster groups the codenames) but whose build we
// have not checked yet. Rosters that pack codenames as `a/b` are handled
// automatically; these are declared through an alternate field.
export const DECLARED_GROUPS: CoverageGroup[] = [
  {
    vendor: "xiaomi",
    members: ["courbet", "courbetin"],
    source: "declared",
    evidence: "PixelOS codename_alt: courbet/courbetin",
  },
  {
    vendor: "samsung",
    members: ["f62", "m62"],
    source: "declared",
    evidence: "PixelOS codename_alt: f62/m62",
  },
];

// Within a vendor, some sources use a different codename for the same device.
// LineageOS uses `xmsirius` for the Xiaomi Mi 8 SE because `sirius` is Sony's
// Xperia Z2; iodéOS uses `2e` for the Teracube 2e (2020 batch) that /e/OS calls
// `zirconia`. A rename is not a variant: the codenames denote the same device,
// so the edges merge. Map `(vendor, codename)` → canonical.
const VENDOR_CODENAME_ALIASES: Record<string, string> = {
  "google\0bramble-los": "bramble",
  "huawei\0HWMRD-M1": "madrid",
  "nothing\0phone1": "Spacewar",
  "nothing\0phone2": "Pong",
  "oneplus\0oneplus-nord-n30": "larry",
  "realme\0ferrari": "ferrarri",
  "teracube\u00002e": "zirconia",
  "xiaomi\0sirius": "xmsirius",
};

export function canonicalCodename(vendor: string, codename: string): string {
  return VENDOR_CODENAME_ALIASES[`${vendor}\0${codename}`] ?? codename;
}

// Display names for vendor slugs.
const VENDOR_NAMES: Record<string, string> = {
  "10or": "10.or",
  advan: "ADVAN",
  amazon: "Amazon",
  ark: "ARK",
  asus: "Asus",
  ayn: "AYN",
  bananapi: "Banana Pi",
  bluefox: "Bluefox",
  brax: "Brax",
  bq: "BQ",
  daylight: "Daylight",
  droidlogic: "DroidLogic",
  dynalink: "Dynalink",
  essential: "Essential",
  fairphone: "Fairphone",
  fcnt: "FCNT",
  freebox: "Freebox",
  fxtec: "F(x)tec",
  generic: "Generic",
  gigaset: "Gigaset",
  gm: "GM",
  google: "Google",
  hardkernel: "HardKernel",
  htc: "HTC",
  huawei: "Huawei",
  infinix: "Infinix",
  itel: "Itel",
  jiayu: "Jiayu",
  leeco: "LeEco",
  lenovo: "Lenovo",
  lg: "LG",
  meizu: "Meizu",
  micromax: "Micromax",
  mobvoi: "Mobvoi",
  motorola: "Motorola",
  murena: "Murena",
  nextbit: "Nextbit",
  nintendo: "Nintendo",
  nokia: "Nokia",
  nothing: "Nothing",
  nubia: "Nubia",
  nvidia: "NVIDIA",
  oneplus: "OnePlus",
  oppo: "OPPO",
  osom: "OSOM",
  planetcomputers: "Planet Computers",
  qualcomm: "Qualcomm",
  radxa: "Radxa",
  rakuten: "Rakuten",
  razer: "Razer",
  realme: "realme",
  retroid: "Retroid",
  samsung: "Samsung",
  sdmc: "SDMC",
  shift: "SHIFT",
  smartisan: "Smartisan",
  smartron: "Smartron",
  solana: "Solana",
  sony: "Sony",
  tecno: "TECNO",
  teracube: "Teracube",
  ulefone: "Ulefone",
  volla: "Volla",
  vsmart: "Vsmart",
  walmart: "Walmart",
  wileyfox: "Wileyfox",
  wingtech: "Wingtech",
  xiaomi: "Xiaomi",
  yandex: "Yandex",
  yu: "YU",
  zinwa: "Zinwa",
  zte: "ZTE",

  // Display names for Play catalogue brands whose title-case fallback differs.
  allview: "AllView",
  benq: "BenQ",
  blu: "BLU",
  bmax: "BMAX",
  bmobile: "BMobile",
  cherrymobile: "Cherry Mobile",
  dexp: "DEXP",
  doogee: "Doogee",
  gtab: "G-Tab",
  hp: "HP",
  ihunt: "iHunt",
  inoi: "INOI",
  jvc: "JVC",
  kenshi: "KENSHI",
  krugerandmatz: "Kruger & Matz",
  myphone: "myPhone",
  nec: "NEC",
  oscal: "OSCAL",
  qmobile: "QMobile",
  rca: "RCA",
  skydevices: "Sky Devices",
  tcl: "TCL",
  vivo: "vivo",
  xtigi: "X-TIGI",

  // Display names for the next Play catalogue tier.
  apolosign: "Apolosign",
  awow: "AWOW",
  colorroom: "COLORROOM",
  cwowdefu: "CWOWDEFU",
  dragontouch: "DragonTouch",
  elotouch: "ELO Touch",
  epikone: "EPIKONE",
  fossibot: "FOSSiBOT",
  foxxd: "FOXXD",
  ikumobile: "IkuMobile",
  irisohyama: "IRIS Ohyama",
  konka: "KONKA",
  logicmobility: "Logic Mobility",
  packardbell: "Packard Bell",
  peicheng: "PEICHENG",
  sigmamobile: "Sigma Mobile",
  spc: "SPC",
  svitoo: "SVITOO",
  vasoun: "VASOUN",
  vgotel: "Vgo Tel",
  yestel: "YesTeL",

  // Display names for the following Play catalogue tier.
  ace: "ACE",
  agmobile: "AG Mobile",
  agmmobile: "AGM Mobile",
  atmpc: "ATMPC",
  cepter: "CEPTER",
  dmoao: "DMOAO",
  goodtel: "GOODTEL",
  gtide: "G-TiDE",
  hotpepper: "Hot Pepper",
  iball: "iBall",
  ibrit: "iBRIT",
  iget: "iGET",
  imin: "iMin",
  imuz: "iMuz",
  ira: "IRA",
  kazam: "KAZAM",
  krip: "KRIP",
  ltmobile: "LT Mobile",
  lyf: "LYF",
  meize: "MEIZE",
  mobiistar: "MobiiStar",
  ngm: "NGM",
  nyxmobile: "NYX Mobile",
  onerugged: "ONERugged",
  pcd: "PCD",
  peaq: "PEAQ",
  plaisio: "Plaisio",
  pointmobile: "Point Mobile",
  rebotai: "RebotAi",
  sego: "SEGO",
  siragon: "Siragon",
  sparx: "SparX",
  stk: "STK",
  sunmax: "SUNMAX",
  supersonic: "SUPERSONIC",
  toscido: "TOSCIDO",
  umax: "Umax",
  verykool: "verykool",
  vid: "VID",
  viewsonic: "ViewSonic",
  weelikeit: "Weelikeit",
  xgody: "Xgody",
  xview: "X-View",
  yezz: "Yezz",
  ziovo: "ZIOVO",

  // Display names for the 20-24 group Play catalogue tier.
  att: "AT&T",
  aoc: "AOC",
  byybuo: "BYYBUO",
  chainway: "CHAINWAY",
  chuwi: "CHUWI",
  deertime: "DEERTiME",
  densowave: "Denso Wave",
  futuremobile: "Future Mobile Technology",
  gsmart: "GSmart",
  highscreen: "HighScreen",
  homtom: "HOMTOM",
  ibuddie: "i-Buddie",
  icraig: "iCraig",
  idata: "iData",
  iiif150: "IIIF150",
  innjoo: "InnJoo",
  kemplerstrauss: "KEMPLER STRAUSS",
  m3mobile: "M3 Mobile",
  mazespeed: "Maze Speed",
  mhorse: "M-Horse",
  miray: "MIRAY",
  mls: "MLS",
  opelmobile: "OpelMobile",
  paitanry: "PAITANRY",
  proton: "PROTON",
  ravoz: "RAVOZ",
  sebbe: "SEBBE",
  sourcingcreation: "Sourcing Creation",
  stfmobile: "STF Mobile",
  suaat: "SUAAT",
  tabwee: "TABWEE",
  tjd: "TJD",
  tmobile: "T-Mobile",
  ujj: "UJJ",
  villaon: "VILLAON",
};

export function vendorName(vendor: string): string {
  return (
    VENDOR_NAMES[vendor] ?? vendor.charAt(0).toUpperCase() + vendor.slice(1)
  );
}
