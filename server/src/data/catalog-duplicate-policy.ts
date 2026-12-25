/**
 * Cross-vendor catalogue rows sharing a codename and model name are normally
 * suspicious, but these codenames are deliberately kept under each retail
 * vendor: the Play catalogue lists them as separate branded products (ODM
 * twins, carrier variants or regional white-label TVs). Only codenames listed
 * here are accepted; a new unexplained collision still surfaces in the audit.
 */
export const ACCEPTED_DUPLICATE_CODENAMES: Record<string, string> = {
  a9_pro: "ODM/rebrand twins: Blackview A9 Pro and UMIDIGI A9 Pro",
  af9020: "ODM/rebrand twins: benco Y50 and Lava Y50",
  af9030: "ODM/rebrand twins: benco Y30 and Lava benco Y30",
  bruno: "Regional white-label TV branding: EKO and JVC",
  c10_pro: "ODM/rebrand twins: Oukitel C10 Pro and FOXXD C10 Pro",
  c17_pro: "ODM/rebrand twins: FOSSiBOT C17 Pro and Oukitel C17 Pro",
  c6_pro: "ODM/rebrand twins: CWOWDEFU C6 Pro and Oukitel C6 Pro",
  diablo_lte: "Carrier/retail brands: Orange Idol S and TCL Idol S",
  dongnae: "Regional white-label TV branding: Caixun, Sansui and Smart-Tech TV",
  elite_a6: "ODM/rebrand twins: Sky and Sky Devices Elite A6",
  elite_us_t8: "ODM/rebrand twins: Sky and Sky Devices Elite T8",
  f52a: "Unrelated models sharing a codename: Fujitsu arrows NX9 F-52A and Mobicel F52",
  ftj161b: "ODM/rebrand twins: Plusone and FREETEL Samurai Rei",
  globe_ap: "Regional white-label TV branding: Panasonic and Skyworth",
  guandu: "Regional white-label TV branding: Sharp, Thomson and Hyundai",
  hero_x: "ODM/rebrand twins: Camfone Hero X and MobiCell HERO X",
  las: "ODM/rebrand twins: Tesla LEAP-S1 and Thomson LEAP-S1",
  le9920_p: "ODM/rebrand twins: benco v7 and Lava V7",
  martin: "Regional white-label TV branding: JVC, Blaupunkt, Sharp and Thomson",
  mid8005: "ODM/rebrand twins: DigiLand NS-P16AT08 and Insignia NS-P16AT08",
  nippori:
    "Regional white-label TV branding: Haier, Konka, Blaupunkt, EKO and Kogan",
  note_10: "ODM/rebrand twins: Hafury Note 10 and Ulefone Note 10",
  note_12: "ODM/rebrand twins: SparX Note 12 and Ulefone Note 12",
  note_14: "ODM/rebrand twins: Digit Note 14 and Ulefone Note 14",
  note_15: "ODM/rebrand twins: Hotwav Note 15 and Ulefone Note 15",
  note_16: "ODM/rebrand twins: Digit, ENV and Hotwav Note 16",
  note_20: "ODM/rebrand twins: Cubot Note 20 and Digit Note 20",
  note_8: "ODM/rebrand twins: Cubot Note 8 and Ulefone Note 8",
  nola_fun_3: "Carrier/retail brands: itel and Orange Nola fun 3",
  p10000_pro:
    "ODM/rebrand twins: iHunt Titan P10000 Pro and Blackview P10000 Pro",
  p6_pro: "ODM/rebrand twins: Allview P6 Pro and Symphony P6 Pro",
  p6t: "ODM/rebrand twins: Anyreal Tab E3 Max and Doogee Tab E3 Max",
  pad_12: "ODM/rebrand twins: Hotwav Pad 12 and Lesia Pad 12",
  patrick: "Regional white-label TV branding: Kanji and Master-G",
  p7_pro: "ODM/rebrand twins: Allview P7 Pro and Symphony P7 Pro",
  p8_pro: "ODM/rebrand twins: Allview P8 Pro and Symphony P8 Pro",
  pilot_2: "ODM/rebrand twins: Blackview Pilot 2 and OSCAL Pilot 2",
  power_2: "ODM/rebrand twins: Leagoo Power 2 and Ulefone Power 2",
  power_3: "ODM/rebrand twins: Fero Power 3 and Ulefone Power 3",
  power_5: "ODM/rebrand twins: Ulefone Power 5 and UMIDIGI Power 5",
  power_5s: "ODM/rebrand twins: Ulefone Power 5S and UMIDIGI Power 5S",
  qsmart_lt900: "ODM/rebrand twins: QMobile LT900 and QSmart LT900",
  r1_lite: "ODM/rebrand twins: iLa Mobile R1 Lite and Lava R1LITE",
  r1_plus: "ODM/rebrand twins: BLU R1 Plus and MobiCell R1 Plus",
  rmq: "ODM/rebrand twins: Strong LEAP-S3 PRO and Skyworth LEAP-S3pro",
  s2_pro: "ODM/rebrand twins: QMobile S2 Pro and UMIDIGI S2 Pro",
  s431: "ODM/rebrand twins: Quantum S431 Mini and Positivo S431 Twist Mini",
  s5_pro: "ODM/rebrand twins: FOSSiBOT S5 Pro and UMIDIGI S5 Pro",
  s8_pro: "ODM/rebrand twins: Tech 4u S8 Pro and Ulefone S8 Pro",
  sepolia:
    "Regional white-label TV branding: JVC, Kogan, HP, Kodak, Sansui and Tesla",
  stanford:
    "Unrelated models sharing a codename: Aconatic ACONATIC and Lanix NA",
  sunrise_can: "Retail brands: 10.or and TCL 60 XE NXTPAPER 5G",
  t3_pro: "ODM/rebrand twins: iData, Sunmi and Vernee T3 Pro",
  t7_pro: "Unrelated models sharing a codename: Magch T7 and Hotwav T7 Pro",
  tab_10: "ODM/rebrand twins: Blackview Tab 10 and Cubot Tab 10",
  tamachi: "Regional white-label TV branding: Blaupunkt and JVC",
  tf10mk1_3: "ODM/rebrand twins: ECS TF10MK1 and Mecer TF10MK1",
  tr10cs1_12: "ODM/rebrand twins: ECS TR10CS1 and i-Buddie TR10CS1",
  vision_1: "ODM/rebrand twins: GFive Vision 1 and Vision Vision 1",
  "vtl-202301": "ODM/rebrand twins: Vertu and ZTE METAVERTU 2",
  x10a: "Unrelated models sharing a codename: DragonTouch X10 and Sony Xperia X10",
  yda: "ODM/rebrand twins: Skyworth Leap-S3 and Thomson LEAP-S3+",
  yeongdeungpo:
    "Regional white-label TV branding: Blaupunkt, EKO, Kogan, Walton, Tesla and Qilive",
  ypy_l700: "Regional brands: Positivo Ypy Kids and Positivo BGH Ypy",
  yyc: "ODM/rebrand twins: Mecool KM2 PLUS and Strong KM2 PLUS DELUXE",
};

export function isAcceptedDuplicateCodename(codename: string): boolean {
  return codename.toLowerCase() in ACCEPTED_DUPLICATE_CODENAMES;
}
