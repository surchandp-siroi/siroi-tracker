"use client";

import { useEffect, useState } from "react";
import {
  RiCheckboxCircleFill,
  RiDownload2Line,
  RiFileDownloadLine,
  RiFileExcel2Line,
  RiNotification3Line,
  RiUserLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { Select, SelectItem } from "@/components/base/select/select";
import { SpinnerGlyph } from "@/components/base/spinner/spinner";
import { cx } from "@/utils/cx";

export interface ExportApprover {
  id: "sharju" | "surchand";
  name: string;
  role: string;
  email: string;
  initials: string;
}

export const EXPORT_APPROVERS: ExportApprover[] = [
  {
    id: "sharju",
    name: "Sharju Thoudam",
    role: "Director · Operations",
    email: "sharjuthoudam@siroiforex.com",
    initials: "ST",
  },
  {
    id: "surchand",
    name: "Surchand Singh",
    role: "Director · Leadership",
    email: "surchanddsingh@siroiforex.com",
    initials: "SS",
  },
];

export interface StaffExportOption {
  id: string;
  name: string;
  haloClass?: string;
  dotClass?: string;
}

export interface ConfidentialExportModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  branchName: string;
  periodLabel: string;
  recordCount: number;
  staffOptions: StaffExportOption[];
  isExporting: boolean;
  onConfirmExport: (params: {
    staffName: string;
    approver: ExportApprover;
  }) => Promise<void> | void;
}

export function ConfidentialExportModal({
  isOpen,
  onOpenChange,
  branchName,
  periodLabel,
  recordCount,
  staffOptions,
  isExporting,
  onConfirmExport,
}: ConfidentialExportModalProps) {
  const [selectedStaff, setSelectedStaff] = useState<string>("");
  const [selectedApproverId, setSelectedApproverId] = useState<ExportApprover["id"]>("sharju");

  useEffect(() => {
    if (isOpen) {
      setSelectedStaff("");
      setSelectedApproverId("sharju");
    }
  }, [isOpen]);

  const selectedApprover = EXPORT_APPROVERS.find((a) => a.id === selectedApproverId) ?? null;
  const canConfirm = Boolean(selectedStaff.trim() && selectedApprover && !isExporting && recordCount > 0);

  const handleConfirm = async () => {
    if (!canConfirm || !selectedApprover) return;
    await onConfirmExport({
      staffName: selectedStaff.trim(),
      approver: selectedApprover,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!isExporting) onOpenChange(open);
      }}
      size="md"
      isDismissable={!isExporting}
      isKeyboardDismissDisabled={isExporting}
    >
      <ModalHeader
        icon={RiFileDownloadLine}
        tone="primary"
        title="Confidential Table Export"
        description="Customer and financial records are restricted."
      />

      <ModalBody className="flex flex-col gap-5 py-4">
        {/* Export scope summary (BoardUI double-bezel) */}
        <div className="rounded-2xl bg-background-secondary-default p-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-button-default bg-background-primary-default px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-status-blue-background text-status-blue-text">
                <RiFileExcel2Line className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-body-2-medium text-text-primary">
                  {branchName || "Active Branch"} · {periodLabel}
                </p>
                <p className="text-caption-1-regular text-text-tertiary">
                  Excel spreadsheet (.xlsx)
                </p>
              </div>
            </div>
            <Chip variant="bold" color="cyan" className="tabular-nums text-caption-1-semibold">
              {recordCount} {recordCount === 1 ? "record" : "records"}
            </Chip>
          </div>
        </div>

        {/* Step 1: Select Staff Name */}
        <div className="flex flex-col gap-2">
          <label className="inline-flex items-center gap-1.5 text-body-2-medium text-text-primary">
            <RiUserLine className="size-4 text-foreground-icon-secondary" aria-hidden />
            <span>Your Name (Staff)</span>
            <span className="text-text-error-primary" aria-hidden>*</span>
          </label>

          <Select
            aria-label="Downloading Staff Member"
            size="md"
            placeholder="Select your name..."
            isDisabled={isExporting}
            selectedKey={selectedStaff || null}
            onSelectionChange={(k) => setSelectedStaff(String(k))}
            className="w-full"
            triggerClassName="w-full bg-background-primary-default"
          >
            {staffOptions.map((member) => (
              <SelectItem key={member.id} id={member.name} textValue={member.name}>
                <span className="inline-flex items-center gap-2">
                  {member.haloClass && member.dotClass && (
                    <span
                      aria-hidden
                      className={cx(
                        "inline-flex size-3.5 shrink-0 items-center justify-center rounded-full",
                        member.haloClass,
                      )}
                    >
                      <span className={cx("size-1.5 rounded-full", member.dotClass)} />
                    </span>
                  )}
                  <span>{member.name}</span>
                </span>
              </SelectItem>
            ))}
          </Select>
        </div>

        {/* Step 2: Select Approver to Notify (Sharju or Surchand) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-body-2-medium text-text-primary">
              <RiNotification3Line className="size-4 text-foreground-icon-secondary" aria-hidden />
              <span>Notify Before Downloading</span>
              <span className="text-text-error-primary" aria-hidden>*</span>
            </span>
            <span className="text-caption-1-regular text-text-tertiary">Required</span>
          </div>

          <div role="radiogroup" aria-label="Select leadership contact to notify" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {EXPORT_APPROVERS.map((person) => {
              const isSelected = selectedApproverId === person.id;
              return (
                <button
                  key={person.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isExporting}
                  onClick={() => setSelectedApproverId(person.id)}
                  className={cx(
                    "relative flex items-start gap-3 rounded-xl border p-3 text-start transition-[background-color,border-color,box-shadow] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-60",
                    isSelected
                      ? "border-accent-500 bg-status-blue-background/50 shadow-xs"
                      : "border-border-button-default bg-background-primary-default hover:border-border-button-hover hover:bg-background-primary-hover",
                  )}
                >
                  <span
                    className={cx(
                      "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-caption-1-semibold",
                      isSelected
                        ? "bg-accent-600 text-text-white"
                        : "bg-background-secondary-default text-text-primary",
                    )}
                  >
                    {person.initials}
                  </span>
                  <div className="min-w-0 flex-1 pe-4">
                    <p className="truncate text-body-2-medium text-text-primary">{person.name}</p>
                    <p className="truncate text-caption-1-regular text-text-tertiary">{person.role}</p>
                  </div>
                  {isSelected && (
                    <RiCheckboxCircleFill
                      className="absolute top-2.5 end-2.5 size-4 text-accent-600"
                      aria-hidden
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </ModalBody>

      <ModalFooter className="flex items-center justify-end gap-2">
        <Button
          variant="secondary"
          size="small"
          disabled={isExporting}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button
          variant="primary"
          size="small"
          leadingIcon={isExporting ? undefined : RiDownload2Line}
          disabled={!canConfirm}
          onClick={handleConfirm}
        >
          {isExporting ? (
            <span className="inline-flex items-center gap-1.5">
              <SpinnerGlyph size="sm" />
              <span>Downloading...</span>
            </span>
          ) : (
            "Download"
          )}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
