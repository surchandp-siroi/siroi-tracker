import React from "react";
import {
  RiAlertLine,
  RiArrowRightLine,
  RiBankCardLine,
  RiCheckLine,
  RiFileTextLine,
  RiRefreshLine,
  RiShieldLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { cx } from "@/utils/cx";
import { DeviationItem, formatDisplayDate } from "@/utils/ocrScanner";

export interface KycDeviationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  deviations: DeviationItem[];
  onApplyCorrection: (field: string, value: string) => void;
  onApplyAllAadhaar: () => void;
  onApplyAllPan: () => void;
  onConfirmAndProceed: () => void;
  hasAadhaarData?: boolean;
  hasPanData?: boolean;
}

function isValidValue(val: string | null | undefined): boolean {
  if (!val) return false;
  const clean = val.trim();
  return clean !== "" && clean !== "N/A" && clean !== "null" && clean !== "undefined";
}

export const KycDeviationDialog: React.FC<KycDeviationDialogProps> = ({
  isOpen,
  onClose,
  deviations,
  onApplyCorrection,
  onApplyAllAadhaar,
  onApplyAllPan,
  onConfirmAndProceed,
  hasAadhaarData,
  hasPanData,
}) => {
  const hasMismatches = deviations.some((d) => d.status === "MISMATCH");

  const canAutofillAadhaar =
    hasAadhaarData ?? deviations.some((d) => isValidValue(d.aadhaarValue));
  const canAutofillPan =
    hasPanData ?? deviations.some((d) => isValidValue(d.panValue));

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="xl"
    >
      <ModalHeader
        title="KYC Verification"
        icon={hasMismatches ? RiShieldLine : RiAlertLine}
        tone={hasMismatches ? "danger" : "default"}
      >
        <div className="mt-2">
          <Chip variant="caption" color={hasMismatches ? "rose" : "yellow"}>
            {hasMismatches ? "Mismatch" : "Variation"}
          </Chip>
        </div>
      </ModalHeader>

      <ModalBody className="space-y-4">
        <div className="overflow-x-auto rounded-2xl border border-border-table bg-background-primary-default">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-border-table bg-background-secondary-default text-caption-1-semibold text-text-secondary">
                <th className="px-3.5 py-2.5 text-start">Field</th>
                <th className="px-3.5 py-2.5 text-start">Entered</th>
                <th className="px-3.5 py-2.5 text-start">Aadhaar</th>
                <th className="px-3.5 py-2.5 text-start">PAN</th>
                <th className="px-3.5 py-2.5 text-end">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-table">
              {deviations.map((item, idx) => {
                const isMismatch = item.status === "MISMATCH";
                const isWarning = item.status === "WARNING";
                const isMatch = item.status === "MATCH";

                const hasValidAadhaar = isValidValue(item.aadhaarValue);
                const hasValidPan = isValidValue(item.panValue);

                const canUseAadhaar =
                  hasValidAadhaar && item.aadhaarValue !== item.formValue;
                const canUsePan =
                  hasValidPan && item.panValue !== item.formValue;

                return (
                  <tr
                    key={idx}
                    className={cx(
                      "text-body-2-regular transition-colors",
                      isMismatch && "bg-notification-error-background/40",
                    )}
                  >
                    <td className="px-3.5 py-3 text-body-2-medium text-text-primary whitespace-nowrap">
                      {item.field}
                    </td>

                    <td className="px-3.5 py-3 font-mono text-caption-1-medium text-text-primary">
                      {item.formValue ? (
                        item.field.includes("DOB")
                          ? formatDisplayDate(item.formValue)
                          : item.formValue
                      ) : (
                        <span className="text-text-tertiary">—</span>
                      )}
                    </td>

                    <td className="px-3.5 py-3">
                      {hasValidAadhaar ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-caption-1-medium text-text-primary">
                            {item.field.includes("DOB")
                              ? formatDisplayDate(item.aadhaarValue)
                              : item.aadhaarValue}
                          </span>
                          {canUseAadhaar && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="xs"
                              leadingIcon={RiCheckLine}
                              onClick={() =>
                                onApplyCorrection(item.field, item.aadhaarValue)
                              }
                            >
                              Use
                            </Button>
                          )}
                        </div>
                      ) : (
                        <span className="text-caption-1-regular text-text-tertiary">
                          —
                        </span>
                      )}
                    </td>

                    <td className="px-3.5 py-3">
                      {hasValidPan ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-caption-1-medium text-text-primary">
                            {item.field.includes("DOB")
                              ? formatDisplayDate(item.panValue)
                              : item.panValue}
                          </span>
                          {canUsePan && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="xs"
                              leadingIcon={RiCheckLine}
                              onClick={() =>
                                onApplyCorrection(item.field, item.panValue)
                              }
                            >
                              Use
                            </Button>
                          )}
                        </div>
                      ) : (
                        <span className="text-caption-1-regular text-text-tertiary">
                          —
                        </span>
                      )}
                    </td>

                    <td className="px-3.5 py-3 text-end">
                      {isMatch && (
                        <Chip variant="caption" color="lime">
                          Match
                        </Chip>
                      )}
                      {isWarning && (
                        <Chip variant="caption" color="yellow">
                          Variation
                        </Chip>
                      )}
                      {isMismatch && (
                        <Chip variant="caption" color="rose">
                          Mismatch
                        </Chip>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ModalBody>

      <ModalFooter className="sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="small"
            leadingIcon={RiFileTextLine}
            disabled={!canAutofillAadhaar}
            onClick={onApplyAllAadhaar}
          >
            Use All Aadhaar
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="small"
            leadingIcon={RiBankCardLine}
            disabled={!canAutofillPan}
            onClick={onApplyAllPan}
          >
            Use All PAN
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="medium"
            leadingIcon={RiRefreshLine}
            onClick={onClose}
          >
            Re-upload
          </Button>
          <Button
            type="button"
            variant={hasMismatches ? "amber" : "primary"}
            size="medium"
            trailingIcon={RiArrowRightLine}
            onClick={onConfirmAndProceed}
          >
            Accept & Proceed
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  );
};
