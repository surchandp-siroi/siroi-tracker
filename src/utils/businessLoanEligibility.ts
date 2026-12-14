import * as XLSX from "xlsx";

export type BusinessEligibilityProgram = "current" | "cc_od" | "gst";
export type AbbBasisMode = "excl_loans" | "gross";
export type BusinessLoanAccountSource = "current" | "savings" | "bt";

export interface BusinessObligationItem {
  id: string;
  loanType: string;
  lenderName: string;
  emiAmount: string;
  outstandingPrincipal: string;
  accountSource: BusinessLoanAccountSource;
  autoDetected?: boolean;
}

export interface BusinessLoanEligibilityState {
  program: BusinessEligibilityProgram;
  abbBasis: AbbBasisMode;
  selectedScenarioPct: 25 | 30 | 35 | 50;

  // Extracted / Editable Banking Statement Metrics (1-Year)
  positiveAbbExclLoans: number;
  positiveAbbExclLoansMonths: number;
  positiveAbbGross: number;
  positiveAbbGrossMonths: number;
  totalStatementMonths: number;

  creditTxnCount: number;
  debitTxnCount: number;
  totalCreditAmount: number;
  netCreditAmountColF: number;
  annualisedColG: number;
  creditUtilizationPct: number;

  // Banking Conduct & CIBIL
  cibilScore: number;
  inwardChequeBounces3m: number;
  inwardChequeBounces12m: number;
  emiBounces12m: number;

  // Interactive Gamified Terms (BoardUI Sliders)
  annualRoiPct: number;
  tenureMonths: number;

  // CC / OD Specific
  ccSanctionedLimit: number;
  ccDrawingPower: number;
  avgMonthlyCcInterest: number;

  // GST Specific
  annualGstTurnover: number;
  gstSurrogatePct: number;
  existingUnsecuredBlOutstanding: number;

  // Shared Sector Margin & FOIR (for CC & GST)
  sectorMarginPct: number;
  foirPct: number;

  // CIBIL Existing Loans (with Current A/c vs Savings A/c vs BT tagging)
  obligations: BusinessObligationItem[];

  // Metadata if parsed from an uploaded statement
  analyzedFileName?: string;
  analyzedAt?: string;
  detectedAccountHolder?: string;
  detectedBankName?: string;
}

export const BUSINESS_OBLIGATION_TYPES = [
  "Business Loan",
  "Home Loan",
  "2 Wheeler Loan",
  "4 Wheeler Loan",
  "Personal Loan",
  "Loan Against Property (LAP)",
  "Credit Card",
  "Gold Loan",
  "Machinery / Equipment Loan",
  "Other Obligation",
] as const;

export function defaultSectorMarginFor(sector?: string): number {
  const s = (sector || "").toLowerCase();
  if (s.includes("service") || s.includes("consult") || s.includes("health")) return 30;
  if (s.includes("manufact") || s.includes("process")) return 20;
  if (s.includes("trad") || s.includes("retail") || s.includes("wholesale")) return 10;
  return 15;
}

export const DEFAULT_BUSINESS_ELIGIBILITY_STATE: BusinessLoanEligibilityState = {
  program: "current",
  abbBasis: "excl_loans",
  selectedScenarioPct: 35,
  positiveAbbExclLoans: 0,
  positiveAbbExclLoansMonths: 0,
  positiveAbbGross: 0,
  positiveAbbGrossMonths: 0,
  totalStatementMonths: 12,
  creditTxnCount: 0,
  debitTxnCount: 0,
  totalCreditAmount: 0,
  netCreditAmountColF: 0,
  annualisedColG: 0,
  creditUtilizationPct: 0,
  cibilScore: 740,
  inwardChequeBounces3m: 0,
  inwardChequeBounces12m: 0,
  emiBounces12m: 0,
  annualRoiPct: 16.0,
  tenureMonths: 48,
  ccSanctionedLimit: 0,
  ccDrawingPower: 0,
  avgMonthlyCcInterest: 0,
  annualGstTurnover: 0,
  gstSurrogatePct: 15,
  existingUnsecuredBlOutstanding: 0,
  sectorMarginPct: 15,
  foirPct: 55,
  obligations: [],
};

/** Present Value (Max Loan Amount) for a given monthly EMI, annual ROI %, and tenure in months. */
export function pvFromEmi(monthlyEmi: number, annualRoiPct: number, tenureMonths: number): number {
  if (monthlyEmi <= 0 || tenureMonths <= 0) return 0;
  const r = annualRoiPct / 1200;
  if (r <= 0) return Math.round(monthlyEmi * tenureMonths);
  const pv = monthlyEmi * ((1 - Math.pow(1 + r, -tenureMonths)) / r);
  return Math.max(0, Math.round(pv));
}

/** Monthly EMI for a given loan amount, annual ROI %, and tenure in months. */
export function emiFromLoan(loanAmount: number, annualRoiPct: number, tenureMonths: number): number {
  if (loanAmount <= 0 || tenureMonths <= 0) return 0;
  const r = annualRoiPct / 1200;
  if (r <= 0) return Math.round(loanAmount / tenureMonths);
  const factor = Math.pow(1 + r, tenureMonths);
  return Math.max(0, Math.round((loanAmount * r * factor) / (factor - 1)));
}

export interface CurrentAccountScenarioResult {
  pct: 25 | 30 | 35 | 50;
  label: string;
  grossEmiCapacity: number;
  externalSavingsDeducted: number;
  netAvailableEmi: number;
  eligibleLoan: number;
  btoRatioPct: number;
  btoStatus: "none" | "below" | "healthy" | "stretch" | "above_cap";
}

export interface BusinessEligibilityComputed {
  // Obligations breakdown
  currentAccountEmis: number;
  externalSavingsEmis: number;
  btClosedEmis: number;
  totalBtPayoff: number;
  allActiveEmis: number;

  // CIBIL & Conduct
  cibilTier: "Prime" | "Standard" | "Cautious" | "High Risk";
  recommendedScenarioPct: 25 | 30 | 35 | 50;
  conductAlerts: Array<{ severity: "danger" | "warning"; message: string }>;

  // Current Account Results
  effectivePositiveAbb: number;
  effectivePositiveMonths: number;
  scenarios: CurrentAccountScenarioResult[];
  activeScenario: CurrentAccountScenarioResult;
  btoMin10: number;
  btoMax40: number;

  // CC / OD Results
  ccEffectiveLimit: number;
  ccAvgUtilized: number;
  ccUnutilizedCushion: number;
  ccLimitRotationRatio: number;
  ccUtilizationStatus: "healthy" | "tight" | "over_utilized";
  ccUtilizationFactor: number;
  ccNetAvailableEmi: number;
  ccEligibleLoan: number;

  // GST Results
  gstBankingCrossCheckPct: number;
  gstBankingMismatchWarning: boolean;
  gstEffectiveTurnover: number;
  gstSurrogateGross: number;
  gstSurrogateNetLoan: number;
  gstFoirMonthlyIncome: number;
  gstFoirNetEmi: number;
  gstFoirLoan: number;
  gstGoverningLoan: number;

  // Active Hero Summary (follows state.program)
  heroEligibleLoan: number;
  heroEstimatedEmi: number;
  heroNetCashInHand: number;
  heroSubtitle: string;
  heroBtoRatioPct: number;
}

export function computeBusinessLoanEligibility(
  state: BusinessLoanEligibilityState,
): BusinessEligibilityComputed {
  const currentAccountEmis = state.obligations
    .filter((o) => o.accountSource === "current")
    .reduce((sum, o) => sum + (Number(o.emiAmount) || 0), 0);

  const externalSavingsEmis = state.obligations
    .filter((o) => o.accountSource === "savings")
    .reduce((sum, o) => sum + (Number(o.emiAmount) || 0), 0);

  const btClosedEmis = state.obligations
    .filter((o) => o.accountSource === "bt")
    .reduce((sum, o) => sum + (Number(o.emiAmount) || 0), 0);

  const totalBtPayoff = state.obligations
    .filter((o) => o.accountSource === "bt")
    .reduce((sum, o) => sum + (Number(o.outstandingPrincipal) || 0), 0);

  const allActiveEmis =
    currentAccountEmis + externalSavingsEmis + (Number(state.avgMonthlyCcInterest) || 0);

  // CIBIL Tier & Recommended Scenario
  let cibilTier: BusinessEligibilityComputed["cibilTier"] = "Standard";
  let recommendedScenarioPct: 25 | 30 | 35 | 50 = 35;
  if (state.cibilScore >= 750) {
    cibilTier = "Prime";
    recommendedScenarioPct = 50;
  } else if (state.cibilScore >= 700) {
    cibilTier = "Standard";
    recommendedScenarioPct = 35;
  } else if (state.cibilScore >= 650) {
    cibilTier = "Cautious";
    recommendedScenarioPct = 30;
  } else {
    cibilTier = "High Risk";
    recommendedScenarioPct = 25;
  }

  const conductAlerts: BusinessEligibilityComputed["conductAlerts"] = [];
  if (state.cibilScore < 650) {
    conductAlerts.push({
      severity: "danger",
      message: `Low CIBIL score (${state.cibilScore}) — high rejection risk with prime banks.`,
    });
  } else if (state.cibilScore < 700) {
    conductAlerts.push({
      severity: "warning",
      message: `Moderate CIBIL (${state.cibilScore}) — typically restricted to 25%–30% ABB tier / NBFCs.`,
    });
  }
  if (state.inwardChequeBounces3m > 0) {
    conductAlerts.push({
      severity: "danger",
      message: `${state.inwardChequeBounces3m} inward cheque bounce(s) in last 3 months — strict lender knockout.`,
    });
  } else if (state.inwardChequeBounces12m > 2) {
    conductAlerts.push({
      severity: "warning",
      message: `${state.inwardChequeBounces12m} inward cheque bounces over 12 months — verify bounce ratio.`,
    });
  }
  if (state.emiBounces12m > 0) {
    conductAlerts.push({
      severity: "danger",
      message: `${state.emiBounces12m} EMI bounce(s) detected in last 12 months — triggers underwriting review.`,
    });
  }

  // Current Account ABB Scenarios
  const effectivePositiveAbb =
    state.abbBasis === "excl_loans" ? state.positiveAbbExclLoans : state.positiveAbbGross;
  const effectivePositiveMonths =
    state.abbBasis === "excl_loans"
      ? state.positiveAbbExclLoansMonths
      : state.positiveAbbGrossMonths;

  const btoMin10 = Math.round(state.annualisedColG * 0.1);
  const btoMax40 = Math.round(state.annualisedColG * 0.4);

  const SCENARIO_META: Array<{ pct: 25 | 30 | 35 | 50; label: string }> = [
    { pct: 25, label: "Conservative" },
    { pct: 30, label: "Balanced" },
    { pct: 35, label: "Standard" },
    { pct: 50, label: "Aggressive" },
  ];

  const scenarios: CurrentAccountScenarioResult[] = SCENARIO_META.map(({ pct, label }) => {
    const grossEmiCapacity = Math.round(effectivePositiveAbb * (pct / 100));
    const netAvailableEmi = Math.max(0, grossEmiCapacity - externalSavingsEmis);
    const eligibleLoan = pvFromEmi(netAvailableEmi, state.annualRoiPct, state.tenureMonths);
    const btoRatioPct =
      state.annualisedColG > 0 ? (eligibleLoan / state.annualisedColG) * 100 : 0;

    let btoStatus: CurrentAccountScenarioResult["btoStatus"] = "none";
    if (state.annualisedColG > 0) {
      if (btoRatioPct > 40) btoStatus = "above_cap";
      else if (btoRatioPct >= 30) btoStatus = "stretch";
      else if (btoRatioPct >= 10) btoStatus = "healthy";
      else btoStatus = "below";
    }

    return {
      pct,
      label,
      grossEmiCapacity,
      externalSavingsDeducted: externalSavingsEmis,
      netAvailableEmi,
      eligibleLoan,
      btoRatioPct,
      btoStatus,
    };
  });

  const activeScenario =
    scenarios.find((s) => s.pct === state.selectedScenarioPct) || scenarios[2];

  // Cash Credit (CC / OD) Calculations
  const ccEffectiveLimit =
    state.ccDrawingPower > 0 ? state.ccDrawingPower : state.ccSanctionedLimit;
  const ccAvgUtilized = Math.round(ccEffectiveLimit * (state.creditUtilizationPct / 100));
  const ccUnutilizedCushion = Math.max(0, ccEffectiveLimit - ccAvgUtilized);
  const ccLimitRotationRatio =
    ccEffectiveLimit > 0 ? state.annualisedColG / ccEffectiveLimit : 0;

  let ccUtilizationStatus: BusinessEligibilityComputed["ccUtilizationStatus"] = "healthy";
  let ccUtilizationFactor = 1.0;
  if (state.creditUtilizationPct > 90) {
    ccUtilizationStatus = "over_utilized";
    ccUtilizationFactor = 0.6;
    if (state.program === "cc_od") {
      conductAlerts.push({
        severity: "danger",
        message: `CC Utilization is ${state.creditUtilizationPct.toFixed(0)}% (>90%) — severe liquidity stress haircut applied.`,
      });
    }
  } else if (state.creditUtilizationPct > 80) {
    ccUtilizationStatus = "tight";
    ccUtilizationFactor = 0.85;
    if (state.program === "cc_od") {
      conductAlerts.push({
        severity: "warning",
        message: `CC Utilization is ${state.creditUtilizationPct.toFixed(0)}% (80%–90%) — 15% conservative haircut applied.`,
      });
    }
  }

  const ccMonthlyCashflow = (state.annualisedColG * (state.sectorMarginPct / 100)) / 12;
  const ccGrossFoirEmi = ccMonthlyCashflow * (state.foirPct / 100) * ccUtilizationFactor;
  const ccNetAvailableEmi = Math.max(
    0,
    Math.round(ccGrossFoirEmi - state.avgMonthlyCcInterest - externalSavingsEmis),
  );
  const ccRawLoan = pvFromEmi(ccNetAvailableEmi, state.annualRoiPct, state.tenureMonths);
  const ccEligibleLoan =
    btoMax40 > 0 ? Math.min(ccRawLoan, btoMax40) : ccRawLoan;

  // GST Program Calculations
  const gstBankingCrossCheckPct =
    state.annualGstTurnover > 0 && state.annualisedColG > 0
      ? (state.annualisedColG / state.annualGstTurnover) * 100
      : 0;
  const gstBankingMismatchWarning =
    state.annualGstTurnover > 0 &&
    state.annualisedColG > 0 &&
    gstBankingCrossCheckPct < 60;

  const gstEffectiveTurnover = gstBankingMismatchWarning
    ? Math.round(Math.min(state.annualGstTurnover, state.annualisedColG / 0.6))
    : state.annualGstTurnover;

  const gstSurrogateGross = Math.round(gstEffectiveTurnover * (state.gstSurrogatePct / 100));
  const gstSurrogateNetLoan = Math.max(
    0,
    gstSurrogateGross - state.existingUnsecuredBlOutstanding,
  );

  const gstFoirMonthlyIncome = Math.round(
    (gstEffectiveTurnover * (state.sectorMarginPct / 100)) / 12,
  );
  const gstFoirMaxTotalEmi = Math.round(gstFoirMonthlyIncome * (state.foirPct / 100));
  const gstFoirNetEmi = Math.max(0, gstFoirMaxTotalEmi - allActiveEmis);
  const gstFoirLoan = pvFromEmi(gstFoirNetEmi, state.annualRoiPct, state.tenureMonths);

  const gstGoverningLoan =
    gstSurrogateNetLoan > 0 && gstFoirLoan > 0
      ? Math.min(gstSurrogateNetLoan, gstFoirLoan)
      : Math.max(gstSurrogateNetLoan, gstFoirLoan);

  // Active Hero Summary
  let heroEligibleLoan = activeScenario.eligibleLoan;
  let heroEstimatedEmi = activeScenario.netAvailableEmi;
  let heroSubtitle = `Current A/c · ${activeScenario.pct}% ABB Scenario`;

  if (state.program === "cc_od") {
    heroEligibleLoan = ccEligibleLoan;
    heroEstimatedEmi = emiFromLoan(ccEligibleLoan, state.annualRoiPct, state.tenureMonths);
    heroSubtitle = `CC / OD · ${state.creditUtilizationPct.toFixed(0)}% Util · ${state.sectorMarginPct}% Margin`;
  } else if (state.program === "gst") {
    heroEligibleLoan = gstGoverningLoan;
    heroEstimatedEmi = emiFromLoan(gstGoverningLoan, state.annualRoiPct, state.tenureMonths);
    heroSubtitle = `GST Program · MIN(Surrogate, FOIR)`;
  }

  const heroNetCashInHand = Math.max(0, heroEligibleLoan - totalBtPayoff);
  const heroBtoRatioPct =
    state.annualisedColG > 0 ? (heroEligibleLoan / state.annualisedColG) * 100 : 0;

  return {
    currentAccountEmis,
    externalSavingsEmis,
    btClosedEmis,
    totalBtPayoff,
    allActiveEmis,
    cibilTier,
    recommendedScenarioPct,
    conductAlerts,
    effectivePositiveAbb,
    effectivePositiveMonths,
    scenarios,
    activeScenario,
    btoMin10,
    btoMax40,
    ccEffectiveLimit,
    ccAvgUtilized,
    ccUnutilizedCushion,
    ccLimitRotationRatio,
    ccUtilizationStatus,
    ccUtilizationFactor,
    ccNetAvailableEmi,
    ccEligibleLoan,
    gstBankingCrossCheckPct,
    gstBankingMismatchWarning,
    gstEffectiveTurnover,
    gstSurrogateGross,
    gstSurrogateNetLoan,
    gstFoirMonthlyIncome,
    gstFoirNetEmi,
    gstFoirLoan,
    gstGoverningLoan,
    heroEligibleLoan,
    heroEstimatedEmi,
    heroNetCashInHand,
    heroSubtitle,
    heroBtoRatioPct,
  };
}

/* -------------------------------------------------------------------------- */
/*  Client-side BSA Excel Report Parser (Perfios / FinBox / Siroi CAM Format) */
/* -------------------------------------------------------------------------- */

function parseNumericCell(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.replace(/[₹,\s]/g, "").replace(/\/-$/, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function parsePositiveColumnAi(ws: XLSX.WorkSheet | undefined): {
  positiveAvg: number;
  positiveMonths: number;
  totalMonths: number;
} {
  if (!ws || !ws["!ref"]) return { positiveAvg: 0, positiveMonths: 0, totalMonths: 0 };
  const range = XLSX.utils.decode_range(ws["!ref"]);

  // Find "Avg" column (usually Column AI = index 34)
  let avgColIdx = 34;
  for (let c = range.s.c; c <= range.e.c; c++) {
    const header = String(ws[XLSX.utils.encode_cell({ r: 0, c })]?.v ?? "").trim();
    if (header.toLowerCase() === "avg") {
      avgColIdx = c;
      break;
    }
  }

  const positiveValues: number[] = [];
  let totalMonths = 0;

  for (let r = 1; r <= range.e.r; r++) {
    const monthVal = ws[XLSX.utils.encode_cell({ r, c: 0 })]?.v;
    if (!monthVal || String(monthVal).toLowerCase().includes("total")) continue;
    totalMonths++;
    const avgVal = parseNumericCell(ws[XLSX.utils.encode_cell({ r, c: avgColIdx })]?.v);
    if (avgVal > 0) {
      positiveValues.push(avgVal);
    }
  }

  const positiveAvg =
    positiveValues.length > 0
      ? Math.round(positiveValues.reduce((a, b) => a + b, 0) / positiveValues.length)
      : 0;

  return { positiveAvg, positiveMonths: positiveValues.length, totalMonths };
}

export interface ParsedBsaReport {
  patch: Partial<BusinessLoanEligibilityState>;
  summaryMessage: string;
}

export async function parseBsaExcelReport(file: File): Promise<ParsedBsaReport> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });

  const hasMonthly = Boolean(wb.Sheets["Monthly Report"]);
  const hasAbb = Boolean(wb.Sheets["ABB"] || wb.Sheets["ABB Excluding Loans"]);
  if (!hasMonthly && !hasAbb) {
    throw new Error(
      "This workbook does not contain standard BSA sheets ('Monthly Report', 'ABB'). Raw transaction/PDF AI extraction will be wired in the next step.",
    );
  }

  const abbGross = parsePositiveColumnAi(wb.Sheets["ABB"]);
  const abbExcl = parsePositiveColumnAi(wb.Sheets["ABB Excluding Loans"]);

  // Account Info
  let detectedAccountHolder = "";
  let detectedBankName = "";
  const aiSheet = wb.Sheets["Account Information"];
  if (aiSheet && aiSheet["!ref"]) {
    const r = XLSX.utils.decode_range(aiSheet["!ref"]);
    for (let row = r.s.r; row <= r.e.r; row++) {
      const k = String(aiSheet[XLSX.utils.encode_cell({ r: row, c: 1 })]?.v ?? "").trim().toLowerCase();
      const v = String(aiSheet[XLSX.utils.encode_cell({ r: row, c: 2 })]?.v ?? "").trim();
      if (k === "name" && v) detectedAccountHolder = v;
      if (k === "bank name" && v) detectedBankName = v;
    }
  }

  // Monthly Report metrics
  let creditTxnCount = 0;
  let debitTxnCount = 0;
  let totalCreditAmount = 0;
  let netCreditAmountColF = 0;
  let totalColG = 0;
  let monthCount = 0;
  let utilSum = 0;
  let inwardBounces12m = 0;
  let emiBounces12m = 0;
  const monthlyInwardBounces: number[] = [];

  const mrSheet = wb.Sheets["Monthly Report"];
  if (mrSheet && mrSheet["!ref"]) {
    const range = XLSX.utils.decode_range(mrSheet["!ref"]);
    const headers: Record<string, number> = {};
    for (let c = range.s.c; c <= range.e.c; c++) {
      const h = String(mrSheet[XLSX.utils.encode_cell({ r: 0, c })]?.v ?? "").trim().toLowerCase();
      if (h) headers[h] = c;
    }

    const colC = headers["credit transaction count"] ?? 2;
    const colD = headers["debit transaction count"] ?? 3;
    const colE = headers["total credit amount"] ?? 4;
    const colF = headers["credit amount (excluding loans, refunds, self)"] ?? 5;
    const colG = headers["credit amount (excluding loans, refunds, self, cash)"] ?? 6;
    const colS = headers["credit utilization (%)"] ?? 18;
    const colAH = headers["emi bounce count"] ?? 33;
    const colAM = headers["inward cheque bounce count"] ?? 38;

    for (let r = 1; r <= range.e.r; r++) {
      const label = String(mrSheet[XLSX.utils.encode_cell({ r, c: 0 })]?.v ?? "").trim();
      if (!label) continue;
      if (label.toLowerCase() === "total") continue;

      monthCount++;
      creditTxnCount += parseNumericCell(mrSheet[XLSX.utils.encode_cell({ r, c: colC })]?.v);
      debitTxnCount += parseNumericCell(mrSheet[XLSX.utils.encode_cell({ r, c: colD })]?.v);
      totalCreditAmount += parseNumericCell(mrSheet[XLSX.utils.encode_cell({ r, c: colE })]?.v);
      netCreditAmountColF += parseNumericCell(mrSheet[XLSX.utils.encode_cell({ r, c: colF })]?.v);
      totalColG += parseNumericCell(mrSheet[XLSX.utils.encode_cell({ r, c: colG })]?.v);
      utilSum += parseNumericCell(mrSheet[XLSX.utils.encode_cell({ r, c: colS })]?.v);
      emiBounces12m += parseNumericCell(mrSheet[XLSX.utils.encode_cell({ r, c: colAH })]?.v);
      const inB = parseNumericCell(mrSheet[XLSX.utils.encode_cell({ r, c: colAM })]?.v);
      inwardBounces12m += inB;
      monthlyInwardBounces.push(inB);
    }
  }

  const effectiveMonths = monthCount || abbGross.totalMonths || abbExcl.totalMonths || 12;
  const annualisedColG =
    effectiveMonths > 0 ? Math.round((totalColG / effectiveMonths) * 12) : Math.round(totalColG);
  const avgUtil = monthCount > 0 ? Number((utilSum / monthCount).toFixed(2)) : 0;
  const inwardBounces3m = monthlyInwardBounces.slice(-3).reduce((a, b) => a + b, 0);

  // EMI Tracker -> Auto-populate Current Account EMIs (tagged 'current' so never double-counted in ABB)
  const detectedObligations: BusinessObligationItem[] = [];
  const emiSheet = wb.Sheets["EMI Tracker"];
  if (emiSheet && emiSheet["!ref"]) {
    const range = XLSX.utils.decode_range(emiSheet["!ref"]);
    for (let r = 3; r <= range.e.r; r++) {
      const bank = String(emiSheet[XLSX.utils.encode_cell({ r, c: 0 })]?.v ?? "").trim();
      if (!bank || bank.toLowerCase().includes("monthly obligation") || bank.toLowerCase() === "bank name") {
        continue;
      }
      const emi = parseNumericCell(emiSheet[XLSX.utils.encode_cell({ r, c: 2 })]?.v);
      if (emi > 0) {
        detectedObligations.push({
          id: `bsa_emi_${r}_${Date.now()}`,
          loanType: "Business Loan",
          lenderName: bank,
          emiAmount: String(Math.round(emi)),
          outstandingPrincipal: "",
          accountSource: "current",
          autoDetected: true,
        });
      }
    }
  }

  // If ABB Excluding Loans had 0 positive months (e.g. negative-balance CC statement), fallback cleanly
  const bestBasis: AbbBasisMode =
    abbExcl.positiveMonths > 0 ? "excl_loans" : abbGross.positiveMonths > 0 ? "gross" : "excl_loans";

  return {
    patch: {
      abbBasis: bestBasis,
      positiveAbbGross: abbGross.positiveAvg,
      positiveAbbGrossMonths: abbGross.positiveMonths,
      positiveAbbExclLoans: abbExcl.positiveAvg,
      positiveAbbExclLoansMonths: abbExcl.positiveMonths,
      totalStatementMonths: effectiveMonths,
      creditTxnCount: Math.round(creditTxnCount),
      debitTxnCount: Math.round(debitTxnCount),
      totalCreditAmount: Math.round(totalCreditAmount),
      netCreditAmountColF: Math.round(netCreditAmountColF),
      annualisedColG,
      creditUtilizationPct: avgUtil,
      inwardChequeBounces3m: Math.round(inwardBounces3m),
      inwardChequeBounces12m: Math.round(inwardBounces12m),
      emiBounces12m: Math.round(emiBounces12m),
      obligations: detectedObligations,
      analyzedFileName: file.name,
      analyzedAt: new Date().toISOString(),
      detectedAccountHolder,
      detectedBankName,
    },
    summaryMessage: `Analyzed ${effectiveMonths} months (${detectedAccountHolder || file.name}): Positive ABB ₹${(
      bestBasis === "excl_loans" ? abbExcl.positiveAvg : abbGross.positiveAvg
    ).toLocaleString("en-IN")} · Annual Col G ₹${annualisedColG.toLocaleString("en-IN")} · ${detectedObligations.length} CA EMIs detected.`,
  };
}
