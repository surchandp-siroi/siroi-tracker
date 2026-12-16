"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Focusable } from "react-aria-components";
import { Capacitor } from "@capacitor/core";
import * as XLSX from "xlsx";
import {
  RiAddLine,
  RiArrowRightUpLine,
  RiBankLine,
  RiBuilding2Line,
  RiCheckLine,
  RiDownload2Line,
  RiEyeLine,
  RiEyeOffLine,
  RiFileCopyLine,
  RiFileTextLine,
  RiFilter3Line,
  RiGroupLine,
  RiLayoutGridLine,
  RiListCheck2,
  RiMapPinLine,
  RiRefreshLine,
  RiShieldCheckLine,
  RiUserStarLine,
} from "@remixicon/react";
import { supabase } from "@/lib/supabase";
import { Consultant, useDataStore } from "@/store/useDataStore";
import { useAuthStore, BRANCH_ACCOUNTS, isSharjuAccount } from "@/store/useAuthStore";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Drawer, DrawerFooter, DrawerHeader } from "@/components/base/drawer/drawer";
import { Pagination } from "@/components/base/pagination/pagination";
import { SearchField } from "@/components/base/search-field/search-field";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { Skeleton, SkeletonText } from "@/components/base/skeleton/skeleton";
import { toast } from "@/components/base/toast/toast";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { getBankLogoPath } from "@/utils/bankMapper";
import { formatCustomerName } from "@/utils/formatCustomerName";
import { cx } from "@/utils/cx";

type ViewMode = "cards" | "table";

const BRANCH_LOCATION_ALIASES: Record<string, string[]> = {
  b1: ["Guwahati", "Guwahati (HO)", "HO"],
  b2: ["Manipur", "Imphal"],
  b3: ["Itanagar", "Arunachal Pradesh"],
  b4: ["Nagaland & Mizoram", "Nagaland", "Mizoram", "Dimapur", "Aizawl"],
};

const AVATAR_COLORS = ["blue", "lime", "pink", "neutral"] as const;

function getAvatarColor(seed: string): (typeof AVATAR_COLORS)[number] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDisplayBranch(raw?: string | null): string {
  const clean = (raw || "").trim();
  const lower = clean.toLowerCase();
  if (!clean || lower === "ho" || lower === "guwahati (ho)" || lower === "ghy") {
    return "Guwahati";
  }
  return clean;
}

function getFormattedBankName(bankName?: string | null): string {
  if (!bankName) return "";
  const name = bankName.toLowerCase().trim();

  if (name.includes("slice")) return "Slice Small Finance Bank";
  if (name.includes("north east small finance") || name.includes("north east small finace")) {
    return "North East Small Finance Bank";
  }
  if (name.includes("state bank") || name.includes("sbi")) return "State Bank of India";
  if (name.includes("pnb") || name.includes("punjab national")) return "Punjab National Bank";
  if (name.includes("hdfc")) return "HDFC Bank";
  if (name.includes("icici")) return "ICICI Bank";
  if (name.includes("axis")) return "Axis Bank";
  if (name.includes("kotak")) return "Kotak Mahindra Bank";
  if (name.includes("yes")) return "Yes Bank";
  if (name.includes("canara")) return "Canara Bank";
  if (name.includes("bank of baroda")) return "Bank of Baroda";
  if (name.includes("union bank")) return "Union Bank of India";
  if (name.includes("central bank")) return "Central Bank of India";
  if (name.includes("maharashtra")) return "Bank of Maharashtra";
  if (name === "bank of india" || name.includes("bank of india")) return "Bank of India";

  return bankName
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function BankIcon({ bankName, className }: { bankName?: string; className?: string }) {
  const isMobileApp = Capacitor.isNativePlatform();
  const logoPath = !isMobileApp && bankName ? getBankLogoPath(bankName) : null;

  if (logoPath) {
    return (
      <span
        className={cx(
          "inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-md bg-background-primary-default p-0.5 border border-separator-border",
          className,
        )}
      >
        <img src={logoPath} alt={bankName} className="size-full object-contain" />
      </span>
    );
  }

  return (
    <span
      className={cx(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-separator-border bg-background-primary-default text-accent-600",
        className,
      )}
    >
      <RiBankLine className="size-3.5" aria-hidden />
    </span>
  );
}

function DetailField({
  label,
  value,
  mono = false,
  ltr = false,
  onCopy,
  isCopied = false,
  className,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  ltr?: boolean;
  onCopy?: () => void;
  isCopied?: boolean;
  className?: string;
}) {
  const hasVal = Boolean(value && value.trim() && value.trim() !== "N/A");
  return (
    <div className={cx("min-w-0", className)}>
      <span className="block text-caption-2-medium text-text-tertiary">{label}</span>
      <div className="mt-0.5 flex items-center gap-1.5">
        <span
          dir={ltr ? "ltr" : undefined}
          className={cx(
            "truncate text-body-2-medium",
            hasVal ? "text-text-primary" : "text-text-placeholder",
            mono && "font-mono tabular-nums",
          )}
        >
          {hasVal ? value : "N/A"}
        </span>
        {onCopy && hasVal && (
          <button
            type="button"
            onClick={onCopy}
            aria-label={`Copy ${label}`}
            className="shrink-0 cursor-pointer text-foreground-icon-tertiary transition-colors duration-150 hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring rounded-sm"
          >
            {isCopied ? (
              <RiCheckLine className="size-3.5 text-status-lime-text" aria-hidden />
            ) : (
              <RiFileCopyLine className="size-3.5" aria-hidden />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

function DrawerSection({
  icon: Icon,
  title,
  badge,
  children,
}: {
  icon: typeof RiBankLine;
  title: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-1.5 text-caption-1-semibold text-text-secondary">
          <Icon className="size-4 text-accent-600" aria-hidden />
          <span>{title}</span>
        </h3>
        {badge}
      </div>
      {children}
    </section>
  );
}

function ConsultantVisibilityControl({
  displayName,
  isHidden,
  canToggle,
  isToggling,
  onToggle,
  onView,
}: {
  displayName: string;
  isHidden: boolean;
  canToggle: boolean;
  isToggling: boolean;
  onToggle: () => void;
  onView: () => void;
}) {
  if (canToggle) {
    return (
      <TooltipTrigger delay={120}>
        <Focusable>
          <button
            type="button"
            role="switch"
            aria-checked={isHidden}
            disabled={isToggling}
            aria-label={
              isHidden
                ? `Click to unhide ${displayName} for branch`
                : `Click to hide ${displayName} from branch`
            }
            onClick={onToggle}
            className={cx(
              "relative inline-flex h-8 w-[54px] shrink-0 cursor-pointer items-center rounded-full border p-1 shadow-xs select-none",
              "transition-[background-color,border-color,color,box-shadow] duration-150 ease-out",
              "outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-border-focus-ring",
              "active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60",
              isHidden
                ? "border-status-yellow-text/30 bg-status-yellow-background hover:bg-ticket-detail-medium-hover"
                : "border-border-button-default bg-background-primary-default hover:border-border-button-hover hover:bg-background-primary-hover",
            )}
          >
            {/* Subtle track cue icons */}
            <RiEyeLine
              className={cx(
                "pointer-events-none absolute start-2 size-3.5 transition-opacity duration-150",
                isHidden ? "text-status-yellow-text opacity-60" : "opacity-0",
              )}
              aria-hidden
            />
            <RiEyeOffLine
              className={cx(
                "pointer-events-none absolute end-2 size-3.5 transition-opacity duration-150",
                isHidden ? "opacity-0" : "text-foreground-icon-tertiary opacity-70",
              )}
              aria-hidden
            />

            {/* Sliding tactile thumb with active status icon */}
            <span
              aria-hidden
              className={cx(
                "relative z-10 flex size-6 items-center justify-center rounded-full shadow-xs",
                "transition-[transform,background-color,color] duration-150 ease-out",
                isHidden
                  ? "translate-x-[22px] rtl:-translate-x-[22px] bg-background-primary-default text-status-yellow-text"
                  : "translate-x-0 bg-background-secondary-default text-foreground-icon-primary",
              )}
            >
              {isHidden ? (
                <RiEyeOffLine className="size-3.5" aria-hidden />
              ) : (
                <RiEyeLine className="size-3.5" aria-hidden />
              )}
            </span>
          </button>
        </Focusable>
        <Tooltip size="sm">
          {isHidden
            ? "Click to unhide — makes this consultant & their business visible to branch"
            : "Click to hide — hides this consultant & their business from branch & data entry"}
        </Tooltip>
      </TooltipTrigger>
    );
  }

  return (
    <TooltipTrigger delay={120}>
      <Focusable>
        <IconButton
          icon={isHidden ? RiEyeOffLine : RiEyeLine}
          size="small"
          aria-label={isHidden ? `View hidden consultant ${displayName}` : `View ${displayName}`}
          onClick={onView}
          className={cx(
            isHidden &&
              "border-status-yellow-text/30 bg-status-yellow-background text-status-yellow-text hover:border-status-yellow-text/45 hover:bg-ticket-detail-medium-hover active:bg-status-yellow-background",
          )}
        />
      </Focusable>
      <Tooltip size="sm">
        {isHidden
          ? "Hidden from branch (only Sharju can toggle) — click to open full consultant profile"
          : "Click to open full consultant profile"}
      </Tooltip>
    </TooltipTrigger>
  );
}

export default function ConsultantsPage() {
  const navigate = useNavigate();
  const toggleConsultantVisibility = useDataStore((state) => state.toggleConsultantVisibility);
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>("All");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [viewingConsultant, setViewingConsultant] = useState<Consultant | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [page, setPage] = useState(1);

  const drawerFade = useScrollFade();

  const currentUser = useAuthStore((state) => state.user);
  const activePerspective = useAuthStore((state) => state.activePerspective);
  const activeManagerBranchId = useAuthStore((state) => state.activeManagerBranchId);
  const activeManagerBranch = useAuthStore((state) => state.activeManagerBranch);

  const isRealAdmin =
    currentUser?.role === "admin" ||
    [
      "tomas@siroiforex.com",
      "surchanddsingh@siroiforex.com",
      "sharjuthoudam@siroiforex.com",
      "executive@siroiforex.com",
    ].includes(currentUser?.email?.toLowerCase() || "");
  const isSharju = isSharjuAccount(currentUser?.email);
  const isRealManager = currentUser?.role === "manager";

  const isAdmin = isRealAdmin && activePerspective === "admin";
  const isManager = isRealManager || (isRealAdmin && activePerspective === "manager");

  const managerBranchAccount = currentUser?.email
    ? BRANCH_ACCOUNTS[currentUser.email.toLowerCase()]
    : null;
  const managerBranchId = isRealManager
    ? currentUser?.branchId || managerBranchAccount?.branchId || ""
    : activeManagerBranchId || "b1";
  const managerBranchName = isRealManager
    ? managerBranchAccount?.branchName || currentUser?.latestLocation || "Branch"
    : activeManagerBranch || "Guwahati";

  const allowedAliases = useMemo(() => {
    if (!isManager) return null;
    if (managerBranchId && BRANCH_LOCATION_ALIASES[managerBranchId]) {
      return BRANCH_LOCATION_ALIASES[managerBranchId];
    }
    return [managerBranchName];
  }, [isManager, managerBranchId, managerBranchName]);

  useEffect(() => {
    void fetchConsultants();
    const channel = supabase
      .channel("consultants_roster_realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "consultants" },
        () => {
          void fetchConsultants();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [allowedAliases, isManager]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedBranchFilter, viewMode]);

  const fetchConsultants = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from("consultants")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false });

      if (isManager && allowedAliases && allowedAliases.length > 0) {
        query = query.in("associated_branch", allowedAliases);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching consultants:", error);
        toast.error("Could not load consultants", {
          id: "consultants-fetch-error",
          description: error.message,
        });
      } else if (data) {
        if (isManager) {
          const lowerAllowed = (allowedAliases || []).map((l) => l.toLowerCase());
          const scoped = data.filter((c: any) => {
            if (c.hidden_from_statehead) return false;
            if (lowerAllowed.length === 0) return true;
            return (
              lowerAllowed.includes((c.associated_branch || "").toLowerCase().trim()) ||
              lowerAllowed.includes((c.state || "").toLowerCase().trim()) ||
              lowerAllowed.some((al) => (c.associated_branch || "").toLowerCase().includes(al))
            );
          });
          setConsultants(scoped as Consultant[]);
        } else {
          setConsultants(data as Consultant[]);
        }
      }
    } catch (err) {
      console.error("Unexpected error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleVisibility = async (consultant: Consultant) => {
    if (!isSharju) return;
    const nextHidden = !Boolean(consultant.hidden_from_statehead);
    setTogglingId(consultant.id);
    const ok = await toggleConsultantVisibility(consultant.id, nextHidden);
    setTogglingId(null);
    if (ok) {
      setConsultants((prev) =>
        prev.map((c) =>
          c.id === consultant.id ? { ...c, hidden_from_statehead: nextHidden } : c,
        ),
      );
      setViewingConsultant((prev) =>
        prev && prev.id === consultant.id
          ? { ...prev, hidden_from_statehead: nextHidden }
          : prev,
      );
      toast.saved(
        nextHidden ? "Consultant hidden from State Head" : "Consultant visible to State Head",
        {
          description: nextHidden
            ? `${consultant.name} and their business are now hidden from State Heads & Branch Data Entry.`
            : `${consultant.name} and their business are now visible to their branch State Head.`,
        },
      );
    } else {
      toast.error("Action failed", {
        id: "consultant-visibility-error",
        description: "Could not update consultant visibility. Please try again.",
      });
    }
  };

  const handleCopy = (text: string, fieldKey: string, label: string) => {
    if (!text || text === "N/A") return;
    void navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    toast.saved(`${label} copied`, {
      id: `copy-${fieldKey}`,
      description: text,
    });
    setTimeout(() => {
      setCopiedField((prev) => (prev === fieldKey ? null : prev));
    }, 1800);
  };

  const handleDownloadDoc = async (path: string, fallbackName: string) => {
    if (!path) return;
    try {
      const { data, error } = await supabase.storage.from("consultant_docs").download(path);
      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url;
      a.download = path.split("/").pop() || fallbackName;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (e: any) {
      console.error("Error downloading file", e);
      toast.error("Download failed", {
        id: "consultant-doc-download-error",
        description: e?.message || "Could not download the requested KYC file.",
      });
    }
  };

  const handleExportExcel = () => {
    if (filteredConsultants.length === 0) return;
    try {
      const exportData = filteredConsultants.map((c) => ({
        Name: c.name,
        Email: c.email,
        Phone: c.phone,
        "Bank Name": getFormattedBankName(c.bank_name),
        "Account Number": c.account_number,
        "IFSC Code": c.ifsc_code,
        "Associated Branch": formatDisplayBranch(c.associated_branch),
        State: c.state,
        City: c.city || "",
        Pincode: c.pincode,
        Address: c.address,
        PAN: c.pan_number,
        Aadhar: c.aadhar_number,
        Status: c.status,
        "Onboarded Date": new Date(c.created_at).toLocaleDateString("en-IN"),
      }));
      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Consultants");
      const fileName = `Consultants_${isManager ? managerBranchName : selectedBranchFilter}.xlsx`;
      XLSX.writeFile(workbook, fileName);
      toast.saved("Excel exported", {
        id: "consultants-export-ok",
        description: `${filteredConsultants.length} consultants exported to ${fileName}.`,
      });
    } catch (err) {
      console.error("Export error:", err);
      toast.error("Export failed", {
        id: "consultants-export-err",
        description: "Failed to export Excel file.",
      });
    }
  };

  const branchCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of consultants) {
      const br = formatDisplayBranch(c.associated_branch);
      map[br] = (map[br] || 0) + 1;
    }
    return map;
  }, [consultants]);

  const uniqueBranches = useMemo(() => {
    return Object.keys(branchCounts).sort((a, b) => a.localeCompare(b));
  }, [branchCounts]);

  const filteredConsultants = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return consultants.filter((c) => {
      if (
        isAdmin &&
        selectedBranchFilter !== "All" &&
        formatDisplayBranch(c.associated_branch) !== selectedBranchFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (c.name?.toLowerCase() || "").includes(q) ||
        (c.phone?.toLowerCase() || "").includes(q) ||
        (c.email?.toLowerCase() || "").includes(q) ||
        (c.pan_number?.toLowerCase() || "").includes(q) ||
        (c.bank_name?.toLowerCase() || "").includes(q) ||
        (c.associated_branch?.toLowerCase() || "").includes(q) ||
        (c.state?.toLowerCase() || "").includes(q) ||
        (c.city?.toLowerCase() || "").includes(q)
      );
    });
  }, [consultants, searchQuery, selectedBranchFilter, isAdmin]);

  const pageSize = viewMode === "cards" ? 36 : 25;
  const totalPages = Math.max(1, Math.ceil(filteredConsultants.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedConsultants = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredConsultants.slice(start, start + pageSize);
  }, [filteredConsultants, safePage, pageSize]);

  const kpiStats = useMemo<Stat[]>(() => {
    const total = consultants.length;
    const verifiedCount = consultants.filter(
      (c) => Boolean(c.pan_number) && Boolean(c.bank_name || c.account_number),
    ).length;
    const verifiedPct = total > 0 ? `${Math.round((verifiedCount / total) * 100)}%` : "100%";
    const hiddenCount = consultants.filter((c) => Boolean(c.hidden_from_statehead)).length;
    const hasFilter = Boolean(searchQuery.trim() || selectedBranchFilter !== "All");

    return [
      {
        icon: RiUserStarLine,
        label: isManager ? `${managerBranchName} Consultants` : "Active Consultants",
        value: isLoading ? "—" : total.toLocaleString("en-IN"),
        delta: isManager ? "Branch scoped" : "Approved",
        deltaColor: "lime",
      },
      {
        icon: RiShieldCheckLine,
        label: "KYC & Bank Verified",
        value: isLoading ? "—" : verifiedPct,
        delta: `${verifiedCount}/${total || 0}`,
        deltaColor: "lime",
      },
      {
        icon: RiBuilding2Line,
        label: isManager ? "Assigned Branch" : "Regional Hubs",
        value: isLoading ? "—" : isManager ? "1" : String(Math.max(uniqueBranches.length, 4)),
        delta: hiddenCount > 0 && isAdmin ? `${hiddenCount} hidden` : isManager ? managerBranchName : "Active",
        deltaColor: "neutral",
      },
      {
        icon: RiFilter3Line,
        label: "Matching View",
        value: isLoading ? "—" : filteredConsultants.length.toLocaleString("en-IN"),
        delta: hasFilter ? "Filtered" : "All shown",
        deltaColor: hasFilter ? "lime" : "neutral",
      },
    ];
  }, [
    consultants,
    filteredConsultants.length,
    uniqueBranches.length,
    isLoading,
    isManager,
    isAdmin,
    managerBranchName,
    searchQuery,
    selectedBranchFilter,
  ]);

  const activeFiltersExist = Boolean(searchQuery.trim()) || selectedBranchFilter !== "All";

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedBranchFilter("All");
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-20">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-title-1-semibold tracking-tight text-text-primary">
              Branch Consultants
            </h1>
            {isManager && (
              <Chip variant="caption" color="lime" className="gap-1 py-0.5">
                <RiShieldCheckLine className="size-3.5" aria-hidden />
                <span>{managerBranchName} Scoped</span>
              </Chip>
            )}
          </div>
          {isManager && (
            <p className="mt-1 text-body-regular text-text-secondary">
              Approved business consultants linked directly to the {managerBranchName} branch.
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isSharju && isAdmin && (
            <Button
              variant="primary"
              size="small"
              leadingIcon={RiAddLine}
              onClick={() => navigate("/entry")}
            >
              Data Entry
            </Button>
          )}
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiRefreshLine}
            disabled={isLoading}
            onClick={() => void fetchConsultants()}
          >
            Refresh
          </Button>
          <Button
            variant={isSharju && isAdmin ? "secondary" : "primary"}
            size="small"
            leadingIcon={RiDownload2Line}
            disabled={filteredConsultants.length === 0}
            onClick={handleExportExcel}
          >
            Export Excel
          </Button>
        </div>
      </div>

      {/* BoardUI KPI Stat Cards */}
      <StatCards variant="plain" stats={kpiStats} columns={4} />

      {/* Main Directory Shell */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-4 sm:p-5">
        {/* Single-Row BoardUI Toolbar: Search, Location Dropdown, Icon-Only View Switcher */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 lg:max-w-xl">
            <SearchField
              aria-label="Search consultants"
              placeholder="Search name, phone, email, PAN, bank, branch, or city..."
              value={searchQuery}
              onChange={setSearchQuery}
              isLoading={isLoading}
              shape="pill"
              size="medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && uniqueBranches.length > 0 && (
              <div className="w-52">
                <Select
                  aria-label="Filter by location"
                  size="sm"
                  selectedKey={selectedBranchFilter}
                  onSelectionChange={(k) => setSelectedBranchFilter(String(k))}
                  className="w-full"
                  triggerClassName="h-9 w-full bg-background-primary-default"
                >
                  <SelectItem id="All" textValue={`All Locations (${consultants.length})`}>
                    <span className="flex w-full items-center justify-between gap-2">
                      <span>All Locations</span>
                      <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                        {consultants.length}
                      </span>
                    </span>
                  </SelectItem>
                  {uniqueBranches.map((br) => {
                    const count = branchCounts[br] || 0;
                    return (
                      <SelectItem key={br} id={br} textValue={`${br} (${count})`}>
                        <span className="flex w-full items-center justify-between gap-2">
                          <span className="truncate">{br}</span>
                          <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                            {count}
                          </span>
                        </span>
                      </SelectItem>
                    );
                  })}
                </Select>
              </div>
            )}

            <SegmentedControl
              aria-label="Consultants view layout"
              selectedKeys={[viewMode]}
              onSelectionChange={(keys) => {
                const next = [...(keys as Set<string>)][0] as ViewMode | undefined;
                if (next) setViewMode(next);
              }}
            >
              <SegmentedControlItem
                id="cards"
                aria-label="Cards view"
                className="px-2.5"
              >
                <RiLayoutGridLine className="size-4" aria-hidden />
              </SegmentedControlItem>
              <SegmentedControlItem
                id="table"
                aria-label="Table view"
                className="px-2.5"
              >
                <RiListCheck2 className="size-4" aria-hidden />
              </SegmentedControlItem>
            </SegmentedControl>

            {activeFiltersExist && (
              <Button variant="ghost" size="small" onClick={clearAllFilters}>
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Directory Body */}
        {isLoading ? (
          <div
            aria-busy="true"
            className="grid grid-cols-1 gap-3.5 pt-1 md:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 9 }, (_, i) => (
              <div
                key={i}
                className="flex flex-col gap-3 rounded-2xl border border-separator-border bg-background-secondary-default p-4"
              >
                <div className="flex items-center gap-3">
                  <Skeleton shape="circle" className="size-8 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton shape="text" className="h-4 w-3/4" />
                    <Skeleton shape="text" className="h-3 w-1/2" />
                  </div>
                </div>
                <SkeletonText lines={1} lineClassName="h-3" />
              </div>
            ))}
          </div>
        ) : filteredConsultants.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-separator-border bg-background-secondary-default px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-background-primary-default text-foreground-icon-secondary shadow-xs">
              <RiGroupLine className="size-6" aria-hidden />
            </span>
            <div className="flex max-w-md flex-col gap-1">
              <h2 className="text-headline-medium text-text-primary">
                No consultants found
              </h2>
              <p className="text-body-2-regular text-text-secondary">
                {searchQuery
                  ? `No consultants matched "${searchQuery}". Try another keyword or clear filters.`
                  : isManager
                    ? `No approved consultants are currently listed under ${managerBranchName}.`
                    : "No approved consultants match the selected filters."}
              </p>
            </div>
            {activeFiltersExist && (
              <Button variant="secondary" size="small" onClick={clearAllFilters}>
                Clear filters
              </Button>
            )}
          </div>
        ) : viewMode === "cards" ? (
          /* Minimized Soft-Grey BoardUI Consultant Cards */
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {paginatedConsultants.map((consultant) => {
              const displayName =
                formatCustomerName(consultant.name || "", true) || consultant.name || "Consultant";
              const formattedBank = getFormattedBankName(consultant.bank_name);
              const locationLabel = formatDisplayBranch(consultant.associated_branch);
              const formattedState = consultant.state
                ? formatCustomerName(consultant.state, true)
                : "";
              const showStateChip =
                Boolean(formattedState) &&
                formattedState.trim().toLowerCase() !== locationLabel.trim().toLowerCase();
              const isHidden = Boolean(consultant.hidden_from_statehead && isAdmin);

              return (
                <article
                  key={consultant.id}
                  onClick={() => setViewingConsultant(consultant)}
                  className="group flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4 transition-[background-color,border-color,box-shadow] duration-150 ease-out hover:border-border-button-hover hover:bg-background-secondary-hover hover:shadow-card"
                >
                  {/* Top Row: Avatar + Consultant Name + Bank Sublabel | Visibility Toggle / Status */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar
                        size="md"
                        color={getAvatarColor(displayName)}
                        initials={getInitials(displayName)}
                      />
                      <div className="min-w-0">
                        <h3
                          className="truncate text-headline-medium text-text-primary"
                          title={displayName}
                        >
                          {displayName}
                        </h3>
                        <p
                          className="truncate text-caption-1-regular text-text-secondary"
                          title={formattedBank || consultant.phone || ""}
                        >
                          {formattedBank || consultant.phone || "Approved Partner"}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ConsultantVisibilityControl
                        displayName={displayName}
                        isHidden={isHidden}
                        canToggle={isSharju && isAdmin}
                        isToggling={togglingId === consultant.id}
                        onToggle={() => void handleToggleVisibility(consultant)}
                        onView={() => setViewingConsultant(consultant)}
                      />
                    </div>
                  </div>

                  {/* Bottom Row: Status (Left) | State & Branch Location (Bottom-Right) */}
                  <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {isHidden ? (
                        <Chip variant="caption" color="yellow" className="gap-1 py-0.5">
                          <RiEyeOffLine className="size-3 shrink-0" aria-hidden />
                          <span>Hidden</span>
                        </Chip>
                      ) : (
                        <Chip variant="caption" color="lime" className="py-0.5">
                          Approved
                        </Chip>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {showStateChip && (
                        <Chip variant="caption" color="blue" className="max-w-[104px] truncate py-0.5">
                          {formattedState}
                        </Chip>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-md border border-separator-border bg-background-primary-default px-1.5 py-0.5 text-caption-1-medium text-text-secondary">
                        <RiMapPinLine className="size-3 shrink-0 text-accent-600" aria-hidden />
                        <span className="max-w-[116px] truncate">{locationLabel}</span>
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* Dense BoardUI Table View */
          <div className="overflow-x-auto rounded-2xl border border-border-table">
            <table className="w-full min-w-[820px] border-collapse text-start">
              <thead>
                <tr className="border-b border-border-table bg-background-secondary-default text-caption-1-semibold text-text-secondary">
                  <th className="px-4 py-3 text-start">Consultant</th>
                  <th className="px-3 py-3 text-start">Contact</th>
                  <th className="px-3 py-3 text-start">Bank Details</th>
                  <th className="px-3 py-3 text-start">Location</th>
                  <th className="px-3 py-3 text-start">Status</th>
                  <th className="px-4 py-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-table bg-background-primary-default">
                {paginatedConsultants.map((consultant) => {
                  const displayName =
                    formatCustomerName(consultant.name || "", true) || consultant.name || "Consultant";
                  const formattedBank = getFormattedBankName(consultant.bank_name);
                  const locationLabel = formatDisplayBranch(consultant.associated_branch);
                  const isHidden = Boolean(consultant.hidden_from_statehead && isAdmin);

                  return (
                    <tr
                      key={consultant.id}
                      onClick={() => setViewingConsultant(consultant)}
                      className="cursor-pointer transition-colors duration-150 hover:bg-background-secondary-hover"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            size="sm"
                            color={getAvatarColor(displayName)}
                            initials={getInitials(displayName)}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-body-2-medium text-text-primary">
                              {displayName}
                            </p>
                            {consultant.created_at && (
                              <p className="text-caption-2-regular tabular-nums text-text-tertiary">
                                Onboarded{" "}
                                {new Date(consultant.created_at).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <p
                          dir="ltr"
                          className="font-mono text-caption-1-medium tabular-nums text-text-primary"
                        >
                          {consultant.phone || "—"}
                        </p>
                        <p
                          dir="ltr"
                          className="max-w-[180px] truncate text-caption-2-regular text-text-tertiary"
                        >
                          {consultant.email || "No email"}
                        </p>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <BankIcon bankName={formattedBank} />
                          <div className="min-w-0">
                            <p className="max-w-[180px] truncate text-caption-1-semibold text-text-primary">
                              {formattedBank || "—"}
                            </p>
                            <p
                              dir="ltr"
                              className="font-mono text-caption-2-regular tabular-nums text-text-tertiary"
                            >
                              {consultant.account_number
                                ? `•••• ${consultant.account_number.slice(-4)}`
                                : "N/A"}
                              {consultant.ifsc_code ? ` · ${consultant.ifsc_code}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <p className="text-caption-1-semibold text-text-primary">
                          {locationLabel}
                        </p>
                        {consultant.state && (
                          <p className="text-caption-2-regular text-text-tertiary">
                            {formatCustomerName(consultant.state, true)}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        {isHidden ? (
                          <Chip variant="caption" color="yellow" className="gap-1 py-0.5">
                            <RiEyeOffLine className="size-3" aria-hidden />
                            <span>Hidden</span>
                          </Chip>
                        ) : (
                          <Chip variant="caption" color="lime" className="py-0.5">
                            Approved
                          </Chip>
                        )}
                      </td>

                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <ConsultantVisibilityControl
                            displayName={displayName}
                            isHidden={isHidden}
                            canToggle={isSharju && isAdmin}
                            isToggling={togglingId === consultant.id}
                            onToggle={() => void handleToggleVisibility(consultant)}
                            onView={() => setViewingConsultant(consultant)}
                          />
                          {isSharju && isAdmin && (
                            <TooltipTrigger delay={120}>
                              <Focusable>
                                <IconButton
                                  icon={RiArrowRightUpLine}
                                  size="small"
                                  aria-label={`Open ${displayName} profile`}
                                  onClick={() => setViewingConsultant(consultant)}
                                />
                              </Focusable>
                              <Tooltip size="sm">Click to open full consultant profile</Tooltip>
                            </TooltipTrigger>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer & BoardUI Pagination */}
        {!isLoading && filteredConsultants.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-separator-border pt-3 sm:flex-row">
            <p className="text-caption-1-regular tabular-nums text-text-secondary">
              Showing{" "}
              <span className="text-caption-1-semibold text-text-primary">
                {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredConsultants.length)}
              </span>{" "}
              of{" "}
              <span className="text-caption-1-semibold text-text-primary">
                {filteredConsultants.length.toLocaleString("en-IN")}
              </span>{" "}
              consultants
            </p>
            {totalPages > 1 && (
              <Pagination
                page={safePage}
                totalPages={totalPages}
                onChange={setPage}
                className="w-auto"
              />
            )}
          </div>
        )}
      </section>

      {/* BoardUI Expanded Consultant Profile Drawer with ScrollFade */}
      <Drawer
        isOpen={Boolean(viewingConsultant)}
        onOpenChange={(open) => {
          if (!open) setViewingConsultant(null);
        }}
        placement="end"
        size="lg"
        className="max-w-[560px]"
        aria-label="Consultant Profile Details"
      >
        {viewingConsultant && (() => {
          const displayName =
            formatCustomerName(viewingConsultant.name || "", true) ||
            viewingConsultant.name ||
            "Consultant Profile";
          const formattedBank = getFormattedBankName(viewingConsultant.bank_name);
          const locationLabel = formatDisplayBranch(viewingConsultant.associated_branch);
          const isHidden = Boolean(viewingConsultant.hidden_from_statehead && isAdmin);
          const cId = viewingConsultant.id;

          return (
            <div className="flex min-h-0 flex-1 flex-col">
              <DrawerHeader icon={RiUserStarLine} tone="primary" title={displayName}>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {isHidden ? (
                    <Chip variant="caption" color="yellow" className="gap-1 py-0.5">
                      <RiEyeOffLine className="size-3.5" aria-hidden />
                      <span>Hidden from Branch</span>
                    </Chip>
                  ) : (
                    <Chip variant="caption" color="lime" className="py-0.5">
                      Approved
                    </Chip>
                  )}
                  <Chip variant="caption" color="soft" className="gap-1 py-0.5">
                    <RiMapPinLine className="size-3 text-accent-600" aria-hidden />
                    <span>{locationLabel} Branch</span>
                  </Chip>
                  {viewingConsultant.state && (
                    <Chip variant="caption" color="blue" className="py-0.5">
                      {formatCustomerName(viewingConsultant.state, true)}
                    </Chip>
                  )}
                </div>
              </DrawerHeader>

              <div className="relative mt-3 flex min-h-0 flex-1 flex-col border-t border-separator-border bg-background-secondary-default">
                <div
                  onScroll={drawerFade.onScroll}
                  className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-6 py-5"
                >
                  {/* Contact & Territory */}
                  <DrawerSection icon={RiMapPinLine} title="Contact & Territory">
                    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-2">
                      <DetailField
                        label="Phone"
                        value={viewingConsultant.phone}
                        mono
                        ltr
                        isCopied={copiedField === `phone_${cId}`}
                        onCopy={() =>
                          handleCopy(viewingConsultant.phone, `phone_${cId}`, "Phone")
                        }
                      />
                      <DetailField
                        label="Email"
                        value={viewingConsultant.email}
                        ltr
                        isCopied={copiedField === `email_${cId}`}
                        onCopy={() =>
                          handleCopy(viewingConsultant.email, `email_${cId}`, "Email")
                        }
                      />
                      <DetailField label="Branch" value={locationLabel} />
                      <DetailField
                        label="State"
                        value={
                          viewingConsultant.state
                            ? formatCustomerName(viewingConsultant.state, true)
                            : undefined
                        }
                      />
                      <DetailField label="City" value={viewingConsultant.city} />
                      <DetailField
                        label="Onboarded"
                        value={
                          viewingConsultant.created_at
                            ? new Date(viewingConsultant.created_at).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                            : undefined
                        }
                        mono
                      />
                      {(viewingConsultant.address || viewingConsultant.pincode) && (
                        <div className="sm:col-span-2">
                          <span className="block text-caption-2-medium text-text-tertiary">
                            Address
                          </span>
                          <p className="mt-0.5 text-body-2-regular text-text-primary">
                            {[
                              viewingConsultant.address,
                              viewingConsultant.city,
                              viewingConsultant.state,
                              viewingConsultant.pincode
                                ? `PIN: ${viewingConsultant.pincode}`
                                : "",
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        </div>
                      )}
                    </div>
                  </DrawerSection>

                  {/* Bank Details */}
                  <DrawerSection icon={RiBankLine} title="Bank Account Details">
                    <div className="flex flex-col gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4">
                      <div className="flex items-center gap-2.5">
                        <BankIcon bankName={formattedBank} className="size-8" />
                        <div className="min-w-0">
                          <span className="block text-caption-2-medium text-text-tertiary">
                            Bank Name
                          </span>
                          <p className="truncate text-body-medium text-text-primary">
                            {formattedBank || "Not provided"}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-3 border-t border-separator-border pt-3 sm:grid-cols-2">
                        <DetailField
                          label="Account Number"
                          value={viewingConsultant.account_number}
                          mono
                          ltr
                          isCopied={copiedField === `acc_${cId}`}
                          onCopy={() =>
                            handleCopy(
                              viewingConsultant.account_number,
                              `acc_${cId}`,
                              "Account number",
                            )
                          }
                        />
                        <DetailField
                          label="IFSC Code"
                          value={viewingConsultant.ifsc_code?.toUpperCase()}
                          mono
                          ltr
                          isCopied={copiedField === `ifsc_${cId}`}
                          onCopy={() =>
                            handleCopy(
                              viewingConsultant.ifsc_code,
                              `ifsc_${cId}`,
                              "IFSC code",
                            )
                          }
                        />
                      </div>
                    </div>
                  </DrawerSection>

                  {/* KYC & Compliance Documents */}
                  <DrawerSection icon={RiFileTextLine} title="KYC & Documents">
                    <div className="flex flex-col gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <DetailField
                          label="PAN Number"
                          value={viewingConsultant.pan_number}
                          mono
                          ltr
                          isCopied={copiedField === `pan_${cId}`}
                          onCopy={() =>
                            handleCopy(viewingConsultant.pan_number, `pan_${cId}`, "PAN")
                          }
                        />
                        <DetailField
                          label="Aadhaar Number"
                          value={viewingConsultant.aadhar_number}
                          mono
                          ltr
                          isCopied={copiedField === `aadhar_${cId}`}
                          onCopy={() =>
                            handleCopy(
                              viewingConsultant.aadhar_number,
                              `aadhar_${cId}`,
                              "Aadhaar",
                            )
                          }
                        />
                      </div>

                      {(viewingConsultant.pan_file_url || viewingConsultant.aadhar_file_url) && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-separator-border pt-3">
                          {viewingConsultant.pan_file_url && (
                            <Button
                              variant="secondary"
                              size="small"
                              leadingIcon={RiDownload2Line}
                              onClick={() =>
                                void handleDownloadDoc(
                                  viewingConsultant.pan_file_url,
                                  `PAN_${viewingConsultant.name}`,
                                )
                              }
                            >
                              Download PAN Card
                            </Button>
                          )}
                          {viewingConsultant.aadhar_file_url && (
                            <Button
                              variant="secondary"
                              size="small"
                              leadingIcon={RiDownload2Line}
                              onClick={() =>
                                void handleDownloadDoc(
                                  viewingConsultant.aadhar_file_url,
                                  `Aadhaar_${viewingConsultant.name}`,
                                )
                              }
                            >
                              Download Aadhaar KYC
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </DrawerSection>
                </div>
                <ScrollFade
                  progress={drawerFade.progress}
                  surfaceClassName="from-background-secondary-default"
                />
              </div>

              <DrawerFooter className="flex items-center justify-between gap-3 border-t border-separator-border pt-4">
                {isSharju && isAdmin ? (
                  <TooltipTrigger delay={120}>
                    <Focusable>
                      <Button
                        variant="secondary"
                        size="small"
                        leadingIcon={
                          viewingConsultant.hidden_from_statehead ? RiEyeOffLine : RiEyeLine
                        }
                        disabled={togglingId === cId}
                        onClick={() => void handleToggleVisibility(viewingConsultant)}
                        className={cx(
                          viewingConsultant.hidden_from_statehead &&
                            "border-status-yellow-text/30 bg-status-yellow-background text-status-yellow-text hover:bg-ticket-detail-medium-hover",
                        )}
                      >
                        {togglingId === cId
                          ? "Saving..."
                          : viewingConsultant.hidden_from_statehead
                            ? "Hidden · Click to Unhide"
                            : "Visible · Hide from Branch"}
                      </Button>
                    </Focusable>
                    <Tooltip size="sm">
                      {viewingConsultant.hidden_from_statehead
                        ? "Click to unhide — makes this consultant & their business visible to branch"
                        : "Click to hide — hides this consultant & their business from branch & data entry"}
                    </Tooltip>
                  </TooltipTrigger>
                ) : (
                  <div />
                )}
                <Button
                  variant="primary"
                  size="small"
                  onClick={() => setViewingConsultant(null)}
                >
                  Close
                </Button>
              </DrawerFooter>
            </div>
          );
        })()}
      </Drawer>
    </div>
  );
}
