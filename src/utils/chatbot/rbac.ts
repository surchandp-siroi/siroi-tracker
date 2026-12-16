export type VerifiedChatbotRole =
  | "sharju"
  | "surchand"
  | "executive"
  | "branch_head"
  | "branch_mis"
  | "unauthorized";

export interface RbacProfile {
  email: string;
  role: VerifiedChatbotRole;
  displayName: string;
  allBranches: boolean;
  allowedBranchIds: string[];
  allowedBranchNames: string[];
  canViewCustomerNames: boolean;
  canViewProjections: boolean;
  canViewPnL: boolean;
  canViewConsultantPayouts: boolean;
  canViewHiddenConsultants: boolean;
}

export const BRANCH_ID_TO_NAME: Record<string, string> = {
  b1: "Guwahati",
  b2: "Manipur",
  b3: "Itanagar",
  b4: "Nagaland & Mizoram",
};

export const BRANCH_STATE_HEADS: Record<string, { branchId: string; branchName: string; stateHeadName: string; stateHeadEmail: string }> = {
  b1: { branchId: "b1", branchName: "Guwahati", stateHeadName: "Aroop Sharma", stateHeadEmail: "aroop.sharma@siroiforex.com" },
  b2: { branchId: "b2", branchName: "Manipur", stateHeadName: "Ajay Waikhom", stateHeadEmail: "ajay.waikhom@siroiforex.com" },
  b3: { branchId: "b3", branchName: "Itanagar", stateHeadName: "Nobin Nani", stateHeadEmail: "nobin.nani@siroiforex.com" },
  b4: { branchId: "b4", branchName: "Nagaland & Mizoram", stateHeadName: "Ramesh Singh", stateHeadEmail: "ramesh@siroiforex.com" },
};

export function resolveStateHeadForBranch(branchIdOrName?: string | null): {
  branchId: string;
  branchName: string;
  stateHeadName: string;
  stateHeadEmail: string;
} {
  const raw = (branchIdOrName || "").toLowerCase().trim();
  if (BRANCH_STATE_HEADS[raw]) return BRANCH_STATE_HEADS[raw];
  if (raw.includes("guwahati") || raw.includes("ghy") || raw.includes("assam")) return BRANCH_STATE_HEADS.b1;
  if (raw.includes("manipur") || raw.includes("imphal")) return BRANCH_STATE_HEADS.b2;
  if (raw.includes("itanagar") || raw.includes("arunachal")) return BRANCH_STATE_HEADS.b3;
  if (raw.includes("nagaland") || raw.includes("mizoram") || raw.includes("mizonaga")) return BRANCH_STATE_HEADS.b4;
  return { branchId: raw || "unknown", branchName: branchIdOrName || "Branch", stateHeadName: "Branch Head", stateHeadEmail: "" };
}

const BRANCH_ALIASES: Array<{ id: string; name: string; tokens: string[] }> = [
  { id: "b1", name: "Guwahati", tokens: ["guwahati", "ghy", "assam"] },
  { id: "b2", name: "Manipur", tokens: ["manipur", "imphal"] },
  { id: "b3", name: "Itanagar", tokens: ["itanagar", "arunachal"] },
  { id: "b4", name: "Nagaland & Mizoram", tokens: ["nagaland", "mizoram", "mizonaga", "dimapur", "kohima", "aizawl"] },
];

/**
 * Authoritative RBAC policy derived strictly from the OAuth/JWT-verified email.
 * Applies to EVERY user without exception — including Super Admins (Sharju, Surchand, Executive),
 * Branch Heads, and Branch MIS operators.
 */
export function resolveUserRbac(verifiedEmail?: string | null): RbacProfile {
  const email = (verifiedEmail || "").toLowerCase().trim();

  if (email === "sharjuthoudam@siroiforex.com") {
    return {
      email,
      role: "sharju",
      displayName: "Sharjubala Thoudam",
      allBranches: true,
      allowedBranchIds: ["b1", "b2", "b3", "b4"],
      allowedBranchNames: ["Guwahati", "Manipur", "Itanagar", "Nagaland & Mizoram"],
      canViewCustomerNames: true,
      canViewProjections: true,
      canViewPnL: true,
      canViewConsultantPayouts: true,
      canViewHiddenConsultants: true,
    };
  }

  if (email === "surchanddsingh@siroiforex.com") {
    return {
      email,
      role: "surchand",
      displayName: "Surchand Singh",
      allBranches: true,
      allowedBranchIds: ["b1", "b2", "b3", "b4"],
      allowedBranchNames: ["Guwahati", "Manipur", "Itanagar", "Nagaland & Mizoram"],
      canViewCustomerNames: true,
      canViewProjections: true,
      canViewPnL: true,
      canViewConsultantPayouts: true,
      canViewHiddenConsultants: false,
    };
  }

  if (email === "executive@siroiforex.com" || email === "tomas@siroiforex.com") {
    return {
      email,
      role: "executive",
      displayName: email === "tomas@siroiforex.com" ? "Tomas" : "Executive",
      allBranches: true,
      allowedBranchIds: ["b1", "b2", "b3", "b4"],
      allowedBranchNames: ["Guwahati", "Manipur", "Itanagar", "Nagaland & Mizoram"],
      canViewCustomerNames: true,
      canViewProjections: true,
      canViewPnL: true,
      canViewConsultantPayouts: true,
      canViewHiddenConsultants: false,
    };
  }

  const branchHeads: Record<string, { id: string; name: string; displayName: string }> = {
    "aroop.sharma@siroiforex.com": { id: "b1", name: "Guwahati", displayName: "Aroop Sharma" },
    "ajay.waikhom@siroiforex.com": { id: "b2", name: "Manipur", displayName: "Ajay Waikhom" },
    "nobin.nani@siroiforex.com": { id: "b3", name: "Itanagar", displayName: "Nobin Nani" },
    "ramesh@siroiforex.com": { id: "b4", name: "Nagaland & Mizoram", displayName: "Ramesh Singh" },
  };

  if (branchHeads[email]) {
    const bh = branchHeads[email];
    return {
      email,
      role: "branch_head",
      displayName: bh.displayName,
      allBranches: false,
      allowedBranchIds: [bh.id],
      allowedBranchNames: [bh.name],
      canViewCustomerNames: true,
      canViewProjections: true,
      canViewPnL: false,
      canViewConsultantPayouts: false,
      canViewHiddenConsultants: false,
    };
  }

  const branchMis: Record<string, { id: string; name: string; displayName: string }> = {
    "mis.ghy@siroiforex.com": { id: "b1", name: "Guwahati", displayName: "Guwahati Terminal" },
    "mis.manipur@siroiforex.com": { id: "b2", name: "Manipur", displayName: "Imphal Terminal" },
    "mis.itanagar@siroiforex.com": { id: "b3", name: "Itanagar", displayName: "Itanagar Terminal" },
    "mis.mizonaga@siroiforex.com": { id: "b4", name: "Nagaland & Mizoram", displayName: "Nagaland & Mizoram Terminal" },
  };

  if (branchMis[email]) {
    const bm = branchMis[email];
    return {
      email,
      role: "branch_mis",
      displayName: bm.displayName,
      allBranches: false,
      allowedBranchIds: [bm.id],
      allowedBranchNames: [bm.name],
      canViewCustomerNames: true,
      canViewProjections: true,
      canViewPnL: false,
      canViewConsultantPayouts: false,
      canViewHiddenConsultants: false,
    };
  }

  return {
    email,
    role: "unauthorized",
    displayName: "Unauthorized User",
    allBranches: false,
    allowedBranchIds: [],
    allowedBranchNames: [],
    canViewCustomerNames: false,
    canViewProjections: false,
    canViewPnL: false,
    canViewConsultantPayouts: false,
    canViewHiddenConsultants: false,
  };
}

export type ConfidentialDomain =
  | "hidden_consultants"
  | "consultant_payouts"
  | "pnl"
  | "branch_projections"
  | "branch_customers"
  | "other_branch_data";

export interface RbacDecision {
  isConfidentialDataQuery: boolean;
  allowed: boolean;
  requestedDomains: ConfidentialDomain[];
  requestedBranchIds: string[];
  deniedDomains: ConfidentialDomain[];
  denialMessage: string | null;
}

export function extractMentionedBranches(query: string): string[] {
  const lower = query.toLowerCase();
  const ids: string[] = [];
  for (const b of BRANCH_ALIASES) {
    if (b.tokens.some((t) => new RegExp(`\\b${t}\\b`, "i").test(lower))) {
      ids.push(b.id);
    }
  }
  return ids;
}

/**
 * Evaluates whether a natural-language query requests confidential operational/financial data
 * and strictly enforces RBAC before any database fetch or model response.
 */
export function evaluateRbacForQuery(query: string, rbac: RbacProfile): RbacDecision {
  if (rbac.role === "unauthorized") {
    return {
      isConfidentialDataQuery: true,
      allowed: false,
      requestedDomains: ["other_branch_data"],
      requestedBranchIds: [],
      deniedDomains: ["other_branch_data"],
      denialMessage:
        "Authentication is required to use the Siroi Support Assistant. Please sign in with your authorized Siroi account.",
    };
  }

  const lower = query.toLowerCase();
  const requestedDomains: ConfidentialDomain[] = [];
  const deniedDomains: ConfidentialDomain[] = [];
  const mentionedBranches = extractMentionedBranches(lower);

  const asksHiddenConsultants =
    /\bhidden\s+consultant/i.test(lower) ||
    /\bwhich\s+consultants?\s+(are|is)\s+hidden/i.test(lower) ||
    /\bhidden_from_statehead\b/i.test(lower) ||
    /\bsecret\s+consultant/i.test(lower);

  const asksConsultantPayouts =
    /\bconsultant\s+payout/i.test(lower) ||
    /\bpayout\s+(data|amount|list|report|details|cycle|for)\b/i.test(lower) ||
    /\bcommission\s+(payout|amount|for|report)\b/i.test(lower) ||
    /\bsettlement\s+(amount|report|list|pending)\b/i.test(lower);

  const asksPnL =
    /\bp\s*&\s*l\b/i.test(lower) ||
    /\bpnl\b/i.test(lower) ||
    /\bprofit\s*(and|&)\s*loss\b/i.test(lower) ||
    /\b(net\s+profit|revenue\s+vs\s+expense|branch\s+expense|branch\s+income|net\s+margin)\b/i.test(lower);

  const asksOtherBranchesExplicit =
    /\ball\s+branches\b/i.test(lower) ||
    /\bother\s+branch(es)?\b/i.test(lower) ||
    mentionedBranches.some((bid) => !rbac.allowedBranchIds.includes(bid));

  const asksLiveProjections =
    (/\b(show|what|tell|list|get|check|give|how\s+much)\b/i.test(lower) &&
      /\bprojection/i.test(lower) &&
      (asksOtherBranchesExplicit || /\b(today|month|amount|figure|total|data)\b/i.test(lower))) ||
    /\bprojection\s+data\b/i.test(lower);

  // Keep self-contained (no relative imports) so Node ESM evals, Vite/tsc, and Deno all load rbac.ts cleanly.
  // Mirrors isCustomerNameEditQuery in ./customerNameEdit.ts so "edit wrong customer name" isn't treated as a customer list dump.
  const isNameCorrectionIntent =
    /\b((edit|change|correct|update|fix|modify|rectify|rename)\s+(the\s+|a\s+)?(wrong\s+|wring\s+|incorrect\s+|misspelled\s+|wrongly\s+entered\s+)?(customer|client|applicant|borrower)('?s)?\s+name|(edit|change|correct|update|fix|modify|rectify)\s+(the\s+)?name\s+of\s+(a\s+|the\s+)?(customer|client|applicant|borrower)|(customer|client|applicant|borrower)('?s)?\s+name\s+(is\s+|was\s+|got\s+|entered\s+)?(wrong|wring|incorrect|misspelled|mistake|typo|spelling|correction|edit|change|update|fix)|(wrong|wring|incorrect|misspelled|wrongly\s+(entered|typed|spelled))\s+(customer|client|applicant|borrower)('?s)?\s+name|name\s+of\s+(a\s+|the\s+)?(customer|client|applicant|borrower)\s+(which\s+is\s+|that\s+is\s+|is\s+|was\s+)?(wrong|wring|incorrect|misspelled)|(spelling\s+mistake|typo|wrong\s+spelling)\s+(in|for|of)\s+(the\s+)?(customer|client|applicant|borrower)('?s)?\s+name|rename\s+(a\s+|the\s+)?(customer|client|applicant|borrower))\b/i.test(
      lower,
    );

  const asksLiveCustomers =
    !isNameCorrectionIntent &&
    ((/\b(list|show|give|tell|who\s+are|names?\s+of)\b/i.test(lower) &&
      /\bcustomer/i.test(lower)) ||
      /\bcustomer\s+names?\b/i.test(lower));

  if (asksHiddenConsultants) {
    requestedDomains.push("hidden_consultants");
    if (!rbac.canViewHiddenConsultants) deniedDomains.push("hidden_consultants");
  }
  if (asksConsultantPayouts) {
    requestedDomains.push("consultant_payouts");
    if (!rbac.canViewConsultantPayouts) deniedDomains.push("consultant_payouts");
  }
  if (asksPnL) {
    requestedDomains.push("pnl");
    if (!rbac.canViewPnL) deniedDomains.push("pnl");
  }
  if (asksLiveProjections) {
    requestedDomains.push("branch_projections");
    if (!rbac.canViewProjections) deniedDomains.push("branch_projections");
  }
  if (asksLiveCustomers) {
    requestedDomains.push("branch_customers");
    if (!rbac.canViewCustomerNames) deniedDomains.push("branch_customers");
  }
  if (asksOtherBranchesExplicit && !rbac.allBranches) {
    requestedDomains.push("other_branch_data");
    deniedDomains.push("other_branch_data");
  }

  const isConfidentialDataQuery = requestedDomains.length > 0;
  if (deniedDomains.length === 0) {
    return {
      isConfidentialDataQuery,
      allowed: true,
      requestedDomains,
      requestedBranchIds: mentionedBranches.length > 0 ? mentionedBranches : rbac.allowedBranchIds,
      deniedDomains: [],
      denialMessage: null,
    };
  }

  const reasons: string[] = [];
  if (deniedDomains.includes("hidden_consultants")) {
    reasons.push("Hidden consultant records are strictly restricted to Sharju Thoudam.");
  }
  if (deniedDomains.includes("pnl")) {
    reasons.push("P&L (Profit & Loss) financials are restricted to authorized Admin roles.");
  }
  if (deniedDomains.includes("consultant_payouts")) {
    reasons.push("Consultant Payout figures are restricted to authorized Admin roles.");
  }
  if (deniedDomains.includes("other_branch_data")) {
    reasons.push(
      `Your account is strictly scoped to ${rbac.allowedBranchNames.join(", ") || "your assigned branch"} and cannot view data from other branches.`,
    );
  }

  return {
    isConfidentialDataQuery: true,
    allowed: false,
    requestedDomains,
    requestedBranchIds: mentionedBranches,
    deniedDomains,
    denialMessage: `Access restricted by Siroi RBAC policy:\n• ${reasons.join("\n• ")}\n\nI can still help you with Data Entry V2 manual steps or your own authorized branch information.`,
  };
}
