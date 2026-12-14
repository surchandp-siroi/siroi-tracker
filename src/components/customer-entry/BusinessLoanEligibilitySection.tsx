import { useMemo } from "react";
import { NumericFormat } from "react-number-format";
import {
  RiAddLine,
  RiAlertLine,
  RiBankLine,
  RiCheckLine,
  RiDeleteBin6Line,
  RiErrorWarningLine,
  RiExchangeFundsLine,
  RiFileChartLine,
  RiPercentLine,
  RiShieldCheckLine,
  RiSparkling2Line,
  RiTimeLine,
  RiWallet3Line,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Slider } from "@/components/base/slider/slider";
import {
  BoardSelect,
  Field,
  FormInput,
  type BoardSelectOption,
} from "@/components/customer-entry/CustomerEntryPrimitives";
import {
  BUSINESS_OBLIGATION_TYPES,
  computeBusinessLoanEligibility,
  type AbbBasisMode,
  type BusinessEligibilityProgram,
  type BusinessLoanAccountSource,
  type BusinessLoanEligibilityState,
  type BusinessObligationItem,
} from "@/utils/businessLoanEligibility";
import { cx } from "@/utils/cx";

const formatInr = (val: number) => `₹${Math.round(val || 0).toLocaleString("en-IN")}`;

const OBLIGATION_TYPE_OPTIONS: BoardSelectOption[] = BUSINESS_OBLIGATION_TYPES.map((t) => ({
  value: t,
  label: t,
}));

export interface BusinessLoanEligibilitySectionProps {
  state: BusinessLoanEligibilityState;
  onChange: (patch: Partial<BusinessLoanEligibilityState>) => void;
  businessSector?: string;
}

export function BusinessLoanEligibilitySection({
  state,
  onChange,
  businessSector,
}: BusinessLoanEligibilitySectionProps) {
  const results = useMemo(() => computeBusinessLoanEligibility(state), [state]);

  const handleAddObligation = () => {
    const next: BusinessObligationItem = {
      id: `bl_ob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      loanType: "Home Loan",
      lenderName: "",
      emiAmount: "",
      outstandingPrincipal: "",
      accountSource: "savings",
    };
    onChange({ obligations: [...state.obligations, next] });
  };

  const handleUpdateObligation = (id: string, patch: Partial<BusinessObligationItem>) => {
    onChange({
      obligations: state.obligations.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    });
  };

  const handleRemoveObligation = (id: string) => {
    onChange({ obligations: state.obligations.filter((o) => o.id !== id) });
  };

  const cibilChipColor =
    results.cibilTier === "Prime"
      ? "lime"
      : results.cibilTier === "Standard"
        ? "cyan"
        : results.cibilTier === "Cautious"
          ? "yellow"
          : "rose";

  const btoBarPercent = Math.min(100, Math.max(0, (results.heroBtoRatioPct / 50) * 100));

  return (
    <div className="space-y-5">
      {/* Program Switcher Header: Current Account | Cash Credit (CC/OD) | GST Program */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-separator-border bg-background-secondary-default p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-accent-600/10 text-accent-600">
            <RiFileChartLine className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-body-2-semibold text-text-primary">Business Loan Program</p>
            <p className="text-caption-2-regular text-text-tertiary">
              {state.analyzedFileName
                ? `Auto-filled from ${state.analyzedFileName}`
                : "Switch between Current A/c (ABB), Cash Credit (CC/OD), or GST underwriting"}
            </p>
          </div>
        </div>

        <SegmentedControl
          aria-label="Business loan eligibility program"
          selectedKeys={new Set([state.program])}
          onSelectionChange={(keys) => {
            const val = Array.from(keys)[0] as BusinessEligibilityProgram | undefined;
            if (val) onChange({ program: val });
          }}
        >
          <SegmentedControlItem id="current">Current A/c</SegmentedControlItem>
          <SegmentedControlItem id="cc_od">CC / OD</SegmentedControlItem>
          <SegmentedControlItem id="gst">GST Program</SegmentedControlItem>
        </SegmentedControl>
      </div>

      {/* Main 12-Column Grid matching Salaried Eligibility Aesthetic */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT (7 cols): Statement Metrics, Interactive BoardUI Sliders & Conduct */}
        <div className="lg:col-span-7 space-y-4">
          {/* CURRENT ACCOUNT METRICS CARD */}
          {state.program === "current" && (
            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-body-semibold text-text-primary">
                    Positive Average Bank Balance (Col AI &gt; 0)
                  </h3>
                  <p className="text-caption-2-regular text-text-tertiary">
                    {results.effectivePositiveMonths > 0
                      ? `Averaged across ${results.effectivePositiveMonths} of ${state.totalStatementMonths} positive-balance months (negative months excluded)`
                      : "Enter or analyze 1-year Current Account statement (positive monthly averages only)"}
                  </p>
                </div>

                <SegmentedControl
                  aria-label="ABB calculation basis"
                  selectedKeys={new Set([state.abbBasis])}
                  onSelectionChange={(keys) => {
                    const val = Array.from(keys)[0] as AbbBasisMode | undefined;
                    if (val) onChange({ abbBasis: val });
                  }}
                >
                  <SegmentedControlItem id="excl_loans">ABB Excl. Loans</SegmentedControlItem>
                  <SegmentedControlItem id="gross">Gross ABB</SegmentedControlItem>
                </SegmentedControl>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field
                  label={
                    state.abbBasis === "excl_loans"
                      ? "Positive ABB (Excl. Loans)"
                      : "Positive Gross ABB"
                  }
                  required
                >
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={
                      state.abbBasis === "excl_loans"
                        ? state.positiveAbbExclLoans || ""
                        : state.positiveAbbGross || ""
                    }
                    onValueChange={(v) => {
                      const num = Number(v.value) || 0;
                      onChange(
                        state.abbBasis === "excl_loans"
                          ? { positiveAbbExclLoans: num }
                          : { positiveAbbGross: num },
                      );
                    }}
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="4,95,000"
                    className="h-11 text-headline-semibold"
                  />
                </Field>

                <Field
                  label="Annualised Col G (Net Non-Cash BTO)"
                  trailing={
                    state.annualisedColG > 0 ? (
                      <span className="text-caption-2-medium text-text-tertiary">
                        10%–40% cap
                      </span>
                    ) : null
                  }
                >
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.annualisedColG || ""}
                    onValueChange={(v) => onChange({ annualisedColG: Number(v.value) || 0 })}
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="2,50,00,000"
                    className="h-11 text-headline-semibold"
                  />
                </Field>
              </div>

              {/* Quick Statement Telemetry Strip (Cr/Dr Count, Total Cr, Util %) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <Field label="Credit Txns">
                  <FormInput
                    type="number"
                    min={0}
                    value={state.creditTxnCount || ""}
                    onChange={(e) => onChange({ creditTxnCount: Number(e.target.value) || 0 })}
                    placeholder="0"
                    dir="ltr"
                    mono
                    className="h-9 text-body-2-medium"
                  />
                </Field>
                <Field label="Debit Txns">
                  <FormInput
                    type="number"
                    min={0}
                    value={state.debitTxnCount || ""}
                    onChange={(e) => onChange({ debitTxnCount: Number(e.target.value) || 0 })}
                    placeholder="0"
                    dir="ltr"
                    mono
                    className="h-9 text-body-2-medium"
                  />
                </Field>
                <Field label="Total Credit (Col E)">
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.totalCreditAmount || ""}
                    onValueChange={(v) => onChange({ totalCreditAmount: Number(v.value) || 0 })}
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="0"
                    className="h-9 text-body-2-medium"
                  />
                </Field>
                <Field label="Credit Util (%)">
                  <FormInput
                    type="number"
                    step="0.1"
                    min={0}
                    max={150}
                    value={state.creditUtilizationPct || ""}
                    onChange={(e) =>
                      onChange({ creditUtilizationPct: Number(e.target.value) || 0 })
                    }
                    placeholder="0"
                    suffix="%"
                    dir="ltr"
                    mono
                    className="h-9 text-body-2-medium"
                  />
                </Field>
              </div>
            </div>
          )}

          {/* CASH CREDIT (CC / OD) METRICS CARD */}
          {state.program === "cc_od" && (
            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-body-semibold text-text-primary">
                    Cash Credit / Overdraft Parameters
                  </h3>
                  <p className="text-caption-2-regular text-text-tertiary">
                    Evaluates Credit Utilization %, Drawing Power, Monthly Interest &amp; Col G Turnover
                  </p>
                </div>
                <Chip
                  variant="caption"
                  color={
                    results.ccUtilizationStatus === "healthy"
                      ? "lime"
                      : results.ccUtilizationStatus === "tight"
                        ? "yellow"
                        : "rose"
                  }
                >
                  {results.ccUtilizationStatus === "healthy"
                    ? "Healthy Utilization"
                    : results.ccUtilizationStatus === "tight"
                      ? "Tight (15% Haircut)"
                      : "Over-Utilized (40% Haircut)"}
                </Chip>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field label="Sanctioned Limit (₹)">
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.ccSanctionedLimit || ""}
                    onValueChange={(v) => onChange({ ccSanctionedLimit: Number(v.value) || 0 })}
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="50,00,000"
                  />
                </Field>
                <Field label="Drawing Power (DP) (₹)">
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.ccDrawingPower || ""}
                    onValueChange={(v) => onChange({ ccDrawingPower: Number(v.value) || 0 })}
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="45,00,000"
                  />
                </Field>
                <Field label="Avg Monthly CC Interest (₹)">
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.avgMonthlyCcInterest || ""}
                    onValueChange={(v) =>
                      onChange({ avgMonthlyCcInterest: Number(v.value) || 0 })
                    }
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="38,000"
                  />
                </Field>
                <Field label="Annualised Col G (Net Non-Cash BTO)">
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.annualisedColG || ""}
                    onValueChange={(v) => onChange({ annualisedColG: Number(v.value) || 0 })}
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="2,50,00,000"
                  />
                </Field>
              </div>

              {/* Credit Utilization % Interactive Slider */}
              <div className="rounded-xl border border-separator-border bg-background-primary-default p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-body-2-medium text-text-secondary">
                    Average Credit Utilization (Col S)
                  </span>
                  <span className="font-mono text-body-semibold tabular-nums text-text-primary">
                    {state.creditUtilizationPct.toFixed(0)}%
                  </span>
                </div>
                <Slider
                  aria-label="Credit Utilization Percentage"
                  thumbLabel="Credit Utilization"
                  minValue={0}
                  maxValue={110}
                  step={1}
                  value={state.creditUtilizationPct}
                  onChange={(val) => onChange({ creditUtilizationPct: Number(val) })}
                  formatValue={(v) => `${v}%`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-caption-2-medium text-text-tertiary">
                  <span>Unutilized Cushion: {formatInr(results.ccUnutilizedCushion)}</span>
                  <span>
                    Limit Rotation:{" "}
                    <strong className="text-text-primary tabular-nums">
                      {results.ccLimitRotationRatio.toFixed(1)}x
                    </strong>{" "}
                    (healthy ≥ 3x)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* GST PROGRAM METRICS CARD */}
          {state.program === "gst" && (
            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-body-semibold text-text-primary">
                    12-Month GST Turnover &amp; Banking Cross-Check
                  </h3>
                  <p className="text-caption-2-regular text-text-tertiary">
                    Compares GSTR-3B Taxable Sales against Banking Col G (requires ≥ 60% banking reflection)
                  </p>
                </div>
                {state.annualGstTurnover > 0 && state.annualisedColG > 0 && (
                  <Chip
                    variant="caption"
                    color={results.gstBankingMismatchWarning ? "rose" : "lime"}
                  >
                    Banking / GST: {results.gstBankingCrossCheckPct.toFixed(0)}%
                  </Chip>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field label="12-Month GSTR-3B Turnover (₹)" required>
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.annualGstTurnover || ""}
                    onValueChange={(v) => onChange({ annualGstTurnover: Number(v.value) || 0 })}
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="3,00,00,000"
                    className="h-11 text-headline-semibold"
                  />
                </Field>

                <Field label="Annualised Banking Col G (₹)">
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.annualisedColG || ""}
                    onValueChange={(v) => onChange({ annualisedColG: Number(v.value) || 0 })}
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="2,50,00,000"
                    className="h-11 text-headline-semibold"
                  />
                </Field>

                <Field label="Existing Unsecured BL Outstanding (₹)">
                  <NumericFormat
                    customInput={FormInput}
                    prefix="₹"
                    mono
                    value={state.existingUnsecuredBlOutstanding || ""}
                    onValueChange={(v) =>
                      onChange({ existingUnsecuredBlOutstanding: Number(v.value) || 0 })
                    }
                    thousandSeparator=","
                    thousandsGroupStyle="lakh"
                    placeholder="0"
                  />
                </Field>

                <Field label="GST Surrogate Multiplier (%)">
                  <FormInput
                    type="number"
                    min={10}
                    max={25}
                    value={state.gstSurrogatePct}
                    onChange={(e) =>
                      onChange({
                        gstSurrogatePct: Math.max(5, Math.min(30, Number(e.target.value) || 15)),
                      })
                    }
                    suffix="%"
                    dir="ltr"
                    mono
                  />
                </Field>
              </div>

              {results.gstBankingMismatchWarning && (
                <div className="flex items-start gap-2 rounded-xl border border-border-error-default/40 bg-status-rose-background/40 px-3.5 py-2.5 text-status-rose-text">
                  <RiAlertLine className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="text-caption-1-medium">
                    Banking Col G is only {results.gstBankingCrossCheckPct.toFixed(0)}% of GST
                    sales (&lt;60%). Effective turnover conservatively capped at{" "}
                    <strong className="font-mono">{formatInr(results.gstEffectiveTurnover)}</strong>.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* INTERACTIVE GAMIFIED BOARDUI SLIDERS: INTEREST RATE & TENURE */}
          <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RiSparkling2Line className="size-4 text-accent-600" aria-hidden />
                <h3 className="text-body-semibold text-text-primary">
                  Interactive Loan Terms Simulator
                </h3>
              </div>
              <Chip variant="caption" color="soft">
                Live recalculation
              </Chip>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Tenure Slider + Open Input */}
              <div className="rounded-xl border border-separator-border bg-background-primary-default p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-body-2-medium text-text-secondary inline-flex items-center gap-1.5">
                    <RiTimeLine className="size-4 text-accent-600" aria-hidden />
                    <span>Tenure</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <FormInput
                      type="number"
                      min={6}
                      max={120}
                      value={state.tenureMonths}
                      onChange={(e) =>
                        onChange({
                          tenureMonths: Math.max(6, Math.min(120, Number(e.target.value) || 48)),
                        })
                      }
                      suffix="mo"
                      dir="ltr"
                      mono
                      className="h-8 w-24 text-body-2-semibold"
                    />
                  </div>
                </div>

                <Slider
                  aria-label="Loan Tenure in Months"
                  thumbLabel="Tenure"
                  minValue={12}
                  maxValue={84}
                  step={6}
                  value={Math.min(84, Math.max(12, state.tenureMonths))}
                  onChange={(val) => onChange({ tenureMonths: Number(val) })}
                  formatValue={(v) =>
                    v % 12 === 0 ? `${v / 12} yr${v === 12 ? "" : "s"}` : `${v} mo`
                  }
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  {[36, 48, 60, 72].map((mo) => {
                    const active = state.tenureMonths === mo;
                    return (
                      <button
                        key={mo}
                        type="button"
                        onClick={() => onChange({ tenureMonths: mo })}
                        className={cx(
                          "rounded-lg border px-2 py-0.5 text-caption-2-semibold font-mono tabular-nums transition-colors cursor-pointer",
                          "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                          active
                            ? "border-accent-600 bg-accent-600 text-text-white"
                            : "border-border-button-default bg-background-secondary-default text-text-secondary hover:border-border-button-hover hover:text-text-primary",
                        )}
                      >
                        {mo / 12} yrs ({mo}m)
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interest Rate (ROI %) Slider + Open Input */}
              <div className="rounded-xl border border-separator-border bg-background-primary-default p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-body-2-medium text-text-secondary inline-flex items-center gap-1.5">
                    <RiPercentLine className="size-4 text-accent-600" aria-hidden />
                    <span>Interest Rate (p.a.)</span>
                  </span>
                  <FormInput
                    type="number"
                    step="0.25"
                    min={8}
                    max={30}
                    value={state.annualRoiPct}
                    onChange={(e) =>
                      onChange({
                        annualRoiPct: Math.max(8, Math.min(30, Number(e.target.value) || 16)),
                      })
                    }
                    suffix="%"
                    dir="ltr"
                    mono
                    className="h-8 w-24 text-body-2-semibold"
                  />
                </div>

                <Slider
                  aria-label="Annual Interest Rate Percentage"
                  thumbLabel="Interest Rate"
                  minValue={10}
                  maxValue={24}
                  step={0.25}
                  value={Math.min(24, Math.max(10, state.annualRoiPct))}
                  onChange={(val) => onChange({ annualRoiPct: Number(val) })}
                  formatValue={(v) => `${Number(v).toFixed(2)}%`}
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  {[12, 14, 16, 18].map((roi) => {
                    const active = Math.abs(state.annualRoiPct - roi) < 0.01;
                    return (
                      <button
                        key={roi}
                        type="button"
                        onClick={() => onChange({ annualRoiPct: roi })}
                        className={cx(
                          "rounded-lg border px-2 py-0.5 text-caption-2-semibold font-mono tabular-nums transition-colors cursor-pointer",
                          "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                          active
                            ? "border-accent-600 bg-accent-600 text-text-white"
                            : "border-border-button-default bg-background-secondary-default text-text-secondary hover:border-border-button-hover hover:text-text-primary",
                        )}
                      >
                        {roi}%
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sector Margin & FOIR Sliders (for CC/OD & GST modes) */}
            {(state.program === "cc_od" || state.program === "gst") && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-separator-border pt-3.5">
                <div className="rounded-xl border border-separator-border bg-background-primary-default p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-caption-1-medium text-text-secondary">
                      Assumed Margin {businessSector ? `(${businessSector})` : ""}
                    </span>
                    <span className="font-mono text-body-2-semibold tabular-nums text-text-primary">
                      {state.sectorMarginPct}%
                    </span>
                  </div>
                  <Slider
                    aria-label="Sector Margin Percentage"
                    thumbLabel="Sector Margin"
                    minValue={5}
                    maxValue={35}
                    step={1}
                    value={state.sectorMarginPct}
                    onChange={(val) => onChange({ sectorMarginPct: Number(val) })}
                    formatValue={(v) => `${v}%`}
                  />
                  <div className="flex items-center gap-1.5">
                    {[
                      { label: "Trader 10%", v: 10 },
                      { label: "Mfg 20%", v: 20 },
                      { label: "Services 30%", v: 30 },
                    ].map((preset) => (
                      <button
                        key={preset.v}
                        type="button"
                        onClick={() => onChange({ sectorMarginPct: preset.v })}
                        className={cx(
                          "rounded-lg border px-2 py-0.5 text-caption-2-semibold transition-colors cursor-pointer",
                          state.sectorMarginPct === preset.v
                            ? "border-accent-600 bg-accent-600 text-text-white"
                            : "border-border-button-default bg-background-secondary-default text-text-secondary hover:border-border-button-hover",
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-separator-border bg-background-primary-default p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-caption-1-medium text-text-secondary">
                      Applied FOIR %
                    </span>
                    <span className="font-mono text-body-2-semibold tabular-nums text-text-primary">
                      {state.foirPct}%
                    </span>
                  </div>
                  <Slider
                    aria-label="FOIR Percentage"
                    thumbLabel="FOIR"
                    minValue={40}
                    maxValue={75}
                    step={1}
                    value={state.foirPct}
                    onChange={(val) => onChange({ foirPct: Number(val) })}
                    formatValue={(v) => `${v}%`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* CIBIL SCORE & BANKING CONDUCT CARD */}
          <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RiShieldCheckLine className="size-4 text-accent-600" aria-hidden />
                <h3 className="text-body-semibold text-text-primary">
                  CIBIL Score &amp; Banking Conduct
                </h3>
              </div>
              <Chip variant="caption" color={cibilChipColor}>
                {results.cibilTier} · Rec. {results.recommendedScenarioPct}% ABB
              </Chip>
            </div>

            <div className="rounded-xl border border-separator-border bg-background-primary-default p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-body-2-medium text-text-secondary">CIBIL / Bureau Score</span>
                <span className="font-mono text-headline-semibold tabular-nums text-text-primary">
                  {state.cibilScore}
                </span>
              </div>
              <Slider
                aria-label="CIBIL Score"
                thumbLabel="CIBIL Score"
                minValue={550}
                maxValue={900}
                step={5}
                value={state.cibilScore}
                onChange={(val) => onChange({ cibilScore: Number(val) })}
                formatValue={(v) => String(v)}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <Field label="Inward Bounce (3m)">
                <FormInput
                  type="number"
                  min={0}
                  value={state.inwardChequeBounces3m}
                  onChange={(e) =>
                    onChange({ inwardChequeBounces3m: Math.max(0, Number(e.target.value) || 0) })
                  }
                  dir="ltr"
                  mono
                  className="h-9"
                />
              </Field>
              <Field label="Inward Bounce (12m)">
                <FormInput
                  type="number"
                  min={0}
                  value={state.inwardChequeBounces12m}
                  onChange={(e) =>
                    onChange({ inwardChequeBounces12m: Math.max(0, Number(e.target.value) || 0) })
                  }
                  dir="ltr"
                  mono
                  className="h-9"
                />
              </Field>
              <Field label="EMI Bounces (12m)">
                <FormInput
                  type="number"
                  min={0}
                  value={state.emiBounces12m}
                  onChange={(e) =>
                    onChange({ emiBounces12m: Math.max(0, Number(e.target.value) || 0) })
                  }
                  dir="ltr"
                  mono
                  className="h-9"
                />
              </Field>
            </div>
          </div>
        </div>

        {/* RIGHT (5 cols): Brand Petrol Teal Hero Sanction Card + 4 Scenario Cards + BTO Gauge */}
        <div className="lg:col-span-5 space-y-4">
          {/* Hero Sanction Card */}
          <div className="rounded-2xl border border-accent-600/30 bg-accent-700 p-5 text-text-white space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-caption-1-semibold uppercase tracking-wider opacity-85">
                Projected Eligibility
              </span>
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-caption-2-semibold">
                {results.heroSubtitle}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="font-mono text-display-4-bold tabular-nums tracking-tight">
                {formatInr(results.heroEligibleLoan)}
              </div>
              <div className="flex items-center justify-between text-body-2-regular opacity-90">
                <span>Est. Monthly EMI</span>
                <span className="font-mono text-body-semibold tabular-nums">
                  {formatInr(results.heroEstimatedEmi)} / mo
                </span>
              </div>
              <div className="flex items-center justify-between text-caption-1-regular opacity-80">
                <span>Terms</span>
                <span className="font-mono tabular-nums">
                  {state.annualRoiPct.toFixed(2)}% p.a. · {state.tenureMonths} mos
                </span>
              </div>
            </div>

            <div className="border-t border-white/15 pt-3 space-y-1">
              <div className="flex items-center justify-between text-body-2-medium">
                <span className="opacity-85">Net Cash-in-Hand</span>
                <span className="font-mono text-body-semibold tabular-nums">
                  {formatInr(results.heroNetCashInHand)}
                </span>
              </div>
              {results.totalBtPayoff > 0 && (
                <p className="font-mono text-caption-2-regular opacity-75 tabular-nums">
                  {formatInr(results.heroEligibleLoan)} − {formatInr(results.totalBtPayoff)} BT
                </p>
              )}
            </div>
          </div>

          {/* Conduct Risk Alerts */}
          {results.conductAlerts.length > 0 && (
            <div className="space-y-2">
              {results.conductAlerts.map((alert, idx) => (
                <div
                  key={idx}
                  className={cx(
                    "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5",
                    alert.severity === "danger"
                      ? "border-border-error-default/50 bg-status-rose-background/40 text-status-rose-text"
                      : "border-separator-border bg-status-yellow-background text-status-yellow-text",
                  )}
                >
                  {alert.severity === "danger" ? (
                    <RiAlertLine className="mt-0.5 size-4 shrink-0" aria-hidden />
                  ) : (
                    <RiErrorWarningLine className="mt-0.5 size-4 shrink-0" aria-hidden />
                  )}
                  <span className="text-caption-1-medium">{alert.message}</span>
                </div>
              ))}
            </div>
          )}

          {/* 4 INTERACTIVE ABB SCENARIO CARDS (Current Account Mode) */}
          {state.program === "current" && (
            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-body-semibold text-text-primary">
                  ABB EMI Scenarios
                </h3>
                <span className="text-caption-2-medium text-text-tertiary">
                  Click any tier to simulate
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {results.scenarios.map((sc) => {
                  const isSelected = sc.pct === state.selectedScenarioPct;
                  const isRecommended = sc.pct === results.recommendedScenarioPct;

                  return (
                    <button
                      key={sc.pct}
                      type="button"
                      onClick={() => onChange({ selectedScenarioPct: sc.pct })}
                      className={cx(
                        "flex flex-col gap-1.5 rounded-xl border p-3 text-start transition-[border-color,background-color,box-shadow] duration-150 cursor-pointer",
                        "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                        isSelected
                          ? "border-accent-600 bg-background-primary-default shadow-xs ring-1 ring-accent-600/20"
                          : "border-separator-border bg-background-primary-default/70 hover:border-border-button-hover hover:bg-background-primary-default",
                      )}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-body-2-semibold text-text-primary">
                          {sc.pct}% ABB
                        </span>
                        {isRecommended ? (
                          <Chip variant="caption" color="lime">
                            Rec.
                          </Chip>
                        ) : (
                          <span className="text-caption-2-medium text-text-tertiary">
                            {sc.label}
                          </span>
                        )}
                      </div>

                      <div className="font-mono text-headline-semibold tabular-nums text-text-primary">
                        {formatInr(sc.eligibleLoan)}
                      </div>

                      <div className="flex items-center justify-between text-caption-2-regular text-text-tertiary">
                        <span className="font-mono tabular-nums">
                          {formatInr(sc.netAvailableEmi)}/mo
                        </span>
                        {sc.btoStatus !== "none" && (
                          <span
                            className={cx(
                              "font-mono font-semibold tabular-nums",
                              sc.btoStatus === "above_cap"
                                ? "text-status-rose-text"
                                : sc.btoStatus === "stretch"
                                  ? "text-status-yellow-text"
                                  : "text-status-lime-text",
                            )}
                          >
                            {sc.btoRatioPct.toFixed(1)}% BTO
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* GST SIDE-BY-SIDE EVALUATION CARD */}
          {state.program === "gst" && (
            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-body-semibold text-text-primary">GST Dual Evaluation</h3>
                <span className="text-caption-2-medium text-text-tertiary">Lower governs</span>
              </div>

              <div className="rounded-xl border border-separator-border bg-background-primary-default p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-body-2-medium text-text-secondary">
                    Surrogate ({state.gstSurrogatePct}% GST − Unsecured BL)
                  </span>
                  {results.gstGoverningLoan === results.gstSurrogateNetLoan &&
                    results.gstSurrogateNetLoan > 0 && (
                      <Chip variant="caption" color="cyan">Governing</Chip>
                    )}
                </div>
                <div className="font-mono text-headline-semibold tabular-nums text-text-primary">
                  {formatInr(results.gstSurrogateNetLoan)}
                </div>
              </div>

              <div className="rounded-xl border border-separator-border bg-background-primary-default p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-body-2-medium text-text-secondary">
                    Margin ({state.sectorMarginPct}%) + FOIR ({state.foirPct}%)
                  </span>
                  {results.gstGoverningLoan === results.gstFoirLoan &&
                    results.gstFoirLoan > 0 && (
                      <Chip variant="caption" color="cyan">Governing</Chip>
                    )}
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-headline-semibold tabular-nums text-text-primary">
                    {formatInr(results.gstFoirLoan)}
                  </span>
                  <span className="font-mono text-caption-1-regular tabular-nums text-text-tertiary">
                    {formatInr(results.gstFoirNetEmi)}/mo
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* BTO 10% TO 40% COMFORT GAUGE (Col G Guardrail) */}
          <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-body-2-semibold text-text-primary">
                Col G Turnover Guardrail (10%–40%)
              </span>
              <Chip
                variant="caption"
                color={
                  state.annualisedColG <= 0
                    ? "soft"
                    : results.heroBtoRatioPct > 40
                      ? "rose"
                      : results.heroBtoRatioPct >= 30
                        ? "yellow"
                        : "lime"
                }
              >
                {state.annualisedColG > 0
                  ? `${results.heroBtoRatioPct.toFixed(1)}% of Col G`
                  : "Enter Col G"}
              </Chip>
            </div>

            {/* Visual 0% -> 50% BTO bar with 10% and 40% zone markers */}
            <div className="space-y-1.5">
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-background-tertiary-default">
                {/* 10%–40% comfort zone highlight */}
                <div
                  aria-hidden
                  className="absolute inset-y-0 bg-status-lime-background/70"
                  style={{ insetInlineStart: "20%", width: "60%" }}
                />
                <div
                  className={cx(
                    "relative h-full rounded-full transition-[width] duration-300 ease-out",
                    results.heroBtoRatioPct > 40
                      ? "bg-status-rose-text"
                      : results.heroBtoRatioPct >= 30
                        ? "bg-status-yellow-text"
                        : "bg-accent-600",
                  )}
                  style={{ width: `${btoBarPercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-caption-2-medium tabular-nums text-text-tertiary">
                <span>10% Min: {formatInr(results.btoMin10)}</span>
                <span>40% Max: {formatInr(results.btoMax40)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* EXISTING CIBIL OBLIGATIONS WITH ACCOUNT SOURCE TAGGING (CURRENT vs SAVINGS vs BT) */}
      <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-status-yellow-background text-status-yellow-text">
              <RiWallet3Line className="size-4" aria-hidden />
            </span>
            <div>
              <h3 className="text-body-semibold text-text-primary">
                CIBIL Existing Loans &amp; Account Source
              </h3>
              <p className="text-caption-2-regular text-text-tertiary">
                Loans debited from <strong className="text-text-secondary">Current A/c</strong> are
                already absorbed in ABB; only{" "}
                <strong className="text-status-rose-text">Savings / Other A/c</strong> EMIs are
                deducted from Current A/c scenarios.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            size="small"
            leadingIcon={RiAddLine}
            onClick={handleAddObligation}
          >
            Add CIBIL Loan
          </Button>
        </div>

        {state.obligations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-separator-border bg-background-primary-default/60 px-4 py-6 text-center text-body-2-regular text-text-tertiary">
            No existing CIBIL loans added. Add Business Loans (Current A/c) and Home / 2-Wheeler /
            Personal Loans (Savings A/c) to simulate exact deductions.
          </div>
        ) : (
          <div className="space-y-2.5">
            {state.obligations.map((ob) => (
              <div
                key={ob.id}
                className="rounded-xl border border-separator-border bg-background-primary-default p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Field label="Loan Type">
                    <BoardSelect
                      ariaLabel="Loan Type"
                      value={ob.loanType}
                      onChange={(val) => handleUpdateObligation(ob.id, { loanType: val })}
                      options={OBLIGATION_TYPE_OPTIONS}
                      placeholder="Select loan type"
                    />
                  </Field>

                  <Field
                    label="Bank / Lender"
                    trailing={
                      ob.autoDetected ? (
                        <Chip variant="caption" color="blue">
                          From BSA
                        </Chip>
                      ) : null
                    }
                  >
                    <FormInput
                      type="text"
                      value={ob.lenderName}
                      onChange={(e) =>
                        handleUpdateObligation(ob.id, { lenderName: e.target.value })
                      }
                      placeholder="e.g. HDFC / Axis / Bajaj"
                    />
                  </Field>

                  <Field label="Monthly EMI (₹)">
                    <NumericFormat
                      customInput={FormInput}
                      prefix="₹"
                      mono
                      value={ob.emiAmount}
                      onValueChange={(v) =>
                        handleUpdateObligation(ob.id, { emiAmount: v.value || "" })
                      }
                      thousandSeparator=","
                      thousandsGroupStyle="lakh"
                      placeholder="25,000"
                    />
                  </Field>

                  <Field label="Outstanding (for BT)">
                    <NumericFormat
                      customInput={FormInput}
                      prefix="₹"
                      mono
                      value={ob.outstandingPrincipal}
                      onValueChange={(v) =>
                        handleUpdateObligation(ob.id, { outstandingPrincipal: v.value || "" })
                      }
                      thousandSeparator=","
                      thousandsGroupStyle="lakh"
                      placeholder="0"
                    />
                  </Field>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-caption-2-medium text-text-tertiary">Debited from:</span>
                    <SegmentedControl
                      aria-label="EMI debited account source"
                      selectedKeys={new Set([ob.accountSource])}
                      onSelectionChange={(keys) => {
                        const val = Array.from(keys)[0] as BusinessLoanAccountSource | undefined;
                        if (val) handleUpdateObligation(ob.id, { accountSource: val });
                      }}
                    >
                      <SegmentedControlItem id="current">Current A/c</SegmentedControlItem>
                      <SegmentedControlItem id="savings">Savings A/c</SegmentedControlItem>
                      <SegmentedControlItem id="bt">Closing / BT</SegmentedControlItem>
                    </SegmentedControl>

                    {ob.accountSource === "current" && (
                      <Chip variant="caption" color="soft" className="gap-1">
                        <RiBankLine className="size-3 shrink-0" aria-hidden />
                        <span>Already in CA ABB</span>
                      </Chip>
                    )}
                    {ob.accountSource === "savings" && (
                      <Chip variant="caption" color="rose" className="gap-1">
                        <RiErrorWarningLine className="size-3 shrink-0" aria-hidden />
                        <span>Deducted from scenarios</span>
                      </Chip>
                    )}
                    {ob.accountSource === "bt" && (
                      <Chip variant="caption" color="lime" className="gap-1">
                        <RiExchangeFundsLine className="size-3 shrink-0" aria-hidden />
                        <span>Closed via BT</span>
                      </Chip>
                    )}
                  </div>

                  <IconButton
                    type="button"
                    size="small"
                    icon={RiDeleteBin6Line}
                    aria-label="Remove obligation"
                    onClick={() => handleRemoveObligation(ob.id)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Formula Breakdown Strip (4 Tiles) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
          <span className="text-caption-2-medium text-text-tertiary block">
            {state.program === "current"
              ? `Gross Capacity (${results.activeScenario.pct}% ABB)`
              : state.program === "cc_od"
                ? "Unutilized DP Cushion"
                : "Effective GST Turnover"}
          </span>
          <span className="mt-0.5 block font-mono text-body-semibold text-text-primary tabular-nums">
            {state.program === "current"
              ? formatInr(results.activeScenario.grossEmiCapacity)
              : state.program === "cc_od"
                ? formatInr(results.ccUnutilizedCushion)
                : formatInr(results.gstEffectiveTurnover)}
          </span>
        </div>

        <div className="rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
          <span className="text-caption-2-medium text-text-tertiary block">
            Current A/c EMIs (In ABB)
          </span>
          <span className="mt-0.5 block font-mono text-body-semibold text-text-secondary tabular-nums">
            {formatInr(results.currentAccountEmis)} / mo
          </span>
        </div>

        <div className="rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
          <span className="text-caption-2-medium text-text-tertiary block">
            Less Savings / Other EMIs
          </span>
          <span className="mt-0.5 block font-mono text-body-semibold text-text-error-primary tabular-nums">
            −{formatInr(results.externalSavingsEmis)} / mo
          </span>
        </div>

        <div className="rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
          <span className="text-caption-2-medium text-text-tertiary block">
            Net Available EMI
          </span>
          <span className="mt-0.5 block font-mono text-body-semibold text-accent-600 tabular-nums">
            {formatInr(results.heroEstimatedEmi)} / mo
          </span>
        </div>
      </div>

      {state.analyzedAt && (
        <div className="flex items-center gap-2 text-caption-2-regular text-text-tertiary">
          <RiCheckLine className="size-3.5 text-status-lime-text shrink-0" aria-hidden />
          <span>
            Last analyzed: {new Date(state.analyzedAt).toLocaleString("en-IN")}
            {state.detectedBankName ? ` · ${state.detectedBankName}` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
