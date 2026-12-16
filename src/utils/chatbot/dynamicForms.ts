export type DynamicFieldType = "text" | "date" | "number" | "select" | "segmented" | "textarea";

export interface DynamicFormField {
  id: string;
  label: string;
  type: DynamicFieldType;
  required?: boolean;
  placeholder?: string;
  options?: Array<{ id: string; label: string }>;
  halfWidth?: boolean;
  defaultValue?: string;
}

export interface DynamicFormSchema {
  formId: string;
  title: string;
  subtitle: string;
  route: "admin" | "developer";
  routeReason: string;
  fields: DynamicFormField[];
  /** True when the form schema was synthesized dynamically by the AI for a novel query */
  isAiGenerated?: boolean;
}

export interface DynamicFormValidationResult {
  valid: boolean;
  missingFieldIds: string[];
  invalidFieldErrors: Record<string, string>;
  cleanedValues: Record<string, string>;
  structuredRows: Array<{ id: string; label: string; value: string }>;
  remarks: string;
  formattedSummary: string;
  errorTitle?: string;
  errorMessage?: string;
}

const CATEGORY_OPTIONS = [
  { id: "Loan", label: "Loan" },
  { id: "Insurance", label: "Insurance" },
  { id: "Forex", label: "Forex" },
  { id: "Consultancy", label: "Consultancy" },
  { id: "Investments", label: "Investments" },
];

const FROZEN_FIELD_OPTIONS = [
  { id: "Disbursed Amount", label: "Disbursed Amount" },
  { id: "Disbursed Date", label: "Disbursed Date" },
  { id: "EMI Date", label: "EMI Date" },
  { id: "Repayment Bank", label: "Repayment Bank" },
  { id: "Channel Partner", label: "Channel Partner" },
  { id: "File Status", label: "File Status" },
  { id: "Login Amount", label: "Login Amount" },
  { id: "Staff / Manager / Consultant", label: "Staff / Manager / Consultant" },
  { id: "Other Field", label: "Other Field" },
];

export const MISSED_PROJECTION_INTENT_RX =
  /\b(missed\s+(today'?s\s+)?(11|projection)|forgot\s+(to\s+(lodge|enter|put|add|submit)\s+)?(today'?s\s+)?projection|late\s+projection|projection\s+(missed|window|cutoff|locked|closed|lapse)|after\s+11|past\s+11|11\s*am\s*(projection|window|cutoff))\b/i;

// Keep self-contained (no relative imports) so Node ESM evals, Vite/tsc, and Deno all load cleanly.
const CUSTOMER_NAME_EDIT_RX =
  /\b((edit|change|correct|update|fix|modify|rectify|rename)\s+(the\s+|a\s+)?(wrong\s+|wring\s+|incorrect\s+|misspelled\s+|wrongly\s+entered\s+)?(customer|client|applicant|borrower)('?s)?\s+name|(edit|change|correct|update|fix|modify|rectify)\s+(the\s+)?name\s+of\s+(a\s+|the\s+)?(customer|client|applicant|borrower)|(customer|client|applicant|borrower)('?s)?\s+name\s+(is\s+|was\s+|got\s+|entered\s+)?(wrong|wring|incorrect|misspelled|mistake|typo|spelling|correction|edit|change|update|fix)|(wrong|wring|incorrect|misspelled|wrongly\s+(entered|typed|spelled))\s+(customer|client|applicant|borrower)('?s)?\s+name|name\s+of\s+(a\s+|the\s+)?(customer|client|applicant|borrower)\s+(which\s+is\s+|that\s+is\s+|is\s+|was\s+)?(wrong|wring|incorrect|misspelled)|(spelling\s+mistake|typo|wrong\s+spelling)\s+(in|for|of)\s+(the\s+)?(customer|client|applicant|borrower)('?s)?\s+name|rename\s+(a\s+|the\s+)?(customer|client|applicant|borrower))\b/i;

const DELETE_OR_DUPLICATE_RX =
  /\b(delete\s+(a\s+|the\s+|this\s+|wrong\s+|duplicate\s+|locked\s+|disbursed\s+)?(row|entry|record|customer|loan|case)|remove\s+(a\s+|the\s+|this\s+|wrong\s+|duplicate\s+)?(row|entry|record)|duplicate\s+(row|entry|record|customer|loan|case)|entered\s+twice|double\s+entry|wrong\s+entry\s+(delete|remove))\b/i;

const FROZEN_OR_DATA_EDIT_RX =
  /\b(unfreeze|unlock\s+(a\s+|the\s+|this\s+)?(row|entry|record|frozen|disbursed)|frozen\s+(row|entry|record|loan)|edit\s+(a\s+|the\s+|this\s+)?(disbursed|frozen|locked|saved|old)\s+(row|entry|record|loan|amount|date|bank|status)|change\s+(the\s+)?(disbursed|login|sanctioned)\s+(amount|date)|wrong\s+(amount|disbursed\s+amount|login\s+amount|emi\s+date|repayment\s+bank|channel\s+partner|file\s+status|disbursed\s+date|login\s+date)|correct\s+(the\s+)?(amount|date|status|bank|entry|record|row)|reopen\s+(a\s+|the\s+)?(row|entry|record|loan))\b/i;

const TARGET_OR_APPROVAL_RX =
  /\b(wrong\s+target|change\s+target|monthly\s+target|branch\s+target|target\s+(override|revision|update|mismatch|wrong)|consultant\s+payout|hidden\s+consultant|special\s+approval|admin\s+approval|override\s+approval|backdate|back[\s-]?dated?\s+(entry|projection))\b/i;

const MISSING_DROPDOWN_RX =
  /\b(missing\s+(staff|employee|manager|bank|repayment\s+bank|channel\s+partner|nbfc|product|consultant|option)|(staff|employee|manager|bank|repayment\s+bank|channel\s+partner|product)(\s+(name|or\s+\w+))?\s+(is\s+|are\s+)?(not\s+showing|missing|not\s+found|not\s+in\s+(the\s+)?(list|dropdown))|add\s+(a\s+|new\s+)?(staff|employee|manager|bank|repayment\s+bank|channel\s+partner|nbfc|product)(\s+(name|member|to\s+dropdown|in\s+dropdown|option))?)\b/i;

const LOGIN_OTP_RX =
  /\b(otp\s*(not\s+coming|not\s+received|fail|failed|error|issue|invalid|expired|problem)|can'?t\s+(log\s*in|sign\s*in)|cannot\s+(log\s*in|sign\s*in)|login\s+(fail|failed|error|issue|problem)|session\s+(expired|kicked|logout\s+loop))\b/i;

const TECH_BUG_RX =
  /\b(bug|glitch|crash|crashed|blank\s+screen|white\s+screen|page\s+(not\s+loading|stuck|freeze|freezing|blank)|app\s+(not\s+working|crashing|frozen|stuck)|network\s+error|server\s+error|database\s+error|500\s+error|400\s+error|export\s+(crash|error|broken|failed)|pdf\s+(error|broken|failed)|technical\s+(issue|problem|bug|error)|broken\s+(button|page|screen|feature)|not\s+responding|developer|it\s+support|tomas)\b/i;

const EXPLICIT_ADMIN_RX =
  /\b(sharju|surchand|ask\s+admin|message\s+admin|connect\s+admin|contact\s+admin|need\s+admin|admin\s+help|operational\s+override)\b/i;

/**
 * Classifies ownership strictly between Admin (operational/business/data-correction work)
 * and Developer (technical bugs, OTP/auth issues, and missing system dropdown items).
 *
 * Returns null if the query is likely self-service manual Q&A without a direct escalation intent.
 */
export function resolveDynamicSupportForm(
  query: string,
  options: {
    defaultDate?: string;
    projectionStatus?: "logged" | "missed" | "pending";
    topChunkKey?: string;
  } = {},
): DynamicFormSchema | null {
  const text = String(query || "").trim();
  const lower = text.toLowerCase();
  const defaultDate = options.defaultDate || "";

  // 1. Missed 11 AM Projection -> handled by dedicated 5-product Missed Projection form (Admin)
  if (
    MISSED_PROJECTION_INTENT_RX.test(lower) ||
    (options.topChunkKey === "v2_s04_projection_rules" && options.projectionStatus === "missed")
  ) {
    return null; // Dedicated Missed Projection form handles this
  }

  // 2. Customer Name Correction -> handled by dedicated Customer Name Correction form (Admin)
  if (CUSTOMER_NAME_EDIT_RX.test(lower)) {
    return null; // Dedicated Customer Name Edit form handles this
  }

  // 3. Delete Duplicate / Wrong Entry -> strictly Admin
  if (DELETE_OR_DUPLICATE_RX.test(lower)) {
    return {
      formId: "delete_duplicate_entry",
      title: "Delete / Duplicate Entry Request",
      subtitle: "Deleting locked or duplicate business entries is handled strictly by Admin.",
      route: "admin",
      routeReason: "Removing duplicate or wrongly entered records requires Admin approval (Sharju / Surchand).",
      fields: [
        {
          id: "customerName",
          label: "Customer Name",
          type: "text",
          required: true,
          placeholder: "Exact customer name on the entry",
        },
        {
          id: "entryDate",
          label: "Entry Date",
          type: "date",
          required: true,
          halfWidth: true,
          defaultValue: defaultDate,
        },
        {
          id: "category",
          label: "Category",
          type: "select",
          required: true,
          halfWidth: true,
          options: CATEGORY_OPTIONS,
        },
        {
          id: "amount",
          label: "Amount (₹)",
          type: "text",
          required: false,
          halfWidth: true,
          placeholder: "e.g. 5,00,000",
        },
        {
          id: "referenceInfo",
          label: "Tracking # / Ref",
          type: "text",
          required: false,
          halfWidth: true,
          placeholder: "Optional ID / Phone",
        },
        {
          id: "remarks",
          label: "Remarks / Reason for Deletion",
          type: "textarea",
          required: true,
          placeholder: "Explain why this row is duplicate or invalid and which entry should be kept...",
        },
      ],
    };
  }

  // 4. Frozen / Disbursed Row Edit or Data Correction -> strictly Admin
  if (FROZEN_OR_DATA_EDIT_RX.test(lower)) {
    return {
      formId: "frozen_row_edit",
      title: "Record Correction / Unlock Request",
      subtitle: "Editing frozen, disbursed, or saved entry values is handled strictly by Admin.",
      route: "admin",
      routeReason: "Post-disbursement and saved record corrections require Admin approval (Sharju / Surchand).",
      fields: [
        {
          id: "customerName",
          label: "Customer Name",
          type: "text",
          required: true,
          placeholder: "Exact customer name on the row",
        },
        {
          id: "entryDate",
          label: "Entry / Login Date",
          type: "date",
          required: true,
          halfWidth: true,
          defaultValue: defaultDate,
        },
        {
          id: "category",
          label: "Category",
          type: "select",
          required: true,
          halfWidth: true,
          options: CATEGORY_OPTIONS,
        },
        {
          id: "fieldToChange",
          label: "Field to Correct",
          type: "select",
          required: true,
          options: FROZEN_FIELD_OPTIONS,
        },
        {
          id: "currentValue",
          label: "Current (Wrong) Value",
          type: "text",
          required: true,
          halfWidth: true,
          placeholder: "Currently saved value",
        },
        {
          id: "correctValue",
          label: "Correct Value",
          type: "text",
          required: true,
          halfWidth: true,
          placeholder: "Exact value to update to",
        },
        {
          id: "remarks",
          label: "Remarks / Justification",
          type: "textarea",
          required: true,
          placeholder: "Explain why this record needs to be unlocked or updated...",
        },
      ],
    };
  }

  // 5. Target / Payout / Backdate / Leadership Approval -> strictly Admin
  if (TARGET_OR_APPROVAL_RX.test(lower)) {
    return {
      formId: "target_or_approval",
      title: "Admin Approval / Target Request",
      subtitle: "Targets, consultant payouts, and operational overrides are handled by Admin.",
      route: "admin",
      routeReason: "Targets, payouts, and operational approvals require Admin (Sharju / Surchand).",
      fields: [
        {
          id: "requestTopic",
          label: "Request Type",
          type: "select",
          required: true,
          options: [
            { id: "Monthly Target Correction", label: "Monthly Target Correction" },
            { id: "Backdated Entry / Projection", label: "Backdated Entry / Projection" },
            { id: "Consultant / Payout Query", label: "Consultant / Payout Query" },
            { id: "Special Operational Approval", label: "Special Operational Approval" },
          ],
        },
        {
          id: "entryDate",
          label: "Relevant Date",
          type: "date",
          required: true,
          halfWidth: true,
          defaultValue: defaultDate,
        },
        {
          id: "referenceInfo",
          label: "Amount / Consultant / Ref",
          type: "text",
          required: false,
          halfWidth: true,
          placeholder: "Optional figure or name",
        },
        {
          id: "remarks",
          label: "Remarks & Request Details",
          type: "textarea",
          required: true,
          placeholder: "Provide exact figures, dates, and reason for Admin review...",
        },
      ],
    };
  }

  // 6. Missing Dropdown Option (Staff / Manager / Bank / Channel Partner / Product) -> strictly Developer
  if (MISSING_DROPDOWN_RX.test(lower)) {
    return {
      formId: "missing_dropdown_option",
      title: "Add Missing Dropdown Item",
      subtitle: "Adding new staff, managers, banks, or products to dropdowns is handled by Developer.",
      route: "developer",
      routeReason: "Master dropdown updates (staff, manager, bank, product) require Developer.",
      fields: [
        {
          id: "itemType",
          label: "What Is Missing?",
          type: "select",
          required: true,
          options: [
            { id: "Staff Member", label: "Staff Member" },
            { id: "Manager", label: "Manager" },
            { id: "Bank / Repayment Bank", label: "Bank / Repayment Bank" },
            { id: "Channel Partner / NBFC", label: "Channel Partner / NBFC" },
            { id: "Product / Category Option", label: "Product / Category Option" },
          ],
        },
        {
          id: "exactName",
          label: "Exact Name to Add",
          type: "text",
          required: true,
          placeholder: "Full exact spelling to add in dropdown",
        },
        {
          id: "extraDetail",
          label: "Designation / Bank Code / Email",
          type: "text",
          required: false,
          placeholder: "Optional (e.g. Branch role or official email)",
        },
        {
          id: "remarks",
          label: "Remarks / Where It Should Appear",
          type: "textarea",
          required: true,
          placeholder: "Mention which branch/screen needs this option added...",
        },
      ],
    };
  }

  // 7. Login / OTP / Session Issue -> strictly Developer
  if (LOGIN_OTP_RX.test(lower)) {
    return {
      formId: "login_otp_issue",
      title: "Login / OTP Technical Issue",
      subtitle: "OTP delivery and sign-in issues are resolved by Developer.",
      route: "developer",
      routeReason: "Login, OTP, and session authentication issues require Developer.",
      fields: [
        {
          id: "issueType",
          label: "Login / OTP Issue",
          type: "select",
          required: true,
          options: [
            { id: "OTP Not Received", label: "OTP Not Received" },
            { id: "OTP Marked Invalid / Expired", label: "OTP Marked Invalid / Expired" },
            { id: "Logged Out Unexpectedly", label: "Logged Out Unexpectedly" },
            { id: "Cannot Sign In", label: "Cannot Sign In" },
          ],
        },
        {
          id: "affectedEmail",
          label: "Account Email / Phone",
          type: "text",
          required: true,
          placeholder: "e.g. mis.ghy@siroiforex.com",
        },
        {
          id: "deviceInfo",
          label: "Device / Browser",
          type: "text",
          required: false,
          placeholder: "e.g. Chrome on Desktop / Mobile App",
        },
        {
          id: "remarks",
          label: "Remarks & Exact Error Seen",
          type: "textarea",
          required: true,
          placeholder: "Describe what happened and any exact error message shown...",
        },
      ],
    };
  }

  // 8. Technical Bug / Crash / Screen Error -> strictly Developer
  if (TECH_BUG_RX.test(lower)) {
    return {
      formId: "technical_bug",
      title: "Report Technical Bug",
      subtitle: "Screen errors, crashes, and broken features are handled by Developer.",
      route: "developer",
      routeReason: "Technical defects, crashes, or broken UI actions require Developer.",
      fields: [
        {
          id: "screenArea",
          label: "Affected Screen / Feature",
          type: "select",
          required: true,
          options: [
            { id: "Data Entry Table", label: "Data Entry Table" },
            { id: "Customer Data Entry Portal", label: "Customer Data Entry Portal" },
            { id: "Daily Projection Popup", label: "Daily Projection Popup" },
            { id: "Excel / PDF Export", label: "Excel / PDF Export" },
            { id: "Dashboard / Reports", label: "Dashboard / Reports" },
            { id: "Other Screen", label: "Other Screen" },
          ],
        },
        {
          id: "errorMessage",
          label: "Exact Error Message (If Any)",
          type: "text",
          required: false,
          placeholder: "Copy exact error toast or alert text",
        },
        {
          id: "entryDate",
          label: "Date Being Viewed",
          type: "date",
          required: false,
          defaultValue: defaultDate,
        },
        {
          id: "remarks",
          label: "What Happened & Steps to Reproduce",
          type: "textarea",
          required: true,
          placeholder: "Describe what you clicked and what went wrong...",
        },
      ],
    };
  }

  // 9. Explicit Admin Request (fallback when user specifically asks for Admin)
  if (EXPLICIT_ADMIN_RX.test(lower)) {
    return buildFallbackDynamicForm("admin", defaultDate);
  }

  return null;
}

export function buildFallbackDynamicForm(
  route: "admin" | "developer",
  defaultDate = "",
): DynamicFormSchema {
  if (route === "developer") {
    return {
      formId: "developer_general",
      title: "Technical Support Request",
      subtitle: "Sent directly to Developer with your branch diagnostics attached.",
      route: "developer",
      routeReason: "Technical or system support request routed to Developer.",
      fields: [
        {
          id: "screenArea",
          label: "Affected Screen / Feature",
          type: "select",
          required: true,
          options: [
            { id: "Data Entry Table", label: "Data Entry Table" },
            { id: "Customer Data Entry Portal", label: "Customer Data Entry Portal" },
            { id: "Daily Projection Popup", label: "Daily Projection Popup" },
            { id: "Excel / PDF Export", label: "Excel / PDF Export" },
            { id: "Login / OTP", label: "Login / OTP" },
            { id: "Other", label: "Other" },
          ],
        },
        {
          id: "remarks",
          label: "Issue Details & Remarks",
          type: "textarea",
          required: true,
          placeholder: "Describe the bug, missing dropdown option, or error message...",
        },
      ],
    };
  }

  return {
    formId: "admin_general",
    title: "Admin Operational Request",
    subtitle: "Sent directly to Admin (Sharju / Surchand) with your State Head attached.",
    route: "admin",
    routeReason: "Operational request routed strictly to Admin (Sharju / Surchand).",
    fields: [
      {
        id: "customerName",
        label: "Customer / Record Name (If Applicable)",
        type: "text",
        required: false,
        placeholder: "Customer name or record reference",
      },
      {
        id: "entryDate",
        label: "Relevant Date",
        type: "date",
        required: true,
        defaultValue: defaultDate,
      },
      {
        id: "remarks",
        label: "Remarks & Exact Action Needed",
        type: "textarea",
        required: true,
        placeholder: "Explain clearly what Admin needs to approve, unlock, or update...",
      },
    ],
  };
}

/**
 * Validates and sanitizes an AI-generated dynamic form schema returned by the edge function
 * so novel user queries get an exact, safe, BoardUI-renderable form with mandatory remarks.
 */
export function sanitizeAiDynamicForm(
  raw: unknown,
  fallbackRoute: "admin" | "developer",
  defaultDate = "",
): DynamicFormSchema | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const rawFields = Array.isArray(obj.fields) ? obj.fields : [];
  if (rawFields.length === 0) return null;

  const allowedTypes: DynamicFieldType[] = ["text", "date", "number", "select", "textarea"];
  const safeFields: DynamicFormField[] = [];
  const seenIds = new Set<string>();

  for (const item of rawFields.slice(0, 6)) {
    if (!item || typeof item !== "object") continue;
    const f = item as Record<string, unknown>;
    const rawId = String(f.id || "")
      .replace(/[^a-zA-Z0-9_]/g, "")
      .slice(0, 32);
    const label = String(f.label || "").trim().slice(0, 60);
    if (!rawId || !label || seenIds.has(rawId)) continue;

    const rawType = String(f.type || "text").toLowerCase() as DynamicFieldType;
    const type: DynamicFieldType = allowedTypes.includes(rawType) ? rawType : "text";

    let options: Array<{ id: string; label: string }> | undefined;
    if (type === "select" && Array.isArray(f.options)) {
      options = f.options
        .map((o) => {
          const val = typeof o === "string" ? o.trim() : String((o as any)?.label || (o as any)?.id || "").trim();
          return val ? { id: val.slice(0, 50), label: val.slice(0, 50) } : null;
        })
        .filter((o): o is { id: string; label: string } => Boolean(o))
        .slice(0, 8);
      if (options.length === 0) continue;
    }

    seenIds.add(rawId);
    safeFields.push({
      id: rawId,
      label,
      type: type === "select" && (!options || options.length === 0) ? "text" : type,
      required: Boolean(f.required),
      placeholder: String(f.placeholder || "").trim().slice(0, 90) || undefined,
      options,
      defaultValue: type === "date" ? defaultDate : undefined,
    });
  }

  if (safeFields.length === 0) return null;

  // Always guarantee a mandatory Remarks field at the end of every dynamic form
  const hasRemarks = safeFields.some(
    (f) => f.id.toLowerCase().includes("remark") || f.id.toLowerCase().includes("reason"),
  );
  if (!hasRemarks) {
    safeFields.push({
      id: "remarks",
      label: "Remarks / Details",
      type: "textarea",
      required: true,
      placeholder: "Explain clearly what needs to be done...",
    });
  } else {
    safeFields.forEach((f) => {
      if (f.id.toLowerCase().includes("remark") || f.id.toLowerCase().includes("reason")) {
        f.required = true;
      }
    });
  }

  const route: "admin" | "developer" =
    obj.route === "developer" || obj.route === "admin" ? obj.route : fallbackRoute;

  return {
    formId: String(obj.formId || `ai_${route}_form`)
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 40) || `ai_${route}_form`,
    title: String(obj.title || (route === "admin" ? "Admin Operational Request" : "Developer Support Request"))
      .trim()
      .slice(0, 60),
    subtitle: String(
      obj.subtitle ||
        (route === "admin"
          ? "Routed strictly to Admin (Sharju / Surchand)."
          : "Routed strictly to Developer for technical resolution."),
    )
      .trim()
      .slice(0, 120),
    route,
    routeReason: String(obj.routeReason || "").trim().slice(0, 160),
    fields: safeFields,
    isAiGenerated: true,
  };
}

export function createInitialDynamicFormValues(
  schema: DynamicFormSchema,
  defaultDate = "",
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of schema.fields) {
    if (field.defaultValue !== undefined) {
      values[field.id] = field.defaultValue;
    } else if (field.type === "date" && defaultDate) {
      values[field.id] = defaultDate;
    } else {
      values[field.id] = "";
    }
  }
  return values;
}

export function validateDynamicSupportForm(
  schema: DynamicFormSchema,
  values: Record<string, string>,
): DynamicFormValidationResult {
  const missingFieldIds: string[] = [];
  const invalidFieldErrors: Record<string, string> = {};
  const cleanedValues: Record<string, string> = {};
  const structuredRows: Array<{ id: string; label: string; value: string }> = [];
  let remarks = "";

  for (const field of schema.fields) {
    const val = String(values[field.id] ?? "").trim();
    cleanedValues[field.id] = val;

    const isRemarksField =
      field.id.toLowerCase().includes("remark") ||
      field.id.toLowerCase().includes("reason") ||
      field.type === "textarea";

    if (field.required) {
      if (!val) {
        missingFieldIds.push(field.id);
        invalidFieldErrors[field.id] = `${field.label} is required.`;
      } else if (isRemarksField && val.length < 5) {
        missingFieldIds.push(field.id);
        invalidFieldErrors[field.id] = `${field.label} must be at least 5 characters.`;
      }
    }

    if (val) {
      if (isRemarksField && !remarks) {
        remarks = val;
      } else {
        structuredRows.push({ id: field.id, label: field.label, value: val });
      }
    }
  }

  // If Current Value and Correct Value both exist, ensure they are not identical
  if (
    cleanedValues.currentValue &&
    cleanedValues.correctValue &&
    cleanedValues.currentValue.toLowerCase().replace(/\s+/g, " ") ===
      cleanedValues.correctValue.toLowerCase().replace(/\s+/g, " ")
  ) {
    missingFieldIds.push("correctValue");
    invalidFieldErrors.correctValue = "Correct value must be different from the current value.";
  }

  const summaryParts = [
    schema.title,
    ...structuredRows.map((r) => `${r.label}: ${r.value}`),
    remarks ? `Remarks: ${remarks}` : null,
  ].filter(Boolean);

  const formattedSummary = summaryParts.join(" | ");

  if (missingFieldIds.length > 0) {
    const firstId = missingFieldIds[0];
    const firstField = schema.fields.find((f) => f.id === firstId);
    return {
      valid: false,
      missingFieldIds,
      invalidFieldErrors,
      cleanedValues,
      structuredRows,
      remarks,
      formattedSummary,
      errorTitle: firstField ? `${firstField.label} required` : "Required fields missing",
      errorMessage:
        invalidFieldErrors[firstId] || "Please fill all required fields marked with * before submitting.",
    };
  }

  return {
    valid: true,
    missingFieldIds: [],
    invalidFieldErrors: {},
    cleanedValues,
    structuredRows,
    remarks,
    formattedSummary,
  };
}
