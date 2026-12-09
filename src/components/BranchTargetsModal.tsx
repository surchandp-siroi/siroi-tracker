"use client";

import { useEffect, useMemo, useState } from "react";
import { RiCheckLine, RiCrosshair2Line, RiFileCopyLine } from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { InputBase, TextField } from "@/components/base/input/input";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { SpinnerGlyph } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { MonthPicker } from "@/components/ui/month-picker";
import type { BranchEntry, BranchTarget } from "@/store/useDataStore";
import { cx } from "@/utils/cx";

export interface BranchTargetRowMeta {
  id: string;
  name: string;
  shortLabel: string;
  color: string;
}

export interface BranchTargetsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  monthYear: string;
  onMonthChange: (nextMonth: string) => void;
  branches: BranchTargetRowMeta[];
  branchTargets: BranchTarget[];
  entries: BranchEntry[];
  onSave: (
    monthYear: string,
    targets: Array<{ branchId: string; targetAmount: number }>
  ) => Promise<boolean>;
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function formatMonthLabel(monthYear: string): string {
  const [yStr, mStr] = monthYear.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return monthYear;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleString("en-US", { month: "long", year: "numeric" });
}

function getPreviousMonth(monthYear: string): string {
  const [yStr, mStr] = monthYear.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return monthYear;
  const prev = new Date(y, m - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
}

function PendingIcon({ className }: { className?: string }) {
  return <SpinnerGlyph size="sm" className={cx(className, "text-current")} />;
}

export function BranchTargetsModal({
  isOpen,
  onOpenChange,
  monthYear,
  onMonthChange,
  branches,
  branchTargets,
  entries,
  onSave,
}: BranchTargetsModalProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  // Sync draft values whenever modal opens or target month changes
  useEffect(() => {
    if (!isOpen) return;
    const next: Record<string, string> = {};
    branches.forEach((b) => {
      const existing = branchTargets.find(
        (t) => t.branchId === b.id && t.monthYear === monthYear
      );
      next[b.id] =
        existing && Number(existing.targetAmount) > 0
          ? String(Math.round(Number(existing.targetAmount)))
          : "";
    });
    setDrafts(next);
  }, [isOpen, monthYear, branches, branchTargets]);

  // Compute achieved disbursed amount per branch for the selected month
  const achievedByBranch = useMemo(() => {
    const map: Record<string, number> = {};
    branches.forEach((b) => {
      map[b.id] = 0;
    });
    entries.forEach((entry) => {
      const isAch = !entry.recordType || entry.recordType === "achievement";
      if (!isAch) return;
      if (!entry.entryDate?.startsWith(monthYear)) return;
      if (map[entry.branchId] === undefined) return;
      let sum = 0;
      entry.items.forEach((item) => {
        sum += Number(item.disbursedAmount) || 0;
      });
      map[entry.branchId] += sum;
    });
    return map;
  }, [entries, branches, monthYear]);

  // Check if previous month has configured targets for 1-click copy
  const prevMonthStr = useMemo(() => getPreviousMonth(monthYear), [monthYear]);
  const prevMonthTargets = useMemo(() => {
    const map: Record<string, number> = {};
    let hasAny = false;
    branches.forEach((b) => {
      const rec = branchTargets.find(
        (t) => t.branchId === b.id && t.monthYear === prevMonthStr
      );
      const val = Number(rec?.targetAmount) || 0;
      map[b.id] = val;
      if (val > 0) hasAny = true;
    });
    return { map, hasAny };
  }, [branches, branchTargets, prevMonthStr]);

  const totals = useMemo(() => {
    let targetSum = 0;
    let achievedSum = 0;
    branches.forEach((b) => {
      const raw = drafts[b.id] ?? "";
      targetSum += raw ? Number(raw) || 0 : 0;
      achievedSum += achievedByBranch[b.id] || 0;
    });
    const attainmentPct =
      targetSum > 0 ? Math.round((achievedSum / targetSum) * 100) : 0;
    return { targetSum, achievedSum, attainmentPct };
  }, [branches, drafts, achievedByBranch]);

  const handleCopyPreviousMonth = () => {
    const next: Record<string, string> = {};
    branches.forEach((b) => {
      const val = prevMonthTargets.map[b.id] || 0;
      next[b.id] = val > 0 ? String(Math.round(val)) : "";
    });
    setDrafts(next);
  };

  const handleAmountChange = (branchId: string, rawValue: string) => {
    const digitsOnly = rawValue.replace(/[^\d]/g, "");
    setDrafts((prev) => ({ ...prev, [branchId]: digitsOnly }));
  };

  const handleSubmit = async (close: () => void) => {
    if (isSaving) return;
    setIsSaving(true);
    const payload = branches.map((b) => ({
      branchId: b.id,
      targetAmount: Number(drafts[b.id] || 0) || 0,
    }));

    const ok = await onSave(monthYear, payload);
    setIsSaving(false);

    if (ok) {
      toast.saved("Branch targets updated", {
        description: `${formatMonthLabel(monthYear)} targets saved (${formatInr(totals.targetSum)} total).`,
      });
      close();
    } else {
      toast("Could not save targets", {
        description: "Please check your connection and try again.",
        status: "neutral",
      });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="md"
      isDismissable={!isSaving}
      isKeyboardDismissDisabled={isSaving}
    >
      {({ close }) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit(close);
          }}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <ModalHeader
            icon={RiCrosshair2Line}
            title="Monthly Branch Targets"
            description="Set monthly disbursement targets per branch. The Branch Targets card tracks live progress against these amounts."
          >
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <MonthPicker
                value={monthYear}
                onChange={onMonthChange}
                buttonClassName="h-8 px-2.5 rounded-2lg bg-background-primary-default hover:bg-background-primary-hover border border-border-button-default hover:border-border-button-hover text-body-2-medium text-text-primary shadow-xs"
              />
              {prevMonthTargets.hasAny && (
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  leadingIcon={RiFileCopyLine}
                  disabled={isSaving}
                  onClick={handleCopyPreviousMonth}
                >
                  Copy {formatMonthLabel(prevMonthStr).split(" ")[0]}
                </Button>
              )}
            </div>
          </ModalHeader>

          <ModalBody className="flex flex-col gap-3">
            <div className="flex flex-col gap-2.5">
              {branches.map((branch) => {
                const rawDigits = drafts[branch.id] ?? "";
                const numericTarget = rawDigits ? Number(rawDigits) || 0 : 0;
                const formattedInput = rawDigits
                  ? Number(rawDigits).toLocaleString("en-IN")
                  : "";
                const achieved = achievedByBranch[branch.id] || 0;
                const progress =
                  numericTarget > 0
                    ? Math.round((achieved / numericTarget) * 100)
                    : 0;

                return (
                  <div
                    key={branch.id}
                    className="flex flex-col gap-2 rounded-2xl border border-border-button-default bg-background-secondary-default p-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: branch.color }}
                          aria-hidden
                        />
                        <div className="flex min-w-0 flex-col">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-body-medium text-text-primary">
                              {branch.name}
                            </span>
                            <Chip variant="subtle" color="neutral">
                              {branch.shortLabel}
                            </Chip>
                          </div>
                          <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                            Achieved: {formatInr(achieved)}
                          </span>
                        </div>
                      </div>

                      <TextField
                        size="small"
                        value={formattedInput}
                        onChange={(val) => handleAmountChange(branch.id, val)}
                        isDisabled={isSaving}
                        aria-label={`Monthly target for ${branch.name}`}
                        className="w-[152px] shrink-0"
                      >
                        <InputBase
                          inputMode="numeric"
                          placeholder="0"
                          leadingAddon={
                            <span className="ps-1.5 text-caption-1-semibold text-text-tertiary select-none">
                              ₹
                            </span>
                          }
                          fieldClassName="bg-background-primary-default border border-border-button-default"
                          className="text-end text-body-2-medium text-text-primary tabular-nums"
                        />
                      </TextField>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-chart-track">
                        <div
                          className="absolute inset-y-0 start-0 rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          style={{
                            width: `${numericTarget > 0 ? Math.min(100, Math.max(progress > 0 ? 3 : 0, progress)) : 0}%`,
                            backgroundColor: branch.color,
                          }}
                        />
                      </div>
                      <span
                        className={cx(
                          "min-w-[38px] text-end text-caption-1-semibold tabular-nums",
                          numericTarget > 0
                            ? progress >= 100
                              ? "text-status-lime-text"
                              : "text-text-secondary"
                            : "text-text-tertiary"
                        )}
                      >
                        {numericTarget > 0 ? `${progress}%` : "—"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Combined Summary Strip */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
              <div className="flex flex-col">
                <span className="text-caption-1-medium text-text-tertiary">
                  Combined {formatMonthLabel(monthYear)} Target
                </span>
                <span className="text-title-2-medium text-text-primary tabular-nums">
                  {formatInr(totals.targetSum)}
                </span>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                <Chip
                  variant="bold"
                  color={
                    totals.targetSum === 0
                      ? "neutral"
                      : totals.attainmentPct >= 100
                        ? "lime"
                        : "neutral"
                  }
                  className="tabular-nums"
                >
                  {totals.targetSum > 0
                    ? `${totals.attainmentPct}% achieved`
                    : "No target set"}
                </Chip>
                <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                  MTD: {formatInr(totals.achievedSum)}
                </span>
              </div>
            </div>
          </ModalBody>

          <ModalFooter>
            <Button
              type="button"
              variant="secondary"
              disabled={isSaving}
              onClick={close}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              aria-busy={isSaving || undefined}
              disabled={isSaving}
              leadingIcon={isSaving ? PendingIcon : RiCheckLine}
            >
              {isSaving ? "Saving..." : "Save Targets"}
            </Button>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
