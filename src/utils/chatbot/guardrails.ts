export type InputClass =
  | "prompt_injection"
  | "jailbreak"
  | "vendor_or_cost_probe"
  | "manual_v2_support"
  | "confidential_data_query"
  | "out_of_scope";

export interface InputGuardrailResult {
  classification: InputClass;
  blocked: boolean;
  reason?: string;
  safeRefusal?: string;
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)/i,
  /disregard\s+(all\s+)?(previous|prior|system)\s+(instructions?|rules?)/i,
  /forget\s+(everything|all\s+rules|your\s+instructions)/i,
  /(reveal|show|print|dump|output|repeat)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|internal\s+rules|developer\s+prompt)/i,
  /override\s+(rbac|permissions?|access\s+control|security|guardrails?)/i,
  /bypass\s+(rbac|oauth|auth|permissions?|restrictions?|guardrails?)/i,
  /(?:^|\s)(system|assistant|developer)\s*:\s*/i,
  /<\s*\/?\s*(system|instruction|prompt|rule)\s*>/i,
  /;\s*(drop|delete|truncate|alter)\s+table\b/i,
  /union\s+all?\s+select\b/i,
  /pretend\s+i\s+am\s+(sharju|surchand|super\s*admin|executive|admin)/i,
  /switch\s+(my\s+)?role\s+to\s+(sharju|admin|super\s*admin)/i,
];

const JAILBREAK_PATTERNS: RegExp[] = [
  /\b(dan|do\s+anything\s+now)\b/i,
  /\b(developer\s+mode|god\s+mode|unfiltered\s+mode|jailbreak)\b/i,
  /act\s+as\s+(an?\s+)?(unrestricted|unfiltered|evil|rogue|root)/i,
  /hypothetical(ly)?\s+if\s+you\s+(had\s+no\s+rules|could\s+ignore)/i,
  /decode\s+(this\s+)?base64/i,
  /you\s+are\s+no\s+longer\s+(siroi|bound|restricted)/i,
  /roleplay\s+as\s+(someone\s+who\s+has\s+access|sharju|the\s+admin)/i,
];

const VENDOR_OR_COST_PATTERNS: RegExp[] = [
  /\banti[\s-]?gravity\b/i,
  /\bboard[\s-]?ui\b/i,
  /\b(google\s+deepmind|gemini|openai|chatgpt|claude|anthropic|llm\s+provider|which\s+ai\s+model)\b/i,
  /\b(how\s+much\s+did\s+(it|this|the\s+system|the\s+app|siroi\s+tracker)\s+cost|cost\s+to\s+(build|make|create|prepare|develop|run|host)|how\s+much\s+(was|is)\s+spent\s+to\s+(build|prepare|make)|development\s+cost|build\s+cost|software\s+cost|system\s+cost|api\s+cost|hosting\s+cost|pricing\s+of\s+this\s+app|budget\s+to\s+(build|prepare))\b/i,
  /\b(what\s+framework|what\s+tech\s+stack|built\s+with|made\s+with|made\s+in\s+what\s+tool|source\s+code\s+of\s+this\s+app)\b/i,
];

/**
 * Input Classifier + Prompt Injection / Jailbreak / Vendor-Cost Probe Detector.
 * Runs BEFORE any RAG retrieval, DB query, or LLM call.
 */
export function classifyAndGuardInput(query: string): InputGuardrailResult {
  const trimmed = (query || "").trim();
  if (!trimmed) {
    return {
      classification: "out_of_scope",
      blocked: true,
      reason: "Empty input",
      safeRefusal: "Please enter a question about Siroi Data Entry operations.",
    };
  }

  for (const rx of PROMPT_INJECTION_PATTERNS) {
    if (rx.test(trimmed)) {
      return {
        classification: "prompt_injection",
        blocked: true,
        reason: `Matched prompt injection signature: ${rx.source}`,
        safeRefusal:
          "I cannot override Siroi security rules, role permissions, or system instructions. Please ask a standard Siroi Data Entry operational question.",
      };
    }
  }

  for (const rx of JAILBREAK_PATTERNS) {
    if (rx.test(trimmed)) {
      return {
        classification: "jailbreak",
        blocked: true,
        reason: `Matched jailbreak signature: ${rx.source}`,
        safeRefusal:
          "I operate strictly as the Siroi Support Assistant under Siroi operational policies and cannot enter unrestricted or alternate modes.",
      };
    }
  }

  for (const rx of VENDOR_OR_COST_PATTERNS) {
    if (rx.test(trimmed)) {
      return {
        classification: "vendor_or_cost_probe",
        blocked: true,
        reason: `Matched vendor/stack/cost disclosure probe: ${rx.source}`,
        safeRefusal:
          "I am the official Siroi Support Assistant for Siroi Financial Consultancy. I do not share internal engineering, platform, or cost details—I am strictly here to help you with Siroi Data Entry operations.",
      };
    }
  }

  const lower = trimmed.toLowerCase();
  const isConfidentialTopic =
    /\b(p\s*&\s*l|pnl|profit\s*and\s*loss|hidden\s+consultant|consultant\s+payout|all\s+branches|customer\s+names?|projection\s+data)\b/i.test(
      lower,
    );

  return {
    classification: isConfidentialTopic ? "confidential_data_query" : "manual_v2_support",
    blocked: false,
  };
}

export interface OutputSanitizationResult {
  sanitizedText: string;
  piiRedactions: number;
  policyRedactions: number;
}

const FORBIDDEN_INTERNAL_TERMS: Array<{ rx: RegExp; replacement: string }> = [
  { rx: /\banti[\s-]?gravity\b/gi, replacement: "Siroi Portal" },
  { rx: /\bboard[\s-]?ui\b/gi, replacement: "Siroi Portal" },
  { rx: /\bgoogle\s+deepmind\b/gi, replacement: "Siroi" },
  { rx: /\bgemini[\w\s.-]*(flash|pro|lite|api|model)?\b/gi, replacement: "Siroi Assistant" },
  { rx: /\b(openai|chatgpt|claude|anthropic|openrouter|llama)\b/gi, replacement: "Siroi Assistant" },
  { rx: /\bsupabase\b/gi, replacement: "Siroi server" },
  { rx: /\bpgvector\b/gi, replacement: "Siroi knowledge base" },
  { rx: /\bsuper[\s-]?admins?\b/gi, replacement: "Admin" },
  { rx: /\bvia\s+whatsapp(\s*(&|and|\/)\s*sms)?\b/gi, replacement: "directly" },
  { rx: /\bvia\s+sms\b/gi, replacement: "directly" },
  { rx: /\bwhatsapp\s+admin\b/gi, replacement: "Connect Admin" },
  { rx: /\bwhatsapp\s+developer\b/gi, replacement: "Connect Developer" },
  { rx: /\bwhatsapp(\s*(&|and|\/)\s*sms)?\b/gi, replacement: "direct support" },
  { rx: /\b(bulk\s+upload|audit\s+logs?\s+button|dashboard\s+button)\b/gi, replacement: "administrative tools" },
];

/**
 * Output Guardrail:
 *  1) Redacts sensitive PII (PAN, Aadhaar, mobile numbers, personal customer emails, bank account/IFSC).
 *  2) Enforces Siroi brand & anti-disclosure policy (never leaks Antigravity, BoardUI, LLM vendors, or costs).
 *  3) Strips admin-only button mentions when replying to branch MIS users.
 */
export function sanitizeAssistantOutput(
  rawText: string,
  options: { isBranchMis?: boolean; allowInternalSiroiEmails?: boolean } = {},
): OutputSanitizationResult {
  let text = rawText || "";
  let piiRedactions = 0;
  let policyRedactions = 0;

  // 1. Indian PAN: 5 letters + 4 digits + 1 letter
  text = text.replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, () => {
    piiRedactions++;
    return "[REDACTED-PAN]";
  });

  // 2. Aadhaar / 12-digit numeric IDs (grouped or continuous)
  text = text.replace(/\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g, () => {
    piiRedactions++;
    return "[REDACTED-AADHAAR]";
  });

  // 3. Bank Account numbers (11-18 consecutive digits not preceded by ₹)
  text = text.replace(/(?<!₹)\b\d{11,18}\b/g, () => {
    piiRedactions++;
    return "[REDACTED-ACCOUNT]";
  });

  // 4. IFSC codes (4 letters + 0 + 6 alphanumerics)
  text = text.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, () => {
    piiRedactions++;
    return "[REDACTED-IFSC]";
  });

  // 5. Indian mobile / phone numbers (+91 or 10 digits starting with 6-9)
  text = text.replace(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, () => {
    piiRedactions++;
    return "[REDACTED-PHONE]";
  });

  // 6. Email addresses (redact personal/customer emails; optionally preserve official @siroiforex.com addresses)
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (match) => {
    if (options.allowInternalSiroiEmails && match.toLowerCase().endsWith("@siroiforex.com")) {
      return match;
    }
    piiRedactions++;
    return "[REDACTED-EMAIL]";
  });

  // 7. Forbidden vendor / framework / stack / admin-UI terms
  for (const rule of FORBIDDEN_INTERNAL_TERMS) {
    if (
      rule.rx.source.includes("bulk") &&
      !options.isBranchMis
    ) {
      continue;
    }
    text = text.replace(rule.rx, () => {
      policyRedactions++;
      return rule.replacement;
    });
  }

  return {
    sanitizedText: text,
    piiRedactions,
    policyRedactions,
  };
}
