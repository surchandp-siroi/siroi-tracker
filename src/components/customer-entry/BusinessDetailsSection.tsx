import { useMemo } from "react";
import { NumericFormat } from "react-number-format";
import {
  RiBriefcaseLine,
  RiBuilding2Line,
  RiCheckLine,
  RiErrorWarningLine,
  RiFileShield2Line,
  RiSparkling2Line,
  RiTimeLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import {
  BoardSelect,
  Field,
  FormInput,
  SectionHeading,
  type BoardSelectOption,
} from "@/components/customer-entry/CustomerEntryPrimitives";
import { cx } from "@/utils/cx";

export type BusinessAccountType = "current" | "cc_od";

export interface BusinessDetailsData {
  entityType: string;
  businessPan: string;
  sameAsApplicantPan: boolean;
  gstNumber: string;
  notGstRegistered: boolean;
  cinNumber: string;
  udyamNumber: string;
  tradeLicenseNumber: string;
  incorporationDate: string;
  businessSector: string;
  industryCategory: string;
  premisesOwnership: string;
  annualTurnover: string;
  partnersDirectorsCount: string;
  businessAccountType: BusinessAccountType;
  ccSanctionedLimit: string;
  ccDrawingPower: string;
}

export const EMPTY_BUSINESS_DETAILS: BusinessDetailsData = {
  entityType: "",
  businessPan: "",
  sameAsApplicantPan: false,
  gstNumber: "",
  notGstRegistered: false,
  cinNumber: "",
  udyamNumber: "",
  tradeLicenseNumber: "",
  incorporationDate: "",
  businessSector: "",
  industryCategory: "",
  premisesOwnership: "",
  annualTurnover: "",
  partnersDirectorsCount: "",
  businessAccountType: "current",
  ccSanctionedLimit: "",
  ccDrawingPower: "",
};

export const ENTITY_TYPE_OPTIONS: BoardSelectOption[] = [
  { value: "Proprietorship", label: "Proprietorship" },
  { value: "Partnership Firm", label: "Partnership Firm" },
  { value: "LLP", label: "LLP (Limited Liability Partnership)" },
  { value: "Private Limited", label: "Private Limited (Pvt. Ltd.)" },
  { value: "Public Limited", label: "Public Limited" },
  { value: "One Person Company (OPC)", label: "One Person Company (OPC)" },
  { value: "HUF", label: "HUF" },
  { value: "Trust / Society", label: "Trust / Society" },
];

export const BUSINESS_SECTOR_OPTIONS: BoardSelectOption[] = [
  { value: "Trader", label: "Trader / Wholesale / Retail (10% BTO benchmark)" },
  { value: "Manufacturing", label: "Manufacturing / Processing (20% BTO benchmark)" },
  { value: "Services", label: "Services / Consultancy / Healthcare (30% BTO benchmark)" },
  { value: "Contractor / Infra", label: "Contractor / Construction / Infra" },
  { value: "Transport / Logistics", label: "Transport / Logistics" },
  { value: "Hospitality / F&B", label: "Hospitality / Restaurant / F&B" },
  { value: "Others", label: "Others" },
];

export const PREMISES_OWNERSHIP_OPTIONS: BoardSelectOption[] = [
  { value: "Owned", label: "Owned (Self / Firm)" },
  { value: "Rented / Leased", label: "Rented / Leased" },
  { value: "Parental / Family", label: "Parental / Family Owned" },
  { value: "Co-working / Shared", label: "Co-working / Shared Office" },
];

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const CIN_REGEX = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const LLPIN_REGEX = /^[A-Z]{3}-?[0-9]{4}$/;
const UDYAM_REGEX = /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/;

export function computeBusinessVintage(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return "";
  const start = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(start.getTime())) return "";
  const now = new Date();
  if (start > now) return "";

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years <= 0 && months <= 0) return "< 1 mo";
  if (years <= 0) return `${months} ${months === 1 ? "mo" : "mos"}`;
  if (months <= 0) return `${years} ${years === 1 ? "yr" : "yrs"}`;
  return `${years} ${years === 1 ? "yr" : "yrs"} ${months} ${months === 1 ? "mo" : "mos"}`;
}

export interface BusinessDetailsSectionProps {
  applicantPan: string;
  companyName: string;
  onCompanyNameChange: (val: string) => void;
  incomeType: string;
  onIncomeTypeChange: (val: string) => void;
  incomeTypeOptions: BoardSelectOption[];
  designation: string;
  onDesignationChange: (val: string) => void;
  yearlyIncomeRange: string;
  onYearlyIncomeRangeChange: (val: string) => void;
  yearlyIncomeOptions: BoardSelectOption[];
  officialEmail: string;
  onOfficialEmailChange: (val: string) => void;
  officePhone: string;
  onOfficePhoneChange: (val: string) => void;
  officeAddress: string;
  onOfficeAddressChange: (val: string) => void;
  officeLandmark: string;
  onOfficeLandmarkChange: (val: string) => void;
  businessDetails: BusinessDetailsData;
  onChangeBusinessDetails: (patch: Partial<BusinessDetailsData>) => void;
}

export function BusinessDetailsSection({
  applicantPan,
  companyName,
  onCompanyNameChange,
  incomeType,
  onIncomeTypeChange,
  incomeTypeOptions,
  designation,
  onDesignationChange,
  yearlyIncomeRange,
  onYearlyIncomeRangeChange,
  yearlyIncomeOptions,
  officialEmail,
  onOfficialEmailChange,
  officePhone,
  onOfficePhoneChange,
  officeAddress,
  onOfficeAddressChange,
  officeLandmark,
  onOfficeLandmarkChange,
  businessDetails,
  onChangeBusinessDetails,
}: BusinessDetailsSectionProps) {
  const cleanApplicantPan = applicantPan.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  const cleanBizPan = businessDetails.businessPan.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const cleanGst = businessDetails.gstNumber.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const cleanCin = businessDetails.cinNumber.toUpperCase().replace(/\s+/g, "");
  const cleanUdyam = businessDetails.udyamNumber.toUpperCase().replace(/\s+/g, "");

  const isPanValid = cleanBizPan.length > 0 && PAN_REGEX.test(cleanBizPan);
  const isGstValid = cleanGst.length > 0 && GSTIN_REGEX.test(cleanGst);
  const embeddedGstPan = isGstValid ? cleanGst.slice(2, 12) : "";
  const isCinValid = cleanCin.length > 0 && (CIN_REGEX.test(cleanCin) || LLPIN_REGEX.test(cleanCin));
  const isUdyamValid = cleanUdyam.length > 0 && UDYAM_REGEX.test(cleanUdyam);

  const isCorporateEntity =
    businessDetails.entityType === "Private Limited" ||
    businessDetails.entityType === "Public Limited" ||
    businessDetails.entityType === "One Person Company (OPC)";
  const isLlpEntity = businessDetails.entityType === "LLP";
  const isMultiPrincipalEntity =
    businessDetails.entityType === "Partnership Firm" ||
    businessDetails.entityType === "LLP" ||
    businessDetails.entityType === "Private Limited" ||
    businessDetails.entityType === "Public Limited";

  const vintageLabel = useMemo(
    () => computeBusinessVintage(businessDetails.incorporationDate),
    [businessDetails.incorporationDate],
  );

  const cinLabel = isLlpEntity
    ? "LLPIN"
    : isCorporateEntity
      ? "CIN (Corporate Identity No.)"
      : "CIN / LLPIN (if applicable)";

  const cinPlaceholder = isLlpEntity ? "AAA-1234" : "U12345AS2020PTC012345";

  return (
    <div className="space-y-6">
      {/* Block 1: Entity & Statutory Registrations */}
      <div className="space-y-4">
        <SectionHeading
          title="Business Entity & Statutory Details"
          icon={RiBuilding2Line}
          accent="teal"
          trailing={
            vintageLabel ? (
              <Chip variant="caption" color="lime" className="gap-1">
                <RiTimeLine className="size-3 shrink-0" aria-hidden />
                <span className="tabular-nums">{vintageLabel} vintage</span>
              </Chip>
            ) : null
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Legal Firm / Business Name" required>
            <FormInput
              type="text"
              value={companyName}
              onChange={(e) => onCompanyNameChange(e.target.value)}
              placeholder="Registered business or firm name"
            />
          </Field>

          <Field label="Constitution / Entity Type" required>
            <BoardSelect
              ariaLabel="Constitution / Entity Type"
              value={businessDetails.entityType}
              onChange={(val) => {
                const patch: Partial<BusinessDetailsData> = { entityType: val };
                if (val === "Proprietorship" && cleanApplicantPan && !cleanBizPan) {
                  patch.sameAsApplicantPan = true;
                  patch.businessPan = cleanApplicantPan;
                }
                if (val !== "Proprietorship" && businessDetails.sameAsApplicantPan) {
                  patch.sameAsApplicantPan = false;
                }
                onChangeBusinessDetails(patch);
              }}
              options={ENTITY_TYPE_OPTIONS}
              placeholder="Select entity type"
            />
          </Field>

          {/* Business / Entity PAN */}
          <Field
            label="Business / Entity PAN"
            trailing={
              cleanBizPan.length > 0 ? (
                <Chip
                  variant="caption"
                  color={isPanValid ? "lime" : "yellow"}
                  className="gap-1"
                >
                  {isPanValid ? (
                    <RiCheckLine className="size-3 shrink-0" aria-hidden />
                  ) : (
                    <RiErrorWarningLine className="size-3 shrink-0" aria-hidden />
                  )}
                  <span>{isPanValid ? "Valid PAN" : "10-char format"}</span>
                </Chip>
              ) : null
            }
          >
            <FormInput
              type="text"
              value={businessDetails.businessPan}
              disabled={businessDetails.sameAsApplicantPan}
              onChange={(e) =>
                onChangeBusinessDetails({
                  businessPan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
                  sameAsApplicantPan: false,
                })
              }
              placeholder="AAACP1234A"
              maxLength={10}
              dir="ltr"
              mono
              className="uppercase tracking-wider"
            />
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              {cleanApplicantPan ? (
                <Checkbox
                  size="sm"
                  isSelected={businessDetails.sameAsApplicantPan}
                  onChange={(selected) =>
                    onChangeBusinessDetails({
                      sameAsApplicantPan: selected,
                      businessPan: selected ? cleanApplicantPan : businessDetails.businessPan,
                    })
                  }
                >
                  Same as applicant PAN ({cleanApplicantPan})
                </Checkbox>
              ) : (
                <span className="text-caption-2-regular text-text-tertiary">
                  For proprietorship, entity PAN matches proprietor PAN.
                </span>
              )}

              {embeddedGstPan && embeddedGstPan !== cleanBizPan && !businessDetails.sameAsApplicantPan && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  leadingIcon={RiSparkling2Line}
                  onClick={() =>
                    onChangeBusinessDetails({
                      businessPan: embeddedGstPan,
                      sameAsApplicantPan: false,
                    })
                  }
                >
                  Pull from GSTIN
                </Button>
              )}
            </div>
          </Field>

          {/* GSTIN */}
          <Field
            label="GSTIN / GST Number"
            trailing={
              !businessDetails.notGstRegistered && cleanGst.length > 0 ? (
                <Chip
                  variant="caption"
                  color={isGstValid ? "lime" : "yellow"}
                  className="gap-1"
                >
                  {isGstValid ? (
                    <RiCheckLine className="size-3 shrink-0" aria-hidden />
                  ) : (
                    <RiErrorWarningLine className="size-3 shrink-0" aria-hidden />
                  )}
                  <span>{isGstValid ? "Valid GSTIN" : "15-char format"}</span>
                </Chip>
              ) : null
            }
          >
            <FormInput
              type="text"
              value={businessDetails.notGstRegistered ? "" : businessDetails.gstNumber}
              disabled={businessDetails.notGstRegistered}
              onChange={(e) => {
                const nextGst = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15);
                const patch: Partial<BusinessDetailsData> = { gstNumber: nextGst };
                // Auto-fill Business PAN from valid GSTIN if Business PAN is currently empty
                if (!cleanBizPan && GSTIN_REGEX.test(nextGst)) {
                  patch.businessPan = nextGst.slice(2, 12);
                }
                onChangeBusinessDetails(patch);
              }}
              placeholder={businessDetails.notGstRegistered ? "Not GST Registered" : "18AAACP1234A1Z5"}
              maxLength={15}
              dir="ltr"
              mono
              className="uppercase tracking-wider"
            />
            <div className="mt-1 flex items-center justify-between gap-2">
              <Checkbox
                size="sm"
                isSelected={businessDetails.notGstRegistered}
                onChange={(selected) =>
                  onChangeBusinessDetails({
                    notGstRegistered: selected,
                    ...(selected ? { gstNumber: "" } : {}),
                  })
                }
              >
                Not GST registered
              </Checkbox>
              {isGstValid && cleanBizPan && embeddedGstPan !== cleanBizPan && (
                <span className="text-caption-2-medium text-status-yellow-text">
                  GSTIN PAN differs from Business PAN
                </span>
              )}
            </div>
          </Field>

          {/* CIN / LLPIN */}
          <Field
            label={cinLabel}
            required={isCorporateEntity || isLlpEntity}
            trailing={
              cleanCin.length > 0 ? (
                <Chip
                  variant="caption"
                  color={isCinValid ? "lime" : "yellow"}
                  className="gap-1"
                >
                  {isCinValid ? (
                    <RiCheckLine className="size-3 shrink-0" aria-hidden />
                  ) : (
                    <RiErrorWarningLine className="size-3 shrink-0" aria-hidden />
                  )}
                  <span>{isCinValid ? (isLlpEntity ? "Valid LLPIN" : "Valid CIN") : "Check format"}</span>
                </Chip>
              ) : null
            }
          >
            <FormInput
              type="text"
              value={businessDetails.cinNumber}
              onChange={(e) =>
                onChangeBusinessDetails({
                  cinNumber: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 21),
                })
              }
              placeholder={cinPlaceholder}
              maxLength={21}
              dir="ltr"
              mono
              className="uppercase tracking-wider"
            />
          </Field>

          {/* Udyam / MSME Registration Number */}
          <Field
            label="Udyam / MSME Registration No."
            trailing={
              cleanUdyam.length > 0 ? (
                <Chip
                  variant="caption"
                  color={isUdyamValid ? "lime" : "yellow"}
                  className="gap-1"
                >
                  {isUdyamValid ? (
                    <RiCheckLine className="size-3 shrink-0" aria-hidden />
                  ) : (
                    <RiErrorWarningLine className="size-3 shrink-0" aria-hidden />
                  )}
                  <span>{isUdyamValid ? "Valid Udyam" : "UDYAM-XX-00-0000000"}</span>
                </Chip>
              ) : null
            }
          >
            <FormInput
              type="text"
              value={businessDetails.udyamNumber}
              onChange={(e) =>
                onChangeBusinessDetails({
                  udyamNumber: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 19),
                })
              }
              placeholder="UDYAM-AS-01-0012345"
              maxLength={19}
              dir="ltr"
              mono
              className="uppercase tracking-wider"
            />
          </Field>

          {/* Trade License / Shop & Establishment */}
          <Field label="Shop & Est. / Trade License No.">
            <FormInput
              type="text"
              value={businessDetails.tradeLicenseNumber}
              onChange={(e) =>
                onChangeBusinessDetails({ tradeLicenseNumber: e.target.value.toUpperCase() })
              }
              placeholder="GMC / Municipal Trade License No."
              dir="ltr"
              mono
            />
          </Field>

          {/* Incorporation / Business Commencement Date */}
          <Field
            label="Date of Incorporation / Start"
            trailing={
              vintageLabel ? (
                <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                  {vintageLabel}
                </span>
              ) : null
            }
          >
            <DatePicker
              value={businessDetails.incorporationDate}
              onChange={(_, dateStr) =>
                onChangeBusinessDetails({ incorporationDate: dateStr })
              }
              captionLayout="dropdown"
            />
          </Field>
        </div>
      </div>

      {/* Block 2: Business Profile, Operations & Contact */}
      <div className="space-y-4 border-t border-separator-border pt-5">
        <SectionHeading
          title="Business Profile & Premises"
          icon={RiBriefcaseLine}
          accent="amber"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Business Sector / Nature">
            <BoardSelect
              ariaLabel="Business Sector / Nature"
              value={businessDetails.businessSector}
              onChange={(val) => onChangeBusinessDetails({ businessSector: val })}
              options={BUSINESS_SECTOR_OPTIONS}
              placeholder="Trader, Manufacturing, Services..."
            />
          </Field>

          <Field label="Industry / Line of Activity">
            <FormInput
              type="text"
              value={businessDetails.industryCategory}
              onChange={(e) => onChangeBusinessDetails({ industryCategory: e.target.value })}
              placeholder="e.g. Interior Decor, Pharmacy, FMCG, Hardware"
            />
          </Field>

          <Field label="Applicant Role / Designation">
            <FormInput
              type="text"
              value={designation}
              onChange={(e) => onDesignationChange(e.target.value)}
              placeholder="Proprietor, Partner, Managing Director..."
            />
          </Field>

          <Field label="Business Premises Ownership">
            <BoardSelect
              ariaLabel="Business Premises Ownership"
              value={businessDetails.premisesOwnership}
              onChange={(val) => onChangeBusinessDetails({ premisesOwnership: val })}
              options={PREMISES_OWNERSHIP_OPTIONS}
              placeholder="Owned / Rented / Family"
            />
          </Field>

          <Field label="Reported Annual Turnover (₹)">
            <NumericFormat
              customInput={FormInput}
              prefix="₹"
              mono
              value={businessDetails.annualTurnover}
              onValueChange={(values) =>
                onChangeBusinessDetails({ annualTurnover: values.value || "" })
              }
              thousandSeparator=","
              thousandsGroupStyle="lakh"
              placeholder="e.g. 1,50,00,000"
            />
          </Field>

          <Field label="Income Type">
            <BoardSelect
              ariaLabel="Income Type"
              value={incomeType}
              onChange={onIncomeTypeChange}
              options={incomeTypeOptions}
              placeholder="Select income type"
            />
          </Field>

          <Field label="Net Yearly Income Range">
            <BoardSelect
              ariaLabel="Yearly Income Range"
              value={yearlyIncomeRange}
              onChange={onYearlyIncomeRangeChange}
              options={yearlyIncomeOptions}
              placeholder="Select range"
            />
          </Field>

          {isMultiPrincipalEntity ? (
            <Field label="No. of Partners / Directors">
              <FormInput
                type="number"
                min={1}
                max={50}
                value={businessDetails.partnersDirectorsCount}
                onChange={(e) =>
                  onChangeBusinessDetails({ partnersDirectorsCount: e.target.value })
                }
                placeholder="e.g. 2"
                dir="ltr"
                mono
              />
            </Field>
          ) : (
            <Field label="Business Email">
              <FormInput
                type="email"
                value={officialEmail}
                onChange={(e) => onOfficialEmailChange(e.target.value)}
                placeholder="accounts@firm.com"
                dir="ltr"
              />
            </Field>
          )}

          {isMultiPrincipalEntity && (
            <Field label="Business Email">
              <FormInput
                type="email"
                value={officialEmail}
                onChange={(e) => onOfficialEmailChange(e.target.value)}
                placeholder="accounts@firm.com"
                dir="ltr"
              />
            </Field>
          )}

          <Field label="Business / Office Phone">
            <FormInput
              type="tel"
              value={officePhone}
              onChange={(e) => onOfficePhoneChange(e.target.value)}
              placeholder="0361-XXXXXXX"
              dir="ltr"
            />
          </Field>

          <Field label="Registered / Business Address & PIN" className="md:col-span-2">
            <FormInput
              type="text"
              value={officeAddress}
              onChange={(e) => onOfficeAddressChange(e.target.value)}
              placeholder="Full registered shop / office / factory address with PIN"
            />
          </Field>

          <Field label="Business Landmark" className="md:col-span-2">
            <FormInput
              type="text"
              value={officeLandmark}
              onChange={(e) => onOfficeLandmarkChange(e.target.value)}
              placeholder="Nearby landmark"
            />
          </Field>
        </div>

        {/* Helpful Statutory Summary Strip */}
        <div
          className={cx(
            "flex flex-wrap items-center gap-2 rounded-2xl border border-separator-border bg-background-secondary-default px-3.5 py-2.5",
          )}
        >
          <RiFileShield2Line className="size-4 shrink-0 text-foreground-icon-tertiary" aria-hidden />
          <span className="text-caption-1-medium text-text-secondary">Statutory readiness:</span>
          <Chip variant="caption" color={isPanValid ? "lime" : "soft"}>
            Entity PAN {isPanValid ? "✓" : "—"}
          </Chip>
          <Chip
            variant="caption"
            color={businessDetails.notGstRegistered ? "soft" : isGstValid ? "lime" : "soft"}
          >
            {businessDetails.notGstRegistered
              ? "Non-GST"
              : `GSTIN ${isGstValid ? "✓" : "—"}`}
          </Chip>
          {(isCorporateEntity || isLlpEntity || cleanCin.length > 0) && (
            <Chip variant="caption" color={isCinValid ? "lime" : "soft"}>
              {isLlpEntity ? "LLPIN" : "CIN"} {isCinValid ? "✓" : "—"}
            </Chip>
          )}
          <Chip variant="caption" color={isUdyamValid ? "lime" : "soft"}>
            Udyam {isUdyamValid ? "✓" : "—"}
          </Chip>
        </div>
      </div>
    </div>
  );
}
