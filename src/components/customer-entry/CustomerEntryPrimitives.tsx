import React, { forwardRef } from "react";
import type {
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
  ComponentType,
} from "react";
import { Select as BuiSelect, SelectItem as BuiSelectItem } from "@/components/base/select/select";
import { BankLogoBadge } from "@/components/BankLogoBadge";
import { cx } from "@/utils/cx";

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

const EMPTY_KEY = "__EMPTY__";

/* -------------------------------------------------------------------------- */
/*  Shared control token classes                                               */
/* -------------------------------------------------------------------------- */

export const CONTROL_BASE = cx(
  "w-full rounded-xl border border-border-button-default bg-background-primary-default shadow-2xs",
  "text-body-regular text-text-primary placeholder:text-text-placeholder",
  "transition-[border-color,background-color,box-shadow] duration-150 ease",
  "hover:border-border-button-hover",
  "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:border-accent-500",
  "disabled:cursor-not-allowed disabled:bg-background-secondary-default disabled:text-text-tertiary disabled:shadow-none disabled:hover:border-border-button-default",
);

/* -------------------------------------------------------------------------- */
/*  TraySurface — BoardUI two-layer elevated card-in-tray                     */
/* -------------------------------------------------------------------------- */

export interface TraySurfaceProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
}

export function TraySurface({ children, className, innerClassName }: TraySurfaceProps) {
  return (
    <div
      className={cx(
        "rounded-3xl border border-separator-border bg-background-secondary-default p-2 sm:p-2.5",
        className,
      )}
    >
      <div
        className={cx(
          "rounded-2xl border border-separator-border bg-background-inner-default p-5 sm:p-6 shadow-card",
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Field wrapper — minimal label + required asterisk + optional right slot   */
/* -------------------------------------------------------------------------- */

export interface FieldProps {
  label?: ReactNode;
  required?: boolean;
  trailing?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

export function Field({
  label,
  required,
  trailing,
  htmlFor,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      {(label || trailing) && (
        <div className="flex items-center justify-between gap-2">
          {label ? (
            <label
              htmlFor={htmlFor}
              className="text-body-2-medium text-text-secondary inline-flex items-center gap-1 select-none"
            >
              <span>{label}</span>
              {required && (
                <span className="text-text-error-primary" aria-hidden="true">
                  *
                </span>
              )}
            </label>
          ) : (
            <span />
          )}
          {trailing && <div className="shrink-0">{trailing}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  FormInput — compatible with NumericFormat customInput                     */
/* -------------------------------------------------------------------------- */

export interface FormInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  prefix?: ReactNode;
  suffix?: ReactNode;
  wrapperClassName?: string;
  mono?: boolean;
}

export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
  function FormInput(
    { className, wrapperClassName, prefix, suffix, mono, ...props },
    ref,
  ) {
    if (!prefix && !suffix) {
      return (
        <input
          ref={ref}
          {...props}
          className={cx(
            CONTROL_BASE,
            "h-10 px-3",
            mono && "font-mono tabular-nums",
            className,
          )}
        />
      );
    }

    return (
      <div className={cx("relative flex w-full items-center", wrapperClassName)}>
        {prefix && (
          <span className="pointer-events-none absolute start-3 text-body-2-semibold text-text-tertiary select-none">
            {prefix}
          </span>
        )}
        <input
          ref={ref}
          {...props}
          className={cx(
            CONTROL_BASE,
            "h-10",
            prefix ? "ps-7" : "ps-3",
            suffix ? "pe-10" : "pe-3",
            mono && "font-mono tabular-nums",
            className,
          )}
        />
        {suffix && (
          <span className="pointer-events-none absolute end-3 text-caption-1-semibold text-text-tertiary select-none">
            {suffix}
          </span>
        )}
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/*  FormTextarea                                                              */
/* -------------------------------------------------------------------------- */

export const FormTextarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function FormTextarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      {...props}
      className={cx(CONTROL_BASE, "p-3 resize-none", className)}
    />
  );
});

/* -------------------------------------------------------------------------- */
/*  BoardSelect — Real BoardUI Select popover with optional color dots        */
/* -------------------------------------------------------------------------- */

export interface BoardSelectOption {
  value: string;
  label: string;
  dotClass?: string;
  haloClass?: string;
}

export interface BoardSelectProps {
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: BoardSelectOption[];
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
}

export function BoardSelect({
  ariaLabel,
  value,
  onChange,
  options,
  placeholder = "Select...",
  emptyLabel,
  disabled = false,
  className,
  triggerClassName,
}: BoardSelectProps) {
  const selectedOption = options.find((o) => o.value === value);
  const selectedKey = value ? value : emptyLabel ? EMPTY_KEY : null;

  return (
    <BuiSelect
      aria-label={ariaLabel}
      placeholder={placeholder}
      isDisabled={disabled}
      selectedKey={selectedKey}
      onSelectionChange={(key) => {
        const str = String(key ?? "");
        onChange(str === EMPTY_KEY ? "" : str);
      }}
      className={cx("w-full", className)}
      triggerClassName={cx("h-10 w-full rounded-xl px-3", triggerClassName)}
      renderValue={
        selectedOption
          ? () => (
              <span className="flex min-w-0 items-center gap-2 truncate">
                {selectedOption.dotClass && (
                  <span
                    aria-hidden
                    className={cx(
                      "inline-flex size-3.5 shrink-0 items-center justify-center rounded-full",
                      selectedOption.haloClass || "bg-background-tertiary-default",
                    )}
                  >
                    <span className={cx("size-2 rounded-full", selectedOption.dotClass)} />
                  </span>
                )}
                <span className="truncate text-text-primary">{selectedOption.label}</span>
              </span>
            )
          : !value && emptyLabel
            ? () => <span className="truncate text-text-secondary">{emptyLabel}</span>
            : undefined
      }
    >
      {emptyLabel && (
        <BuiSelectItem id={EMPTY_KEY} textValue={emptyLabel}>
          <span className="truncate text-text-secondary">{emptyLabel}</span>
        </BuiSelectItem>
      )}
      {options.map((opt) => (
        <BuiSelectItem key={opt.value} id={opt.value} textValue={opt.label}>
          {opt.dotClass && (
            <span
              aria-hidden
              className={cx(
                "inline-flex size-3.5 shrink-0 items-center justify-center rounded-full",
                opt.haloClass || "bg-background-tertiary-default",
              )}
            >
              <span className={cx("size-2 rounded-full", opt.dotClass)} />
            </span>
          )}
          <span className="truncate">{opt.label}</span>
        </BuiSelectItem>
      ))}
    </BuiSelect>
  );
}

/* -------------------------------------------------------------------------- */
/*  BankSelect — Real BoardUI Select equipped with BankLogoBadge              */
/* -------------------------------------------------------------------------- */

export interface BankSelectProps {
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  banks: string[];
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
}

export function BankSelect({
  ariaLabel,
  value,
  onChange,
  banks,
  placeholder = "Select bank / NBFC",
  emptyLabel = "None",
  disabled = false,
  className,
  triggerClassName,
}: BankSelectProps) {
  const uniqueBanks = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const raw of banks) {
      const clean = raw.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const existing = map.get(key);
      // Prefer mixed/title case over ALL CAPS when deduplicating
      if (!existing || (existing === existing.toUpperCase() && clean !== clean.toUpperCase())) {
        map.set(key, clean);
      }
    }
    if (value && !map.has(value.trim().toLowerCase())) {
      map.set(value.trim().toLowerCase(), value.trim());
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [banks, value]);

  const matchedValue =
    uniqueBanks.find((b) => b.toLowerCase() === value.trim().toLowerCase()) || "";

  return (
    <BuiSelect
      aria-label={ariaLabel}
      placeholder={placeholder}
      isDisabled={disabled}
      selectedKey={matchedValue || null}
      onSelectionChange={(key) => {
        const str = String(key ?? "");
        onChange(str === EMPTY_KEY ? "" : str);
      }}
      className={cx("w-full", className)}
      triggerClassName={cx("h-10 w-full rounded-xl px-3", triggerClassName)}
      popoverClassName="max-w-[340px]"
      renderValue={
        matchedValue
          ? () => (
              <span className="flex min-w-0 items-center gap-2 truncate">
                <BankLogoBadge name={matchedValue} />
                <span className="truncate text-text-primary">{matchedValue}</span>
              </span>
            )
          : undefined
      }
    >
      {emptyLabel && (
        <BuiSelectItem id={EMPTY_KEY} textValue={emptyLabel}>
          <span className="truncate text-text-tertiary">{emptyLabel}</span>
        </BuiSelectItem>
      )}
      {uniqueBanks.map((bank) => (
        <BuiSelectItem key={bank} id={bank} textValue={bank}>
          <BankLogoBadge name={bank} />
          <span className="truncate">{bank}</span>
        </BuiSelectItem>
      ))}
    </BuiSelect>
  );
}

/* -------------------------------------------------------------------------- */
/*  SectionHeading — crisp title with semantic icon emblem                    */
/* -------------------------------------------------------------------------- */

export type SectionAccent = "teal" | "amber" | "lime" | "cyan" | "neutral";

const ACCENT_ICON_STYLES: Record<SectionAccent, string> = {
  teal: "bg-accent-500/12 text-accent-600 border-accent-500/20",
  amber: "bg-status-yellow-background text-status-yellow-text border-transparent",
  lime: "bg-status-lime-background text-status-lime-text border-transparent",
  cyan: "bg-status-cyan-background text-status-cyan-text border-transparent",
  neutral: "bg-background-tertiary-default text-foreground-icon-secondary border-transparent",
};

export interface SectionHeadingProps {
  title: string;
  icon?: IconComponent;
  accent?: SectionAccent;
  trailing?: ReactNode;
  className?: string;
  borderTop?: boolean;
}

export function SectionHeading({
  title,
  icon: Icon,
  accent = "teal",
  trailing,
  className,
  borderTop = false,
}: SectionHeadingProps) {
  return (
    <div
      className={cx(
        "flex flex-wrap items-center justify-between gap-2",
        borderTop && "border-t border-separator-border pt-5",
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span
            className={cx(
              "flex size-7 shrink-0 items-center justify-center rounded-lg border",
              ACCENT_ICON_STYLES[accent],
            )}
          >
            <Icon className="size-4" aria-hidden />
          </span>
        )}
        <h3 className="text-body-semibold text-text-primary">{title}</h3>
      </div>
      {trailing && <div className="flex items-center gap-2">{trailing}</div>}
    </div>
  );
}
