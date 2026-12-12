export const MISSED_PROJECTION_PRODUCTS = [
  "Loan",
  "Insurance",
  "Forex",
  "Consultancy",
  "Investments",
] as const;

export type MissedProjectionProduct = (typeof MISSED_PROJECTION_PRODUCTS)[number];

export type MissedProjectionInputs = Record<MissedProjectionProduct, string>;
export type MissedProjectionBreakdown = Record<MissedProjectionProduct, number>;

export interface MissedProjectionValidationResult {
  valid: boolean;
  errorCode?: "missing_products" | "zero_total" | "missing_lapse_reason";
  errorTitle?: string;
  errorMessage?: string;
  missingProducts: MissedProjectionProduct[];
  zeroTotal: boolean;
  lapseReasonInvalid: boolean;
  breakdown: MissedProjectionBreakdown;
  total: number;
  lapseReason: string;
  formattedSummary: string;
}

export function createEmptyMissedProjectionInputs(): MissedProjectionInputs {
  return {
    Loan: "",
    Insurance: "",
    Forex: "",
    Consultancy: "",
    Investments: "",
  };
}

/**
 * Formats a raw numeric input string for INR display while preserving explicit "0"
 * and empty "" states so mandatory validation can distinguish blank vs entered zero.
 */
export function normalizeProjectionInputString(raw: string): string {
  const digitsOnly = String(raw || "").replace(/[^\d]/g, "");
  if (digitsOnly === "") return "";
  const num = Number(digitsOnly);
  if (!Number.isFinite(num) || num < 0) return "";
  return String(Math.floor(num));
}

export function formatProjectionInputDisplay(rawDigits: string): string {
  if (rawDigits === "") return "";
  const num = Number(rawDigits);
  if (!Number.isFinite(num)) return "";
  return Math.floor(num).toLocaleString("en-IN");
}

export function formatMissedProjectionSummary(
  breakdown: MissedProjectionBreakdown,
  total: number,
  lapseReason: string,
): string {
  const parts = MISSED_PROJECTION_PRODUCTS.map(
    (product) => `${product}: ₹${Math.round(breakdown[product] || 0).toLocaleString("en-IN")}`,
  ).join(" | ");
  return `Projection Update Request (Total: ₹${Math.round(total).toLocaleString("en-IN")}) — ${parts} | Reason for Lapse: ${lapseReason.trim()}`;
}

export function validateMissedProjectionTicket(
  inputs: Partial<Record<MissedProjectionProduct, string>>,
  lapseReason: string,
): MissedProjectionValidationResult {
  const missingProducts: MissedProjectionProduct[] = [];
  const breakdown: MissedProjectionBreakdown = {
    Loan: 0,
    Insurance: 0,
    Forex: 0,
    Consultancy: 0,
    Investments: 0,
  };

  let total = 0;
  for (const product of MISSED_PROJECTION_PRODUCTS) {
    const raw = String(inputs?.[product] ?? "").replace(/,/g, "").trim();
    if (raw === "" || !/^\d+$/.test(raw)) {
      missingProducts.push(product);
      continue;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      missingProducts.push(product);
      continue;
    }
    breakdown[product] = Math.floor(parsed);
    total += breakdown[product];
  }

  const trimmedReason = String(lapseReason || "").trim();
  const lapseReasonInvalid = trimmedReason.length < 5;
  const zeroTotal = missingProducts.length === 0 && total <= 0;

  if (missingProducts.length > 0) {
    return {
      valid: false,
      errorCode: "missing_products",
      errorTitle: "All product projection numbers are required",
      errorMessage: `Enter projection figures for ${missingProducts.join(", ")} (enter 0 if none for a product).`,
      missingProducts,
      zeroTotal: false,
      lapseReasonInvalid,
      breakdown,
      total,
      lapseReason: trimmedReason,
      formattedSummary: "",
    };
  }

  if (zeroTotal) {
    return {
      valid: false,
      errorCode: "zero_total",
      errorTitle: "Enter today's projection figures",
      errorMessage: "Combined projection across products must be greater than ₹0.",
      missingProducts: [],
      zeroTotal: true,
      lapseReasonInvalid,
      breakdown,
      total,
      lapseReason: trimmedReason,
      formattedSummary: "",
    };
  }

  if (lapseReasonInvalid) {
    return {
      valid: false,
      errorCode: "missing_lapse_reason",
      errorTitle: "Reason for lapse is required",
      errorMessage: "Explain why the 11:00 AM projection window was missed (at least 5 characters).",
      missingProducts: [],
      zeroTotal: false,
      lapseReasonInvalid: true,
      breakdown,
      total,
      lapseReason: trimmedReason,
      formattedSummary: "",
    };
  }

  return {
    valid: true,
    missingProducts: [],
    zeroTotal: false,
    lapseReasonInvalid: false,
    breakdown,
    total,
    lapseReason: trimmedReason,
    formattedSummary: formatMissedProjectionSummary(breakdown, total, trimmedReason),
  };
}
