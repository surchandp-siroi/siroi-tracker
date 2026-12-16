export type CustomerNameEditScope = "data_entry" | "customer_portal" | "both";

export const CUSTOMER_NAME_EDIT_SCOPES: ReadonlyArray<{
  id: CustomerNameEditScope;
  label: string;
  shortLabel: string;
}> = [
  { id: "data_entry", label: "Data Entry Terminal", shortLabel: "Data Entry" },
  { id: "customer_portal", label: "Customer Data Portal", shortLabel: "Customer Portal" },
  { id: "both", label: "Both Places", shortLabel: "Both" },
];

export const CUSTOMER_NAME_EDIT_CATEGORIES = [
  "Loan",
  "Insurance",
  "Forex",
  "Consultancy",
  "Investments",
] as const;

export type CustomerNameEditCategory = (typeof CUSTOMER_NAME_EDIT_CATEGORIES)[number];

export interface CustomerNameEditInputs {
  recordScope: CustomerNameEditScope;
  currentCustomerName: string;
  correctCustomerName: string;
  entryDate: string;
  category: string;
  referenceInfo: string;
  remarks: string;
}

export interface CustomerNameEditPayload {
  recordScope: CustomerNameEditScope;
  recordScopeLabel: string;
  currentCustomerName: string;
  correctCustomerName: string;
  entryDate: string;
  category: string;
  referenceInfo: string;
  remarks: string;
}

export interface CustomerNameEditValidationResult {
  valid: boolean;
  missingCurrentName: boolean;
  missingCorrectName: boolean;
  namesIdentical: boolean;
  missingEntryDate: boolean;
  remarksInvalid: boolean;
  payload: CustomerNameEditPayload;
  formattedSummary: string;
  errorCode?:
    | "missing_current_name"
    | "missing_correct_name"
    | "names_identical"
    | "missing_entry_date"
    | "missing_remarks";
  errorTitle?: string;
  errorMessage?: string;
}

/**
 * Detects when a user asks to edit, correct, change, fix, or rename a wrong customer name.
 * Customer name corrections are ALWAYS an Admin (Sharju / Surchand) operational request — NEVER Developer work.
 */
const CUSTOMER_NAME_EDIT_PATTERN =
  /\b((edit|change|correct|update|fix|modify|rectify|rename)\s+(the\s+|a\s+)?(wrong\s+|wring\s+|incorrect\s+|misspelled\s+|wrongly\s+entered\s+)?(customer|client|applicant|borrower)('?s)?\s+name|(edit|change|correct|update|fix|modify|rectify)\s+(the\s+)?name\s+of\s+(a\s+|the\s+)?(customer|client|applicant|borrower)|(customer|client|applicant|borrower)('?s)?\s+name\s+(is\s+|was\s+|got\s+|entered\s+)?(wrong|wring|incorrect|misspelled|mistake|typo|spelling|correction|edit|change|update|fix)|(wrong|wring|incorrect|misspelled|wrongly\s+(entered|typed|spelled))\s+(customer|client|applicant|borrower)('?s)?\s+name|name\s+of\s+(a\s+|the\s+)?(customer|client|applicant|borrower)\s+(which\s+is\s+|that\s+is\s+|is\s+|was\s+)?(wrong|wring|incorrect|misspelled)|(spelling\s+mistake|typo|wrong\s+spelling)\s+(in|for|of)\s+(the\s+)?(customer|client|applicant|borrower)('?s)?\s+name|rename\s+(a\s+|the\s+)?(customer|client|applicant|borrower))\b/i;

export function isCustomerNameEditQuery(text: string): boolean {
  return CUSTOMER_NAME_EDIT_PATTERN.test(String(text || ""));
}

export function formatCustomerNameEditScopeLabel(scope: string): string {
  const match = CUSTOMER_NAME_EDIT_SCOPES.find((s) => s.id === scope);
  return match ? match.label : "Data Entry Terminal";
}

export function createEmptyCustomerNameEditInputs(defaultDate = ""): CustomerNameEditInputs {
  return {
    recordScope: "both",
    currentCustomerName: "",
    correctCustomerName: "",
    entryDate: defaultDate,
    category: "",
    referenceInfo: "",
    remarks: "",
  };
}

export function validateCustomerNameEditTicket(
  inputs: CustomerNameEditInputs,
): CustomerNameEditValidationResult {
  const recordScope: CustomerNameEditScope =
    inputs.recordScope === "data_entry" ||
    inputs.recordScope === "customer_portal" ||
    inputs.recordScope === "both"
      ? inputs.recordScope
      : "both";
  const recordScopeLabel = formatCustomerNameEditScopeLabel(recordScope);
  const currentCustomerName = String(inputs.currentCustomerName || "").trim();
  const correctCustomerName = String(inputs.correctCustomerName || "").trim();
  const entryDate = String(inputs.entryDate || "").trim();
  const category = String(inputs.category || "").trim();
  const referenceInfo = String(inputs.referenceInfo || "").trim();
  const remarks = String(inputs.remarks || "").trim();

  const missingCurrentName = currentCustomerName.length < 2;
  const missingCorrectName = correctCustomerName.length < 2;
  const namesIdentical =
    !missingCurrentName &&
    !missingCorrectName &&
    currentCustomerName.toLowerCase().replace(/\s+/g, " ") ===
      correctCustomerName.toLowerCase().replace(/\s+/g, " ");
  const missingEntryDate = entryDate.length === 0;
  const remarksInvalid = remarks.length < 5;

  const payload: CustomerNameEditPayload = {
    recordScope,
    recordScopeLabel,
    currentCustomerName,
    correctCustomerName,
    entryDate,
    category,
    referenceInfo,
    remarks,
  };

  const detailParts = [
    `Customer Name Correction (${recordScopeLabel})`,
    `Wrong Name: ${currentCustomerName}`,
    `Correct Name: ${correctCustomerName}`,
    entryDate ? `Entry Date: ${entryDate}` : null,
    category ? `Category: ${category}` : null,
    referenceInfo ? `Reference: ${referenceInfo}` : null,
    `Remarks: ${remarks}`,
  ].filter(Boolean);

  const formattedSummary = detailParts.join(" | ");

  if (missingCurrentName) {
    return {
      valid: false,
      missingCurrentName,
      missingCorrectName,
      namesIdentical,
      missingEntryDate,
      remarksInvalid,
      payload,
      formattedSummary,
      errorCode: "missing_current_name",
      errorTitle: "Current (wrong) customer name required",
      errorMessage: "Enter the wrong customer name exactly as it currently appears.",
    };
  }

  if (missingCorrectName) {
    return {
      valid: false,
      missingCurrentName,
      missingCorrectName,
      namesIdentical,
      missingEntryDate,
      remarksInvalid,
      payload,
      formattedSummary,
      errorCode: "missing_correct_name",
      errorTitle: "Correct customer name required",
      errorMessage: "Enter the exact corrected customer name to update to.",
    };
  }

  if (namesIdentical) {
    return {
      valid: false,
      missingCurrentName,
      missingCorrectName,
      namesIdentical,
      missingEntryDate,
      remarksInvalid,
      payload,
      formattedSummary,
      errorCode: "names_identical",
      errorTitle: "Customer names are identical",
      errorMessage: "The corrected customer name must be different from the current (wrong) name.",
    };
  }

  if (missingEntryDate) {
    return {
      valid: false,
      missingCurrentName,
      missingCorrectName,
      namesIdentical,
      missingEntryDate,
      remarksInvalid,
      payload,
      formattedSummary,
      errorCode: "missing_entry_date",
      errorTitle: "Entry date required",
      errorMessage: "Select the Login / Entry Date so Admin can locate the exact record.",
    };
  }

  if (remarksInvalid) {
    return {
      valid: false,
      missingCurrentName,
      missingCorrectName,
      namesIdentical,
      missingEntryDate,
      remarksInvalid,
      payload,
      formattedSummary,
      errorCode: "missing_remarks",
      errorTitle: "Remarks required",
      errorMessage: "Add clear remarks explaining why the customer name needs correction (minimum 5 characters).",
    };
  }

  return {
    valid: true,
    missingCurrentName: false,
    missingCorrectName: false,
    namesIdentical: false,
    missingEntryDate: false,
    remarksInvalid: false,
    payload,
    formattedSummary,
  };
}
