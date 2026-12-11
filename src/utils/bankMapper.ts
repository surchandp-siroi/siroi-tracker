export const BANK_LOGOS: Record<string, string> = {
  "airp": "Airtel Payments Bank",
  "aubl": "AU Small Finance Bank Limited",
  "barb": "Bank of Baroda",
  "bdbl": "Bandhan Bank",
  "bkid": "Bank of India",
  "cbin": "Central Bank of India",
  "ciub": "City Union Bank",
  "cnrb": "Canara Bank",
  "csbk": "CSB Bank Limited",
  "dcbl": "DCB Bank Limited",
  "dlxb": "Dhanalakshmi Bank",
  "esmf": "ESAF Small Finance Bank",
  "fdrl": "Federal Bank",
  "fino": "FINO Payments Bank",
  "hdfc": "HDFC Bank",
  "ibkl": "IDBI Bank",
  "icic": "ICICI Bank Limited",
  "idfb": "IDFC First Bank Limited",
  "idib": "Indian Bank",
  "indb": "IndusInd Bank",
  "ioba": "Indian Overseas Bank",
  "jaka": "Jammu and Kashmir Bank",
  "jiop": "Jio Payments Bank",
  "karb": "Karnataka Bank Limited",
  "kkbk": "Kotak Mahindra Bank Limited",
  "kvbl": "Karur Vysya Bank",
  "mahb": "Bank of Maharashtra",
  "ntbl": "The Nainital Bank Limited",
  "psib": "Punjab and Sind Bank",
  "punb": "Punjab National Bank",
  "pytm": "Paytm Payments Bank",
  "ratn": "RBL Bank Limited",
  "sbin": "State Bank of India",
  "scbl": "Standard Chartered Bank",
  "sibl": "South Indian Bank",
  "tmbl": "Tamilnad Mercantile Bank Limited",
  "ubin": "Union Bank of India",
  "ucba": "UCO Bank",
  "ujvn": "Ujjivan Small Finance Bank Ltd",
  "utib": "Axis Bank",
  "yesb": "Yes Bank",
};

/**
 * Direct asset paths for NBFCs, fintech lenders, and spelling variants
 * (prefers SVG where available, falls back to official transparent PNG emblems).
 */
const CUSTOM_LENDER_LOGOS: Record<string, string> = {
  // Banks & common short names
  "au small finance bank": "/banks/aubl.svg",
  "idfc first bank": "/banks/idfb.svg",
  "idfc bank": "/banks/idfb.svg",
  "idfc": "/banks/idfb.svg",
  "icici bank": "/banks/icic.svg",
  "icici": "/banks/icic.svg",
  "hdfc bank": "/banks/hdfc.svg",
  "hdfc": "/banks/hdfc.svg",
  "kotak mahindra bank": "/banks/kkbk.svg",
  "kotak bank": "/banks/kkbk.svg",
  "punjab & sind bank": "/banks/psib.svg",
  "sbi": "/banks/sbin.svg",
  "state bank of india (sbi)": "/banks/sbin.svg",
  "pnb": "/banks/punb.svg",
  "punjab national bank (pnb)": "/banks/punb.svg",
  "bob": "/banks/barb.svg",
  "bank of baroda (bob)": "/banks/barb.svg",
  "boi": "/banks/bkid.svg",
  "bank of india (boi)": "/banks/bkid.svg",
  "canara bank": "/banks/cnrb.svg",
  "union bank of india": "/banks/ubin.svg",
  "indian bank": "/banks/idib.svg",
  "central bank of india": "/banks/cbin.svg",
  "indian overseas bank": "/banks/ioba.svg",
  "uco bank": "/banks/ucba.svg",
  "bank of maharashtra": "/banks/mahb.svg",
  "axis finance": "/banks/utib.svg",
  "axis finanace": "/banks/utib.svg",
  "indusind bank": "/banks/indb.svg",
  "indusind": "/banks/indb.svg",
  "yes bank": "/banks/yesb.svg",
  "manipur rural bank": "/banks/mrb.png",

  // NBFCs & Fintech Lenders
  "cholamandalam": "/banks/chola.png",
  "chola": "/banks/chola.png",
  "chola mandalam": "/banks/chola.png",
  "chola mondoloam": "/banks/chola.png",
  "smfg india": "/banks/smfg.svg",
  "smfg india credit": "/banks/smfg.svg",
  "smfg": "/banks/smfg.svg",
  "finnable": "/banks/finnable.svg",
  "l&t": "/banks/lnt.svg",
  "l& t": "/banks/lnt.svg",
  "l&t finance": "/banks/lnt.svg",
  "bajaj finserv": "/banks/bajaj.svg",
  "bajaj finserve": "/banks/bajaj.svg",
  "bajaj market": "/banks/bajaj.svg",
  "tata capital": "/banks/tata.svg",
  "aditya birla": "/banks/adityabirla.png",
  "aditya birla finance": "/banks/adityabirla.png",
  "aditya birla capital": "/banks/adityabirla.png",
  "credit saison": "/banks/creditsaison.svg",
  "credit siason": "/banks/creditsaison.svg",
  "credit seassion": "/banks/creditsaison.svg",
  "credit sassion": "/banks/creditsaison.svg",
  "slice": "/banks/slice.svg",
  "poonawalla fincorp": "/banks/poonawalla.png",
  "poonawala": "/banks/poonawalla.png",
  "poonawalla": "/banks/poonawalla.png",
  "incred": "/banks/incred.svg",
  "incread": "/banks/incred.svg",
  "incred finance": "/banks/incred.svg",
  "piramal capital": "/banks/piramal.png",
  "piramal finance": "/banks/piramal.png",
  "piramal": "/banks/piramal.png",
  "godrej capital": "/banks/godrej.svg",
  "godrej": "/banks/godrej.svg",
  "indifi": "/banks/indifi.svg",
  "siroi": "/logo-transparent.svg",
};

/**
 * Returns the logo path (SVG or PNG) for a given bank or NBFC name, or null if not found.
 */
export const getBankLogoPath = (bankName: string): string | null => {
  if (!bankName) return null;

  const normalizedInput = bankName.toLowerCase().replace(/\s+/g, " ").trim();

  if (CUSTOM_LENDER_LOGOS[normalizedInput]) {
    return CUSTOM_LENDER_LOGOS[normalizedInput];
  }

  // 1. Try exact matches in BANK_LOGOS
  for (const [key, name] of Object.entries(BANK_LOGOS)) {
    const normalizedName = name.toLowerCase().trim();
    if (normalizedName === normalizedInput) {
      return `/banks/${key}.svg`;
    }
  }

  // 2. Partial matches in CUSTOM_LENDER_LOGOS (longest key first to avoid false hits)
  const sortedCustom = Object.entries(CUSTOM_LENDER_LOGOS).sort((a, b) => b[0].length - a[0].length);
  for (const [key, path] of sortedCustom) {
    if (key.length >= 4 && normalizedInput.includes(key)) {
      return path;
    }
  }

  // 3. Partial matches in BANK_LOGOS (longest name first)
  const sortedBanks = Object.entries(BANK_LOGOS).sort((a, b) => b[1].length - a[1].length);
  for (const [key, name] of sortedBanks) {
    const normalizedName = name.toLowerCase().trim();
    if (normalizedName.includes(normalizedInput) || normalizedInput.includes(normalizedName)) {
      return `/banks/${key}.svg`;
    }
  }

  return null;
};
