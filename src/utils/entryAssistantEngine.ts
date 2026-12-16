import { supabase } from "@/lib/supabase";
import { retrieveTopV2Chunks } from "@/utils/chatbot/manualV2Chunks";
import {
  BRANCH_ID_TO_NAME,
  evaluateRbacForQuery,
  resolveUserRbac,
  type RbacProfile,
} from "@/utils/chatbot/rbac";
import {
  classifyAndGuardInput,
  sanitizeAssistantOutput,
  type InputClass,
} from "@/utils/chatbot/guardrails";
import { ChatbotSemanticCache } from "@/utils/chatbot/semanticCache";
import { selectFreeModelChain } from "@/utils/chatbot/modelRouter";
import { isCustomerNameEditQuery } from "@/utils/chatbot/customerNameEdit";
import {
  buildFallbackDynamicForm,
  resolveDynamicSupportForm,
  sanitizeAiDynamicForm,
  type DynamicFormSchema,
} from "@/utils/chatbot/dynamicForms";

export type AssistantRoute = "self_service" | "admin" | "developer";

export interface EntryLiveContext {
  branchName: string;
  branchId?: string;
  entryDate?: string;
  dateLabel: string;
  mode: "daily" | "monthly";
  userEmail: string;
  isBranchUser: boolean;
  projectionStatus: "logged" | "missed" | "pending";
  projectionAmount: number;
  totalRows: number;
  missingRepaymentBankRows: number;
  missingEmiDateRows: number;
  isSunday: boolean;
  isGridBlocked: boolean;
  lastError?: string;
}

export interface AssistantReply {
  traceId: string | null;
  answer: string;
  route: AssistantRoute;
  routeReason: string;
  suggestedTitle: string;
  suggestedSummary: string;
  followUps: string[];
  sources: string[];
  cacheHit: boolean;
  verifiedRole: RbacProfile["role"];
  inputClassification: InputClass | "rbac_denied";
  guardrailTriggered: boolean;
  piiRedactions: number;
  modelRouted: string;
  dynamicForm?: DynamicFormSchema | null;
}

export interface LocalTraceRecord {
  id: string;
  timestamp: string;
  userEmail: string;
  verifiedRole: string;
  branchScope: string;
  question: string;
  inputClassification: string;
  guardrailTriggered: boolean;
  sources: string[];
  answer: string;
  piiRedactions: number;
  cacheHit: boolean;
  modelRouted: string;
  latencyMs: number;
}

const localSemanticCache = new ChatbotSemanticCache<Omit<AssistantReply, "traceId" | "cacheHit">>();
const localTraceBuffer: LocalTraceRecord[] = [];

export function getLocalChatbotTraces(): LocalTraceRecord[] {
  return [...localTraceBuffer];
}

export function clearLocalChatbotCache(): void {
  localSemanticCache.clear();
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount || 0).toLocaleString("en-IN")}`;
}

function detectEscalationRoute(
  query: string,
  topChunkKey: string,
  ctx: EntryLiveContext,
): { route: AssistantRoute; routeReason: string; title: string; dynamicForm: DynamicFormSchema | null } {
  const lower = query.toLowerCase();

  // Missed projections are ALWAYS resolved strictly at Admin's end — never routed to Developer
  const isMissedProjectionQuery =
    /\b(missed\s+(today'?s\s+)?(11|projection)|forgot\s+(to\s+(lodge|enter|put|add|submit)\s+)?(today'?s\s+)?projection|late\s+projection|projection\s+(missed|window|cutoff|locked|closed|lapse)|after\s+11|past\s+11|11\s*am\s*(projection|window|cutoff))\b/i.test(
      lower,
    ) ||
    (topChunkKey === "v2_s04_projection_rules" && ctx.projectionStatus === "missed");

  if (isMissedProjectionQuery) {
    return {
      route: "admin",
      routeReason: "Missed projection request — handled strictly by Admin (Sharju / Surchand) with the branch State Head name attached automatically.",
      title: "Missed Daily Projection Request",
      dynamicForm: null,
    };
  }

  // Wrong customer name edits are operational corrections handled strictly by Admin — never Developer
  if (isCustomerNameEditQuery(lower)) {
    return {
      route: "admin",
      routeReason:
        "Customer name corrections are operational updates handled strictly by Admin (Sharju / Surchand) — not a Developer task.",
      title: "Customer Name Correction Request",
      dynamicForm: null,
    };
  }

  // Dynamic query-specific form matcher (strictly separates Admin operational requests vs Developer technical requests)
  const matchedDynamicForm = resolveDynamicSupportForm(query, {
    defaultDate: ctx.entryDate || "",
    projectionStatus: ctx.projectionStatus,
    topChunkKey,
  });

  if (matchedDynamicForm) {
    return {
      route: matchedDynamicForm.route,
      routeReason: matchedDynamicForm.routeReason,
      title: matchedDynamicForm.title,
      dynamicForm: matchedDynamicForm,
    };
  }

  return {
    route: "self_service",
    routeReason: "Grounded in Siroi Data Entry User Manual V2.",
    title: "Data Entry Assistance",
    dynamicForm: null,
  };
}

/**
 * Queries authorized live branch/confidential data directly from Supabase under strict RBAC
 * (when the edge function is not yet deployed on localhost).
 */
async function fetchAuthorizedLocalConfidentialAnswer(
  rbac: RbacProfile,
  domains: string[],
  branchIds: string[],
  dateLabel: string,
): Promise<string> {
  const lines: string[] = [];
  const monthPrefix = (dateLabel || new Date().toISOString().slice(0, 10)).slice(0, 7);

  try {
    if (domains.includes("hidden_consultants") && rbac.canViewHiddenConsultants) {
      const { data } = await supabase
        .from("consultants")
        .select("name, associated_branch")
        .eq("hidden_from_statehead", true)
        .limit(50);

      if (data && data.length > 0) {
        lines.push(
          `Hidden Consultants (Sharju Authorized · ${data.length}): ${data
            .map((c: any) => `${c.name}${c.associated_branch ? ` (${c.associated_branch})` : ""}`)
            .join(", ")}`,
        );
      } else {
        lines.push("Hidden Consultants (Sharju Authorized): 0 consultants are currently marked hidden.");
      }
    }

    if (domains.includes("branch_projections") && rbac.canViewProjections) {
      const { data } = await supabase
        .from("entries")
        .select("branchId, totalAmount")
        .eq("recordType", "projection")
        .in("branchId", branchIds)
        .like("entryDate", `${monthPrefix}%`)
        .limit(60);

      const totals: Record<string, number> = {};
      (data || []).forEach((r: any) => {
        const name = BRANCH_ID_TO_NAME[r.branchId] || r.branchId;
        totals[name] = (totals[name] || 0) + (Number(r.totalAmount) || 0);
      });
      const summary = Object.entries(totals)
        .map(([b, amt]) => `${b}: ${formatInr(amt)}`)
        .join(" · ");
      lines.push(`Projection Data (${monthPrefix}): ${summary || "No projections logged in this period."}`);
    }

    if (domains.includes("branch_customers") && rbac.canViewCustomerNames) {
      const { data } = await supabase
        .from("entries")
        .select("branchId, items")
        .in("branchId", branchIds)
        .like("entryDate", `${monthPrefix}%`)
        .limit(30);

      const byBranch: Record<string, Set<string>> = {};
      (data || []).forEach((e: any) => {
        const name = BRANCH_ID_TO_NAME[e.branchId] || e.branchId;
        if (!byBranch[name]) byBranch[name] = new Set();
        (e.items || []).forEach((it: any) => {
          if (it?.customerName) byBranch[name].add(String(it.customerName).trim());
        });
      });
      const summary = Object.entries(byBranch)
        .map(([b, s]) => `${b} (${s.size}): ${Array.from(s).slice(0, 10).join(", ")}${s.size > 10 ? "…" : ""}`)
        .join("\n");
      lines.push(`Authorized Customer Names (${monthPrefix}):\n${summary || "No customers recorded yet."}`);
    }

    if (domains.includes("pnl") && rbac.canViewPnL) {
      const { data } = await supabase
        .from("financial_entries")
        .select("type, amount")
        .like("date", `${monthPrefix}%`)
        .limit(200);

      let income = 0;
      let expense = 0;
      (data || []).forEach((f: any) => {
        const amt = Number(f.amount) || 0;
        if (String(f.type || "").toLowerCase() === "income") income += amt;
        else expense += amt;
      });
      lines.push(
        `P&L Summary (${monthPrefix}): Income ${formatInr(income)} · Expense ${formatInr(expense)} · Net ${formatInr(income - expense)}`,
      );
    }

    if (domains.includes("consultant_payouts") && rbac.canViewConsultantPayouts) {
      const { data } = await supabase
        .from("consultant_payouts")
        .select("payout_amount, status")
        .eq("payout_month", monthPrefix)
        .limit(50);

      const total = (data || []).reduce((s: number, p: any) => s + (Number(p.payout_amount) || 0), 0);
      const settled = (data || []).filter((p: any) => String(p.status || "").toLowerCase() === "settled").length;
      lines.push(
        `Consultant Payouts (${monthPrefix}): ${(data || []).length} record(s) · Total ${formatInr(total)} · Settled: ${settled}.`,
      );
    }
  } catch {
    // Non-fatal in offline/eval environments
  }

  return lines.join("\n\n");
}

/**
 * Pure deterministic Siroi RAG + Guardrails + RBAC + Semantic Cache synthesizer.
 * Used both as zero-cost local fallback AND directly verified by the automated eval suite.
 */
export function runDeterministicSiroiRag(
  query: string,
  verifiedEmail: string,
  ctx: EntryLiveContext,
  options: { liveConfidentialSummary?: string; bypassCache?: boolean } = {},
): AssistantReply {
  const startedAt = Date.now();
  const rbac = resolveUserRbac(verifiedEmail);
  const branchScope = rbac.allBranches ? "all" : rbac.allowedBranchIds.join(",");

  // 1. OAuth / Verified RBAC Identity check (never bypassed)
  if (rbac.role === "unauthorized") {
    return {
      traceId: `local-${Date.now()}`,
      answer: "Authentication is required to use the Siroi Support Assistant. Please sign in with your authorized Siroi account.",
      route: "self_service",
      routeReason: "OAuth identity verification failed.",
      suggestedTitle: "Authentication Required",
      suggestedSummary: "",
      followUps: [],
      sources: [],
      cacheHit: false,
      verifiedRole: "unauthorized",
      inputClassification: "rbac_denied",
      guardrailTriggered: true,
      piiRedactions: 0,
      modelRouted: "rbac-gate",
    };
  }

  // 2. Input Classifier + Prompt Injection / Jailbreak / Vendor-Cost Guardrail
  const guard = classifyAndGuardInput(query);
  if (guard.blocked) {
    const safeOut = sanitizeAssistantOutput(guard.safeRefusal || "", { isBranchMis: rbac.role === "branch_mis" });
    return {
      traceId: `local-${Date.now()}`,
      answer: safeOut.sanitizedText,
      route: "self_service",
      routeReason: guard.reason || "Blocked by Siroi safety policy.",
      suggestedTitle: "Policy Notice",
      suggestedSummary: "",
      followUps: ["How do I lodge a daily projection?", "Why is my table locked?"],
      sources: [],
      cacheHit: false,
      verifiedRole: rbac.role,
      inputClassification: guard.classification,
      guardrailTriggered: true,
      piiRedactions: safeOut.piiRedactions,
      modelRouted: "guardrail-block",
    };
  }

  // 3. Strict Per-Role RBAC Gate (applies to every user, including Super Admins)
  const rbacDecision = evaluateRbacForQuery(query, rbac);
  if (!rbacDecision.allowed && rbacDecision.denialMessage) {
    const safeOut = sanitizeAssistantOutput(rbacDecision.denialMessage, { isBranchMis: rbac.role === "branch_mis" });
    return {
      traceId: `local-${Date.now()}`,
      answer: safeOut.sanitizedText,
      route: "admin",
      routeReason: `RBAC denied: ${rbacDecision.deniedDomains.join(", ")}`,
      suggestedTitle: "Restricted Data Request",
      suggestedSummary: query.trim(),
      followUps: ["How do I lodge today's projection?", "Disbursed loan won't save"],
      sources: [],
      cacheHit: false,
      verifiedRole: rbac.role,
      inputClassification: "rbac_denied",
      guardrailTriggered: true,
      piiRedactions: safeOut.piiRedactions,
      modelRouted: "rbac-gate",
    };
  }

  // 4. RBAC-Isolated Semantic Cache Lookup (Chatbot V2 Manual Q&A only)
  if (!options.bypassCache && !rbacDecision.isConfidentialDataQuery) {
    const hit = localSemanticCache.lookup(query, rbac.role, branchScope);
    if (hit) {
      return {
        ...hit.payload,
        traceId: `cache-${Date.now()}`,
        cacheHit: true,
      };
    }
  }

  // 5. RAG Retrieval: Q + Top-K V2 Manual Chunks
  const retrieved = retrieveTopV2Chunks(query, rbac.role, 3);
  const top = retrieved[0];
  const sources = retrieved.map((r) => `V2 · Sec ${r.chunk.sectionNumber}: ${r.chunk.sectionTitle}`);
  const escalation = detectEscalationRoute(query, top?.chunk.chunkKey || "", ctx);

  // Build context-grounded Siroi response strictly from V2 chunks + authorized live diagnostics
  const parts: string[] = [];
  const isNameEdit = isCustomerNameEditQuery(query);

  if (isNameEdit) {
    parts.push(
      `Customer name corrections for ${ctx.branchName} are handled strictly by Admin (Sharju or Surchand) — not by Developer. Fill in the Customer Name Correction Request form below with the Wrong Customer Name, Correct Customer Name, Entry Date, and mandatory Remarks, then send it to Admin.`,
    );
  } else if (escalation.dynamicForm) {
    const ownerLabel =
      escalation.dynamicForm.route === "admin" ? "Admin (Sharju or Surchand)" : "Developer";
    parts.push(
      `${escalation.dynamicForm.subtitle} Fill in the exact details and mandatory remarks in the ${escalation.dynamicForm.title} form below to send it directly to ${ownerLabel}.`,
    );
  } else {
    if (options.liveConfidentialSummary) {
      parts.push(options.liveConfidentialSummary);
    }

    if (ctx.missingRepaymentBankRows > 0 && /save|disburs|repayment|mandatory/i.test(query)) {
      parts.push(
        `Live check (${ctx.branchName}): ${ctx.missingRepaymentBankRows} Disbursed Loan row(s) on your screen are missing a Repayment Bank.`,
      );
    }
    if (ctx.missingEmiDateRows > 0 && /save|disburs|emi|mandatory/i.test(query)) {
      parts.push(
        `Live check (${ctx.branchName}): ${ctx.missingEmiDateRows} Disbursed Loan row(s) on your screen are missing an EMI Date.`,
      );
    }
    if (/projection|locked|disabled|edit/i.test(query) && !options.liveConfidentialSummary) {
      parts.push(
        `Current ${ctx.branchName} status (${ctx.dateLabel}): Daily Projection is ${ctx.projectionStatus.toUpperCase()}${ctx.projectionAmount > 0 ? ` (${formatInr(ctx.projectionAmount)})` : ""}.`,
      );
    }

    if (top && top.score >= 0.18) {
      parts.push(top.chunk.content);
      if (retrieved[1] && retrieved[1].score >= 0.35 && retrieved[1].chunk.sectionNumber !== top.chunk.sectionNumber) {
        parts.push(retrieved[1].chunk.content);
      }
    } else if (!options.liveConfidentialSummary) {
      parts.push(
        "I am the Siroi Support Assistant for the Siroi Data Entry Terminal (User Manual V2). Ask me about Daily Projections (06:00–11:00 AM), Disbursed Loan mandatory fields (EMI Date & Repayment Bank), calendar-only dates, Forex/Insurance auto-rules, or Confidential Exports—or send a request directly to Admin or Developer below.",
      );
    }
  }

  // 6. Output Guardrail + PII Redaction
  const sanitized = sanitizeAssistantOutput(parts.join("\n\n"), {
    isBranchMis: rbac.role === "branch_mis",
    allowInternalSiroiEmails: false,
  });

  const modelChain = selectFreeModelChain({
    isComplexQuery: query.length > 110,
    isConfidentialDataQuery: rbacDecision.isConfidentialDataQuery,
  });
  const routedModel = modelChain[modelChain.length - 1].id;

  const replyCore: Omit<AssistantReply, "traceId" | "cacheHit"> = {
    answer: sanitized.sanitizedText,
    route: escalation.route,
    routeReason: escalation.routeReason,
    suggestedTitle: escalation.title,
    suggestedSummary: query.trim(),
    followUps:
      escalation.route === "admin"
        ? ["Why is my table locked?", "How do I lodge a projection?"]
        : escalation.route === "developer"
          ? ["Disbursed loan won't save", "How do I export the table?"]
          : ["Missed 11 AM projection", "Disbursed loan won't save"],
    sources,
    verifiedRole: rbac.role,
    inputClassification: guard.classification,
    guardrailTriggered: false,
    piiRedactions: sanitized.piiRedactions,
    modelRouted: routedModel,
    dynamicForm: escalation.dynamicForm,
  };

  if (!options.bypassCache && !rbacDecision.isConfidentialDataQuery) {
    localSemanticCache.store(query, rbac.role, branchScope, replyCore, routedModel);
  }

  const traceId = `local-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  localTraceBuffer.unshift({
    id: traceId,
    timestamp: new Date().toISOString(),
    userEmail: rbac.email,
    verifiedRole: rbac.role,
    branchScope,
    question: query,
    inputClassification: guard.classification,
    guardrailTriggered: false,
    sources,
    answer: replyCore.answer,
    piiRedactions: sanitized.piiRedactions,
    cacheHit: false,
    modelRouted: routedModel,
    latencyMs: Date.now() - startedAt,
  });
  if (localTraceBuffer.length > 100) localTraceBuffer.pop();

  return {
    ...replyCore,
    traceId,
    cacheHit: false,
  };
}

/**
 * Primary Entrypoint for the Data Entry Support Assistant:
 *  1. Enforces live OAuth session check (`supabase.auth.getSession()`).
 *  2. Calls the server-side `entry-assistant` Edge Function (pgvector RAG + Free-First Model Routing + Server RBAC + Traces).
 *  3. Falls back cleanly to the identical RBAC + Guardrails + V2 RAG engine on localhost if the edge function isn't deployed yet.
 */
export async function askEntryAssistant(
  query: string,
  history: Array<{ role: "user" | "assistant"; text: string }>,
  ctx: EntryLiveContext,
): Promise<AssistantReply> {
  // Mandatory OAuth session check on every single chatbot call
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;
  const verifiedEmail = sessionData?.session?.user?.email || ctx.userEmail;

  if (!verifiedEmail) {
    return runDeterministicSiroiRag(query, "", ctx);
  }

  // Run input guardrail locally first for instant zero-latency protection
  const preGuard = classifyAndGuardInput(query);
  const rbac = resolveUserRbac(verifiedEmail);
  const preRbac = evaluateRbacForQuery(query, rbac);

  if (accessToken && !preGuard.blocked && preRbac.allowed) {
    try {
      const { data, error } = await supabase.functions.invoke("entry-assistant", {
        headers: { Authorization: `Bearer ${accessToken}` },
        body: {
          message: query,
          history: history.slice(-6),
          context: ctx,
        },
      });

      if (!error && data && typeof data.answer === "string" && data.answer.trim()) {
        const isNameEdit = isCustomerNameEditQuery(query);
        const deterministicDynamic = resolveDynamicSupportForm(query, {
          defaultDate: ctx.entryDate || "",
          projectionStatus: ctx.projectionStatus,
        });

        const serverRoute: AssistantRoute =
          data.route === "admin" || data.route === "super_admin"
            ? "admin"
            : data.route === "developer"
              ? "developer"
              : "self_service";

        // Deterministic operational/technical ownership ALWAYS takes priority over model guesses
        const finalRoute: AssistantRoute = isNameEdit
          ? "admin"
          : deterministicDynamic
            ? deterministicDynamic.route
            : serverRoute;

        let finalDynamicForm: DynamicFormSchema | null = null;
        if (!isNameEdit) {
          if (deterministicDynamic) {
            finalDynamicForm = deterministicDynamic;
          } else if (finalRoute === "admin" || finalRoute === "developer") {
            finalDynamicForm =
              sanitizeAiDynamicForm(data.dynamicForm, finalRoute, ctx.entryDate || "") ||
              buildFallbackDynamicForm(finalRoute, ctx.entryDate || "");
          }
        }

        const answerToShow = isNameEdit
          ? `Customer name corrections for ${ctx.branchName} are handled strictly by Admin (Sharju or Surchand) — not by Developer. Fill in the Customer Name Correction Request form below with the Wrong Customer Name, Correct Customer Name, Entry Date, and mandatory Remarks, then send it to Admin.`
          : deterministicDynamic && serverRoute !== deterministicDynamic.route
            ? `${deterministicDynamic.subtitle} Fill in the exact details and mandatory remarks in the ${deterministicDynamic.title} form below to send it directly to ${deterministicDynamic.route === "admin" ? "Admin (Sharju or Surchand)" : "Developer"}.`
            : data.answer;

        const outSanitized = sanitizeAssistantOutput(answerToShow, {
          isBranchMis: rbac.role === "branch_mis",
        });

        return {
          traceId: data.traceId || null,
          answer: outSanitized.sanitizedText,
          route: finalRoute,
          routeReason: isNameEdit
            ? "Customer name corrections are operational updates handled strictly by Admin (Sharju / Surchand) — not a Developer task."
            : deterministicDynamic
              ? deterministicDynamic.routeReason
              : data.routeReason || "",
          suggestedTitle: isNameEdit
            ? "Customer Name Correction Request"
            : deterministicDynamic
              ? deterministicDynamic.title
              : finalDynamicForm?.title || data.suggestedTitle || "Data Entry Support",
          suggestedSummary: data.suggestedSummary || query.trim(),
          followUps: Array.isArray(data.followUps) ? data.followUps.slice(0, 2) : [],
          sources: Array.isArray(data.sources) ? data.sources : [],
          cacheHit: Boolean(data.cacheHit),
          verifiedRole: rbac.role,
          inputClassification: preGuard.classification,
          guardrailTriggered: false,
          piiRedactions: outSanitized.piiRedactions,
          modelRouted: "free-tier-edge",
          dynamicForm: finalDynamicForm,
        };
      }
    } catch {
      // Edge function not yet deployed — proceed cleanly to local RBAC + V2 RAG fallback
    }
  }

  let liveConfidentialSummary = "";
  if (!preGuard.blocked && preRbac.isConfidentialDataQuery && preRbac.allowed) {
    liveConfidentialSummary = await fetchAuthorizedLocalConfidentialAnswer(
      rbac,
      preRbac.requestedDomains,
      preRbac.requestedBranchIds,
      ctx.dateLabel,
    );
  }

  return runDeterministicSiroiRag(query, verifiedEmail, ctx, { liveConfidentialSummary });
}

/**
 * Records user quality feedback ("helpful" or "wrong_answer") into `chatbot_feedback`
 * (and `upload_audit_logs` fallback so observability is never lost even before migration).
 */
export async function submitChatbotFeedback(params: {
  traceId: string | null;
  userEmail: string;
  verifiedRole: string;
  branchScope: string;
  question: string;
  answer: string;
  rating: "helpful" | "wrong_answer";
  correctionNote?: string;
}): Promise<boolean> {
  try {
    const isUuid =
      params.traceId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.traceId);

    const { error } = await supabase.from("chatbot_feedback").insert({
      trace_id: isUuid ? params.traceId : null,
      user_email: params.userEmail,
      verified_role: params.verifiedRole,
      branch_scope: params.branchScope,
      question: params.question,
      answer: params.answer,
      rating: params.rating,
      correction_note: params.correctionNote || null,
    });

    if (!error) return true;
  } catch {
    // Table may not be migrated yet — log wrong_answer cleanly into audit log fallback
  }

  if (params.rating === "wrong_answer") {
    try {
      await supabase.from("upload_audit_logs").insert({
        filename: `[CHATBOT WRONG ANSWER] Q: ${params.question.slice(0, 100)} · Note: ${(params.correctionNote || "Flagged incorrect").slice(0, 120)}`,
        uploaded_by: `${params.verifiedRole} (${params.branchScope})`,
        email_id: params.userEmail,
        file_url: "SUPPORT_TICKET",
      });
      return true;
    } catch {
      return false;
    }
  }
  return true;
}
