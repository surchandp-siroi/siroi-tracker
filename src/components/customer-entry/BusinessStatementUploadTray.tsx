import { useRef, useState } from "react";
import {
  RiBankLine,
  RiCheckLine,
  RiDeleteBin6Line,
  RiEyeLine,
  RiEyeOffLine,
  RiFileExcel2Line,
  RiFileList3Line,
  RiFilePdf2Line,
  RiFileTextLine,
  RiLockPasswordLine,
  RiSparkling2Line,
  RiUploadCloud2Line,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { FileUpload, formatFileSize } from "@/components/base/file-upload/file-upload";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { SpinnerGlyph } from "@/components/base/spinner/spinner";
import {
  FormInput,
  SectionHeading,
} from "@/components/customer-entry/CustomerEntryPrimitives";
import type { BusinessAccountType } from "@/components/customer-entry/BusinessDetailsSection";
import { cx } from "@/utils/cx";

export interface UploadedBusinessStatement {
  id: string;
  fileName: string;
  fileSize?: number;
  fileUrl: string;
  periodLabel: string;
  accountSlot: "primary" | "secondary";
  accountType: BusinessAccountType;
  bankName?: string;
  isPasswordProtected?: boolean;
  /** Kept in memory for analysis only — never persisted to DB */
  pdfPassword?: string;
  /** Local File handle kept in memory for client/Gemini analysis */
  file?: File | null;
  isUploading?: boolean;
}

export interface UploadedGstReturn {
  id: string;
  fileName: string;
  fileSize?: number;
  fileUrl: string;
  periodLabel: string;
  file?: File | null;
  isUploading?: boolean;
}

export interface BusinessStatementUploadTrayProps {
  primaryAccountType: BusinessAccountType;
  primaryBankName?: string;
  notGstRegistered?: boolean;
  statements: UploadedBusinessStatement[];
  onUploadStatement: (file: File, meta: { accountSlot: "primary" | "secondary"; periodLabel: string }) => Promise<void>;
  onUpdateStatement: (id: string, patch: Partial<UploadedBusinessStatement>) => void;
  onRemoveStatement: (id: string) => void;
  gstReturns: UploadedGstReturn[];
  onUploadGstReturn: (file: File) => Promise<void>;
  onRemoveGstReturn: (id: string) => void;
  /** Compact strip mode used at the top of Section 6 (Eligibility) */
  compact?: boolean;
  onAnalyzeClick?: () => void;
  isAnalyzing?: boolean;
}

const STATEMENT_EXTENSIONS = ["pdf", "xlsx", "xls", "csv"] as const;
const MAX_STATEMENT_BYTES = 25 * 1024 * 1024;

function StatementFileIcon({ fileName }: { fileName: string }) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") {
    return <RiFilePdf2Line className="size-5 shrink-0 text-status-rose-text" aria-hidden />;
  }
  if (ext === "xlsx" || ext === "xls" || ext === "csv") {
    return <RiFileExcel2Line className="size-5 shrink-0 text-status-lime-text" aria-hidden />;
  }
  return <RiFileTextLine className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />;
}

export function BusinessStatementUploadTray({
  primaryAccountType,
  primaryBankName,
  notGstRegistered = false,
  statements,
  onUploadStatement,
  onUpdateStatement,
  onRemoveStatement,
  gstReturns,
  onUploadGstReturn,
  onRemoveGstReturn,
  compact = false,
  onAnalyzeClick,
  isAnalyzing = false,
}: BusinessStatementUploadTrayProps) {
  const [uploadMode, setUploadMode] = useState<"combined" | "split">("combined");
  const [nextAccountSlot, setNextAccountSlot] = useState<"primary" | "secondary">("primary");
  const [dropzoneKey, setDropzoneKey] = useState(0);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const quickInputRef = useRef<HTMLInputElement>(null);
  const gstInputRef = useRef<HTMLInputElement>(null);

  const accountTypeLabel =
    primaryAccountType === "cc_od" ? "Cash Credit (CC) / OD" : "Current Account";

  const handleStatementFile = async (file: File) => {
    const defaultPeriod =
      uploadMode === "combined"
        ? "Last 12 Months"
        : `Part ${statements.length + 1}`;
    await onUploadStatement(file, {
      accountSlot: nextAccountSlot,
      periodLabel: defaultPeriod,
    });
    // Reset BoardUI FileUpload back to idle so users can drop additional split files cleanly
    setDropzoneKey((k) => k + 1);
  };

  if (compact) {
    return (
      <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600">
              <RiBankLine className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-body-semibold text-text-primary">
                  1-Year Business Bank Statement
                </h4>
                <Chip variant="caption" color={statements.length > 0 ? "lime" : "yellow"}>
                  {statements.length > 0
                    ? `${statements.length} ${statements.length === 1 ? "file" : "files"} attached`
                    : "Not uploaded yet"}
                </Chip>
                <Chip variant="caption" color="soft">
                  {accountTypeLabel}
                </Chip>
              </div>
              <p className="text-caption-1-regular text-text-secondary truncate">
                {statements.length > 0
                  ? statements.map((s) => s.fileName).join(", ")
                  : "Upload a combined 12-month statement or multiple monthly/quarterly PDF, Excel, or CSV files."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={quickInputRef}
              type="file"
              accept=".pdf,.xlsx,.xls,.csv"
              multiple
              className="hidden"
              onChange={async (e) => {
                const files = Array.from(e.target.files || []);
                for (const f of files) {
                  await handleStatementFile(f);
                }
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="small"
              leadingIcon={RiUploadCloud2Line}
              onClick={() => quickInputRef.current?.click()}
            >
              {statements.length > 0 ? "Add Statement" : "Upload 1-Yr Statement"}
            </Button>
            {onAnalyzeClick && statements.length > 0 && (
              <Button
                type="button"
                variant="primary"
                size="small"
                leadingIcon={isAnalyzing ? undefined : RiSparkling2Line}
                disabled={isAnalyzing}
                onClick={onAnalyzeClick}
              >
                {isAnalyzing ? "Analyzing..." : "Analyze Statement"}
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 border-t border-separator-border pt-5">
      <SectionHeading
        title="1-Year Bank Statement (For Eligibility)"
        icon={RiFileList3Line}
        accent="amber"
        trailing={
          <SegmentedControl
            aria-label="Bank statement upload mode"
            selectedKeys={new Set([uploadMode])}
            onSelectionChange={(keys) => {
              const val = Array.from(keys)[0] as "combined" | "split" | undefined;
              if (val) setUploadMode(val);
            }}
          >
            <SegmentedControlItem id="combined">1-Yr Combined</SegmentedControlItem>
            <SegmentedControlItem id="split">Split Files</SegmentedControlItem>
          </SegmentedControl>
        }
      />

      {/* Context bar: Account tag + multi-account switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-separator-border bg-background-secondary-default px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-caption-1-medium text-text-secondary">
          <RiBankLine className="size-4 shrink-0 text-accent-600" aria-hidden />
          <span>
            Upload 12 months of{" "}
            <strong className="text-caption-1-semibold text-text-primary">
              {primaryBankName ? `${primaryBankName} ` : ""}
              {accountTypeLabel}
            </strong>{" "}
            statements (PDF, Excel, or CSV · max 25 MB each).
          </span>
        </div>

        <SegmentedControl
          aria-label="Target business account slot"
          selectedKeys={new Set([nextAccountSlot])}
          onSelectionChange={(keys) => {
            const val = Array.from(keys)[0] as "primary" | "secondary" | undefined;
            if (val) setNextAccountSlot(val);
          }}
        >
          <SegmentedControlItem id="primary">Primary A/c</SegmentedControlItem>
          <SegmentedControlItem id="secondary">2nd A/c</SegmentedControlItem>
        </SegmentedControl>
      </div>

      {/* BoardUI Interactive Dropzone */}
      <FileUpload
        key={dropzoneKey}
        allowedExtensions={STATEMENT_EXTENSIONS}
        maxBytes={MAX_STATEMENT_BYTES}
        onUploadComplete={(file) => {
          void handleStatementFile(file);
        }}
        className="w-full"
      />

      {/* Uploaded Bank Statements List */}
      {statements.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption-1-semibold text-text-secondary">
              Attached Bank Statements ({statements.length})
            </span>
            <Chip variant="caption" color="lime" className="gap-1">
              <RiCheckLine className="size-3 shrink-0" aria-hidden />
              <span>Ready for Step 6 Eligibility</span>
            </Chip>
          </div>

          <div className="space-y-2">
            {statements.map((stmt) => {
              const isPdf = stmt.fileName.toLowerCase().endsWith(".pdf");
              const isPwdVisible = Boolean(revealedPasswords[stmt.id]);

              return (
                <div
                  key={stmt.id}
                  className="rounded-2xl border border-separator-border bg-background-secondary-default p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-separator-border bg-background-primary-default">
                        <StatementFileIcon fileName={stmt.fileName} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-body-2-medium text-text-primary">
                            {stmt.fileName}
                          </span>
                          <Chip
                            variant="caption"
                            color={stmt.accountSlot === "primary" ? "blue" : "soft"}
                          >
                            {stmt.accountSlot === "primary" ? "Primary A/c" : "2nd A/c"}
                          </Chip>
                          <Chip variant="caption" color="soft">
                            {stmt.accountType === "cc_od" ? "CC / OD" : "Current A/c"}
                          </Chip>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-caption-2-regular text-text-tertiary">
                          {stmt.fileSize ? (
                            <span className="tabular-nums">{formatFileSize(stmt.fileSize)}</span>
                          ) : null}
                          {stmt.isUploading ? (
                            <span className="inline-flex items-center gap-1 text-accent-600">
                              <SpinnerGlyph size="sm" />
                              Uploading...
                            </span>
                          ) : stmt.fileUrl ? (
                            <a
                              href={stmt.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-caption-2-semibold text-accent-600 hover:underline"
                            >
                              View uploaded file
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <IconButton
                        type="button"
                        size="small"
                        icon={RiDeleteBin6Line}
                        aria-label={`Remove ${stmt.fileName}`}
                        onClick={() => onRemoveStatement(stmt.id)}
                      />
                    </div>
                  </div>

                  {/* Period Label & Optional PDF Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-separator-border pt-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-caption-2-medium text-text-tertiary">
                        Statement Period
                      </label>
                      <FormInput
                        type="text"
                        value={stmt.periodLabel}
                        onChange={(e) =>
                          onUpdateStatement(stmt.id, { periodLabel: e.target.value })
                        }
                        placeholder="e.g. Oct 2025 – Oct 2026"
                        className="h-9 text-body-2-regular"
                      />
                    </div>

                    {isPdf && (
                      <div className="flex flex-col gap-1">
                        <label className="text-caption-2-medium text-text-tertiary inline-flex items-center gap-1">
                          <RiLockPasswordLine className="size-3.5" aria-hidden />
                          <span>PDF Password (if protected · not saved to DB)</span>
                        </label>
                        <div className="relative flex items-center">
                          <FormInput
                            type={isPwdVisible ? "text" : "password"}
                            value={stmt.pdfPassword || ""}
                            onChange={(e) =>
                              onUpdateStatement(stmt.id, {
                                pdfPassword: e.target.value,
                                isPasswordProtected: e.target.value.length > 0,
                              })
                            }
                            placeholder="Optional e-statement password"
                            dir="ltr"
                            mono
                            className="h-9 pe-9 text-body-2-regular"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedPasswords((prev) => ({
                                ...prev,
                                [stmt.id]: !prev[stmt.id],
                              }))
                            }
                            aria-label={isPwdVisible ? "Hide password" : "Show password"}
                            className="absolute end-2.5 inline-flex size-6 items-center justify-center rounded-md text-foreground-icon-tertiary hover:text-foreground-icon-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                          >
                            {isPwdVisible ? (
                              <RiEyeOffLine className="size-4" aria-hidden />
                            ) : (
                              <RiEyeLine className="size-4" aria-hidden />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional 12-Month GST Returns (GSTR-3B) Upload Strip */}
      {!notGstRegistered && (
        <div
          className={cx(
            "rounded-2xl border border-separator-border bg-background-secondary-default p-3.5 space-y-2.5",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-body-2-medium text-text-primary">
                  12-Month GST Returns (GSTR-3B)
                </span>
                <Chip variant="caption" color="soft">Optional</Chip>
              </div>
              <p className="text-caption-2-regular text-text-tertiary">
                Attach GSTR-3B summary (PDF / Excel / JSON) if running the GST Business Loan program.
              </p>
            </div>

            <div>
              <input
                ref={gstInputRef}
                type="file"
                accept=".pdf,.xlsx,.xls,.csv,.json"
                multiple
                className="hidden"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  for (const f of files) {
                    await onUploadGstReturn(f);
                  }
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="secondary"
                size="small"
                leadingIcon={RiUploadCloud2Line}
                onClick={() => gstInputRef.current?.click()}
              >
                {gstReturns.length > 0 ? "Add GST Return" : "Upload GSTR-3B"}
              </Button>
            </div>
          </div>

          {gstReturns.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t border-separator-border pt-2.5">
              {gstReturns.map((g) => (
                <div
                  key={g.id}
                  className="inline-flex max-w-full items-center gap-2 rounded-xl border border-separator-border bg-background-primary-default px-3 py-1.5"
                >
                  <StatementFileIcon fileName={g.fileName} />
                  <span className="max-w-[200px] truncate text-caption-1-medium text-text-primary">
                    {g.fileName}
                  </span>
                  {g.isUploading ? (
                    <SpinnerGlyph size="sm" />
                  ) : g.fileUrl ? (
                    <a
                      href={g.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-caption-2-semibold text-accent-600 hover:underline"
                    >
                      View
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onRemoveGstReturn(g.id)}
                    aria-label={`Remove ${g.fileName}`}
                    className="inline-flex size-5 items-center justify-center rounded-md text-foreground-icon-tertiary hover:text-text-error-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    <RiDeleteBin6Line className="size-3.5" aria-hidden />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
