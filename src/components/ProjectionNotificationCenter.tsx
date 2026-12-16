"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Dialog, Popover } from "react-aria-components";
import {
  RiArrowRightLine,
  RiCheckLine,
  RiCheckboxCircleFill,
  RiCloseCircleFill,
  RiCloseLine,
  RiDeleteBin6Line,
  RiEditLine,
  RiNotificationLine,
  RiNotificationOffLine,
  RiTimeFill,
} from "@remixicon/react";
import { supabase } from "@/lib/supabase";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { SpinnerGlyph } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import {
  MISSED_PROJECTION_PRODUCTS,
  type MissedProjectionProduct,
} from "@/utils/chatbot/missedProjection";
import type { CustomerNameEditPayload } from "@/utils/chatbot/customerNameEdit";
import { resolveStateHeadForBranch } from "@/utils/chatbot/rbac";
import { cx } from "@/utils/cx";
import { useDismissOnOutsidePress } from "@/utils/use-dismiss-on-outside-press";

export interface AdminDynamicRequestPayload {
  formId?: string;
  formTitle?: string;
  fields?: Array<{ id?: string; label: string; value: string }>;
  remarks?: string;
}

export interface ProjectionRequestRecord {
  id: string;
  ticket_id: string;
  request_type?: "missed_projection" | "customer_name_edit" | "admin_request";
  request_payload?: (Partial<CustomerNameEditPayload> & AdminDynamicRequestPayload) | null;
  branch_id: string;
  branch_name: string;
  state_head_name: string;
  entry_date: string;
  date_label: string;
  requested_by_name: string;
  requested_by_email: string;
  recipient_admin_email: string;
  recipient_admin_name: string;
  projection_breakdown: Partial<Record<MissedProjectionProduct, number>>;
  total_amount: number;
  lapse_reason: string;
  status: "pending" | "approved" | "rejected";
  admin_read: boolean;
  branch_read: boolean;
  decision_by_email?: string | null;
  decision_by_name?: string | null;
  decision_note?: string | null;
  decided_at?: string | null;
  created_at: string;
}

type FilterTab = "pending" | "approved" | "rejected" | "all";

export interface ProjectionNotificationCenterProps {
  mode: "admin" | "branch";
  userId?: string | null;
  userEmail?: string | null;
  userDisplayName?: string | null;
  /** Branch scope when mode === "branch" */
  branchId?: string | null;
  /** Trigger button size */
  buttonSize?: "small" | "medium";
  /** Trigger button style — "primary" matches BoardUI primary CTA buttons */
  buttonVariant?: "default" | "primary";
  /** Fires on branch side when an Admin approves a request so EntryPage can reload immediately */
  onProjectionApproved?: (request: ProjectionRequestRecord) => void;
}

const PRODUCT_DOT_CLASS: Record<MissedProjectionProduct, string> = {
  Loan: "bg-chart-1-active",
  Insurance: "bg-chart-2-active",
  Forex: "bg-chart-3-active",
  Consultancy: "bg-chart-4-active",
  Investments: "bg-chart-8-active",
};

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function formatShortDecisionTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

function TabCountLabel({ label, count }: { label: string; count: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span>{label}</span>
      <span className="inline-flex min-w-4.5 items-center justify-center rounded-sm bg-badge-neutral-background px-1 py-px text-caption-2-medium tabular-nums text-text-secondary">
        {count}
      </span>
    </span>
  );
}

export function ProjectionNotificationCenter({
  mode,
  userId,
  userEmail,
  userDisplayName,
  branchId,
  buttonSize = "medium",
  buttonVariant = "default",
  onProjectionApproved,
}: ProjectionNotificationCenterProps) {
  const prefersReducedMotion = useReducedMotion();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLElement>(null);
  const fade = useScrollFade();

  const [isOpen, setIsOpen] = useState(false);
  const [requests, setRequests] = useState<ProjectionRequestRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>(mode === "admin" ? "pending" : "all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"approve" | "reject" | "delete" | null>(null);

  const onApprovedRef = useRef(onProjectionApproved);
  onApprovedRef.current = onProjectionApproved;
  const fetchSeqRef = useRef(0);

  useDismissOnOutsidePress(isOpen, () => setIsOpen(false), [triggerRef, popoverRef]);

  const cleanEmail = (userEmail || "").toLowerCase().trim();
  const resolvedApproverName =
    userDisplayName?.trim() ||
    (cleanEmail === "sharjuthoudam@siroiforex.com"
      ? "Sharju Thoudam"
      : cleanEmail === "surchanddsingh@siroiforex.com"
        ? "Surchand Singh"
        : cleanEmail.split("@")[0] || "Admin");

  const matchesBranchScope = useCallback(
    (row: ProjectionRequestRecord) => {
      if (mode === "admin") return true;
      if (branchId && row.branch_id === branchId) return true;
      if (cleanEmail && (row.requested_by_email || "").toLowerCase().trim() === cleanEmail) return true;
      return false;
    },
    [mode, branchId, cleanEmail],
  );

  const fetchRequests = useCallback(async () => {
    // In branch mode, wait until either branchId or userEmail is hydrated to avoid an unfiltered flash
    if (mode === "branch" && !branchId && !cleanEmail) {
      return;
    }

    const reqSeq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      let q = supabase
        .from("projection_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60);

      if (mode === "branch") {
        const safeBranchId = (branchId || "").replace(/[,()]/g, "").trim();
        const safeEmail = cleanEmail.replace(/[,()]/g, "").trim();

        if (safeBranchId && safeEmail) {
          q = q.or(`branch_id.eq.${safeBranchId},requested_by_email.ilike.${safeEmail}`);
        } else if (safeBranchId) {
          q = q.eq("branch_id", safeBranchId);
        } else if (safeEmail) {
          q = q.ilike("requested_by_email", safeEmail);
        }
      }

      const { data, error } = await q;
      if (reqSeq !== fetchSeqRef.current) return;
      if (error) {
        console.warn("[ProjectionNotificationCenter] Fetch error:", error.message);
        return;
      }
      const list = ((data || []) as ProjectionRequestRecord[]).filter(matchesBranchScope);
      setRequests(list);
    } finally {
      if (reqSeq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [mode, branchId, cleanEmail, matchesBranchScope]);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  // Real-time live subscription for instant Admin alerts & Branch approval notifications
  useEffect(() => {
    const channelName = `projection-requests-${mode}-${branchId || "all"}-${cleanEmail || "anon"}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "projection_requests" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as ProjectionRequestRecord;
            if (!matchesBranchScope(row)) return;
            setRequests((prev) => [row, ...prev.filter((r) => r.id !== row.id)]);

            if (mode === "admin" && row.status === "pending") {
              if (row.request_type === "customer_name_edit") {
                const editInfo = row.request_payload || {};
                toast.info(`Customer Name Edit · ${row.branch_name}`, {
                  id: `proj-req-new-${row.id}`,
                  description: `${editInfo.currentCustomerName || "Wrong name"} → ${editInfo.correctCustomerName || "Correct name"} (${row.ticket_id}).`,
                });
              } else if (row.request_type === "admin_request") {
                const reqInfo = row.request_payload || {};
                toast.info(`${reqInfo.formTitle || "Admin Request"} · ${row.branch_name}`, {
                  id: `proj-req-new-${row.id}`,
                  description: `${row.requested_by_name}: ${(row.lapse_reason || "").slice(0, 90)} (${row.ticket_id}).`,
                });
              } else {
                toast.info(`New Projection Request · ${row.branch_name}`, {
                  id: `proj-req-new-${row.id}`,
                  description: `${row.state_head_name} requested ₹${Math.round(Number(row.total_amount) || 0).toLocaleString("en-IN")} (${row.ticket_id}).`,
                });
              }
            }
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as ProjectionRequestRecord;
            const prevRow = payload.old as Partial<ProjectionRequestRecord> | undefined;
            if (!matchesBranchScope(row)) return;
            setRequests((prev) => {
              const exists = prev.some((r) => r.id === row.id);
              return exists ? prev.map((r) => (r.id === row.id ? row : r)) : [row, ...prev];
            });

            if (mode === "branch" && prevRow?.status !== row.status) {
              const isNameEdit = row.request_type === "customer_name_edit";
              const isAdminDynamic = row.request_type === "admin_request";
              const editInfo = row.request_payload || {};
              if (row.status === "approved") {
                if (isNameEdit) {
                  toast.saved(`Name Edit Approved · ${row.ticket_id}`, {
                    id: `proj-req-approved-${row.id}`,
                    description: `${row.decision_by_name || "Admin"} approved renaming "${editInfo.currentCustomerName || ""}" to "${editInfo.correctCustomerName || ""}".`,
                  });
                } else if (isAdminDynamic) {
                  toast.saved(`Request Approved · ${row.ticket_id}`, {
                    id: `proj-req-approved-${row.id}`,
                    description: `${row.decision_by_name || "Admin"} approved ${editInfo.formTitle || "your Admin request"}.`,
                  });
                } else {
                  toast.saved(`Projection Approved · ${row.ticket_id}`, {
                    id: `proj-req-approved-${row.id}`,
                    description: `${row.decision_by_name || "Admin"} approved ₹${Math.round(Number(row.total_amount) || 0).toLocaleString("en-IN")} for ${row.branch_name} (${row.date_label}).`,
                  });
                  onApprovedRef.current?.(row);
                }
              } else if (row.status === "rejected") {
                toast.error(
                  isNameEdit
                    ? `Name Edit Rejected · ${row.ticket_id}`
                    : isAdminDynamic
                      ? `Request Rejected · ${row.ticket_id}`
                      : `Projection Request Rejected · ${row.ticket_id}`,
                  {
                    id: `proj-req-rejected-${row.id}`,
                    description: isNameEdit
                      ? `${row.decision_by_name || "Admin"} rejected the customer name edit request (${row.ticket_id}).`
                      : isAdminDynamic
                        ? `${row.decision_by_name || "Admin"} rejected ${editInfo.formTitle || "your request"} (${row.ticket_id}).`
                        : `${row.decision_by_name || "Admin"} rejected the missed-projection request for ${row.date_label}.`,
                  },
                );
              }
            }
          } else if (payload.eventType === "DELETE") {
            const oldId = (payload.old as Partial<ProjectionRequestRecord>)?.id;
            if (!oldId) return;
            setRequests((prev) => prev.filter((r) => r.id !== oldId));
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [mode, branchId, cleanEmail, matchesBranchScope]);

  const isUnread = useCallback(
    (item: ProjectionRequestRecord) => {
      if (mode === "admin") return !item.admin_read || item.status === "pending";
      return item.status !== "pending" && !item.branch_read;
    },
    [mode],
  );

  const counts = useMemo(
    () => ({
      all: requests.length,
      pending: requests.filter((r) => r.status === "pending").length,
      approved: requests.filter((r) => r.status === "approved").length,
      rejected: requests.filter((r) => r.status === "rejected").length,
    }),
    [requests],
  );

  const badgeCount = useMemo(() => {
    if (mode === "admin") {
      return requests.filter((r) => r.status === "pending" || !r.admin_read).length;
    }
    return requests.filter((r) => r.status !== "pending" && !r.branch_read).length;
  }, [mode, requests]);

  const unreadActionableCount = useMemo(() => {
    if (mode === "admin") return requests.filter((r) => !r.admin_read).length;
    return requests.filter((r) => r.status !== "pending" && !r.branch_read).length;
  }, [mode, requests]);

  const visibleRequests = useMemo(
    () => (activeTab === "all" ? requests : requests.filter((r) => r.status === activeTab)),
    [activeTab, requests],
  );

  const markAllRead = async () => {
    const field = mode === "admin" ? "admin_read" : "branch_read";
    const targetIds = requests
      .filter((r) => (mode === "admin" ? !r.admin_read : r.status !== "pending" && !r.branch_read))
      .map((r) => r.id);
    if (targetIds.length === 0) return;

    setRequests((prev) =>
      prev.map((r) => (targetIds.includes(r.id) ? { ...r, [field]: true } : r)),
    );

    const { error } = await supabase
      .from("projection_requests")
      .update({ [field]: true })
      .in("id", targetIds);
    if (error) {
      console.warn("[ProjectionNotificationCenter] Mark read failed:", error.message);
    }
  };

  const handleDecision = async (req: ProjectionRequestRecord, decision: "approved" | "rejected") => {
    if (mode !== "admin" || busyId) return;
    setBusyId(req.id);
    setBusyAction(decision === "approved" ? "approve" : "reject");

    try {
      const isNameEdit = req.request_type === "customer_name_edit";
      const isAdminDynamic = req.request_type === "admin_request";
      const isNonProjection = isNameEdit || isAdminDynamic;
      const editInfo = req.request_payload || {};
      const breakdown = req.projection_breakdown || {};
      const totalAmt = MISSED_PROJECTION_PRODUCTS.reduce(
        (sum, prod) => sum + (Number(breakdown[prod]) || 0),
        0,
      ) || Number(req.total_amount) || 0;

      // 1. For Missed Projections: when APPROVED, auto-lodge the branch's projection in public.entries so today's grid unlocks & dashboard reflects it
      if (!isNonProjection && decision === "approved") {
        const entryItems = MISSED_PROJECTION_PRODUCTS.map((prod) => ({
          isManual: true,
          category: prod,
          product: prod,
          projectionAmt: Number(breakdown[prod]) || 0,
          amount: Number(breakdown[prod]) || 0,
          reason: `Admin Approved (${req.ticket_id})`,
          isRelogged: true,
        }));

        const entryPayload = {
          branchId: req.branch_id,
          entryDate: req.entry_date,
          mode: "daily" as const,
          recordType: "projection" as const,
          items: entryItems,
          totalAmount: totalAmt,
          authorId: userId || null,
          authorEmail: cleanEmail || req.recipient_admin_email,
          location: null,
        };

        const { data: existing, error: fetchExistingErr } = await supabase
          .from("entries")
          .select("id")
          .eq("branchId", req.branch_id)
          .eq("entryDate", req.entry_date)
          .eq("recordType", "projection")
          .limit(1);

        if (fetchExistingErr) throw new Error(fetchExistingErr.message);

        if (existing && existing.length > 0) {
          const { error: updEntryErr } = await supabase
            .from("entries")
            .update(entryPayload)
            .eq("id", existing[0].id);
          if (updEntryErr) throw new Error(updEntryErr.message);
        } else {
          const { error: insEntryErr } = await supabase
            .from("entries")
            .insert([{ ...entryPayload, createdAt: new Date().toISOString() }]);
          if (insEntryErr) throw new Error(insEntryErr.message);
        }
      }

      // 2. Update request status & mark branch_read = false so the branch gets a live unread notification
      const decidedAt = new Date().toISOString();
      const { error: updReqErr } = await supabase
        .from("projection_requests")
        .update({
          status: decision,
          admin_read: true,
          branch_read: false,
          decision_by_email: cleanEmail || req.recipient_admin_email,
          decision_by_name: resolvedApproverName,
          decided_at: decidedAt,
        })
        .eq("id", req.id);

      if (updReqErr) throw new Error(updReqErr.message);

      setRequests((prev) =>
        prev.map((r) =>
          r.id === req.id
            ? {
                ...r,
                status: decision,
                admin_read: true,
                branch_read: false,
                decision_by_email: cleanEmail || req.recipient_admin_email,
                decision_by_name: resolvedApproverName,
                decided_at: decidedAt,
              }
            : r,
        ),
      );

      // 3. Audit trail
      if (isNameEdit) {
        const actionTag = decision === "approved" ? "CUSTOMER NAME EDIT APPROVED" : "CUSTOMER NAME EDIT REJECTED";
        await supabase.from("upload_audit_logs").insert({
          filename: `[${actionTag} · ${req.ticket_id}] ${req.branch_name} (${req.entry_date}) — "${editInfo.currentCustomerName || ""}" -> "${editInfo.correctCustomerName || ""}" | Remarks: ${req.lapse_reason}`,
          uploaded_by: `${resolvedApproverName} (Admin Decision)`,
          email_id: cleanEmail || req.recipient_admin_email,
          file_url: "PROJECTION_REQUEST_DECISION",
        });
      } else if (isAdminDynamic) {
        const actionTag = decision === "approved" ? "ADMIN REQUEST APPROVED" : "ADMIN REQUEST REJECTED";
        await supabase.from("upload_audit_logs").insert({
          filename: `[${actionTag} · ${req.ticket_id}] ${editInfo.formTitle || "Admin Request"} · ${req.branch_name} (${req.entry_date}) | Remarks: ${req.lapse_reason}`,
          uploaded_by: `${resolvedApproverName} (Admin Decision)`,
          email_id: cleanEmail || req.recipient_admin_email,
          file_url: "PROJECTION_REQUEST_DECISION",
        });
      } else {
        const breakdownText = MISSED_PROJECTION_PRODUCTS.map(
          (p) => `${p}: ₹${Math.round(Number(breakdown[p]) || 0).toLocaleString("en-IN")}`,
        ).join(", ");
        const actionTag = decision === "approved" ? "PROJECTION APPROVED" : "PROJECTION REJECTED";
        await supabase.from("upload_audit_logs").insert({
          filename: `[${actionTag} · ${req.ticket_id}] ${req.branch_name} (${req.entry_date}) — Total ₹${Math.round(totalAmt).toLocaleString("en-IN")} (${breakdownText})`,
          uploaded_by: `${resolvedApproverName} (Admin Decision)`,
          email_id: cleanEmail || req.recipient_admin_email,
          file_url: "PROJECTION_REQUEST_DECISION",
        });
      }

      // 4. Notify the branch / requester via Edge Function (Email + Push alongside live Realtime)
      const stateHeadInfo = resolveStateHeadForBranch(req.branch_id || req.branch_name);
      try {
        await supabase.functions.invoke("notify", {
          body: {
            action: "projection_request_decision",
            payload: {
              ticketId: req.ticket_id,
              decision,
              requestType: req.request_type || "missed_projection",
              requestPayload: editInfo,
              branchId: req.branch_id,
              branchName: req.branch_name,
              stateHeadName: req.state_head_name || stateHeadInfo.stateHeadName,
              stateHeadEmail: stateHeadInfo.stateHeadEmail,
              entryDate: req.entry_date,
              dateLabel: req.date_label,
              requestedByName: req.requested_by_name,
              requestedByEmail: req.requested_by_email,
              approverName: resolvedApproverName,
              approverEmail: cleanEmail || req.recipient_admin_email,
              projectionBreakdown: breakdown,
              totalAmount: totalAmt,
              lapseReason: req.lapse_reason,
            },
          },
        });
      } catch {
        // Realtime + DB update already succeeded
      }

      if (decision === "approved") {
        toast.saved(`Approved · ${req.branch_name}`, {
          id: `proj-approved-${req.id}`,
          description: isNameEdit
            ? `Customer name edit (${req.ticket_id}) marked approved and branch notified.`
            : isAdminDynamic
              ? `${editInfo.formTitle || "Admin request"} (${req.ticket_id}) approved and branch notified.`
              : `₹${Math.round(totalAmt).toLocaleString("en-IN")} logged for ${req.date_label} and branch notified.`,
        });
      } else {
        toast.info(`Rejected · ${req.branch_name}`, {
          id: `proj-rejected-${req.id}`,
          description: `Request ${req.ticket_id} marked rejected and branch notified.`,
        });
      }
    } catch (err: any) {
      toast.error(`Could not ${decision === "approved" ? "approve" : "reject"} request`, {
        id: `proj-decision-err-${req.id}`,
        description: err?.message || "Please try again.",
      });
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  const handleDelete = async (req: ProjectionRequestRecord) => {
    if (mode !== "admin" || busyId) return;
    setBusyId(req.id);
    setBusyAction("delete");
    try {
      const { error } = await supabase
        .from("projection_requests")
        .delete()
        .eq("id", req.id);
      if (error) throw new Error(error.message);

      setRequests((prev) => prev.filter((r) => r.id !== req.id));

      await supabase.from("upload_audit_logs").insert({
        filename: `[PROJECTION REQUEST DELETED · ${req.ticket_id}] ${req.branch_name} (${req.entry_date}) — Total ₹${Math.round(Number(req.total_amount) || 0).toLocaleString("en-IN")}`,
        uploaded_by: `${resolvedApproverName} (Admin Cleanup)`,
        email_id: cleanEmail || req.recipient_admin_email,
        file_url: "PROJECTION_REQUEST_DELETED",
      });

      toast.info(`Deleted ${req.ticket_id}`, {
        id: `proj-deleted-${req.id}`,
        description: `Removed ${req.branch_name} projection request from notifications.`,
      });
    } catch (err: any) {
      toast.error("Could not delete request", {
        id: `proj-delete-err-${req.id}`,
        description: err?.message || "Please try again.",
      });
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  const tabs: Array<{ id: FilterTab; label: string }> =
    mode === "admin"
      ? [
          { id: "pending", label: "Pending" },
          { id: "approved", label: "Approved" },
          { id: "rejected", label: "Rejected" },
          { id: "all", label: "All" },
        ]
      : [
          { id: "all", label: "All" },
          { id: "approved", label: "Approved" },
          { id: "pending", label: "Pending" },
          { id: "rejected", label: "Rejected" },
        ];

  const headerTitle = mode === "admin" ? "Admin Requests" : "Notifications";
  const headerSubtitle =
    mode === "admin"
      ? counts.pending > 0
        ? `${counts.pending} pending approval${counts.pending === 1 ? "" : "s"}`
        : unreadActionableCount > 0
          ? `${unreadActionableCount} unread`
          : "All requests reviewed"
      : badgeCount > 0
        ? `${badgeCount} unread update${badgeCount === 1 ? "" : "s"}`
        : "No unread notifications";

  return (
    <>
      {/* Exact BoardUI Bell Trigger with semantic unread counter badge */}
      <span className="group relative inline-flex">
        {buttonVariant === "primary" ? (
          <Button
            ref={triggerRef}
            variant="primary"
            size={buttonSize}
            iconOnly
            leadingIcon={RiNotificationLine}
            aria-label={headerTitle}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            onClick={() => {
              const next = !isOpen;
              setIsOpen(next);
              if (next) void fetchRequests();
            }}
          />
        ) : (
          <IconButton
            ref={triggerRef}
            icon={RiNotificationLine}
            size={buttonSize}
            aria-label={headerTitle}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            onClick={() => {
              const next = !isOpen;
              setIsOpen(next);
              if (next) void fetchRequests();
            }}
          />
        )}
        {badgeCount > 0 && (
          <span
            className={cx(
              "pointer-events-none absolute flex min-w-4 h-4 items-center justify-center rounded-full border-[1.5px] border-background-primary-default bg-border-error-default px-1 group-hover:border-0 group-active:border-0",
              buttonSize === "small" ? "-top-0.5 start-[16px]" : "top-0.5 start-[18px]",
            )}
          >
            <span className="text-center text-caption-2-semibold leading-none tabular-nums text-text-white">
              {badgeCount > 99 ? "99+" : badgeCount}
            </span>
          </span>
        )}
      </span>

      {/* Exact BoardUI Popover with soft blur-in entrance */}
      <Popover
        ref={popoverRef}
        triggerRef={triggerRef}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        placement="bottom end"
        offset={8}
        isNonModal
        className={cx(
          "z-50 w-[460px] max-w-[calc(100vw-24px)] origin-top-right outline-none",
          "transition duration-150 ease-out",
          "data-[entering]:scale-95 data-[entering]:opacity-0 data-[entering]:blur-[2px]",
          "data-[exiting]:scale-95 data-[exiting]:opacity-0 data-[exiting]:blur-[2px]",
        )}
      >
        <Dialog aria-label={headerTitle} className="outline-none">
          <section className="flex w-full flex-col overflow-hidden rounded-3xl border border-border-button-default bg-notification-center-background shadow-dropdown">
            {/* Header + Segmented Tabs (exact BoardUI NotificationCenter anatomy) */}
            <div className="flex flex-col gap-3 p-4 pb-1.5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <h2 className="text-title-3-medium text-text-primary">{headerTitle}</h2>
                  <p className="text-body-regular text-text-secondary">{headerSubtitle}</p>
                </div>
                <Button
                  variant="ghost"
                  size="small"
                  onClick={() => void markAllRead()}
                  disabled={unreadActionableCount === 0}
                >
                  Mark all read
                </Button>
              </div>

              <SegmentedControl
                aria-label="Filter projection notifications"
                selectedKeys={[activeTab]}
                onSelectionChange={(keys) => {
                  const next = [...(keys as Set<string>)][0] as FilterTab | undefined;
                  if (next) setActiveTab(next);
                }}
                className="flex w-full"
              >
                {tabs.map(({ id, label }) => (
                  <SegmentedControlItem key={id} id={id} className="flex-1">
                    <TabCountLabel label={label} count={counts[id]} />
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>

            {/* Recessed Inner Well with BoardUI ScrollFade */}
            <div className="bg-notification-center-background p-1.5">
              <div className="relative overflow-hidden rounded-2xl bg-background-secondary-default">
                <div
                  onScroll={fade.onScroll}
                  className="max-h-[520px] overflow-y-auto overscroll-contain bg-background-secondary-default p-2"
                >
                  {loading && requests.length === 0 ? (
                    <div className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-2xl bg-background-primary-default px-6 text-center">
                      <SpinnerGlyph size="md" className="text-accent-500" />
                      <p className="text-body-regular text-text-secondary">Loading requests…</p>
                    </div>
                  ) : visibleRequests.length === 0 ? (
                    <div className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-2xl bg-background-primary-default px-6 text-center">
                      <span className="flex size-11 items-center justify-center rounded-full bg-background-secondary-default text-foreground-icon-secondary">
                        <RiNotificationOffLine className="size-5" aria-hidden />
                      </span>
                      <p className="text-body-medium text-text-primary">You’re all caught up.</p>
                      <p className="max-w-64 text-body-regular text-text-secondary">
                        {mode === "admin"
                          ? "Missed-projection and customer name edit requests raised by branches will appear here."
                          : "Admin decisions on your branch's requests will appear here."}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <AnimatePresence initial={false} mode="popLayout">
                        {visibleRequests.map((item) => {
                          const unread = isUnread(item);
                          const isItemBusy = busyId === item.id;
                          const isNameEdit = item.request_type === "customer_name_edit";
                          const isAdminDynamic = item.request_type === "admin_request";
                          const editInfo = item.request_payload || {};
                          const breakdown = item.projection_breakdown || {};
                          const total =
                            Number(item.total_amount) ||
                            MISSED_PROJECTION_PRODUCTS.reduce(
                              (sum, p) => sum + (Number(breakdown[p]) || 0),
                              0,
                            );

                          const visualStyle =
                            item.status === "approved"
                              ? "bg-notification-success-background text-notification-success-foreground"
                              : item.status === "rejected"
                                ? "bg-notification-error-background text-notification-error-foreground"
                                : "bg-notification-information-background text-notification-information-foreground";

                          const StatusIcon =
                            item.status === "approved"
                              ? RiCheckboxCircleFill
                              : item.status === "rejected"
                                ? RiCloseCircleFill
                                : isNameEdit || isAdminDynamic
                                  ? RiEditLine
                                  : RiTimeFill;

                          return (
                            <motion.article
                              key={item.id}
                              layout={!prefersReducedMotion}
                              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                              transition={{ type: "spring", stiffness: 520, damping: 42, mass: 0.7 }}
                              className="group/item relative flex gap-3 rounded-notification-card bg-background-primary-default px-3.5 py-3"
                            >
                              {/* Leading Status Visual */}
                              <span
                                className={cx(
                                  "flex size-10 shrink-0 items-center justify-center rounded-full",
                                  visualStyle,
                                )}
                              >
                                <StatusIcon className="size-5" aria-hidden />
                              </span>

                              <div className="flex min-w-0 flex-1 flex-col gap-2">
                                {/* Top Title Row */}
                                <div className="flex min-w-0 items-start justify-between gap-2">
                                  <div className="min-w-0 flex flex-col gap-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <p className="truncate text-body-medium text-text-primary">
                                        {item.branch_name}
                                      </p>
                                      <Chip variant="caption" color="soft" className="py-0">
                                        {item.ticket_id}
                                      </Chip>
                                      {isNameEdit && (
                                        <Chip variant="caption" color="blue" className="py-0">
                                          Name Edit
                                        </Chip>
                                      )}
                                      {isAdminDynamic && (
                                        <Chip variant="caption" color="orange" className="py-0">
                                          {editInfo.formTitle || "Admin Request"}
                                        </Chip>
                                      )}
                                    </div>
                                    <p className="text-caption-1-regular text-text-secondary">
                                      State Head: <span className="text-text-primary">{item.state_head_name}</span> ·{" "}
                                      {item.date_label}
                                    </p>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                                    <span className="text-caption-1-medium whitespace-nowrap text-text-tertiary">
                                      {formatRelativeTime(item.created_at)}
                                    </span>
                                    {unread && (
                                      <span
                                        className="size-2 rounded-full bg-accent-500"
                                        aria-label="Unread"
                                      />
                                    )}
                                  </div>
                                </div>

                                {isNameEdit ? (
                                  /* Customer Name Correction Details Block */
                                  <div className="flex flex-col gap-2 rounded-xl border border-separator-border bg-background-secondary-default p-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-caption-2-medium text-text-tertiary">
                                        Customer Name Correction
                                      </span>
                                      <Chip variant="caption" color="soft" className="py-0">
                                        {editInfo.recordScopeLabel || "Both Places"}
                                      </Chip>
                                    </div>

                                    <div className="flex flex-col gap-1.5 rounded-lg border border-separator-border bg-background-primary-default p-2">
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="text-caption-2-medium text-text-tertiary">
                                          Wrong Name
                                        </span>
                                        <span className="text-end text-caption-1-medium text-text-error-primary line-through">
                                          {editInfo.currentCustomerName || "—"}
                                        </span>
                                      </div>
                                      <div className="flex items-start justify-between gap-2 border-t border-separator-border pt-1.5">
                                        <span className="inline-flex items-center gap-1 text-caption-2-medium text-text-tertiary">
                                          <RiArrowRightLine className="size-3 text-accent-600" aria-hidden />
                                          <span>Correct Name</span>
                                        </span>
                                        <span className="text-end text-caption-1-semibold text-text-primary">
                                          {editInfo.correctCustomerName || "—"}
                                        </span>
                                      </div>
                                    </div>

                                    {(editInfo.category || editInfo.referenceInfo) && (
                                      <div className="flex flex-wrap items-center gap-1.5 text-caption-2-regular text-text-secondary">
                                        {editInfo.category && (
                                          <span className="rounded-md border border-separator-border bg-background-primary-default px-1.5 py-0.5">
                                            Category: <span className="text-text-primary">{editInfo.category}</span>
                                          </span>
                                        )}
                                        {editInfo.referenceInfo && (
                                          <span className="rounded-md border border-separator-border bg-background-primary-default px-1.5 py-0.5">
                                            Ref: <span className="text-text-primary">{editInfo.referenceInfo}</span>
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ) : isAdminDynamic ? (
                                  /* Dynamic Admin Operational Request Details Block */
                                  <div className="flex flex-col gap-2 rounded-xl border border-separator-border bg-background-secondary-default p-2.5">
                                    <span className="text-caption-2-medium text-text-tertiary">
                                      {editInfo.formTitle || "Admin Operational Request"}
                                    </span>
                                    {Array.isArray(editInfo.fields) && editInfo.fields.length > 0 && (
                                      <div className="flex flex-col gap-1.5 rounded-lg border border-separator-border bg-background-primary-default p-2">
                                        {editInfo.fields.map((f, idx) => (
                                          <div
                                            key={`${f.label}-${idx}`}
                                            className={cx(
                                              "flex items-start justify-between gap-2",
                                              idx > 0 && "border-t border-separator-border pt-1.5",
                                            )}
                                          >
                                            <span className="text-caption-2-medium text-text-tertiary">
                                              {f.label}
                                            </span>
                                            <span className="text-end text-caption-1-semibold text-text-primary">
                                              {f.value}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  /* Product-Wise Projection Numbers Block */
                                  <div className="flex flex-col gap-2 rounded-xl border border-separator-border bg-background-secondary-default p-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-caption-2-medium text-text-tertiary">
                                        Requested Projection
                                      </span>
                                      <span className="text-body-2-semibold tabular-nums text-text-primary">
                                        ₹{Math.round(total).toLocaleString("en-IN")}
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-1.5">
                                      {MISSED_PROJECTION_PRODUCTS.map((prod, idx) => {
                                        const val = Number(breakdown[prod]) || 0;
                                        return (
                                          <div
                                            key={prod}
                                            className={cx(
                                              "flex items-center justify-between gap-1.5 rounded-lg bg-background-primary-default px-2 py-1 border border-separator-border",
                                              idx === MISSED_PROJECTION_PRODUCTS.length - 1 && "col-span-2",
                                            )}
                                          >
                                            <span className="inline-flex min-w-0 items-center gap-1.5 text-caption-2-medium text-text-secondary">
                                              <span
                                                className={cx("size-2 shrink-0 rounded-full", PRODUCT_DOT_CLASS[prod])}
                                                aria-hidden
                                              />
                                              <span className="truncate">{prod}</span>
                                            </span>
                                            <span
                                              className={cx(
                                                "text-caption-2-semibold tabular-nums whitespace-nowrap",
                                                val > 0 ? "text-text-primary" : "text-text-tertiary",
                                              )}
                                            >
                                              ₹{Math.round(val).toLocaleString("en-IN")}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {/* Reason / Remarks */}
                                <div className="rounded-xl bg-background-secondary-default px-2.5 py-2 text-caption-1-regular text-text-secondary">
                                  <span className="text-caption-1-semibold text-text-primary">
                                    {isNameEdit || isAdminDynamic ? "Remarks: " : "Lapse reason: "}
                                  </span>
                                  <span>{item.lapse_reason}</span>
                                  <span className="mt-1 block text-caption-2-regular text-text-tertiary">
                                    Raised by {item.requested_by_name}
                                  </span>
                                </div>

                                {/* Footer: Admin Actions OR Branch Status */}
                                {mode === "admin" ? (
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                    {item.status === "pending" ? (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <Button
                                          size="small"
                                          variant="primary"
                                          leadingIcon={
                                            isItemBusy && busyAction === "approve" ? undefined : RiCheckLine
                                          }
                                          disabled={isItemBusy}
                                          onClick={() => void handleDecision(item, "approved")}
                                        >
                                          {isItemBusy && busyAction === "approve" ? (
                                            <span className="inline-flex items-center gap-1.5">
                                              <SpinnerGlyph size="sm" />
                                              <span>Approving…</span>
                                            </span>
                                          ) : (
                                            "Approve"
                                          )}
                                        </Button>
                                        <Button
                                          size="small"
                                          variant="secondary"
                                          leadingIcon={
                                            isItemBusy && busyAction === "reject" ? undefined : RiCloseLine
                                          }
                                          disabled={isItemBusy}
                                          onClick={() => void handleDecision(item, "rejected")}
                                        >
                                          {isItemBusy && busyAction === "reject" ? "Rejecting…" : "Reject"}
                                        </Button>
                                      </div>
                                    ) : (
                                      <Chip
                                        variant="caption"
                                        color={item.status === "approved" ? "lime" : "rose"}
                                        className="py-0.5"
                                      >
                                        {item.status === "approved" ? "Approved" : "Rejected"} by{" "}
                                        {(item.decision_by_name || "Admin").split(" ")[0]}
                                        {item.decided_at ? ` · ${formatShortDecisionTime(item.decided_at)}` : ""}
                                      </Chip>
                                    )}

                                    <Button
                                      size="small"
                                      variant="ghost"
                                      leadingIcon={
                                        isItemBusy && busyAction === "delete" ? undefined : RiDeleteBin6Line
                                      }
                                      disabled={isItemBusy}
                                      onClick={() => void handleDelete(item)}
                                      aria-label={`Delete request ${item.ticket_id}`}
                                      className="text-text-tertiary hover:text-text-error-primary"
                                    >
                                      {isItemBusy && busyAction === "delete" ? "Deleting…" : "Delete"}
                                    </Button>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-between gap-2 pt-0.5">
                                    <Chip
                                      variant="caption"
                                      color={
                                        item.status === "approved"
                                          ? "lime"
                                          : item.status === "rejected"
                                            ? "rose"
                                            : "yellow"
                                      }
                                      className="py-0.5"
                                    >
                                      {item.status === "approved"
                                        ? isNameEdit
                                          ? `Approved by ${(item.decision_by_name || "Admin").split(" ")[0]} · Name Correction`
                                          : isAdminDynamic
                                            ? `Approved by ${(item.decision_by_name || "Admin").split(" ")[0]}`
                                            : `Approved by ${(item.decision_by_name || "Admin").split(" ")[0]} · Projection Logged`
                                        : item.status === "rejected"
                                          ? `Rejected by ${(item.decision_by_name || "Admin").split(" ")[0]}`
                                          : `Pending review by ${(item.recipient_admin_name || "Admin").split(" ")[0]}`}
                                    </Chip>
                                  </div>
                                )}
                              </div>
                            </motion.article>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
                <ScrollFade progress={fade.progress} surfaceClassName="from-background-secondary-default" />
              </div>
            </div>
          </section>
        </Dialog>
      </Popover>
    </>
  );
}
