import React, { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  RiArrowLeftRightLine,
  RiArrowRightLine,
  RiBuilding2Line,
  RiCheckLine,
  RiShieldUserLine,
  RiUserFollowLine,
} from "@remixicon/react";
import { supabase } from "@/lib/supabase";
import { useDataStore } from "@/store/useDataStore";
import { Button } from "@/components/base/buttons/button";
import { CloseButton } from "@/components/base/buttons/close-button";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";
import { formatCustomerName } from "@/utils/formatCustomerName";

export interface BranchOption {
  id: string;
  name: string;
  managerName: string;
  subtitle: string;
}

export const DEFAULT_BRANCH_OPTIONS: BranchOption[] = [
  {
    id: "b1",
    name: "Guwahati",
    managerName: "Aroop Sharma",
    subtitle: "Head Office & Assam Operations",
  },
  {
    id: "b2",
    name: "Manipur",
    managerName: "Ajay Waikhom",
    subtitle: "Imphal & Manipur Region",
  },
  {
    id: "b3",
    name: "Itanagar",
    managerName: "Nobin Nani",
    subtitle: "Arunachal Pradesh Region",
  },
  {
    id: "b4",
    name: "Nagaland & Mizoram",
    managerName: "Ramesh Singh",
    subtitle: "Dimapur & Aizawl Region",
  },
];

export function normalizeCustomerBranchKey(name?: string | null): string {
  if (!name) return "";
  const clean = name.toLowerCase().replace(/\s+/g, " ").trim();
  if (clean.includes("guwahati") || clean === "ho" || clean.includes("ghy")) {
    return "guwahati";
  }
  if (clean.includes("manipur") || clean.includes("imphal")) {
    return "manipur";
  }
  if (clean.includes("itanagar") || clean.includes("arunachal")) {
    return "itanagar";
  }
  if (
    clean.includes("nagaland") ||
    clean.includes("mizoram") ||
    clean.includes("dimapur") ||
    clean.includes("aizawl") ||
    clean.includes("mizo")
  ) {
    return "nagaland & mizoram";
  }
  return clean;
}

export function resolveCanonicalBranchName(
  rawLocation?: string | null,
  options: BranchOption[] = DEFAULT_BRANCH_OPTIONS,
): string {
  const norm = normalizeCustomerBranchKey(rawLocation);
  const matched = options.find(
    (b) => normalizeCustomerBranchKey(b.name) === norm,
  );
  if (matched) return matched.name;
  return rawLocation?.trim() || "Guwahati";
}

export function resolveDefaultManagerForBranch(
  branchName?: string | null,
  options: BranchOption[] = DEFAULT_BRANCH_OPTIONS,
): string {
  const norm = normalizeCustomerBranchKey(branchName);
  const matched = options.find(
    (b) => normalizeCustomerBranchKey(b.name) === norm,
  );
  return matched?.managerName || "";
}

interface ShiftCustomerBranchDialogProps {
  customer: {
    id: string;
    customer_name?: string;
    pan_number?: string;
    entry_location?: string | null;
    manager_name?: string | null;
    consultant_name?: string | null;
    [key: string]: any;
  };
  onClose: () => void;
  onSuccess: (updated: {
    id: string;
    entry_location: string;
    manager_name: string | null;
    consultant_name: string | null;
  }) => void;
}

export function ShiftCustomerBranchDialog({
  customer,
  onClose,
  onSuccess,
}: ShiftCustomerBranchDialogProps) {
  const storeBranches = useDataStore((state) => state.branches);
  const storeConsultants = useDataStore((state) => state.consultants);

  const branchOptions = useMemo<BranchOption[]>(() => {
    const map = new Map<string, BranchOption>();
    DEFAULT_BRANCH_OPTIONS.forEach((b) => {
      map.set(normalizeCustomerBranchKey(b.name), b);
    });
    storeBranches.forEach((b) => {
      if (!b.name || b.name === "HO" || b.name === "Test Branch") return;
      const key = normalizeCustomerBranchKey(b.name);
      const existing = map.get(key);
      if (existing) {
        map.set(key, {
          ...existing,
          managerName: b.managerName || existing.managerName,
        });
      } else {
        map.set(key, {
          id: b.id,
          name: b.name,
          managerName: b.managerName || "",
          subtitle: `${b.name} Branch`,
        });
      }
    });
    return Array.from(map.values());
  }, [storeBranches]);

  const originalRawLocation = (customer.entry_location || "HO").trim();
  const initialCanonicalBranch = resolveCanonicalBranchName(
    originalRawLocation,
    branchOptions,
  );

  const [selectedBranch, setSelectedBranch] = useState<string>(
    initialCanonicalBranch,
  );
  const [managerName, setManagerName] = useState<string>(
    customer.manager_name?.trim() ||
      resolveDefaultManagerForBranch(initialCanonicalBranch, branchOptions),
  );
  const [consultantName, setConsultantName] = useState<string>(
    customer.consultant_name?.trim() || "",
  );
  const [approvedConsultants, setApprovedConsultants] = useState<
    Array<{ name: string; branch: string }>
  >([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const fetchConsultants = async () => {
      try {
        const { data } = await supabase
          .from("consultants")
          .select("name, associated_branch")
          .eq("status", "approved")
          .order("name");
        if (active && data) {
          setApprovedConsultants(
            data
              .map((c: any) => ({
                name: c.name?.replace(/\s+/g, " ").trim() || "",
                branch: c.associated_branch?.trim() || "",
              }))
              .filter((c) => Boolean(c.name)),
          );
        }
      } catch {
        // Fallback to storeConsultants silently
      }
    };
    fetchConsultants();
    return () => {
      active = false;
    };
  }, []);

  const allConsultants = useMemo(() => {
    const map = new Map<string, { name: string; branch: string }>();
    approvedConsultants.forEach((c) => map.set(c.name, c));
    storeConsultants.forEach((c) => {
      const clean = c.name?.replace(/\s+/g, " ").trim();
      if (clean && !map.has(clean)) {
        map.set(clean, {
          name: clean,
          branch: c.associated_branch?.trim() || "",
        });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [approvedConsultants, storeConsultants]);

  const branchConsultants = useMemo(() => {
    const targetKey = normalizeCustomerBranchKey(selectedBranch);
    return allConsultants.filter(
      (c) => normalizeCustomerBranchKey(c.branch) === targetKey,
    );
  }, [allConsultants, selectedBranch]);

  const managerChoices = useMemo(() => {
    const set = new Set<string>();
    branchOptions.forEach((b) => {
      if (b.managerName) set.add(b.managerName);
    });
    if (customer.manager_name?.trim()) {
      set.add(customer.manager_name.trim());
    }
    return Array.from(set);
  }, [branchOptions, customer.manager_name]);

  const handleSelectBranch = (branch: BranchOption) => {
    setSelectedBranch(branch.name);
    if (branch.managerName) {
      setManagerName(branch.managerName);
    }
    // If previous consultant belongs strictly to a different branch, keep it selectable or clear if not matching
    if (consultantName) {
      const matchedCons = allConsultants.find(
        (c) => c.name.toLowerCase() === consultantName.toLowerCase(),
      );
      if (
        matchedCons &&
        normalizeCustomerBranchKey(matchedCons.branch) !==
          normalizeCustomerBranchKey(branch.name)
      ) {
        setConsultantName("");
      }
    }
  };

  const hasChanges =
    selectedBranch !== originalRawLocation ||
    (managerName.trim() || "") !== (customer.manager_name?.trim() || "") ||
    (consultantName.trim() || "") !== (customer.consultant_name?.trim() || "");

  const isBranchChanging =
    normalizeCustomerBranchKey(selectedBranch) !==
      normalizeCustomerBranchKey(originalRawLocation) ||
    selectedBranch !== originalRawLocation;

  const formattedName =
    formatCustomerName(customer.customer_name || "", true) || "Unnamed Customer";

  const handleConfirmShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranch) {
      setError("Please select a target branch location.");
      return;
    }

    setIsSaving(true);
    setError("");

    try {
      const nextManager = managerName.trim() || null;
      const nextConsultant = consultantName.trim() || null;

      const { error: updateErr } = await supabase
        .from("customer_data")
        .update({
          entry_location: selectedBranch,
          manager_name: nextManager,
          consultant_name: nextConsultant,
        })
        .eq("id", customer.id);

      if (updateErr) throw updateErr;

      toast.saved("Customer branch updated", {
        description: `${formattedName} is now recorded under ${selectedBranch}.`,
      });

      onSuccess({
        id: customer.id,
        entry_location: selectedBranch,
        manager_name: nextManager,
        consultant_name: nextConsultant,
      });
    } catch (err: any) {
      setError(err?.message || "Failed to shift customer branch.");
    } finally {
      setIsSaving(false);
    }
  };

  const originalConsultant = customer.consultant_name?.trim() || "";
  const isOriginalConsultantInTarget = branchConsultants.some(
    (c) => c.name.toLowerCase() === originalConsultant.toLowerCase(),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shift-customer-title"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-dropdown"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-separator-border px-6 py-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background-tertiary-default text-foreground-icon-primary">
              <RiArrowLeftRightLine className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2
                id="shift-customer-title"
                className="text-headline-semibold text-text-primary"
              >
                Shift Customer Branch
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="truncate text-body-2-medium text-text-secondary">
                  {formattedName}
                </span>
                {customer.pan_number && (
                  <span className="rounded-md border border-border-button-default bg-background-secondary-default px-1.5 py-0.5 font-mono text-caption-2-semibold text-text-secondary">
                    {customer.pan_number}
                  </span>
                )}
              </div>
            </div>
          </div>
          <CloseButton
            size="sm"
            aria-label="Close branch transfer dialog"
            onClick={onClose}
          />
        </div>

        {/* Body */}
        <form
          onSubmit={handleConfirmShift}
          className="flex flex-col gap-5 overflow-y-auto px-6 py-5"
        >
          {error && (
            <div className="rounded-xl border border-border-error-default bg-background-secondary-default px-3.5 py-2.5 text-body-2-medium text-text-error-primary">
              {error}
            </div>
          )}

          {/* Transfer Preview Strip */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default px-4 py-3">
            <div className="min-w-0">
              <span className="block text-caption-2-semibold uppercase text-text-tertiary">
                Recorded At
              </span>
              <span className="mt-0.5 flex items-center gap-1.5 truncate text-body-medium text-text-primary">
                <RiBuilding2Line
                  className="size-4 shrink-0 text-foreground-icon-tertiary"
                  aria-hidden
                />
                {originalRawLocation}
              </span>
            </div>

            <span
              className={cx(
                "flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                isBranchChanging
                  ? "border-accent-500/40 bg-accent-500/10 text-accent-600"
                  : "border-border-button-default bg-background-tertiary-default text-foreground-icon-tertiary",
              )}
            >
              <RiArrowRightLine className="size-4" aria-hidden />
            </span>

            <div className="min-w-0 text-end">
              <span className="block text-caption-2-semibold uppercase text-text-tertiary">
                Target Branch
              </span>
              <span
                className={cx(
                  "mt-0.5 block truncate text-body-medium",
                  isBranchChanging ? "text-accent-600" : "text-text-primary",
                )}
              >
                {selectedBranch}
              </span>
            </div>
          </div>

          {/* Target Branch Radio Grid */}
          <div className="flex flex-col gap-2">
            <label className="text-caption-1-semibold uppercase text-text-secondary">
              Select Branch Location
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {branchOptions.map((branch) => {
                const isSelected =
                  normalizeCustomerBranchKey(selectedBranch) ===
                    normalizeCustomerBranchKey(branch.name) &&
                  selectedBranch === branch.name;
                const isOriginal =
                  normalizeCustomerBranchKey(originalRawLocation) ===
                  normalizeCustomerBranchKey(branch.name);

                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => handleSelectBranch(branch)}
                    className={cx(
                      "flex cursor-pointer items-start justify-between gap-2 rounded-2xl border p-3.5 text-start outline-none transition-all duration-150",
                      "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                      isSelected
                        ? "border-accent-600 bg-accent-500/10"
                        : "border-border-button-default bg-background-primary-default hover:border-border-button-hover hover:bg-background-secondary-hover",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-body-semibold text-text-primary">
                          {branch.name}
                        </span>
                        {isOriginal && (
                          <span className="rounded-full bg-background-tertiary-default px-2 py-0.5 text-caption-2-medium text-text-tertiary">
                            Current
                          </span>
                        )}
                      </div>
                      <span className="mt-1 flex items-center gap-1 text-caption-1-regular text-text-secondary">
                        <RiShieldUserLine
                          className="size-3.5 shrink-0 text-foreground-icon-tertiary"
                          aria-hidden
                        />
                        <span className="truncate">
                          {branch.managerName || "Branch Manager"}
                        </span>
                      </span>
                    </div>

                    <span
                      className={cx(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                        isSelected
                          ? "border-accent-600 bg-accent-600 text-white"
                          : "border-border-button-default bg-background-secondary-default text-transparent",
                      )}
                    >
                      <RiCheckLine className="size-3.5" aria-hidden />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Governance Alignment (Manager & Consultant) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="shift-branch-manager"
                className="flex items-center gap-1.5 text-caption-1-semibold uppercase text-text-secondary"
              >
                <RiShieldUserLine
                  className="size-3.5 text-foreground-icon-tertiary"
                  aria-hidden
                />
                Branch Manager
              </label>
              <select
                id="shift-branch-manager"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                className="h-10 w-full rounded-xl border border-border-button-default bg-background-secondary-default px-3 text-body-2-medium text-text-primary outline-none transition-colors hover:border-border-button-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                <option value="">Unassigned</option>
                {managerChoices.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="shift-branch-consultant"
                className="flex items-center gap-1.5 text-caption-1-semibold uppercase text-text-secondary"
              >
                <RiUserFollowLine
                  className="size-3.5 text-foreground-icon-tertiary"
                  aria-hidden
                />
                Consultant / Connector
              </label>
              <select
                id="shift-branch-consultant"
                value={consultantName}
                onChange={(e) => setConsultantName(e.target.value)}
                className="h-10 w-full rounded-xl border border-border-button-default bg-background-secondary-default px-3 text-body-2-medium text-text-primary outline-none transition-colors hover:border-border-button-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                <option value="">Direct / Walk-in</option>
                {originalConsultant && !isOriginalConsultantInTarget && (
                  <option value={originalConsultant}>
                    {originalConsultant} (Keep Existing)
                  </option>
                )}
                {branchConsultants.length > 0 && (
                  <optgroup label={`${selectedBranch} Connectors`}>
                    {branchConsultants.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          <p className="text-caption-1-regular text-text-tertiary">
            Shifting updates this customer&apos;s recorded branch visibility so{" "}
            <strong className="text-caption-1-semibold text-text-secondary">
              {selectedBranch}
            </strong>{" "}
            managers and terminal staff can view and work with the profile.
          </p>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 border-t border-separator-border pt-4">
            <Button
              type="button"
              variant="secondary"
              size="medium"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="medium"
              disabled={isSaving || !hasChanges}
            >
              {isSaving ? "Shifting..." : "Confirm Shift"}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
