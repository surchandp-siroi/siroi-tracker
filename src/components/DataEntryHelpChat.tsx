"use client";

import { useEffect, useRef, useState } from "react";
import {
  RiArrowUpLine,
  RiBookOpenLine,
  RiCheckboxCircleFill,
  RiCodeSSlashLine,
  RiCustomerService2Line,
  RiDeleteBin6Line,
  RiFlagLine,
  RiSendPlane2Line,
  RiShieldUserLine,
  RiSparkling2Line,
  RiThumbDownLine,
  RiThumbUpLine,
  RiUserLine,
} from "@remixicon/react";
import { supabase } from "@/lib/supabase";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Drawer, DrawerHeader } from "@/components/base/drawer/drawer";
import { InputBase, TextField } from "@/components/base/input/input";
import { Select, SelectItem } from "@/components/base/select/select";
import { SpinnerGlyph } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { AgentMessage } from "@/components/application/agent-chat/agent-chat-message";
import { ComposerLoader } from "@/components/application/composer-loader/composer-loader";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import {
  EXPORT_APPROVERS,
  type StaffExportOption,
} from "@/components/ConfidentialExportModal";
import {
  askEntryAssistant,
  submitChatbotFeedback,
  type AssistantRoute,
  type EntryLiveContext,
} from "@/utils/entryAssistantEngine";
import { resolveStateHeadForBranch } from "@/utils/chatbot/rbac";
import {
  MISSED_PROJECTION_PRODUCTS,
  createEmptyMissedProjectionInputs,
  formatProjectionInputDisplay,
  normalizeProjectionInputString,
  validateMissedProjectionTicket,
  type MissedProjectionInputs,
  type MissedProjectionProduct,
} from "@/utils/chatbot/missedProjection";
import { cx } from "@/utils/cx";

const PROJECTION_PRODUCT_DOT_CLASS: Record<MissedProjectionProduct, string> = {
  Loan: "bg-chart-1-active",
  Insurance: "bg-chart-2-active",
  Forex: "bg-chart-3-active",
  Consultancy: "bg-chart-4-active",
  Investments: "bg-chart-8-active",
};

interface DeveloperContact {
  id: "developer";
  name: string;
  role: string;
  email: string;
  phone: string;
  initials: string;
}

const DEVELOPER_CONTACT: DeveloperContact = {
  id: "developer",
  name: "Tomas · Developer",
  role: "Developer · Technical Support",
  email: "tomas@siroiforex.com",
  phone: "",
  initials: "DV",
};

const ADMIN_WHATSAPP_NUMBERS: Record<"sharju" | "surchand", string[]> = {
  sharju: ["+918974053214"],
  surchand: ["+918118925964", "+918974053213"],
};

const STARTER_PROMPTS = [
  "Why is my table locked today?",
  "Disbursed loan won't save",
  "Missed 11 AM projection window",
  "Report a bug or missing staff",
];

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  questionText?: string;
  at: number;
  traceId?: string | null;
  route?: AssistantRoute;
  routeReason?: string;
  suggestedTitle?: string;
  suggestedSummary?: string;
  followUps?: string[];
  sources?: string[];
  cacheHit?: boolean;
  verifiedRole?: string;
  feedbackState?: "helpful" | "wrong_answer";
  feedbackFormOpen?: boolean;
  escalationOpen?: boolean;
  escalationTarget?: "admin" | "developer";
  ticketSent?: {
    ticketId: string;
    recipientName: string;
    route: "admin" | "developer";
    delivered: boolean;
    channelsLabel: string;
  };
}

export interface DataEntryHelpChatProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  liveContext: EntryLiveContext;
  staffOptions: StaffExportOption[];
}

function generateTicketId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SR-${num}`;
}

export function DataEntryHelpChat({
  isOpen,
  onOpenChange,
  liveContext,
  staffOptions,
}: DataEntryHelpChatProps) {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  // Active inline escalation form state
  const [staffName, setStaffName] = useState("");
  const [adminId, setAdminId] = useState<"sharju" | "surchand">("sharju");
  const [customNote, setCustomNote] = useState("");
  const [missedProjInputs, setMissedProjInputs] = useState<MissedProjectionInputs>(() =>
    createEmptyMissedProjectionInputs(),
  );
  const [lapseReason, setLapseReason] = useState("");
  const [missedProjShowErrors, setMissedProjShowErrors] = useState(false);
  const [sendingTicketForId, setSendingTicketForId] = useState<string | null>(null);
  const [feedbackNotes, setFeedbackNotes] = useState<Record<string, string>>({});
  const [submittingFeedbackId, setSubmittingFeedbackId] = useState<string | null>(null);

  const resetMissedProjectionForm = () => {
    setMissedProjInputs(createEmptyMissedProjectionInputs());
    setLapseReason("");
    setMissedProjShowErrors(false);
  };

  // Authoritative branch State Head resolved strictly from branch mapping (branch IDs cannot alter it)
  const resolvedStateHead = resolveStateHeadForBranch(liveContext.branchId || liveContext.branchName);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fade = useScrollFade();

  useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => inputRef.current?.focus(), 220);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busy) return;

    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
      at: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft("");
    setBusy(true);

    try {
      const reply = await askEntryAssistant(
        text,
        nextHistory.map((m) => ({ role: m.role, text: m.text })),
        liveContext,
      );

      const botMsg: ChatEntry = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: reply.answer,
        questionText: text,
        at: Date.now(),
        traceId: reply.traceId,
        route: reply.route,
        routeReason: reply.routeReason,
        suggestedTitle: reply.suggestedTitle,
        suggestedSummary: reply.suggestedSummary,
        followUps: reply.followUps,
        sources: reply.sources,
        cacheHit: reply.cacheHit,
        verifiedRole: reply.verifiedRole,
        escalationOpen: reply.route === "admin" || reply.route === "developer",
        escalationTarget:
          reply.route === "developer"
            ? "developer"
            : reply.route === "admin"
              ? "admin"
              : undefined,
      };

      if (reply.route === "admin" || reply.route === "developer") {
        if (isMissedProjectionMessage(botMsg, reply.suggestedSummary || text)) {
          setCustomNote("");
          resetMissedProjectionForm();
        } else {
          setCustomNote(reply.suggestedSummary || text);
        }
      }

      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setBusy(false);
    }
  };

  const handleFeedback = async (
    msg: ChatEntry,
    rating: "helpful" | "wrong_answer",
    note?: string,
  ) => {
    setSubmittingFeedbackId(msg.id);
    try {
      await submitChatbotFeedback({
        traceId: msg.traceId ?? null,
        userEmail: liveContext.userEmail,
        verifiedRole: msg.verifiedRole || (liveContext.isBranchUser ? "branch_mis" : "admin"),
        branchScope: liveContext.branchName,
        question: msg.questionText || "",
        answer: msg.text,
        rating,
        correctionNote: note,
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? { ...m, feedbackState: rating, feedbackFormOpen: false }
            : m,
        ),
      );

      if (rating === "wrong_answer") {
        toast.info("Answer flagged for review", {
          id: "chatbot-wrong-answer-logged",
          description: "Logged to Siroi quality monitoring so the team can improve this reply.",
        });
      }
    } finally {
      setSubmittingFeedbackId(null);
    }
  };

  const isMissedProjectionMessage = (msg: ChatEntry, noteText = "") =>
    /\b(missed\s+(today'?s\s+)?(11|projection)|forgot\s+(to\s+(lodge|enter|put|add|submit)\s+)?(today'?s\s+)?projection|late\s+projection|projection\s+(missed|window|cutoff|closed|lapse)|after\s+11|past\s+11|11\s*am\s*(projection|window|cutoff))\b/i.test(
      `${msg.questionText || ""} ${msg.suggestedTitle || ""} ${msg.suggestedSummary || ""} ${noteText}`,
    );

  const openEscalationOnMessage = (msgId: string, target: "admin" | "developer") => {
    const targetMsg = messages.find((m) => m.id === msgId);
    const lockedToAdmin = targetMsg ? isMissedProjectionMessage(targetMsg, customNote) : false;
    const effectiveTarget: "admin" | "developer" = lockedToAdmin ? "admin" : target;

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              escalationOpen: true,
              escalationTarget: effectiveTarget,
            }
          : m,
      ),
    );
    if (lockedToAdmin) {
      setCustomNote("");
      resetMissedProjectionForm();
    } else if (targetMsg?.suggestedSummary) {
      setCustomNote(targetMsg.suggestedSummary);
    }
  };

  const submitEscalation = async (msg: ChatEntry) => {
    const resolvedStaff = staffName.trim() || (staffOptions.length === 0 ? liveContext.userEmail : "");
    const rawNote = customNote.trim() || msg.suggestedSummary || msg.text;
    const isMissedProjection =
      isMissedProjectionMessage(msg, customNote) ||
      /projection|11\s*am|missed/i.test(`${msg.suggestedTitle || ""} ${customNote}`);
    // Missed projections are handled strictly by Admin — never routed to Developer
    const target: "admin" | "developer" = isMissedProjection ? "admin" : (msg.escalationTarget || "admin");

    let resolvedNote = rawNote;
    let projectionPayloadExtras: Record<string, unknown> = {};

    if (isMissedProjection) {
      const validation = validateMissedProjectionTicket(missedProjInputs, lapseReason);
      if (!validation.valid) {
        setMissedProjShowErrors(true);
        toast.error(validation.errorTitle || "Required fields missing", {
          id: "missed-projection-validation-error",
          description: validation.errorMessage,
        });
        return;
      }
      setMissedProjShowErrors(false);
      resolvedNote = validation.formattedSummary;
      projectionPayloadExtras = {
        projectionBreakdown: validation.breakdown,
        projectionTotal: validation.total,
        lapseReason: validation.lapseReason,
      };
    }

    if (!resolvedStaff && !isMissedProjection) {
      toast.info("Select your name first", {
        id: "support-staff-required",
        description: "Pick your name from the branch staff list before sending.",
      });
      return;
    }

    const adminRecipient = EXPORT_APPROVERS.find((a) => a.id === adminId) ?? EXPORT_APPROVERS[0];
    const recipient =
      target === "developer"
        ? { ...DEVELOPER_CONTACT, phones: [] as string[] }
        : {
            ...adminRecipient,
            phones: ADMIN_WHATSAPP_NUMBERS[adminRecipient.id],
          };

    const ticketId = generateTicketId();
    setSendingTicketForId(msg.id);

    const diagnostics = [
      `Branch: ${resolvedStateHead.branchName}`,
      `State Head / Branch Head: ${resolvedStateHead.stateHeadName}`,
      `Date: ${liveContext.dateLabel} (${liveContext.mode})`,
      `Projection: ${liveContext.projectionStatus.toUpperCase()} (₹${Math.round(liveContext.projectionAmount).toLocaleString("en-IN")})`,
      `Loaded Rows: ${liveContext.totalRows}`,
      `Missing Repayment Bank: ${liveContext.missingRepaymentBankRows} · Missing EMI Date: ${liveContext.missingEmiDateRows}`,
      liveContext.lastError ? `Last Screen Error: ${liveContext.lastError}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const teamTag = target === "developer" ? "DEVELOPER" : "ADMIN";
      const raisedByLabel = resolvedStaff || `${resolvedStateHead.branchName} Terminal`;
      const auditTitle = `[SUPPORT · ${teamTag} · ${ticketId}] ${msg.suggestedTitle || "Data Entry Request"} — ${resolvedNote.slice(0, 130)} (${resolvedStateHead.branchName} · State Head: ${resolvedStateHead.stateHeadName} · To: ${recipient.name})`;

      await supabase.from("upload_audit_logs").insert({
        filename: auditTitle,
        uploaded_by: `${raisedByLabel} (State Head: ${resolvedStateHead.stateHeadName} · ${teamTag}: ${recipient.name})`,
        email_id: liveContext.userEmail,
        file_url: "SUPPORT_TICKET",
      });

      // Persist structured missed-projection request so Sharju & Surchand see it in their Admin Dashboard Notification Center
      if (isMissedProjection && projectionPayloadExtras.projectionBreakdown) {
        const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
        const { error: reqInsertErr } = await supabase.from("projection_requests").insert({
          ticket_id: ticketId,
          branch_id: resolvedStateHead.branchId,
          branch_name: resolvedStateHead.branchName,
          state_head_name: resolvedStateHead.stateHeadName,
          entry_date: liveContext.entryDate || todayIso,
          date_label: liveContext.dateLabel || todayIso,
          requested_by_name: raisedByLabel,
          requested_by_email: liveContext.userEmail || "",
          recipient_admin_email: recipient.email,
          recipient_admin_name: recipient.name,
          projection_breakdown: projectionPayloadExtras.projectionBreakdown,
          total_amount: Number(projectionPayloadExtras.projectionTotal) || 0,
          lapse_reason: String(projectionPayloadExtras.lapseReason || ""),
          status: "pending",
          admin_read: false,
          branch_read: false,
        });
        if (reqInsertErr) {
          console.warn("[DataEntryHelpChat] Failed to persist projection_requests row:", reqInsertErr.message);
        }
      }

      let delivered = false;
      let channelsLabel = "Logged";
      try {
        const { data, error } = await supabase.functions.invoke("notify", {
          body: {
            action: "support_escalation",
            payload: {
              ticketId,
              route: target,
              isMissedProjection,
              recipientEmail: recipient.email,
              recipientPhones: recipient.phones,
              recipientName: recipient.name,
              staffName: raisedByLabel,
              stateHeadName: resolvedStateHead.stateHeadName,
              accountEmail: liveContext.userEmail,
              branchId: resolvedStateHead.branchId,
              branchName: resolvedStateHead.branchName,
              dateLabel: liveContext.dateLabel,
              title: msg.suggestedTitle || "Data Entry Support Request",
              summary: resolvedNote,
              diagnostics,
              ...projectionPayloadExtras,
            },
          },
        });
        if (!error && data) {
          delivered = Boolean(data.delivered || data.whatsappDispatched || data.smsDispatched);
          if (isMissedProjection) {
        resetMissedProjectionForm();
      }

      if (delivered) {
            channelsLabel = "Sent";
          }
        }
      } catch {
        // Still logged cleanly in audit trail
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                escalationOpen: false,
                ticketSent: {
                  ticketId,
                  recipientName: recipient.name,
                  route: target,
                  delivered,
                  channelsLabel,
                },
              }
            : m,
        ),
      );

      if (isMissedProjection) {
        resetMissedProjectionForm();
      }

      if (delivered) {
        toast.saved(`Request ${ticketId} sent`, {
          id: "support-ticket-sent",
          description: `Connected with ${recipient.name} (State Head: ${resolvedStateHead.stateHeadName}).`,
        });
      } else {
        toast.info(`Ticket ${ticketId} logged`, {
          id: "support-ticket-partial",
          description: `Recorded for ${recipient.name}, but live delivery could not be confirmed.`,
        });
      }
    } catch (err: any) {
      toast.error("Could not send request", {
        id: "support-ticket-error",
        description: err?.message || "Please try again.",
      });
    } finally {
      setSendingTicketForId(null);
    }
  };

  const routeChip = (route?: AssistantRoute) => {
    if (route === "admin") {
      return (
        <Chip variant="caption" color="yellow" className="gap-1 py-0.5">
          <RiShieldUserLine className="size-3.5" aria-hidden />
          <span>Admin Action</span>
        </Chip>
      );
    }
    if (route === "developer") {
      return (
        <Chip variant="caption" color="rose" className="gap-1 py-0.5">
          <RiCodeSSlashLine className="size-3.5" aria-hidden />
          <span>Developer Ticket</span>
        </Chip>
      );
    }
    return (
      <Chip variant="caption" color="lime" className="gap-1 py-0.5">
        <RiSparkling2Line className="size-3.5" aria-hidden />
        <span>Instant Help</span>
      </Chip>
    );
  };

  return (
    <Drawer
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="end"
      size="lg"
      className="max-w-[460px]"
      aria-label="Data Entry Support Assistant"
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <DrawerHeader
          icon={RiCustomerService2Line}
          tone="primary"
          title="Siroi Support Assistant"
        >
          {/* Live Screen Diagnostics Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Chip variant="caption" color="soft" className="py-0.5">
              {liveContext.branchName}
            </Chip>
            <Chip
              variant="caption"
              color={
                liveContext.projectionStatus === "logged"
                  ? "lime"
                  : liveContext.projectionStatus === "missed"
                    ? "rose"
                    : "yellow"
              }
              className="py-0.5"
            >
              Projection:{" "}
              {liveContext.projectionStatus === "logged"
                ? "Logged"
                : liveContext.projectionStatus === "missed"
                  ? "Missed"
                  : "Pending"}
            </Chip>
            {liveContext.missingRepaymentBankRows > 0 && (
              <Chip variant="caption" color="orange" className="py-0.5 tabular-nums">
                {liveContext.missingRepaymentBankRows} missing Repayment Bank
              </Chip>
            )}
            {liveContext.missingEmiDateRows > 0 && (
              <Chip variant="caption" color="orange" className="py-0.5 tabular-nums">
                {liveContext.missingEmiDateRows} missing EMI Date
              </Chip>
            )}
          </div>
        </DrawerHeader>

        {/* Scrollable Chat Transcript with BoardUI Progressive Top ScrollFade */}
        <div className="relative mt-3 flex min-h-0 flex-1 flex-col border-t border-separator-border bg-background-secondary-default">
          <div
            ref={scrollRef}
            onScroll={fade.onScroll}
            className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-4"
          >
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col justify-between gap-4 py-2">
                <div className="flex flex-col gap-3">
                  <div className="rounded-2xl border border-border-button-default bg-background-primary-default p-4 shadow-xs">
                    <p className="text-body-medium text-text-primary">
                      Hi! How can I help with {liveContext.branchName} today?
                    </p>
                    <p className="mt-1 text-caption-1-regular text-text-secondary leading-relaxed">
                      Ask about locked rows, 11 AM projections, Disbursed loan rules, calendar dates, or report an issue—I&apos;ll tell you whether you can fix it right now or connect you with{" "}
                      <span className="font-medium text-text-primary">Admin</span> or{" "}
                      <span className="font-medium text-text-primary">Developer</span>.
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="px-0.5 text-caption-1-medium text-text-tertiary">
                      Common questions
                    </span>
                    <div className="flex flex-col gap-1.5">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendMessage(prompt)}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border-button-default bg-background-primary-default px-3.5 py-2.5 text-start text-body-2-medium text-text-primary transition-[background-color,border-color] duration-150 hover:border-border-button-hover hover:bg-background-primary-hover cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                        >
                          <span>{prompt}</span>
                          <RiArrowUpLine className="size-4 shrink-0 rotate-45 text-foreground-icon-tertiary" aria-hidden />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Direct Routing Quick Bar */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void sendMessage("I need Admin help (Sharju / Surchand)")}
                    className="flex items-center gap-2 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2.5 text-start transition-colors hover:border-border-button-hover hover:bg-background-primary-hover cursor-pointer"
                  >
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-status-yellow-background text-status-yellow-text">
                      <RiShieldUserLine className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-caption-1-semibold text-text-primary">Admin</p>
                      <p className="truncate text-caption-2-regular text-text-tertiary">Unlocks &amp; overrides</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void sendMessage("I need to report a technical bug to Developer")}
                    className="flex items-center gap-2 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2.5 text-start transition-colors hover:border-border-button-hover hover:bg-background-primary-hover cursor-pointer"
                  >
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-status-rose-background text-status-rose-text">
                      <RiCodeSSlashLine className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-caption-1-semibold text-text-primary">Developer</p>
                      <p className="truncate text-caption-2-regular text-text-tertiary">Bugs & missing items</p>
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <div key={msg.id} className="flex flex-col gap-2">
                    {msg.role === "assistant" && (
                      <div className="flex items-center justify-between gap-2 px-1">
                        {routeChip(msg.route)}
                        {msg.route === "self_service" && !msg.ticketSent && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEscalationOnMessage(msg.id, "admin")}
                              className="text-caption-2-medium text-text-tertiary hover:text-text-primary cursor-pointer"
                            >
                              Connect Admin
                            </button>
                            <span className="text-text-tertiary" aria-hidden>·</span>
                            <button
                              type="button"
                              onClick={() => openEscalationOnMessage(msg.id, "developer")}
                              className="text-caption-2-medium text-text-tertiary hover:text-text-primary cursor-pointer"
                            >
                              Connect Dev
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <AgentMessage role={msg.role} text={msg.text} at={msg.at} />

                    {/* Grounded Manual V2 Sources + Observability Feedback Row */}
                    {msg.role === "assistant" && (
                      <div className="flex flex-col gap-1.5 px-1">
                        {msg.sources && msg.sources.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <RiBookOpenLine className="size-3.5 shrink-0 text-foreground-icon-tertiary" aria-hidden />
                            {msg.sources.slice(0, 2).map((src) => (
                              <span
                                key={src}
                                className="rounded-md bg-background-primary-default px-1.5 py-0.5 text-caption-2-medium text-text-tertiary border border-separator-border"
                              >
                                {src}
                              </span>
                            ))}
                            {msg.cacheHit && (
                              <span className="rounded-md bg-status-blue-background px-1.5 py-0.5 text-caption-2-semibold text-status-blue-text">
                                Instant
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          {msg.feedbackState === "helpful" ? (
                            <span className="text-caption-2-medium text-status-lime-text">
                              Marked helpful
                            </span>
                          ) : msg.feedbackState === "wrong_answer" ? (
                            <span className="inline-flex items-center gap-1 text-caption-2-medium text-status-orange-text">
                              <RiFlagLine className="size-3" aria-hidden />
                              <span>Flagged for review</span>
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={submittingFeedbackId === msg.id}
                                onClick={() => void handleFeedback(msg, "helpful")}
                                className="inline-flex items-center gap-1 text-caption-2-medium text-text-tertiary hover:text-status-lime-text cursor-pointer"
                              >
                                <RiThumbUpLine className="size-3.5" aria-hidden />
                                <span>Helpful</span>
                              </button>
                              <span className="text-text-tertiary" aria-hidden>·</span>
                              <button
                                type="button"
                                disabled={submittingFeedbackId === msg.id}
                                onClick={() =>
                                  setMessages((prev) =>
                                    prev.map((m) =>
                                      m.id === msg.id
                                        ? { ...m, feedbackFormOpen: !m.feedbackFormOpen }
                                        : m,
                                    ),
                                  )
                                }
                                className="inline-flex items-center gap-1 text-caption-2-medium text-text-tertiary hover:text-status-rose-text cursor-pointer"
                              >
                                <RiThumbDownLine className="size-3.5" aria-hidden />
                                <span>Wrong answer</span>
                              </button>
                            </>
                          )}
                        </div>

                        {msg.feedbackFormOpen && !msg.feedbackState && (
                          <div className="flex items-center gap-1.5 rounded-xl border border-border-button-default bg-background-primary-default p-2">
                            <input
                              type="text"
                              value={feedbackNotes[msg.id] || ""}
                              onChange={(e) =>
                                setFeedbackNotes((prev) => ({ ...prev, [msg.id]: e.target.value }))
                              }
                              placeholder="What was wrong or missing? (optional)"
                              className="min-w-0 flex-1 bg-transparent px-1.5 text-caption-1-regular text-text-primary placeholder:text-text-placeholder outline-none"
                            />
                            <Button
                              type="button"
                              variant="secondary"
                              size="xs"
                              disabled={submittingFeedbackId === msg.id}
                              onClick={() =>
                                void handleFeedback(msg, "wrong_answer", feedbackNotes[msg.id])
                              }
                            >
                              Flag
                            </Button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Ticket Sent Confirmation */}
                    {msg.ticketSent && (
                      <div
                        className={cx(
                          "flex items-center gap-2 rounded-xl border border-border-button-default px-3 py-2",
                          msg.ticketSent.delivered
                            ? "bg-status-lime-background/50"
                            : "bg-status-yellow-background/50",
                        )}
                      >
                        <RiCheckboxCircleFill
                          className={cx(
                            "size-4 shrink-0",
                            msg.ticketSent.delivered ? "text-status-lime-text" : "text-status-yellow-text",
                          )}
                          aria-hidden
                        />
                        <p className="text-caption-1-medium text-text-primary">
                          Ticket <span className="font-semibold">{msg.ticketSent.ticketId}</span> ·{" "}
                          {msg.ticketSent.channelsLabel} to{" "}
                          <span className="font-semibold">{msg.ticketSent.recipientName}</span>.
                        </p>
                      </div>
                    )}

                    {/* Inline Connect Card (Admin or Developer — auto-recommended by issue type) */}
                    {msg.role === "assistant" && msg.escalationOpen && !msg.ticketSent && (() => {
                      const isMissedProjCard = isMissedProjectionMessage(msg, customNote);
                      const missedCheck = isMissedProjCard
                        ? validateMissedProjectionTicket(missedProjInputs, lapseReason)
                        : null;
                      const missingProductSet = new Set(missedCheck?.missingProducts ?? []);

                      return (
                      <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3.5 shadow-card">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-caption-1-semibold text-text-primary">
                            {msg.escalationTarget === "developer" && !isMissedProjCard ? (
                              <RiCodeSSlashLine className="size-4 text-status-rose-text" aria-hidden />
                            ) : (
                              <RiShieldUserLine className="size-4 text-status-yellow-text" aria-hidden />
                            )}
                            <span>
                              {msg.escalationTarget === "developer" && !isMissedProjCard
                                ? "Connect Developer"
                                : "Connect Admin"}
                            </span>
                            {(msg.route === msg.escalationTarget || isMissedProjCard) && (
                              <span className="rounded-full bg-status-lime-background px-1.5 py-0.5 text-caption-2-semibold text-status-lime-text">
                                Recommended
                              </span>
                            )}
                          </span>
                          {!isMissedProjCard && (
                            <div className="inline-flex rounded-lg bg-background-secondary-default p-0.5">
                              <button
                                type="button"
                                onClick={() => openEscalationOnMessage(msg.id, "admin")}
                                className={cx(
                                  "rounded-md px-2 py-0.5 text-caption-2-semibold transition-colors cursor-pointer",
                                  msg.escalationTarget === "admin"
                                    ? "bg-background-primary-default text-text-primary shadow-xs"
                                    : "text-text-tertiary hover:text-text-primary",
                                )}
                              >
                                Admin
                              </button>
                              <button
                                type="button"
                                onClick={() => openEscalationOnMessage(msg.id, "developer")}
                                className={cx(
                                  "rounded-md px-2 py-0.5 text-caption-2-semibold transition-colors cursor-pointer",
                                  msg.escalationTarget === "developer"
                                    ? "bg-background-primary-default text-text-primary shadow-xs"
                                    : "text-text-tertiary hover:text-text-primary",
                                )}
                              >
                                Developer
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Auto-attached Branch & State Head (read-only so branch IDs cannot omit/alter it) */}
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-separator-border bg-background-secondary-default px-3 py-2">
                          <span className="text-caption-2-medium text-text-tertiary">
                            State Head (Auto-attached)
                          </span>
                          <span className="text-caption-1-semibold text-text-primary">
                            {resolvedStateHead.stateHeadName} · {resolvedStateHead.branchName}
                          </span>
                        </div>

                        {/* Branch Staff Name Dropdown */}
                        {staffOptions.length > 0 && (
                          <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center gap-1 text-caption-1-medium text-text-secondary">
                              <RiUserLine className="size-3.5" aria-hidden />
                              <span>Your Name ({liveContext.branchName})</span>
                            </span>
                            <Select
                              aria-label="Your Staff Name"
                              size="sm"
                              placeholder="Select your name..."
                              selectedKey={staffName || null}
                              onSelectionChange={(k) => setStaffName(String(k))}
                              className="w-full"
                              triggerClassName="h-9 w-full bg-background-primary-default"
                            >
                              {staffOptions.map((m) => (
                                <SelectItem key={m.id} id={m.name} textValue={m.name}>
                                  {m.name}
                                </SelectItem>
                              ))}
                            </Select>
                          </div>
                        )}

                        {/* Recipient Selector */}
                        {msg.escalationTarget === "admin" || isMissedProjCard ? (
                          <div className="grid grid-cols-2 gap-2">
                            {EXPORT_APPROVERS.map((person) => {
                              const active = adminId === person.id;
                              return (
                                <button
                                  key={person.id}
                                  type="button"
                                  onClick={() => setAdminId(person.id)}
                                  className={cx(
                                    "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-start transition-colors cursor-pointer",
                                    active
                                      ? "border-accent-500 bg-status-blue-background/50"
                                      : "border-border-button-default bg-background-secondary-default hover:border-border-button-hover",
                                  )}
                                >
                                  <span
                                    className={cx(
                                      "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-caption-2-semibold",
                                      active
                                        ? "bg-accent-600 text-text-white"
                                        : "bg-background-primary-default text-text-primary",
                                    )}
                                  >
                                    {person.initials}
                                  </span>
                                  <span className="truncate text-caption-1-semibold text-text-primary">
                                    {person.name.split(" ")[0]}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5 rounded-xl border border-border-button-default bg-background-secondary-default px-3 py-2">
                            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-status-rose-background text-caption-2-semibold text-status-rose-text">
                              {DEVELOPER_CONTACT.initials}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-caption-1-semibold text-text-primary">
                                {DEVELOPER_CONTACT.name}
                              </p>
                              <p className="truncate text-caption-2-regular text-text-tertiary">
                                {DEVELOPER_CONTACT.role}
                              </p>
                            </div>
                          </div>
                        )}

                        {isMissedProjCard ? (
                          <div className="flex flex-col gap-2.5">
                            {/* Mandatory Product-Wise Projection Amounts */}
                            <div className="flex flex-col gap-1.5 rounded-xl border border-separator-border bg-background-secondary-default p-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-caption-1-semibold text-text-primary">
                                  Projection Figures <span className="text-text-error-primary">*</span>
                                </span>
                                <span className="rounded-full bg-background-primary-default px-2 py-0.5 text-caption-2-semibold tabular-nums text-text-primary border border-separator-border">
                                  Total: ₹{(missedCheck?.total ?? 0).toLocaleString("en-IN")}
                                </span>
                              </div>
                              <p className="text-caption-2-regular text-text-tertiary">
                                Enter all 5 product amounts for Admin to update (enter 0 if none).
                              </p>

                              <div className="mt-0.5 grid grid-cols-2 gap-2">
                                {MISSED_PROJECTION_PRODUCTS.map((product, idx) => {
                                  const hasError =
                                    missedProjShowErrors &&
                                    (missingProductSet.has(product) || Boolean(missedCheck?.zeroTotal));
                                  return (
                                    <div
                                      key={product}
                                      className={cx(
                                        "flex flex-col gap-1",
                                        idx === MISSED_PROJECTION_PRODUCTS.length - 1 && "col-span-2",
                                      )}
                                    >
                                      <span className="inline-flex items-center gap-1.5 text-caption-2-medium text-text-secondary">
                                        <span
                                          className={cx("size-2 rounded-full", PROJECTION_PRODUCT_DOT_CLASS[product])}
                                          aria-hidden
                                        />
                                        <span>{product}</span>
                                        <span className="text-text-error-primary">*</span>
                                      </span>
                                      <TextField
                                        size="small"
                                        value={formatProjectionInputDisplay(missedProjInputs[product])}
                                        onChange={(val) => {
                                          const normalized = normalizeProjectionInputString(val);
                                          setMissedProjInputs((prev) => ({ ...prev, [product]: normalized }));
                                        }}
                                        isDisabled={sendingTicketForId === msg.id}
                                        isInvalid={hasError}
                                        aria-label={`${product} projection amount in rupees`}
                                        className="w-full"
                                      >
                                        <InputBase
                                          inputMode="numeric"
                                          placeholder="Enter amount or 0"
                                          leadingAddon={
                                            <span className="ps-1 text-caption-2-semibold text-text-tertiary select-none">
                                              ₹
                                            </span>
                                          }
                                          fieldClassName={cx(
                                            "bg-background-primary-default border",
                                            hasError
                                              ? "border-border-error-default"
                                              : "border-border-button-default",
                                          )}
                                          className="text-end text-caption-1-medium text-text-primary tabular-nums"
                                        />
                                      </TextField>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Mandatory Reason for Lapse */}
                            <div className="flex flex-col gap-1">
                              <label
                                htmlFor={`lapse-reason-${msg.id}`}
                                className="text-caption-1-semibold text-text-primary"
                              >
                                Reason for Lapse <span className="text-text-error-primary">*</span>
                              </label>
                              <textarea
                                id={`lapse-reason-${msg.id}`}
                                rows={2}
                                required
                                value={lapseReason}
                                disabled={sendingTicketForId === msg.id}
                                onChange={(e) => setLapseReason(e.target.value)}
                                placeholder="Explain why the 11:00 AM projection window was missed..."
                                className={cx(
                                  "w-full resize-none rounded-xl border bg-background-secondary-default px-3 py-2 text-caption-1-regular text-text-primary placeholder:text-text-placeholder outline-none focus:border-border-focus-ring",
                                  missedProjShowErrors && missedCheck?.lapseReasonInvalid
                                    ? "border-border-error-default"
                                    : "border-border-button-default",
                                )}
                              />
                            </div>

                            {missedProjShowErrors && missedCheck && !missedCheck.valid && (
                              <p className="text-caption-2-medium text-text-error-primary" role="alert">
                                {missedCheck.errorMessage}
                              </p>
                            )}
                          </div>
                        ) : (
                          /* Short Issue Note (non-missed-projection tickets) */
                          <textarea
                            rows={2}
                            value={customNote}
                            onChange={(e) => setCustomNote(e.target.value)}
                            placeholder="Add customer name, date, or extra details..."
                            className="w-full resize-none rounded-xl border border-border-button-default bg-background-secondary-default px-3 py-2 text-caption-1-regular text-text-primary placeholder:text-text-placeholder outline-none focus:border-border-focus-ring"
                          />
                        )}

                        <div className="flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={sendingTicketForId === msg.id}
                            onClick={() =>
                              setMessages((prev) =>
                                prev.map((m) => (m.id === msg.id ? { ...m, escalationOpen: false } : m)),
                              )
                            }
                          >
                            Dismiss
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="xs"
                            leadingIcon={sendingTicketForId === msg.id ? undefined : RiSendPlane2Line}
                            disabled={sendingTicketForId === msg.id}
                            onClick={() => void submitEscalation(msg)}
                          >
                            {sendingTicketForId === msg.id ? (
                              <span className="inline-flex items-center gap-1.5">
                                <SpinnerGlyph size="sm" />
                                <span>Sending...</span>
                              </span>
                            ) : msg.escalationTarget === "developer" && !isMissedProjCard ? (
                              "Connect Developer"
                            ) : (
                              "Connect Admin"
                            )}
                          </Button>
                        </div>
                      </div>
                      );
                    })()}

                    {/* Suggested Follow-Up Pills */}
                    {msg.role === "assistant" && msg.followUps && msg.followUps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 px-1">
                        {msg.followUps.map((fu) => (
                          <button
                            key={fu}
                            type="button"
                            disabled={busy}
                            onClick={() => void sendMessage(fu)}
                            className="rounded-full border border-border-button-default bg-background-primary-default px-2.5 py-1 text-caption-2-medium text-text-secondary transition-colors hover:border-border-button-hover hover:text-text-primary cursor-pointer disabled:opacity-50"
                          >
                            {fu}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {busy && (
                  <div className="flex items-center gap-2 px-1 text-caption-1-medium text-text-tertiary">
                    <SpinnerGlyph size="sm" className="text-accent-500" />
                    <span>Checking {liveContext.branchName} rules &amp; screen status...</span>
                  </div>
                )}
              </>
            )}
          </div>
          <ScrollFade progress={fade.progress} surfaceClassName="from-background-secondary-default" />
        </div>

        {/* Bottom BoardUI Composer Pill */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-separator-border bg-background-secondary-default px-4 py-3">
          <ComposerLoader active={busy}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(draft);
              }}
              className={cx(
                "flex h-[48px] w-full items-center gap-2 rounded-full px-3 py-1.5",
                busy ? "bg-transparent" : "bg-background-primary-default shadow-xs border border-border-button-default",
              )}
            >
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask a question or describe an issue..."
                autoComplete="off"
                disabled={busy}
                className="h-5 min-w-0 flex-1 bg-transparent ps-1 text-body-2-regular text-text-primary caret-text-primary outline-none placeholder:text-text-placeholder"
              />
              <button
                type="submit"
                disabled={busy || !draft.trim()}
                aria-label="Send message"
                className={cx(
                  "flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                  draft.trim() && !busy
                    ? "bg-accent-600 text-text-white hover:bg-accent-700 cursor-pointer"
                    : "bg-background-secondary-default text-foreground-icon-disabled cursor-not-allowed",
                )}
              >
                <RiArrowUpLine className="size-4" aria-hidden />
              </button>
            </form>
          </ComposerLoader>

          {messages.length > 0 && (
            <div className="flex items-center justify-between px-1">
              <span className="text-caption-2-regular text-text-tertiary">
                Auto-routes between Self-Help, Admin &amp; Developer
              </span>
              <button
                type="button"
                onClick={() => setMessages([])}
                className="inline-flex items-center gap-1 text-caption-2-medium text-text-tertiary hover:text-text-primary cursor-pointer"
              >
                <RiDeleteBin6Line className="size-3.5" aria-hidden />
                <span>Clear</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}
