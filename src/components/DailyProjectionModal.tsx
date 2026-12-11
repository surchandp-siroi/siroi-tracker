"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  RiArrowLeftLine,
  RiArrowRightLine,
  RiBankLine,
  RiBriefcase4Line,
  RiCalendarCheckLine,
  RiCheckLine,
  RiCheckboxCircleFill,
  RiDeleteBack2Line,
  RiExchangeDollarLine,
  RiFileTextLine,
  RiLineChartLine,
  RiMoreLine,
  RiShieldCheckLine,
  RiSparklingLine,
  RiSunLine,
  RiUserReceivedLine,
  RiUserStarLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { InputBase, TextField } from "@/components/base/input/input";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { SpinnerGlyph } from "@/components/base/spinner/spinner";
import { cx } from "@/utils/cx";

export interface DailyProjectionModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  dateStr: string;
  branchName: string;
  projectionInputs: Record<string, number>;
  onChangeInput: (category: string, amount: number) => void;
  onResetAll: () => void;
  projectionReason: string;
  onChangeReason: (reason: string) => void;
  isProjectionLodged: boolean;
  lodgedProjectionAmount: number;
  isLodging: boolean;
  isBackdoor: boolean;
  onSubmit: () => void | Promise<void>;
}

interface CategoryVisual {
  icon: RemixiconComponentType;
  badgeClass: string;
  dotClass: string;
}

const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  Loan: {
    icon: RiBankLine,
    badgeClass: "bg-status-blue-background text-status-blue-text",
    dotClass: "bg-chart-1-active",
  },
  Insurance: {
    icon: RiShieldCheckLine,
    badgeClass: "bg-status-lime-background text-status-lime-text",
    dotClass: "bg-chart-2-active",
  },
  Forex: {
    icon: RiExchangeDollarLine,
    badgeClass: "bg-calendar-event-pink-background text-calendar-event-pink-title",
    dotClass: "bg-chart-3-active",
  },
  Consultancy: {
    icon: RiFileTextLine,
    badgeClass: "bg-status-cyan-background text-status-cyan-text",
    dotClass: "bg-chart-4-active",
  },
  Investments: {
    icon: RiLineChartLine,
    badgeClass: "bg-status-yellow-background text-status-yellow-text",
    dotClass: "bg-chart-8-active",
  },
};

function getCategoryVisual(key: string): CategoryVisual {
  if (CATEGORY_VISUALS[key]) return CATEGORY_VISUALS[key];
  const lower = key.toLowerCase();
  if (lower.includes("loan") || lower.includes("msme")) return CATEGORY_VISUALS.Loan;
  if (lower.includes("insurance") || lower.includes("protector")) return CATEGORY_VISUALS.Insurance;
  if (lower.includes("forex") || lower.includes("remittance")) return CATEGORY_VISUALS.Forex;
  if (lower.includes("gst") || lower.includes("itr") || lower.includes("consult")) return CATEGORY_VISUALS.Consultancy;
  if (lower.includes("mutual") || lower.includes("sip") || lower.includes("invest")) return CATEGORY_VISUALS.Investments;
  return {
    icon: RiBriefcase4Line,
    badgeClass: "bg-status-blue-background text-status-blue-text",
    dotClass: "bg-chart-1-active",
  };
}

interface ReasonOption {
  id: string;
  label: string;
  subtitle: string;
  icon: RemixiconComponentType;
  badgeClass: string;
}

const REASON_OPTIONS: ReasonOption[] = [
  {
    id: "Business as Usual",
    label: "Business as Usual",
    subtitle: "Regular branch operations",
    icon: RiCalendarCheckLine,
    badgeClass: "bg-status-blue-background text-status-blue-text",
  },
  {
    id: "High Walk-ins Expected",
    label: "High Walk-ins Expected",
    subtitle: "Above-average customer inflow",
    icon: RiUserStarLine,
    badgeClass: "bg-status-lime-background text-status-lime-text",
  },
  {
    id: "Special Drive",
    label: "Special Drive",
    subtitle: "Campaign or focused disbursement push",
    icon: RiSparklingLine,
    badgeClass: "bg-calendar-event-pink-background text-calendar-event-pink-title",
  },
  {
    id: "Low Walk-ins Expected",
    label: "Low Walk-ins Expected",
    subtitle: "Slower footfall anticipated",
    icon: RiUserReceivedLine,
    badgeClass: "bg-status-orange-background text-status-orange-text",
  },
  {
    id: "Holiday",
    label: "Holiday",
    subtitle: "Local or bank holiday schedule",
    icon: RiSunLine,
    badgeClass: "bg-status-yellow-background text-status-yellow-text",
  },
  {
    id: "Other",
    label: "Other",
    subtitle: "Any other operational condition",
    icon: RiMoreLine,
    badgeClass: "bg-status-cyan-background text-status-cyan-text",
  },
];

function PendingIcon({ className }: { className?: string }) {
  return <SpinnerGlyph size="sm" className={cx(className, "text-current")} />;
}

export function DailyProjectionModal({
  isOpen,
  onOpenChange,
  projectionInputs,
  onChangeInput,
  onResetAll,
  projectionReason,
  onChangeReason,
  isProjectionLodged,
  isLodging,
  onSubmit,
}: DailyProjectionModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState<1 | 2>(1);
  const [direction, setDirection] = useState<1 | -1>(1);

  const goToStep = (next: 1 | 2) => {
    if (next === step) return;
    setDirection(next > step ? 1 : -1);
    setStep(next);
  };

  useEffect(() => {
    if (isOpen) {
      setDirection(1);
      setStep(1);
    }
  }, [isOpen]);

  const stepVariants = useMemo(
    () => ({
      enter: (dir: number) => ({
        opacity: 0,
        x: prefersReducedMotion ? 0 : dir * 32,
      }),
      center: {
        opacity: 1,
        x: 0,
      },
      exit: (dir: number) => ({
        opacity: 0,
        x: prefersReducedMotion ? 0 : dir * -32,
      }),
    }),
    [prefersReducedMotion],
  );

  const categories = useMemo(() => Object.keys(projectionInputs), [projectionInputs]);

  const totalAmount = useMemo(
    () => categories.reduce((sum, key) => sum + (Number(projectionInputs[key]) || 0), 0),
    [categories, projectionInputs],
  );

  const selectedReasonOption = useMemo(
    () => REASON_OPTIONS.find((opt) => opt.id === projectionReason) ?? REASON_OPTIONS[0],
    [projectionReason],
  );

  const handleFieldChange = (category: string, raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, "");
    onChangeInput(category, digitsOnly ? Number(digitsOnly) : 0);
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="xl"
      className="max-w-[760px]"
      isDismissable={!isLodging}
      isKeyboardDismissDisabled={isLodging}
    >
      {({ close }) => (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 1) {
              goToStep(2);
              return;
            }
            void onSubmit();
          }}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <ModalHeader
            title={isProjectionLodged ? "Update Daily Projection" : "Lodge Daily Projection"}
          >
            {/* Clean 2-Step Progress Switcher */}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled={isLodging}
                onClick={() => goToStep(1)}
                className={cx(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-caption-1-semibold transition-[background-color,border-color,color] duration-150 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                  step === 1
                    ? "border-accent-500 bg-status-blue-background text-status-blue-text"
                    : "border-border-button-default bg-background-secondary-default text-text-secondary hover:text-text-primary",
                )}
              >
                <span
                  className={cx(
                    "inline-flex size-4 items-center justify-center rounded-full text-caption-2-semibold",
                    step === 1
                      ? "bg-accent-600 text-text-white"
                      : "bg-status-lime-background text-status-lime-text",
                  )}
                >
                  {step === 2 ? <RiCheckLine className="size-3" aria-hidden /> : "1"}
                </span>
                <span>Day Type</span>
              </button>

              <span className="h-px w-6 bg-border-button-hover" aria-hidden />

              <button
                type="button"
                disabled={isLodging || !projectionReason}
                onClick={() => goToStep(2)}
                className={cx(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-caption-1-semibold transition-[background-color,border-color,color] duration-150 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-not-allowed disabled:opacity-50",
                  step === 2
                    ? "border-accent-500 bg-status-blue-background text-status-blue-text"
                    : "border-border-button-default bg-background-secondary-default text-text-secondary hover:text-text-primary",
                )}
              >
                <span
                  className={cx(
                    "inline-flex size-4 items-center justify-center rounded-full text-caption-2-semibold",
                    step === 2
                      ? "bg-accent-600 text-text-white"
                      : "bg-background-tertiary-default text-text-tertiary",
                  )}
                >
                  2
                </span>
                <span>Categories</span>
              </button>
            </div>
          </ModalHeader>

          <ModalBody className="overflow-hidden py-1">
            <div className="relative h-[440px] sm:h-[284px] overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                {step === 1 ? (
                  <motion.div
                    key="step-day-type"
                    custom={direction}
                    variants={stepVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 flex flex-col gap-3 overflow-y-auto px-0.5 py-0.5"
                  >
                    <p className="text-body-2-medium text-text-secondary">
                      What kind of day is expected?
                    </p>

                    <div
                      role="radiogroup"
                      aria-label="Expected day type"
                      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                    >
                      {REASON_OPTIONS.map((opt) => {
                        const OptIcon = opt.icon;
                        const isSelected = projectionReason === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            disabled={isLodging}
                            onClick={() => onChangeReason(opt.id)}
                            className={cx(
                              "relative flex items-center gap-3 rounded-2xl border p-3.5 text-start transition-[background-color,border-color,box-shadow] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-60",
                              isSelected
                                ? "border-accent-500 bg-status-blue-background/40 shadow-xs"
                                : "border-border-button-default bg-background-primary-default hover:border-border-button-hover hover:bg-background-primary-hover",
                            )}
                          >
                            <span
                              className={cx(
                                "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
                                opt.badgeClass,
                              )}
                            >
                              <OptIcon className="size-5" aria-hidden />
                            </span>

                            <div className="min-w-0 flex-1 pe-5">
                              <p className="truncate text-body-medium text-text-primary">
                                {opt.label}
                              </p>
                              <p className="truncate text-caption-1-regular text-text-tertiary">
                                {opt.subtitle}
                              </p>
                            </div>

                            {isSelected && (
                              <RiCheckboxCircleFill
                                className="absolute top-3 end-3 size-4.5 text-accent-600"
                                aria-hidden
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="step-categories"
                    custom={direction}
                    variants={stepVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 flex flex-col gap-3 overflow-y-auto px-0.5 py-0.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2">
                        <span className="text-body-2-medium text-text-secondary">
                          Category Projections
                        </span>
                        <button
                          type="button"
                          onClick={() => goToStep(1)}
                          className={cx(
                            "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-caption-1-semibold transition-opacity hover:opacity-80 cursor-pointer",
                            selectedReasonOption.badgeClass,
                          )}
                          title="Change day type"
                        >
                          <selectedReasonOption.icon className="size-3.5" aria-hidden />
                          <span>{selectedReasonOption.label}</span>
                        </button>
                      </div>
                      <span className="text-body-2-semibold tabular-nums text-text-primary">
                        Total: ₹{totalAmount.toLocaleString("en-IN")}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {categories.map((cat) => {
                        const amount = Number(projectionInputs[cat]) || 0;
                        const formattedValue = amount > 0 ? amount.toLocaleString("en-IN") : "";
                        const sharePct =
                          totalAmount > 0 && amount > 0
                            ? Math.round((amount / totalAmount) * 100)
                            : 0;
                        const visual = getCategoryVisual(cat);
                        const Icon = visual.icon;

                        return (
                          <div
                            key={cat}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-3 transition-[border-color,background-color] duration-150 ease-out focus-within:border-border-focus-ring"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <span
                                className={cx(
                                  "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
                                  visual.badgeClass,
                                )}
                              >
                                <Icon className="size-4.5" aria-hidden />
                              </span>

                              <div className="flex min-w-0 flex-col">
                                <span className="truncate text-body-medium text-text-primary">
                                  {cat}
                                </span>
                                <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                                  {sharePct > 0 ? `${sharePct}% share` : "₹0"}
                                </span>
                              </div>
                            </div>

                            <TextField
                              size="small"
                              value={formattedValue}
                              onChange={(val) => handleFieldChange(cat, val)}
                              isDisabled={isLodging}
                              aria-label={`${cat} projection amount in rupees`}
                              className="w-[126px] shrink-0"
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
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </ModalBody>

          <ModalFooter className="min-h-[40px] justify-between">
            {step === 1 ? (
              <span aria-hidden />
            ) : (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  leadingIcon={RiArrowLeftLine}
                  disabled={isLodging}
                  onClick={() => goToStep(1)}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  leadingIcon={RiDeleteBack2Line}
                  disabled={isLodging || totalAmount === 0}
                  onClick={onResetAll}
                >
                  Clear
                </Button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="small"
                disabled={isLodging}
                onClick={close}
              >
                Cancel
              </Button>

              {step === 1 ? (
                <Button
                  key="btn-continue-step-1"
                  type="button"
                  variant="primary"
                  size="small"
                  trailingIcon={RiArrowRightLine}
                  disabled={!projectionReason}
                  onClick={(e) => {
                    e.preventDefault();
                    goToStep(2);
                  }}
                >
                  Continue
                </Button>
              ) : (
                <Button
                  key="btn-submit-step-2"
                  type="submit"
                  variant="primary"
                  size="small"
                  aria-busy={isLodging || undefined}
                  disabled={isLodging || (totalAmount <= 0 && projectionReason !== "Holiday")}
                  leadingIcon={isLodging ? PendingIcon : RiCheckLine}
                >
                  {isLodging
                    ? "Lodging..."
                    : isProjectionLodged
                      ? "Update Projection"
                      : "Lodge Projection"}
                </Button>
              )}
            </div>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
