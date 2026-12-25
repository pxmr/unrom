/**
 * Cross-vendor catalogue rows sharing a codename and model name are normally
 * suspicious, but these codenames are deliberately kept under each retail
 * vendor: the Play catalogue lists them as separate branded products (ODM
 * twins, carrier variants or regional white-label TVs). Only codenames listed
 * here are accepted; a new unexplained collision still surfaces in the audit.
 */
export const ACCEPTED_DUPLICATE_CODENAMES: Record<string, string> = {
  a9_pro: "ODM/rebrand twins: Blackview A9 Pro and UMIDIGI A9 Pro",
  diablo_lte: "Carrier/retail brands: Orange Idol S and TCL Idol S",
  guandu: "Regional white-label TV branding: Sharp, Thomson and Hyundai",
  martin: "Regional white-label TV branding: JVC, Blaupunkt, Sharp and Thomson",
  note_15: "ODM/rebrand twins: Hotwav Note 15 and Ulefone Note 15",
  note_8: "ODM/rebrand twins: Cubot Note 8 and Ulefone Note 8",
  nola_fun_3: "Carrier/retail brands: itel and Orange Nola fun 3",
  p10000_pro:
    "ODM/rebrand twins: iHunt Titan P10000 Pro and Blackview P10000 Pro",
  p6_pro: "ODM/rebrand twins: Allview P6 Pro and Symphony P6 Pro",
  p7_pro: "ODM/rebrand twins: Allview P7 Pro and Symphony P7 Pro",
  p8_pro: "ODM/rebrand twins: Allview P8 Pro and Symphony P8 Pro",
  pilot_2: "ODM/rebrand twins: Blackview Pilot 2 and OSCAL Pilot 2",
  power_5: "ODM/rebrand twins: Ulefone Power 5 and UMIDIGI Power 5",
  power_5s: "ODM/rebrand twins: Ulefone Power 5S and UMIDIGI Power 5S",
  r1_plus: "ODM/rebrand twins: BLU R1 Plus and MobiCell R1 Plus",
  s2_pro: "ODM/rebrand twins: QMobile S2 Pro and UMIDIGI S2 Pro",
  sunrise_can: "Retail brands: 10.or and TCL 60 XE NXTPAPER 5G",
  tab_10: "ODM/rebrand twins: Blackview Tab 10 and Cubot Tab 10",
  tamachi: "Regional white-label TV branding: Blaupunkt and JVC",
};

export function isAcceptedDuplicateCodename(codename: string): boolean {
  return codename.toLowerCase() in ACCEPTED_DUPLICATE_CODENAMES;
}
