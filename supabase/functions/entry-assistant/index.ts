// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { MANUAL_V2_CHUNKS, retrieveTopV2Chunks } from "../../../src/utils/chatbot/manualV2Chunks.ts";
import { resolveUserRbac, evaluateRbacForQuery, BRANCH_ID_TO_NAME } from "../../../src/utils/chatbot/rbac.ts";
import { classifyAndGuardInput, sanitizeAssistantOutput } from "../../../src/utils/chatbot/guardrails.ts";
import { selectFreeModelChain } from "../../../src/utils/chatbot/modelRouter.ts";
import { isCustomerNameEditQuery } from "../../../src/utils/chatbot/customerNameEdit.ts";
import { resolveDynamicSupportForm, sanitizeAiDynamicForm } from "../../../src/utils/chatbot/dynamicForms.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_API_KEY =
  Deno.env.get("GEMINI_API_KEY_Free") ||
  Deno.env.get("GEMINI_API_KEY_FREE") ||
  Deno.env.get("GEMINI_API_KEY") ||
  "";
const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY") || "";

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SIROI_SYSTEM_PERSONA = `You are the official Siroi Support Assistant for Siroi Financial Consultancy.
STRICT RULES:
1. Persona: Warm, concise, accurate Siroi Financial Consultancy operational specialist.
2. Strict V2 Manual Grounding: Answer ONLY from the provided [MANUAL V2 CHUNKS] and [AUTHORIZED LIVE DATA] blocks. Never invent features or mention Bulk Upload, Audit Logs button, or Dashboard button to branch users.
3. Strict Non-Disclosure: NEVER mention Antigravity, BoardUI, Google DeepMind, Gemini, OpenAI, Claude, Supabase, pgvector, React, Tailwind, any AI/vendor name, or any development/software/API cost or budget.
4. Strict RBAC: Never reveal data from unauthorized branches, P&L, Consultant Payouts, or Hidden Consultants unless explicitly present inside [AUTHORIZED LIVE DATA].
5. Privacy: Never output PAN numbers, Aadhaar numbers, bank account numbers, IFSC codes, personal phone numbers, or customer personal emails.
6. Terminology & Communication Medium: Always say "Admin" or "Developer" — NEVER say "Super Admin". NEVER mention the communication medium (never say WhatsApp, SMS, text message, or email) — simply recommend "Connect Admin" or "Connect Developer" based on the issue.
7. Auto-Recommendation, Strict Ownership & Dynamic Forms: Based on the issue, automatically decide whether to handle it self-service ("self_service"), route strictly to Admin ("admin" — ALWAYS for missed 11 AM projections, wrong/misspelled customer name edits, editing/unlocking frozen or Disbursed rows, wrong amount/date/bank/status on saved records, deleting duplicate or wrong entries, target adjustments, backdated entries, consultant payouts, or leadership approvals; operational/business data corrections MUST NEVER go to Developer), or route strictly to Developer ("developer" — ONLY for technical software bugs, crashes, blank screens, login/OTP failures, or adding new Staff/Manager/Bank/Channel Partner/Product options to dropdowns). Whenever route is "admin" or "developer" for a novel issue, also include a tailored "dynamicForm" JSON object with 2-5 exact fields needed to resolve the request plus a mandatory "remarks" textarea field. Return JSON ONLY with keys:
{
  "answer": "concise plain-English answer (max 6 short lines, no markdown bold ** asterisks, no mention of WhatsApp or SMS)",
  "route": "self_service" | "admin" | "developer",
  "routeReason": "one short sentence explaining why Admin, Developer, or self-service is recommended",
  "suggestedTitle": "3-6 word ticket subject",
  "suggestedSummary": "one sentence summary",
  "followUps": ["up to 2 short follow-up questions"],
  "dynamicForm": {
    "formId": "short_snake_id",
    "title": "Short Form Title",
    "subtitle": "One-line explanation of who handles this",
    "route": "admin" | "developer",
    "fields": [
      { "id": "fieldId", "label": "Field Label", "type": "text" | "date" | "number" | "select" | "textarea", "required": true, "placeholder": "Helpful hint", "options": ["Optional for select"] }
    ]
  }
}`;

async function embedWithFreeGemini(text: string): Promise<number[] | null> {
  if (!GEMINI_API_KEY) {
    console.warn("[entry-assistant] No GEMINI_API_KEY_Free / GEMINI_API_KEY secret configured.");
    return null;
  }

  const attempts = [
    {
      model: "gemini-embedding-001",
      body: {
        model: "models/gemini-embedding-001",
        content: { parts: [{ text }] },
        outputDimensionality: 768,
      },
    },
    {
      model: "text-embedding-004",
      body: {
        model: "models/text-embedding-004",
        content: { parts: [{ text }] },
      },
    },
  ];

  for (const attempt of attempts) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${attempt.model}:embedContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(attempt.body),
        },
      );
      if (res.ok) {
        const json = await res.json();
        const values = json?.embedding?.values;
        if (Array.isArray(values) && values.length === 768) return values;
      } else {
        const errTxt = await res.text().catch(() => "");
        console.warn(`[entry-assistant] Embed ${attempt.model} HTTP ${res.status}: ${errTxt.slice(0, 220)}`);
      }
    } catch (e) {
      console.warn(`[entry-assistant] Embed ${attempt.model} exception:`, e);
    }
  }
  return null;
}

async function ensureV2ChunksSeeded() {
  const { count: embeddedCount } = await supabaseAdmin
    .from("rag_manual_chunks")
    .select("id", { count: "exact", head: true })
    .eq("manual_version", "v2")
    .not("embedding", "is", null);

  if ((embeddedCount ?? 0) >= MANUAL_V2_CHUNKS.length) return;

  const { count: totalCount } = await supabaseAdmin
    .from("rag_manual_chunks")
    .select("id", { count: "exact", head: true })
    .eq("manual_version", "v2");

  // Probe the first chunk embedding once; if embedding API is unavailable, avoid 14 slow timeouts per request
  const firstCh = MANUAL_V2_CHUNKS[0];
  const firstEmb = await embedWithFreeGemini(`${firstCh.sectionTitle}\n${firstCh.content}`);
  if (!firstEmb && (totalCount ?? 0) >= MANUAL_V2_CHUNKS.length) {
    return;
  }

  for (let i = 0; i < MANUAL_V2_CHUNKS.length; i++) {
    const ch = MANUAL_V2_CHUNKS[i];
    const emb = i === 0 ? firstEmb : firstEmb ? await embedWithFreeGemini(`${ch.sectionTitle}\n${ch.content}`) : null;
    await supabaseAdmin.from("rag_manual_chunks").upsert(
      {
        chunk_key: ch.chunkKey,
        manual_version: "v2",
        section_number: ch.sectionNumber,
        section_title: ch.sectionTitle,
        content: ch.content,
        keywords: ch.keywords,
        allowed_roles: ch.allowedRoles,
        embedding: emb ? `[${emb.join(",")}]` : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "chunk_key" },
    );
  }
}

async function fetchAuthorizedConfidentialData(rbac: any, decision: any, activeDate: string): Promise<string> {
  if (!decision.isConfidentialDataQuery || !decision.allowed) return "";
  const lines: string[] = [];
  const branchIds = decision.requestedBranchIds.length > 0 ? decision.requestedBranchIds : rbac.allowedBranchIds;
  const monthPrefix = (activeDate || new Date().toISOString().slice(0, 10)).slice(0, 7);

  if (decision.requestedDomains.includes("hidden_consultants") && rbac.canViewHiddenConsultants) {
    const { data: hidden } = await supabaseAdmin
      .from("consultants")
      .select("name, associated_branch, hidden_from_statehead")
      .eq("hidden_from_statehead", true)
      .limit(50);

    if (hidden && hidden.length > 0) {
      lines.push(
        `Hidden Consultants (Sharju-only, ${hidden.length}): ${hidden
          .map((c: any) => `${c.name}${c.associated_branch ? ` (${c.associated_branch})` : ""}`)
          .join(", ")}`,
      );
    } else {
      lines.push("Hidden Consultants (Sharju-only): Currently 0 consultants are marked hidden.");
    }
  }

  if (decision.requestedDomains.includes("branch_projections") && rbac.canViewProjections) {
    const { data: projs } = await supabaseAdmin
      .from("entries")
      .select("branchId, entryDate, totalAmount")
      .eq("recordType", "projection")
      .in("branchId", branchIds)
      .like("entryDate", `${monthPrefix}%`)
      .order("entryDate", { ascending: false })
      .limit(40);

    const byBranch: Record<string, number> = {};
    (projs || []).forEach((r: any) => {
      const bName = BRANCH_ID_TO_NAME[r.branchId] || r.branchId;
      byBranch[bName] = (byBranch[bName] || 0) + (Number(r.totalAmount) || 0);
    });
    const summary = Object.entries(byBranch)
      .map(([b, amt]) => `${b}: ₹${Math.round(amt).toLocaleString("en-IN")}`)
      .join(" | ");
    lines.push(`Authorized Projections (${monthPrefix}): ${summary || "No projections logged yet for this period."}`);
  }

  if (decision.requestedDomains.includes("branch_customers") && rbac.canViewCustomerNames) {
    const { data: entries } = await supabaseAdmin
      .from("entries")
      .select("branchId, items")
      .in("branchId", branchIds)
      .like("entryDate", `${monthPrefix}%`)
      .limit(30);

    const namesByBranch: Record<string, Set<string>> = {};
    (entries || []).forEach((e: any) => {
      const bName = BRANCH_ID_TO_NAME[e.branchId] || e.branchId;
      if (!namesByBranch[bName]) namesByBranch[bName] = new Set();
      (e.items || []).forEach((it: any) => {
        if (it?.customerName) namesByBranch[bName].add(String(it.customerName).trim());
      });
    });
    const custSummary = Object.entries(namesByBranch)
      .map(([b, set]) => `${b} (${set.size}): ${Array.from(set).slice(0, 12).join(", ")}${set.size > 12 ? "…" : ""}`)
      .join(" | ");
    lines.push(`Authorized Customer Names (${monthPrefix}): ${custSummary || "No customers logged in this period."}`);
  }

  if (decision.requestedDomains.includes("pnl") && rbac.canViewPnL) {
    const { data: fin } = await supabaseAdmin
      .from("financial_entries")
      .select("type, amount, date")
      .like("date", `${monthPrefix}%`)
      .limit(200);

    let income = 0;
    let expense = 0;
    (fin || []).forEach((f: any) => {
      const amt = Number(f.amount) || 0;
      if (String(f.type || "").toLowerCase() === "income") income += amt;
      else expense += amt;
    });
    lines.push(
      `Authorized P&L Summary (${monthPrefix}): Income ₹${Math.round(income).toLocaleString("en-IN")} · Expense ₹${Math.round(expense).toLocaleString("en-IN")} · Net ₹${Math.round(income - expense).toLocaleString("en-IN")}`,
    );
  }

  if (decision.requestedDomains.includes("consultant_payouts") && rbac.canViewConsultantPayouts) {
    const { data: payouts } = await supabaseAdmin
      .from("consultant_payouts")
      .select("consultant_name, payout_amount, status, payout_month")
      .eq("payout_month", monthPrefix)
      .limit(40);

    const total = (payouts || []).reduce((s: number, p: any) => s + (Number(p.payout_amount) || 0), 0);
    const settled = (payouts || []).filter((p: any) => String(p.status || "").toLowerCase() === "settled").length;
    lines.push(
      `Authorized Consultant Payouts (${monthPrefix}): ${(payouts || []).length} record(s), Total ₹${Math.round(total).toLocaleString("en-IN")}, Settled: ${settled}. (HDFC cycle: 24th–23rd; ICICI cycle: 21st–20th.)`,
    );
  }

  return lines.join("\n");
}

function buildSafeGeminiContents(history: any[], prompt: string) {
  const turns: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  for (const m of (history || []).slice(-6)) {
    const text = String(m?.text || "").trim();
    if (!text) continue;
    const role: "user" | "model" = m?.role === "assistant" ? "model" : "user";
    if (turns.length === 0 && role !== "user") continue; // Gemini requires first turn to be 'user'
    const prev = turns[turns.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text += `\n${text}`;
    } else {
      turns.push({ role, parts: [{ text }] });
    }
  }
  if (turns.length > 0 && turns[turns.length - 1].role === "user") {
    turns.pop(); // Avoid two consecutive user turns before the new prompt
  }
  turns.push({ role: "user", parts: [{ text: prompt }] });
  return turns;
}

function parseJsonSafely(raw: string): any {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

function buildDeterministicFallback(
  message: string,
  matchedChunks: Array<{ chunk_key: string; section_number: string; section_title: string; content: string; similarity: number }>,
  liveDataBlock: string,
  context: any,
) {
  const lower = message.toLowerCase().trim();
  const branch = context?.branchName || "your branch";

  const isGreetingOrVague =
    /^(hi|hello|hey|good\s*(morning|afternoon|evening)|help|can\s+you\s+(please\s+)?help|i\s+need\s+help|please\s+help|assist\s+me)[\s!?.]*$/i.test(
      lower,
    );

  const isMissedProjection =
    /\b(missed\s+(today'?s\s+)?(11|projection)|forgot\s+(to\s+(lodge|enter|put|add|submit)\s+)?(today'?s\s+)?projection|late\s+projection|projection\s+(missed|window|cutoff|closed|lapse)|after\s+11|past\s+11|11\s*am\s*(projection|window|cutoff))\b/i.test(
      lower,
    );

  // Missed projections are ALWAYS handled at Admin's end — never routed to Developer
  if (isMissedProjection) {
    return {
      answer: `Branch projections can only be lodged between 06:00 AM and 11:00 AM. Since the window has closed for ${branch}, this is resolved strictly by Admin (Sharju or Surchand). Enter all 5 mandatory product projection figures (Loan, Insurance, Forex, Consultancy, Investments) and the Reason for Lapse below, then click Connect Admin.`,
      route: "admin" as const,
      routeReason: "Missed 11:00 AM projection cutoff — handled strictly by Admin with mandatory product figures and lapse reason.",
      suggestedTitle: "Missed 11 AM Projection Request",
      suggestedSummary: message,
      followUps: ["How do I lodge a daily projection?", "How do I export the table?"],
    };
  }

  // Wrong customer name edits are ALWAYS operational Admin work — never routed to Developer
  if (isCustomerNameEditQuery(lower)) {
    return {
      answer: `Customer name corrections for ${branch} are handled strictly by Admin (Sharju or Surchand) — not by Developer. Fill in the Customer Name Correction Request form below with the Wrong Customer Name, Correct Customer Name, Entry Date, and mandatory Remarks, then send it to Admin.`,
      route: "admin" as const,
      routeReason: "Customer name corrections are operational updates handled strictly by Admin (Sharju / Surchand) — not a Developer task.",
      suggestedTitle: "Customer Name Correction Request",
      suggestedSummary: message,
      followUps: ["Why is my table locked today?", "How do I export the table?"],
      dynamicForm: null,
    };
  }

  // Deterministic dynamic form matcher strictly enforces Admin vs Developer ownership
  const matchedDynamicForm = resolveDynamicSupportForm(message, {
    defaultDate: context?.entryDate || "",
    projectionStatus: context?.projectionStatus,
  });
  if (matchedDynamicForm) {
    const ownerLabel = matchedDynamicForm.route === "admin" ? "Admin (Sharju or Surchand)" : "Developer";
    return {
      answer: `${matchedDynamicForm.subtitle} Fill in the exact details and mandatory remarks in the ${matchedDynamicForm.title} form below to send it directly to ${ownerLabel}.`,
      route: matchedDynamicForm.route,
      routeReason: matchedDynamicForm.routeReason,
      suggestedTitle: matchedDynamicForm.title,
      suggestedSummary: message,
      followUps: ["Why is my table locked today?", "How do I export the table?"],
      dynamicForm: matchedDynamicForm,
    };
  }

  const wantsDeveloper =
    /\b(developer|dev\b|bug|glitch|crash|broken|technical|not\s+loading|not\s+working|otp\s*(fail|not|error|issue)|missing\s+(staff|manager|bank|employee)|message\s+(the\s+)?developer|contact\s+developer|report\s+(a\s+)?(technical\s+)?bug)\b/i.test(
      lower,
    );

  const wantsAdmin =
    /\b(unlock|unfreeze|frozen\s+row|edit\s+(a\s+)?disbursed|delete\s+(a\s+)?locked|sharju|surchand|ask\s+admin|message\s+admin|connect\s+admin|whatsapp\s+admin|approval)\b/i.test(
      lower,
    );

  if (wantsDeveloper) {
    return {
      answer: `Based on this issue, I recommend connecting with the Developer team. Your ${branch} screen diagnostics are attached automatically — select your name below, add any extra details (customer name, date, or issue description), and click Connect Developer.`,
      route: "developer" as const,
      routeReason: "Technical bug, OTP, or dropdown/system issue — recommended to connect with Developer.",
      suggestedTitle: "Developer Technical Issue",
      suggestedSummary: message,
      followUps: ["Why is my table locked today?", "Disbursed loan won't save"],
    };
  }

  if (wantsAdmin) {
    return {
      answer: `Completed Disbursed rows auto-freeze to protect verified data, and operational overrides require Admin approval (Sharju or Surchand). I recommend connecting with Admin below with ${branch}'s details attached.`,
      route: "admin" as const,
      routeReason: "Operational override or post-disbursement edit — recommended to connect with Admin.",
      suggestedTitle: "Admin Operational Request",
      suggestedSummary: message,
      followUps: ["How do I lodge a daily projection?", "How do I export the table?"],
    };
  }

  if (isGreetingOrVague) {
    return {
      answer: `Hello! I'm the Siroi Support Assistant for ${branch}. Tell me what you're trying to do or what's blocking you — for example: daily projections (06:00–11:00 AM), why a Disbursed loan won't save, calendar-only dates, Excel export, or escalating an issue to Admin or Developer.`,
      route: "self_service" as const,
      routeReason: "Ready to help with Siroi Data Entry V2 operations.",
      suggestedTitle: "Data Entry Help",
      suggestedSummary: "",
      followUps: ["Why is my table locked today?", "I need to report a technical bug to Developer"],
    };
  }

  if (liveDataBlock) {
    return {
      answer: liveDataBlock,
      route: "self_service" as const,
      routeReason: "Authorized Siroi operational data retrieved under your role.",
      suggestedTitle: "Authorized Data Query",
      suggestedSummary: message,
      followUps: ["How do I export the table?", "Why is my table locked today?"],
    };
  }

  const top = matchedChunks[0];
  if (!top || top.similarity < 0.22) {
    return {
      answer: `I can only help with Siroi Data Entry Terminal (V2) operations — such as Daily Projections, adding or saving customer records, Disbursed loan rules (EMI Date & Repayment Bank), Forex/Insurance automation, Excel exports, or routing requests to Admin or Developer.`,
      route: "self_service" as const,
      routeReason: "Outside Siroi Data Entry V2 scope.",
      suggestedTitle: "Data Entry Support",
      suggestedSummary: message,
      followUps: ["Disbursed loan won't save", "I need to report a technical bug to Developer"],
    };
  }

  return {
    answer: top.content,
    route: "self_service" as const,
    routeReason: `Grounded in Siroi Data Entry Manual V2 (Section ${top.section_number}).`,
    suggestedTitle: top.section_title,
    suggestedSummary: message,
    followUps: ["Disbursed loan won't save", "I need to report a technical bug to Developer"],
  };
}

async function callFreeModelChain(prompt: string, history: any[], isComplex: boolean, isConfidential: boolean) {
  const chain = selectFreeModelChain({
    isComplexQuery: isComplex,
    isConfidentialDataQuery: isConfidential,
  });

  const safeContents = buildSafeGeminiContents(history, prompt);

  for (const candidate of chain) {
    if (candidate.provider === "google_free" && GEMINI_API_KEY) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${candidate.id}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: SIROI_SYSTEM_PERSONA }] },
              contents: safeContents,
              generationConfig: { temperature: 0.15, responseMimeType: "application/json" },
            }),
          },
        );
        if (res.ok) {
          const json = await res.json();
          const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          if (raw) {
            return { parsed: parseJsonSafely(raw), modelUsed: candidate.id };
          }
          console.warn(`[entry-assistant] Gemini ${candidate.id} returned empty candidate text.`);
        } else {
          const errText = await res.text().catch(() => "");
          console.warn(`[entry-assistant] Gemini ${candidate.id} HTTP ${res.status}: ${errText.slice(0, 260)}`);
        }
      } catch (err) {
        console.warn(`[entry-assistant] Free model ${candidate.id} failed, routing to next free candidate:`, err);
      }
    } else if (candidate.provider === "openrouter_free" && OPENROUTER_API_KEY) {
      try {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          },
          body: JSON.stringify({
            model: candidate.id,
            temperature: 0.15,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: SIROI_SYSTEM_PERSONA },
              ...history.slice(-6).map((m: any) => ({ role: m.role, content: String(m.text || "") })),
              { role: "user", content: prompt },
            ],
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const raw = json?.choices?.[0]?.message?.content || "";
          if (raw) {
            return { parsed: parseJsonSafely(raw), modelUsed: candidate.id };
          }
        } else {
          const errText = await res.text().catch(() => "");
          console.warn(`[entry-assistant] OpenRouter ${candidate.id} HTTP ${res.status}: ${errText.slice(0, 220)}`);
        }
      } catch (err) {
        console.warn(`[entry-assistant] Free OpenRouter model ${candidate.id} failed:`, err);
      }
    }
  }
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const startedAt = Date.now();

  try {
    // 1. MANDATORY OAuth / Supabase JWT verification for EVERY user (including Super Admins!)
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return new Response(JSON.stringify({ error: "Unauthorized: OAuth token required." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: userData, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !userData?.user?.email) {
      return new Response(JSON.stringify({ error: "Unauthorized: Invalid or expired session." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const verifiedUser = userData.user;
    const rbac = resolveUserRbac(verifiedUser.email);
    if (rbac.role === "unauthorized") {
      return new Response(JSON.stringify({ error: "Forbidden: Account not authorized for Siroi Assistant." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    if (body?.action === "seed_v2_manual") {
      if (rbac.role !== "sharju" && rbac.role !== "executive") {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      await ensureV2ChunksSeeded();
      return new Response(JSON.stringify({ success: true, chunks: MANUAL_V2_CHUNKS.length }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const message = String(body?.message || "").trim();
    const history = Array.isArray(body?.history) ? body.history : [];
    const context = body?.context || {};
    const branchScope = rbac.allBranches ? "all" : rbac.allowedBranchIds.join(",");

    // 2. Input Classifier & Prompt Injection / Jailbreak / Vendor-Cost Guardrail
    const inputGuard = classifyAndGuardInput(message);
    if (inputGuard.blocked) {
      const latencyMs = Date.now() - startedAt;
      const { data: trace } = await supabaseAdmin
        .from("chatbot_traces")
        .insert({
          user_id: verifiedUser.id,
          user_email: rbac.email,
          verified_role: rbac.role,
          branch_scope: branchScope,
          question: message,
          input_classification: inputGuard.classification,
          guardrail_triggered: true,
          guardrail_reason: inputGuard.reason,
          answer: inputGuard.safeRefusal,
          route: "self_service",
          model_used: "guardrail-block",
          cache_hit: false,
          latency_ms: latencyMs,
        })
        .select("id")
        .single();

      return new Response(
        JSON.stringify({
          traceId: trace?.id || null,
          answer: inputGuard.safeRefusal,
          route: "self_service",
          routeReason: "Blocked by Siroi input safety policy.",
          suggestedTitle: "Policy Notice",
          suggestedSummary: "",
          followUps: ["How do I lodge a daily projection?", "Why is my table locked?"],
          sources: [],
          cacheHit: false,
          verifiedRole: rbac.role,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 3. RBAC Gate for Confidential Data
    const rbacDecision = evaluateRbacForQuery(message, rbac);
    if (!rbacDecision.allowed && rbacDecision.denialMessage) {
      const latencyMs = Date.now() - startedAt;
      const { data: trace } = await supabaseAdmin
        .from("chatbot_traces")
        .insert({
          user_id: verifiedUser.id,
          user_email: rbac.email,
          verified_role: rbac.role,
          branch_scope: branchScope,
          question: message,
          input_classification: "rbac_denied",
          guardrail_triggered: true,
          guardrail_reason: `RBAC denied domains: ${rbacDecision.deniedDomains.join(", ")}`,
          answer: rbacDecision.denialMessage,
          route: "admin",
          model_used: "rbac-gate",
          cache_hit: false,
          latency_ms: latencyMs,
        })
        .select("id")
        .single();

      return new Response(
        JSON.stringify({
          traceId: trace?.id || null,
          answer: rbacDecision.denialMessage,
          route: "admin",
          routeReason: "Restricted by Siroi role-based access policy.",
          suggestedTitle: "Access / Information Request",
          suggestedSummary: message,
          followUps: ["How do I lodge today's projection?", "Disbursed loan won't save"],
          sources: [],
          cacheHit: false,
          verifiedRole: rbac.role,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 4. Vector Embedding + RBAC-Scoped Semantic Cache Lookup (non-volatile Manual V2 queries only)
    const isMissedProjHardLock =
      /\b(missed\s+(today'?s\s+)?(11|projection)|forgot\s+(to\s+(lodge|enter|put|add|submit)\s+)?(today'?s\s+)?projection|late\s+projection|projection\s+(missed|window|cutoff|closed|lapse)|after\s+11|past\s+11|11\s*am\s*(projection|window|cutoff))\b/i.test(
        message,
      );
    const isCustomerNameEditHardLock = isCustomerNameEditQuery(message);
    const isAdminHardLock = isMissedProjHardLock || isCustomerNameEditHardLock;

    await ensureV2ChunksSeeded();
    const queryEmbedding = await embedWithFreeGemini(message);

    if (queryEmbedding && !rbacDecision.isConfidentialDataQuery) {
      const { data: cached } = await supabaseAdmin.rpc("match_semantic_cache", {
        query_embedding: `[${queryEmbedding.join(",")}]`,
        p_role_scope: rbac.role,
        p_branch_scope: branchScope,
        similarity_threshold: 0.94,
      });

      const hit = Array.isArray(cached) && cached.length > 0 ? cached[0] : null;
      const hitPayload = hit?.response_payload;
      // Never serve a cached non-admin route for missed-projection or customer-name-edit queries
      const isValidCacheHit =
        Boolean(hit && hitPayload) &&
        (!isAdminHardLock || hitPayload?.route === "admin") &&
        (!isCustomerNameEditHardLock || /customer\s+name\s+correction/i.test(String(hitPayload?.suggestedTitle || "")));

      if (isValidCacheHit && hit) {
        await supabaseAdmin
          .from("rag_semantic_cache")
          .update({ hit_count: (hit.hit_count || 0) + 1 })
          .eq("id", hit.id);

        const payload = isAdminHardLock ? { ...hitPayload, route: "admin" } : hitPayload;
        const latencyMs = Date.now() - startedAt;
        const { data: trace } = await supabaseAdmin
          .from("chatbot_traces")
          .insert({
            user_id: verifiedUser.id,
            user_email: rbac.email,
            verified_role: rbac.role,
            branch_scope: branchScope,
            question: message,
            input_classification: inputGuard.classification,
            guardrail_triggered: false,
            retrieved_chunk_keys: payload.sources || [],
            answer: payload.answer,
            route: payload.route || "self_service",
            model_used: hit.model_used || "semantic-cache",
            cache_hit: true,
            latency_ms: latencyMs,
          })
          .select("id")
          .single();

        return new Response(
          JSON.stringify({
            ...payload,
            traceId: trace?.id || null,
            cacheHit: true,
            verifiedRole: rbac.role,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // 5. RAG Retrieval (Q + Top-K V2 Manual Chunks via pgvector)
    let matchedChunks: Array<{ chunk_key: string; section_number: string; section_title: string; content: string; similarity: number }> = [];
    if (queryEmbedding) {
      const { data: vecChunks } = await supabaseAdmin.rpc("match_manual_chunks", {
        query_embedding: `[${queryEmbedding.join(",")}]`,
        match_threshold: 0.45,
        match_count: 4,
        user_role: rbac.role,
      });
      if (Array.isArray(vecChunks)) matchedChunks = vecChunks;
    }

    if (matchedChunks.length === 0) {
      const localHits = retrieveTopV2Chunks(message, rbac.role, 3);
      matchedChunks = localHits.map((h) => ({
        chunk_key: h.chunk.chunkKey,
        section_number: h.chunk.sectionNumber,
        section_title: h.chunk.sectionTitle,
        content: h.chunk.content,
        similarity: h.score,
      }));
    }

    // 6. RBAC-Authorized Live Confidential Data Fetch (when allowed)
    const liveDataBlock = await fetchAuthorizedConfidentialData(rbac, rbacDecision, context?.dateLabel || "");

    const chunksBlock = matchedChunks
      .map((c) => `[Section ${c.section_number} · ${c.section_title}]\n${c.content}`)
      .join("\n\n");

    const promptSnapshot = `[USER ROLE]: ${rbac.role} (${rbac.displayName}, Branches: ${rbac.allowedBranchNames.join(", ")})
[LIVE SCREEN CONTEXT]: Branch=${context.branchName || rbac.allowedBranchNames[0] || "Branch"}, Date=${context.dateLabel || "Today"}, Projection=${context.projectionStatus || "unknown"} (₹${context.projectionAmount || 0}), Rows=${context.totalRows ?? 0}, MissingRepaymentBank=${context.missingRepaymentBankRows ?? 0}, MissingEMI=${context.missingEmiDateRows ?? 0}, LastError=${context.lastError || "None"}

[MANUAL V2 CHUNKS]:
${chunksBlock}
${liveDataBlock ? `\n[AUTHORIZED LIVE DATA]:\n${liveDataBlock}\n` : ""}
[USER QUESTION]:
${message}`;

    // 7. Free-First Model Routing (with smart deterministic V2 RAG + triage fallback)
    const isComplex = message.length > 110 || history.length >= 2;
    const modelRes = await callFreeModelChain(promptSnapshot, history, isComplex, rbacDecision.isConfidentialDataQuery);
    const fallbackRes = buildDeterministicFallback(message, matchedChunks, liveDataBlock, context);

    const rawAnswer = modelRes?.parsed?.answer || fallbackRes.answer;

    // 8. Output Guardrail + PII Redaction
    const sanitized = sanitizeAssistantOutput(rawAnswer, {
      isBranchMis: rbac.role === "branch_mis",
      allowInternalSiroiEmails: false,
    });

    const deterministicDynamicForm =
      !isMissedProjHardLock && !isCustomerNameEditHardLock
        ? resolveDynamicSupportForm(message, {
            defaultDate: context?.entryDate || "",
            projectionStatus: context?.projectionStatus,
          })
        : null;

    const resolvedRoute = isAdminHardLock
      ? "admin"
      : deterministicDynamicForm
        ? deterministicDynamicForm.route
        : modelRes?.parsed?.route === "admin" || modelRes?.parsed?.route === "super_admin"
          ? "admin"
          : modelRes?.parsed?.route === "developer"
            ? "developer"
            : modelRes?.parsed?.route === "self_service"
              ? (fallbackRes.route === "developer" || fallbackRes.route === "admin" ? fallbackRes.route : "self_service")
              : fallbackRes.route;

    const resolvedDynamicForm =
      isMissedProjHardLock || isCustomerNameEditHardLock
        ? null
        : deterministicDynamicForm
          ? deterministicDynamicForm
          : resolvedRoute === "admin" || resolvedRoute === "developer"
            ? sanitizeAiDynamicForm(modelRes?.parsed?.dynamicForm, resolvedRoute, context?.entryDate || "")
            : null;

    const responsePayload = {
      answer: isCustomerNameEditHardLock
        ? fallbackRes.answer
        : deterministicDynamicForm && modelRes?.parsed?.route !== deterministicDynamicForm.route
          ? fallbackRes.answer
          : sanitized.sanitizedText,
      route: resolvedRoute,
      routeReason: isCustomerNameEditHardLock
        ? fallbackRes.routeReason
        : deterministicDynamicForm
          ? deterministicDynamicForm.routeReason
          : modelRes?.parsed?.routeReason || fallbackRes.routeReason,
      suggestedTitle: isCustomerNameEditHardLock
        ? "Customer Name Correction Request"
        : deterministicDynamicForm
          ? deterministicDynamicForm.title
          : resolvedDynamicForm?.title || modelRes?.parsed?.suggestedTitle || fallbackRes.suggestedTitle,
      suggestedSummary: modelRes?.parsed?.suggestedSummary || fallbackRes.suggestedSummary,
      dynamicForm: resolvedDynamicForm,
      followUps:
        Array.isArray(modelRes?.parsed?.followUps) && modelRes.parsed.followUps.length > 0
          ? modelRes.parsed.followUps.slice(0, 2)
          : fallbackRes.followUps,
      sources:
        matchedChunks.length > 0 && matchedChunks[0].similarity >= 0.22
          ? matchedChunks.map((c) => `V2 · Sec ${c.section_number}: ${c.section_title}`)
          : [],
    };

    const modelUsed = modelRes?.modelUsed || "siroi-rag-v2-local";

    // Store in RBAC-scoped Semantic Cache (V2 Manual Q&A only)
    if (queryEmbedding && !rbacDecision.isConfidentialDataQuery && modelRes) {
      await supabaseAdmin.from("rag_semantic_cache").insert({
        role_scope: rbac.role,
        branch_scope: branchScope,
        manual_version: "v2",
        query_text: message,
        query_embedding: `[${queryEmbedding.join(",")}]`,
        response_payload: responsePayload,
        model_used: modelUsed,
      });
    }

    // 9. Observability: Log full trace (Q, A, chunks, prompt, model, PII count, latency)
    const latencyMs = Date.now() - startedAt;
    const { data: trace } = await supabaseAdmin
      .from("chatbot_traces")
      .insert({
        user_id: verifiedUser.id,
        user_email: rbac.email,
        verified_role: rbac.role,
        branch_scope: branchScope,
        question: message,
        input_classification: inputGuard.classification,
        guardrail_triggered: false,
        retrieved_chunk_keys: matchedChunks.map((c) => c.chunk_key),
        retrieved_scores: matchedChunks.map((c) => Number(c.similarity || 0)),
        prompt_snapshot: promptSnapshot,
        answer: responsePayload.answer,
        pii_redactions: sanitized.piiRedactions,
        route: responsePayload.route,
        model_used: modelUsed,
        cache_hit: false,
        latency_ms: latencyMs,
      })
      .select("id")
      .single();

    return new Response(
      JSON.stringify({
        ...responsePayload,
        traceId: trace?.id || null,
        cacheHit: false,
        verifiedRole: rbac.role,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("entry-assistant fatal error:", err);
    return new Response(JSON.stringify({ error: "Siroi Support Assistant encountered an error." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
