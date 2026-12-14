"use client";

import { useMemo, useState } from "react";
import { Focusable } from "react-aria-components";
import {
  RiArrowRightUpLine,
  RiBankLine,
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiInboxLine,
  RiInformationLine,
  RiMapPinLine,
  RiShieldCheckLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { ProgressTrack } from "@/components/base/progress/progress";
import { Select, SelectItem } from "@/components/base/select/select";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { MonthPicker } from "@/components/ui/month-picker";
import { useCountUp } from "@/hooks/use-count-up";
import { cx } from "@/utils/cx";

export interface MissingRepaymentBankRecord {
  id: string;
  customerName: string;
  branchName: string;
  product: string;
  entryDate: string;
  disbursedDate: string;
  staffName: string;
  disbursedAmount: number;
}

export interface DataQualityMetrics {
  score: number;
  totalItems: number;
  completeItems: number;
  missingFields: {
    dob: number;
    email: number;
    phone: number;
    address: number;
  };
  totalDisbursedLoans: number;
  missingRepaymentBankCount: number;
  missingRepaymentBankRecords: MissingRepaymentBankRecord[];
}

export interface DataQualityBranchOption {
  id: string;
  name: string;
}

export interface DataQualityIndexCardProps {
  metrics: DataQualityMetrics;
  monthStr: string;
  onMonthChange: (nextMonth: string) => void;
  location: string;
  onLocationChange: (nextLocation: string) => void;
  branches: DataQualityBranchOption[];
  isManager: boolean;
  managerBranchName?: string;
  /** Admin-only compliance view: displays disbursed loans missing a repayment bank. */
  isAdminView: boolean;
  onOpenEntry?: () => void;
  className?: string;
}

const RING_RADIUS = 44;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const formatMonthLabel = (ym: string): string => {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym;
  const parsed = new Date(`${ym}-01T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return ym;
  return parsed.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};

const formatDisplayDate = (iso?: string): string => {
  if (!iso) return "—";
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export function DataQualityIndexCard({
  metrics,
  monthStr,
  onMonthChange,
  location,
  onLocationChange,
  branches,
  isManager,
  managerBranchName,
  isAdminView,
  onOpenEntry,
  className,
}: DataQualityIndexCardProps) {
  const [isRecordsModalOpen, setIsRecordsModalOpen] = useState(false);

  const animatedScore = useCountUp(metrics.score);
  const animatedDob = useCountUp(metrics.missingFields.dob);
  const animatedEmail = useCountUp(metrics.missingFields.email);
  const animatedPhone = useCountUp(metrics.missingFields.phone);
  const animatedAddress = useCountUp(metrics.missingFields.address);
  const animatedMissingRepayment = useCountUp(metrics.missingRepaymentBankCount);

  const scoreTone = useMemo(() => {
    if (metrics.score >= 90) {
      return {
        label: "Healthy",
        chipColor: "lime" as const,
        arcClass: "text-status-lime-text",
      };
    }
    if (metrics.score >= 70) {
      return {
        label: "Needs attention",
        chipColor: "yellow" as const,
        arcClass: "text-status-yellow-text",
      };
    }
    return {
      label: "Critical",
      chipColor: "rose" as const,
      arcClass: "text-status-rose-text",
    };
  }, [metrics.score]);

  const strokeDashoffset =
    RING_CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, metrics.score)) / 100);

  const visibleBranches = useMemo(
    () => branches.filter((b) => b.name !== "HO" && b.name !== "Test Branch"),
    [branches],
  );

  const missingFieldCards = useMemo(() => {
    const total = Math.max(1, metrics.totalItems);
    return [
      {
        id: "dob",
        label: "Date of birth",
        count: metrics.missingFields.dob,
        animated: animatedDob,
        pct: Math.round((metrics.missingFields.dob / total) * 100),
        haloClass: "bg-chart-3/20",
        dotClass: "bg-chart-3-active",
        barClass: "text-chart-3-active",
      },
      {
        id: "email",
        label: "Email ID",
        count: metrics.missingFields.email,
        animated: animatedEmail,
        pct: Math.round((metrics.missingFields.email / total) * 100),
        haloClass: "bg-chart-8/20",
        dotClass: "bg-chart-8-active",
        barClass: "text-chart-8-active",
      },
      {
        id: "phone",
        label: "Phone number",
        count: metrics.missingFields.phone,
        animated: animatedPhone,
        pct: Math.round((metrics.missingFields.phone / total) * 100),
        haloClass: "bg-chart-4/20",
        dotClass: "bg-chart-4-active",
        barClass: "text-chart-4-active",
      },
      {
        id: "address",
        label: "Customer address",
        count: metrics.missingFields.address,
        animated: animatedAddress,
        pct: Math.round((metrics.missingFields.address / total) * 100),
        haloClass: "bg-chart-1/20",
        dotClass: "bg-chart-1-active",
        barClass: "text-chart-1-active",
      },
    ];
  }, [
    metrics.totalItems,
    metrics.missingFields.dob,
    metrics.missingFields.email,
    metrics.missingFields.phone,
    metrics.missingFields.address,
    animatedDob,
    animatedEmail,
    animatedPhone,
    animatedAddress,
  ]);

  const monthLabel = formatMonthLabel(monthStr);
  const hasMissingRepaymentBank = metrics.missingRepaymentBankCount > 0;
  const totalMissingRepaymentVolume = useMemo(
    () =>
      metrics.missingRepaymentBankRecords.reduce(
        (sum, rec) => sum + (Number(rec.disbursedAmount) || 0),
        0,
      ),
    [metrics.missingRepaymentBankRecords],
  );

  return (
    <section
      aria-label="Data Quality Index"
      className={cx(
        "mb-8 rounded-3xl border border-border-button-default bg-background-secondary-default p-5 shadow-xs sm:p-6",
        className,
      )}
    >
      {/* Header Row */}
      <div className="flex flex-col items-start justify-between gap-4 border-b border-separator-border pb-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 to-accent-700 text-text-white shadow-xs ring-1 ring-white/10">
            <RiShieldCheckLine className="size-5" aria-hidden />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate text-title-3-semibold text-text-primary">
                Data Quality Index
              </h2>
              <TooltipTrigger delay={150}>
                <Focusable>
                  <button
                    type="button"
                    aria-label="About Data Quality Index"
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-foreground-icon-tertiary transition-colors duration-150 hover:bg-background-primary-default hover:text-foreground-icon-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    <RiInformationLine className="size-4" aria-hidden />
                  </button>
                </Focusable>
                <Tooltip size="sm" placement="top" className="max-w-[280px]">
                  Measures KYC completeness across customer records (DOB, Email, Phone, and Address).
                  {isAdminView
                    ? " Admin view also tracks disbursed loans missing a mandatory repayment bank."
                    : ""}
                </Tooltip>
              </TooltipTrigger>
            </div>
            <p className="text-body-2-regular text-text-secondary">
              Ensure complete KYC profiles for better relationship management.
            </p>
          </div>
        </div>

        {/* Right Filter Controls */}
        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:justify-end">
          <MonthPicker
            value={monthStr}
            onChange={onMonthChange}
            buttonClassName="h-9 rounded-2lg border-border-button-default bg-background-primary-default px-3 text-body-2-medium text-text-primary shadow-xs"
          />

          {isManager ? (
            <div className="inline-flex h-9 items-center gap-2 rounded-2lg border border-border-button-default bg-background-primary-default px-3 text-body-2-medium text-text-primary shadow-xs">
              <RiMapPinLine className="size-4 shrink-0 text-accent-500" aria-hidden />
              <span className="truncate">{managerBranchName || "Branch"}</span>
            </div>
          ) : (
            <Select
              aria-label="Filter by location"
              size="sm"
              selectedKey={location}
              onSelectionChange={(k) => onLocationChange(String(k))}
              className="min-w-[176px]"
              triggerClassName="h-9 w-full bg-background-primary-default"
            >
              <SelectItem id="all" textValue="All Locations">
                All Locations
              </SelectItem>
              {visibleBranches.map((branch) => (
                <SelectItem key={branch.id} id={branch.id} textValue={branch.name}>
                  {branch.name}
                </SelectItem>
              ))}
            </Select>
          )}
        </div>
      </div>

      {/* Body */}
      {metrics.totalItems === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-separator-border bg-background-primary-default px-6 py-12 text-center shadow-xs">
          <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-border-button-default bg-background-secondary-default text-foreground-icon-tertiary">
            <RiInboxLine className="size-6" aria-hidden />
          </div>
          <h3 className="text-headline-medium text-text-primary">No entries found</h3>
          <p className="mt-1 max-w-sm text-body-2-regular text-text-secondary">
            There is no customer data recorded for {monthLabel} in this location. Switch the month or location filter above to inspect quality metrics.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[248px_1fr]">
          {/* Left Column: Health Score Gauge Card */}
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-border-button-default bg-background-primary-default p-5 shadow-xs">
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-caption-1-semibold text-text-secondary">
                KYC Health
              </span>
              <Chip variant="caption" color={scoreTone.chipColor}>
                {scoreTone.label}
              </Chip>
            </div>

            <div className="relative flex size-40 items-center justify-center">
              <svg
                className="size-full -rotate-90"
                viewBox="0 0 100 100"
                role="img"
                aria-label={`KYC Health score ${metrics.score}%`}
              >
                <circle
                  cx="50"
                  cy="50"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-border-button-default"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={strokeDashoffset}
                  className={cx(
                    scoreTone.arcClass,
                    "transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  )}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-title-1-medium tabular-nums text-text-primary">
                  {animatedScore}%
                </span>
                <span className="mt-0.5 text-caption-2-medium text-text-tertiary">
                  Health score
                </span>
              </div>
            </div>

            <div className="flex w-full items-center justify-center rounded-xl border border-separator-border bg-background-secondary-default px-3 py-1.5">
              <span className="text-caption-1-medium tabular-nums text-text-secondary">
                <strong className="text-caption-1-semibold text-text-primary">
                  {metrics.completeItems.toLocaleString("en-IN")}
                </strong>{" "}
                / {metrics.totalItems.toLocaleString("en-IN")} complete entries
              </span>
            </div>
          </div>

          {/* Right Column: Missing Fields Breakdown + Admin Repayment Bank Compliance */}
          <div className="flex min-w-0 flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-caption-1-semibold text-text-tertiary">
                  Missing KYC fields breakdown
                </h3>
                <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                  {metrics.totalItems.toLocaleString("en-IN")} records evaluated
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {missingFieldCards.map((field) => (
                  <div
                    key={field.id}
                    className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-4 shadow-xs transition-colors duration-150 hover:border-border-button-hover hover:bg-background-primary-hover"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cx(
                          "inline-flex size-4 shrink-0 items-center justify-center rounded-full",
                          field.haloClass,
                        )}
                        aria-hidden
                      >
                        <span className={cx("size-2 rounded-full", field.dotClass)} />
                      </span>
                      <span className="truncate text-caption-1-medium text-text-secondary">
                        {field.label}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-title-2-medium tabular-nums text-text-primary">
                          {field.animated.toLocaleString("en-IN")}
                        </span>
                        <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                          {field.pct}%
                        </span>
                      </div>
                      <ProgressTrack
                        percentage={field.pct}
                        size="sm"
                        className={field.barClass}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Admin-Only Compliance Card: Disbursed Loans Missing Repayment Bank */}
            {isAdminView && (
              <div
                className={cx(
                  "flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center",
                  hasMissingRepaymentBank
                    ? "border-border-error-default/40 bg-status-rose-background/35"
                    : "border-separator-border bg-status-lime-background/35",
                )}
              >
                <div className="flex min-w-0 items-start gap-3 sm:items-center">
                  <div
                    className={cx(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl border",
                      hasMissingRepaymentBank
                        ? "border-border-error-default/30 bg-background-primary-default text-status-rose-text"
                        : "border-separator-border bg-background-primary-default text-status-lime-text",
                    )}
                  >
                    {hasMissingRepaymentBank ? (
                      <RiBankLine className="size-5" aria-hidden />
                    ) : (
                      <RiCheckboxCircleLine className="size-5" aria-hidden />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-body-medium text-text-primary">
                        Disbursed loans missing repayment bank
                      </span>
                      <Chip
                        variant="caption"
                        color={hasMissingRepaymentBank ? "rose" : "lime"}
                      >
                        {hasMissingRepaymentBank ? "Action required" : "Compliant"}
                      </Chip>
                    </div>
                    <p className="mt-0.5 text-caption-1-medium text-text-secondary tabular-nums">
                      {hasMissingRepaymentBank ? (
                        <>
                          <strong className="text-caption-1-semibold text-status-rose-text">
                            {animatedMissingRepayment.toLocaleString("en-IN")}
                          </strong>{" "}
                          of {metrics.totalDisbursedLoans.toLocaleString("en-IN")} disbursed{" "}
                          {metrics.totalDisbursedLoans === 1 ? "loan" : "loans"} in {monthLabel}{" "}
                          {metrics.missingRepaymentBankCount === 1 ? "is" : "are"} missing a repayment bank
                        </>
                      ) : metrics.totalDisbursedLoans > 0 ? (
                        <>
                          All {metrics.totalDisbursedLoans.toLocaleString("en-IN")} disbursed{" "}
                          {metrics.totalDisbursedLoans === 1 ? "loan" : "loans"} in {monthLabel} have a repayment bank recorded
                        </>
                      ) : (
                        <>No disbursed loans recorded in {monthLabel}</>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3 self-end sm:self-center">
                  <div className="flex flex-col items-end">
                    <span
                      className={cx(
                        "text-title-2-medium tabular-nums leading-none",
                        hasMissingRepaymentBank
                          ? "text-status-rose-text"
                          : "text-status-lime-text",
                      )}
                    >
                      {animatedMissingRepayment.toLocaleString("en-IN")}
                    </span>
                    <span className="mt-1 text-caption-2-medium text-text-tertiary">
                      Missing bank
                    </span>
                  </div>

                  {hasMissingRepaymentBank && (
                    <Button
                      variant="secondary"
                      size="xs"
                      trailingIcon={RiArrowRightUpLine}
                      onClick={() => setIsRecordsModalOpen(true)}
                      className="rounded-xl"
                    >
                      View records
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Audit Modal: Disbursed Loans Missing Repayment Bank */}
      {isAdminView && (
        <Modal
          isOpen={isRecordsModalOpen}
          onOpenChange={setIsRecordsModalOpen}
          size="xl"
        >
          {({ close }) => (
            <>
              <ModalHeader
                icon={RiErrorWarningLine}
                tone="danger"
                title="Disbursed loans missing repayment bank"
                description={`${metrics.missingRepaymentBankCount} disbursed ${
                  metrics.missingRepaymentBankCount === 1 ? "loan" : "loans"
                } in ${monthLabel} totaling ₹${totalMissingRepaymentVolume.toLocaleString("en-IN")} without a repayment bank.`}
              />

              <ModalBody className="px-6">
                <div className="overflow-hidden rounded-2xl border border-border-table bg-background-primary-default">
                  <Table
                    aria-label="Disbursed loans missing repayment bank"
                    size="sm"
                    containerClassName="overflow-x-auto"
                  >
                    <TableHeader>
                      <TableColumn isRowHeader>Customer</TableColumn>
                      <TableColumn>Branch</TableColumn>
                      <TableColumn>Product</TableColumn>
                      <TableColumn>Disbursed Date</TableColumn>
                      <TableColumn>Staff</TableColumn>
                      <TableColumn className="text-end">Disbursed (₹)</TableColumn>
                    </TableHeader>
                    <TableBody>
                      {metrics.missingRepaymentBankRecords.map((rec) => (
                        <TableRow key={rec.id}>
                          <TableCell className="text-body-2-medium text-text-primary">
                            {rec.customerName || "Unnamed Customer"}
                          </TableCell>
                          <TableCell>
                            <Chip variant="caption" color="soft">
                              {rec.branchName}
                            </Chip>
                          </TableCell>
                          <TableCell className="text-body-2-regular text-text-secondary">
                            {rec.product || "Loan"}
                          </TableCell>
                          <TableCell className="text-body-2-regular tabular-nums text-text-secondary">
                            {formatDisplayDate(rec.disbursedDate || rec.entryDate)}
                          </TableCell>
                          <TableCell className="text-body-2-regular text-text-secondary">
                            {rec.staffName || "—"}
                          </TableCell>
                          <TableCell className="text-end text-body-2-medium tabular-nums text-text-primary">
                            ₹{(Number(rec.disbursedAmount) || 0).toLocaleString("en-IN")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </ModalBody>

              <ModalFooter>
                <Button variant="secondary" size="small" onClick={close}>
                  Close
                </Button>
                {onOpenEntry && (
                  <Button
                    variant="primary"
                    size="small"
                    trailingIcon={RiArrowRightUpLine}
                    onClick={() => {
                      close();
                      onOpenEntry();
                    }}
                  >
                    Open Data Entry
                  </Button>
                )}
              </ModalFooter>
            </>
          )}
        </Modal>
      )}
    </section>
  );
}
