"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Focusable } from "react-aria-components";
import {
  RiAddLine,
  RiAlertLine,
  RiArrowLeftRightLine,
  RiBankLine,
  RiBriefcaseLine,
  RiBuilding2Line,
  RiCalculatorLine,
  RiCheckLine,
  RiEditLine,
  RiExternalLinkLine,
  RiEyeLine,
  RiFileCopyLine,
  RiFileTextLine,
  RiFilter3Line,
  RiGroupLine,
  RiHome4Line,
  RiLayoutGridLine,
  RiListCheck2,
  RiMapPinLine,
  RiRefreshLine,
  RiShieldCheckLine,
  RiUser3Line,
  RiUserStarLine,
} from "@remixicon/react";
import { supabase } from "@/lib/supabase";
import { useAuthStore, BRANCH_ACCOUNTS, isSharjuAccount } from "@/store/useAuthStore";
import { useDataStore, isCustomerFromHiddenConsultant } from "@/store/useDataStore";
import { EditCustomerDialog } from "@/components/EditCustomerDialog";
import {
  ShiftCustomerBranchDialog,
  DEFAULT_BRANCH_OPTIONS,
  normalizeCustomerBranchKey,
} from "@/components/ShiftCustomerBranchDialog";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip, type ChipColor } from "@/components/base/badges/chip";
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
import { formatCustomerName } from "@/utils/formatCustomerName";
import { cx } from "@/utils/cx";

type CustomerData = {
  id: string;
  created_at: string;
  pan_number: string;
  customer_name: string;
  customer_type?: string;
  category?: string;
  product?: string;
  amount?: number;
  phone_number: string;
  email_id: string;
  entry_person_name: string;
  entry_location: string;
  association_date: string;
  city: string;
  eligibility_skip_reason?: string | null;
  loan_eligibility?: any;
  business_pan?: string | null;
  gst_number?: string | null;
  cin_number?: string | null;
  udyam_number?: string | null;
  business_details?: any;
  consultant_name?: string | null;
  consultant_email?: string | null;
  [key: string]: any;
};

type ViewMode = "cards" | "table";

const BRANCH_LOCATION_ALIASES: Record<string, string[]> = {
  b1: ["Guwahati", "Guwahati (HO)", "HO"],
  b2: ["Manipur", "Imphal"],
  b3: ["Itanagar", "Arunachal Pradesh"],
  b4: ["Nagaland & Mizoram", "Nagaland", "Mizoram", "Dimapur", "Aizawl"],
};

const PRODUCT_FILTER_OPTIONS = [
  { id: "all", label: "All Products" },
  { id: "loans", label: "Loans" },
  { id: "forex", label: "Forex" },
  { id: "insurance", label: "Insurance" },
  { id: "consultancy", label: "Consultancy" },
  { id: "investments", label: "Investments" },
] as const;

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

function normalizeCategoryKey(customer: CustomerData): string {
  const raw = String(customer.customer_type || customer.category || "").toLowerCase().trim();
  if (raw.includes("loan")) return "loans";
  if (raw.includes("forex")) return "forex";
  if (raw.includes("insur")) return "insurance";
  if (raw.includes("consult")) return "consultancy";
  if (raw.includes("invest")) return "investments";
  return raw || "other";
}

function getCategoryChipColor(customer: CustomerData): ChipColor {
  const key = normalizeCategoryKey(customer);
  if (key === "loans") return "cyan";
  if (key === "forex") return "purple";
  if (key === "insurance") return "lime";
  if (key === "consultancy") return "blue";
  if (key === "investments") return "orange";
  return "soft";
}

function formatDisplayLocation(raw?: string | null): string {
  const clean = (raw || "").trim();
  const lower = clean.toLowerCase();
  if (!clean || lower === "ho" || lower === "guwahati (ho)" || lower === "ghy") {
    return "Guwahati";
  }
  return clean;
}

function formatInr(value: number | string | null | undefined): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "₹0";
  return `₹${Math.round(num).toLocaleString("en-IN")}`;
}

function DetailField({
  label,
  value,
  mono = false,
  ltr = false,
  className,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
  ltr?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("min-w-0", className)}>
      <span className="block text-caption-2-medium text-text-tertiary">{label}</span>
      <span
        dir={ltr ? "ltr" : undefined}
        className={cx(
          "mt-0.5 block truncate text-body-2-medium text-text-primary",
          mono && "font-mono tabular-nums",
        )}
      >
        {value || "N/A"}
      </span>
    </div>
  );
}

function DrawerSection({
  icon: Icon,
  title,
  badge,
  children,
}: {
  icon: typeof RiUser3Line;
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

export default function CustomersPage() {
  const navigate = useNavigate();
  const hiddenConsultantLookup = useDataStore((state) => state.hiddenConsultantLookup);
  const [customers, setCustomers] = useState<CustomerData[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<CustomerData | null>(null);
  const [shiftingCustomer, setShiftingCustomer] = useState<CustomerData | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<CustomerData | null>(null);
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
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

  const allowedLocations = useMemo(() => {
    if (!isManager) return null;
    if (managerBranchId && BRANCH_LOCATION_ALIASES[managerBranchId]) {
      return BRANCH_LOCATION_ALIASES[managerBranchId];
    }
    return [managerBranchName];
  }, [isManager, managerBranchId, managerBranchName]);

  useEffect(() => {
    void fetchCustomers();
  }, [allowedLocations]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, branchFilter, categoryFilter, viewMode]);

  const fetchCustomers = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from("customer_data")
        .select("*")
        .order("created_at", { ascending: false });

      if (isManager && allowedLocations && allowedLocations.length > 0) {
        query = query.in("entry_location", allowedLocations);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching customers:", error);
        toast.error("Could not load customers", {
          id: "customers-fetch-error",
          description: error.message,
        });
      } else if (data) {
        if (isManager && allowedLocations && allowedLocations.length > 0) {
          const lowerAllowed = allowedLocations.map((l) => l.toLowerCase());
          const scoped = data.filter(
            (c) =>
              lowerAllowed.includes((c.entry_location || "").toLowerCase().trim()) ||
              lowerAllowed.some((al) => (c.entry_location || "").toLowerCase().includes(al)),
          );
          setCustomers(scoped);
        } else {
          setCustomers(data);
        }
      }
    } catch (err) {
      console.error("Unexpected error:", err);
    } finally {
      setIsLoading(false);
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

  const visibleCustomers = useMemo(() => {
    if (!isManager) return customers;
    return customers.filter((c) => !isCustomerFromHiddenConsultant(c, hiddenConsultantLookup));
  }, [customers, isManager, hiddenConsultantLookup]);

  const branchCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of visibleCustomers) {
      const key = normalizeCustomerBranchKey(c.entry_location || "HO");
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [visibleCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return visibleCustomers.filter((c) => {
      if (isAdmin && branchFilter !== "all") {
        const custBranchKey = normalizeCustomerBranchKey(c.entry_location || "HO");
        if (custBranchKey !== branchFilter) return false;
      }
      if (categoryFilter !== "all" && normalizeCategoryKey(c) !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (c.customer_name?.toLowerCase() || "").includes(q) ||
        (c.pan_number?.toLowerCase() || "").includes(q) ||
        (c.phone_number?.toLowerCase() || "").includes(q) ||
        (c.email_id?.toLowerCase() || "").includes(q) ||
        (c.entry_person_name?.toLowerCase() || "").includes(q) ||
        (c.entry_location?.toLowerCase() || "").includes(q) ||
        (c.product?.toLowerCase() || "").includes(q) ||
        (c.channel_partner?.toLowerCase() || "").includes(q) ||
        (c.tracking_number?.toLowerCase() || "").includes(q) ||
        (c.gst_number?.toLowerCase() || "").includes(q) ||
        (c.eligibility_skip_reason?.toLowerCase() || "").includes(q) ||
        (c.loan_eligibility?.skip_reason?.toLowerCase() || "").includes(q)
      );
    });
  }, [visibleCustomers, searchQuery, isAdmin, branchFilter, categoryFilter]);

  const pageSize = viewMode === "cards" ? 36 : 25;
  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCustomers.slice(start, start + pageSize);
  }, [filteredCustomers, safePage, pageSize]);

  const kpiStats = useMemo<Stat[]>(() => {
    const total = visibleCustomers.length;
    const loanCount = visibleCustomers.filter((c) => normalizeCategoryKey(c) === "loans").length;
    const loanShare = total > 0 ? `${Math.round((loanCount / total) * 100)}%` : "0%";
    const assessedCount = visibleCustomers.filter(
      (c) => Boolean(c.loan_eligibility?.results?.grossEligibleLoan),
    ).length;
    const skippedCount = visibleCustomers.filter(
      (c) => Boolean(c.eligibility_skip_reason || c.loan_eligibility?.skipped),
    ).length;
    const hasFilter = Boolean(
      searchQuery.trim() || branchFilter !== "all" || categoryFilter !== "all",
    );

    return [
      {
        icon: RiGroupLine,
        label: isManager ? `${managerBranchName} Profiles` : "Active Profiles",
        value: isLoading ? "—" : total.toLocaleString("en-IN"),
        delta: isManager ? "Branch scoped" : "All branches",
        deltaColor: "neutral",
      },
      {
        icon: RiBankLine,
        label: "Loan Profiles",
        value: isLoading ? "—" : loanCount.toLocaleString("en-IN"),
        delta: loanShare,
        deltaColor: loanCount > 0 ? "lime" : "neutral",
      },
      {
        icon: RiCalculatorLine,
        label: "Eligibility Assessed",
        value: isLoading ? "—" : assessedCount.toLocaleString("en-IN"),
        delta: skippedCount > 0 ? `${skippedCount} skipped` : "Verified",
        deltaColor: skippedCount > 0 ? "neutral" : "lime",
      },
      {
        icon: RiFilter3Line,
        label: "Matching View",
        value: isLoading ? "—" : filteredCustomers.length.toLocaleString("en-IN"),
        delta: hasFilter ? "Filtered" : "All shown",
        deltaColor: hasFilter ? "lime" : "neutral",
      },
    ];
  }, [
    visibleCustomers,
    filteredCustomers.length,
    isLoading,
    isManager,
    managerBranchName,
    searchQuery,
    branchFilter,
    categoryFilter,
  ]);

  const activeFiltersExist =
    Boolean(searchQuery.trim()) || branchFilter !== "all" || categoryFilter !== "all";

  const clearAllFilters = () => {
    setSearchQuery("");
    setBranchFilter("all");
    setCategoryFilter("all");
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-20">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-title-1-semibold tracking-tight text-text-primary">
              Customer Portfolio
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
              Real-time customer registrations logged for the {managerBranchName} branch.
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
            onClick={() => void fetchCustomers()}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* BoardUI KPI Stat Cards */}
      <StatCards variant="plain" stats={kpiStats} columns={4} />

      {/* Main Directory Container */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-4 sm:p-5">
        {/* Single-Row BoardUI Toolbar: Search, Location Dropdown, Product Dropdown, Icon-Only View Switcher */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 lg:max-w-xl">
            <SearchField
              aria-label="Search customers"
              placeholder="Search name, PAN, phone, email, branch, channel, or tracking #..."
              value={searchQuery}
              onChange={setSearchQuery}
              isLoading={isLoading}
              shape="pill"
              size="medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <div className="w-52">
                <Select
                  aria-label="Filter by location"
                  size="sm"
                  selectedKey={branchFilter}
                  onSelectionChange={(k) => setBranchFilter(String(k))}
                  className="w-full"
                  triggerClassName="h-9 w-full bg-background-primary-default"
                >
                  <SelectItem
                    id="all"
                    textValue={`All Locations (${visibleCustomers.length})`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span>All Locations</span>
                      <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                        {visibleCustomers.length}
                      </span>
                    </span>
                  </SelectItem>
                  {DEFAULT_BRANCH_OPTIONS.map((b) => {
                    const bKey = normalizeCustomerBranchKey(b.name);
                    const count = branchCounts[bKey] || 0;
                    return (
                      <SelectItem
                        key={b.id}
                        id={bKey}
                        textValue={`${b.name} (${count})`}
                      >
                        <span className="flex w-full items-center justify-between gap-2">
                          <span className="truncate">{b.name}</span>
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

            <div className="w-40">
              <Select
                aria-label="Filter by product"
                size="sm"
                selectedKey={categoryFilter}
                onSelectionChange={(k) => setCategoryFilter(String(k))}
                className="w-full"
                triggerClassName="h-9 w-full bg-background-primary-default"
              >
                {PRODUCT_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.id} id={opt.id} textValue={opt.label}>
                    {opt.label}
                  </SelectItem>
                ))}
              </Select>
            </div>

            <SegmentedControl
              aria-label="Portfolio view layout"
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
        ) : filteredCustomers.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-separator-border bg-background-secondary-default px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-background-primary-default text-foreground-icon-secondary shadow-xs">
              <RiGroupLine className="size-6" aria-hidden />
            </span>
            <div className="flex max-w-md flex-col gap-1">
              <h2 className="text-headline-medium text-text-primary">
                No customer profiles found
              </h2>
              <p className="text-body-2-regular text-text-secondary">
                {searchQuery
                  ? `No profiles matched "${searchQuery}". Try another name, PAN, phone number, or clear filters.`
                  : isManager
                    ? `No customer profiles have been logged for ${managerBranchName} yet.`
                    : "No customer profiles match the selected filters."}
              </p>
            </div>
            {activeFiltersExist && (
              <Button variant="secondary" size="small" onClick={clearAllFilters}>
                Clear filters
              </Button>
            )}
          </div>
        ) : viewMode === "cards" ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {paginatedCustomers.map((customer) => {
              const customerId = customer.id || customer.pan_number;
              const displayName =
                formatCustomerName(customer.customer_name || "", true) || "Unnamed Record";
              const productTypeLabel = customer.customer_type || customer.category || "";
              const locationLabel = formatDisplayLocation(customer.entry_location);

              return (
                <article
                  key={customerId}
                  onClick={() => setViewingCustomer(customer)}
                  className="group flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4 transition-[background-color,border-color,box-shadow] duration-150 ease-out hover:border-border-button-hover hover:bg-background-secondary-hover hover:shadow-card"
                >
                  {/* Top Row: Avatar + Name + Product Sublabel | Action Icons */}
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
                        {customer.product && (
                          <p
                            className="truncate text-caption-1-regular text-text-secondary"
                            title={customer.product}
                          >
                            {customer.product}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <TooltipTrigger delay={120}>
                        <Focusable>
                          <IconButton
                            icon={RiEyeLine}
                            size="small"
                            aria-label={`View ${displayName}`}
                            onClick={() => setViewingCustomer(customer)}
                          />
                        </Focusable>
                        <Tooltip size="sm">Click to open full customer profile</Tooltip>
                      </TooltipTrigger>
                      {isAdmin && (
                        <>
                          <TooltipTrigger delay={120}>
                            <Focusable>
                              <IconButton
                                icon={RiArrowLeftRightLine}
                                size="small"
                                aria-label={`Shift branch for ${displayName}`}
                                onClick={() => setShiftingCustomer(customer)}
                              />
                            </Focusable>
                            <Tooltip size="sm">Click to shift customer to another branch</Tooltip>
                          </TooltipTrigger>
                          <TooltipTrigger delay={120}>
                            <Focusable>
                              <IconButton
                                icon={RiEditLine}
                                size="small"
                                aria-label={`Edit ${displayName}`}
                                onClick={() => setEditingCustomer(customer)}
                              />
                            </Focusable>
                            <Tooltip size="sm">Click to edit customer profile</Tooltip>
                          </TooltipTrigger>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Bottom Row: Amount (Left) | Product Type & Location (Bottom-Right) */}
                  <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {customer.amount != null && Number(customer.amount) > 0 ? (
                        <Chip
                          variant="caption"
                          color="lime"
                          className="py-0.5 font-mono tabular-nums"
                        >
                          {formatInr(customer.amount)}
                        </Chip>
                      ) : (
                        <span className="text-caption-2-regular text-text-tertiary">
                          Click to expand
                        </span>
                      )}
                    </div>

                    <div
                      className="flex shrink-0 items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {productTypeLabel && (
                        <Chip
                          variant="caption"
                          color={getCategoryChipColor(customer)}
                          className="py-0.5"
                        >
                          {productTypeLabel}
                        </Chip>
                      )}
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => setShiftingCustomer(customer)}
                          title="Shift customer branch"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-separator-border bg-background-primary-default px-1.5 py-0.5 text-caption-1-medium text-text-secondary transition-colors duration-150 hover:border-border-button-hover hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                        >
                          <RiMapPinLine
                            className="size-3 shrink-0 text-accent-600"
                            aria-hidden
                          />
                          <span className="max-w-[116px] truncate">{locationLabel}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-separator-border bg-background-primary-default px-1.5 py-0.5 text-caption-1-medium text-text-secondary">
                          <RiMapPinLine
                            className="size-3 shrink-0 text-accent-600"
                            aria-hidden
                          />
                          <span className="max-w-[116px] truncate">{locationLabel}</span>
                        </span>
                      )}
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
                  <th className="px-4 py-3 text-start">Customer</th>
                  <th className="px-3 py-3 text-start">Category &amp; Product</th>
                  <th className="px-3 py-3 text-end">Amount / Eligibility</th>
                  <th className="px-3 py-3 text-start">Contact</th>
                  <th className="px-3 py-3 text-start">Branch &amp; Owner</th>
                  <th className="px-4 py-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-table bg-background-primary-default">
                {paginatedCustomers.map((customer) => {
                  const customerId = customer.id || customer.pan_number;
                  const displayName =
                    formatCustomerName(customer.customer_name || "", true) || "Unnamed Record";
                  const eligibleLoanAmt = customer.loan_eligibility?.results?.grossEligibleLoan;
                  const isSkipped = Boolean(
                    customer.eligibility_skip_reason || customer.loan_eligibility?.skipped,
                  );

                  return (
                    <tr
                      key={customerId}
                      className="transition-colors duration-150 hover:bg-background-secondary-hover"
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
                            <button
                              type="button"
                              dir="ltr"
                              onClick={() =>
                                handleCopy(customer.pan_number, `pan_${customerId}`, "PAN")
                              }
                              className="cursor-pointer font-mono text-caption-2-medium text-text-tertiary hover:text-text-primary"
                            >
                              {customer.pan_number || "PAN Pending"}
                            </button>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {customer.customer_type && (
                            <Chip
                              variant="caption"
                              color={getCategoryChipColor(customer)}
                              className="py-0.5"
                            >
                              {customer.customer_type}
                            </Chip>
                          )}
                          {customer.product && (
                            <span className="text-caption-1-regular text-text-secondary">
                              {customer.product}
                            </span>
                          )}
                        </div>
                        {customer.channel_partner && (
                          <p className="mt-0.5 text-caption-2-regular text-text-tertiary">
                            {customer.channel_partner}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3 text-end tabular-nums">
                        {customer.amount != null && Number(customer.amount) > 0 ? (
                          <p className="font-mono text-body-2-medium text-text-primary">
                            {formatInr(customer.amount)}
                          </p>
                        ) : (
                          <p className="text-caption-1-regular text-text-tertiary">—</p>
                        )}
                        {eligibleLoanAmt ? (
                          <p className="text-caption-2-medium text-status-lime-text">
                            Eligible {formatInr(eligibleLoanAmt)}
                          </p>
                        ) : isSkipped ? (
                          <p className="text-caption-2-medium text-status-yellow-text">
                            Eligibility skipped
                          </p>
                        ) : null}
                      </td>

                      <td className="px-3 py-3">
                        <p
                          dir="ltr"
                          className="font-mono text-caption-1-medium tabular-nums text-text-primary"
                        >
                          {customer.phone_number || "—"}
                        </p>
                        <p
                          dir="ltr"
                          className="max-w-[180px] truncate text-caption-2-regular text-text-tertiary"
                        >
                          {customer.email_id || "No email"}
                        </p>
                      </td>

                      <td className="px-3 py-3">
                        <p className="text-caption-1-semibold text-text-primary">
                          {formatDisplayLocation(customer.entry_location)}
                        </p>
                        <p className="text-caption-2-regular text-text-tertiary">
                          {customer.entry_person_name || "System"}
                          {customer.association_date ? ` · ${customer.association_date}` : ""}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <TooltipTrigger delay={120}>
                            <Focusable>
                              <IconButton
                                icon={RiEyeLine}
                                size="small"
                                aria-label={`View ${displayName}`}
                                onClick={() => setViewingCustomer(customer)}
                              />
                            </Focusable>
                            <Tooltip size="sm">Click to open full customer profile</Tooltip>
                          </TooltipTrigger>
                          {isAdmin && (
                            <>
                              <TooltipTrigger delay={120}>
                                <Focusable>
                                  <IconButton
                                    icon={RiArrowLeftRightLine}
                                    size="small"
                                    aria-label={`Shift branch for ${displayName}`}
                                    onClick={() => setShiftingCustomer(customer)}
                                  />
                                </Focusable>
                                <Tooltip size="sm">Click to shift customer to another branch</Tooltip>
                              </TooltipTrigger>
                              <TooltipTrigger delay={120}>
                                <Focusable>
                                  <IconButton
                                    icon={RiEditLine}
                                    size="small"
                                    aria-label={`Edit ${displayName}`}
                                    onClick={() => setEditingCustomer(customer)}
                                  />
                                </Focusable>
                                <Tooltip size="sm">Click to edit customer profile</Tooltip>
                              </TooltipTrigger>
                            </>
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
        {!isLoading && filteredCustomers.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-separator-border pt-3 sm:flex-row">
            <p className="text-caption-1-regular tabular-nums text-text-secondary">
              Showing{" "}
              <span className="text-caption-1-semibold text-text-primary">
                {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredCustomers.length)}
              </span>{" "}
              of{" "}
              <span className="text-caption-1-semibold text-text-primary">
                {filteredCustomers.length.toLocaleString("en-IN")}
              </span>{" "}
              profiles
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

      {/* Edit Customer Dialog */}
      {editingCustomer && (
        <EditCustomerDialog
          customer={editingCustomer}
          onClose={() => setEditingCustomer(null)}
          onSuccess={() => {
            setEditingCustomer(null);
            void fetchCustomers();
          }}
        />
      )}

      {/* Quick Shift Customer Branch Dialog (Admin-only) */}
      {shiftingCustomer && isAdmin && (
        <ShiftCustomerBranchDialog
          customer={shiftingCustomer}
          onClose={() => setShiftingCustomer(null)}
          onSuccess={(updated) => {
            setCustomers((prev) =>
              prev.map((c) =>
                c.id === updated.id
                  ? {
                      ...c,
                      entry_location: updated.entry_location,
                      manager_name: updated.manager_name,
                      consultant_name: updated.consultant_name,
                    }
                  : c,
              ),
            );
            setViewingCustomer((prev) =>
              prev && prev.id === updated.id
                ? {
                    ...prev,
                    entry_location: updated.entry_location,
                    manager_name: updated.manager_name,
                    consultant_name: updated.consultant_name,
                  }
                : prev,
            );
            setShiftingCustomer(null);
            void fetchCustomers();
          }}
        />
      )}

      {/* BoardUI Customer Profile Drawer with ScrollFade */}
      <Drawer
        isOpen={Boolean(viewingCustomer)}
        onOpenChange={(open) => {
          if (!open) setViewingCustomer(null);
        }}
        placement="end"
        size="lg"
        className="max-w-[640px]"
        aria-label="Customer Profile Details"
      >
        {viewingCustomer && (
          <div className="flex min-h-0 flex-1 flex-col">
            <DrawerHeader
              icon={RiUser3Line}
              tone="primary"
              title={
                formatCustomerName(viewingCustomer.customer_name || "", true) || "Customer Profile"
              }
            >
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {viewingCustomer.pan_number && (
                  <button
                    type="button"
                    dir="ltr"
                    onClick={() =>
                      handleCopy(
                        viewingCustomer.pan_number,
                        `drawer_pan_${viewingCustomer.id || viewingCustomer.pan_number}`,
                        "PAN",
                      )
                    }
                    title="Click to copy PAN"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-separator-border bg-background-secondary-default px-2 py-0.5 font-mono text-caption-1-medium text-text-primary transition-colors duration-150 hover:border-border-button-hover outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    <span>PAN: {viewingCustomer.pan_number}</span>
                    {copiedField ===
                    `drawer_pan_${viewingCustomer.id || viewingCustomer.pan_number}` ? (
                      <RiCheckLine className="size-3.5 text-status-lime-text" aria-hidden />
                    ) : (
                      <RiFileCopyLine
                        className="size-3.5 text-foreground-icon-tertiary"
                        aria-hidden
                      />
                    )}
                  </button>
                )}
                {viewingCustomer.customer_type && (
                  <Chip
                    variant="caption"
                    color={getCategoryChipColor(viewingCustomer)}
                    className="py-0.5"
                  >
                    {viewingCustomer.customer_type}
                  </Chip>
                )}
                {viewingCustomer.product && (
                  <Chip variant="caption" color="soft" className="py-0.5">
                    {viewingCustomer.product}
                  </Chip>
                )}
                {viewingCustomer.amount != null && Number(viewingCustomer.amount) > 0 && (
                  <Chip
                    variant="caption"
                    color="lime"
                    className="font-mono tabular-nums py-0.5"
                  >
                    {formatInr(viewingCustomer.amount)}
                  </Chip>
                )}
              </div>
            </DrawerHeader>

            {/* Scrollable Drawer Body with BoardUI Progressive Top ScrollFade */}
            <div className="relative mt-3 flex min-h-0 flex-1 flex-col border-t border-separator-border bg-background-secondary-default">
              <div
                onScroll={drawerFade.onScroll}
                className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-6 py-5"
              >
                {/* Primary Contact & Identity */}
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-3">
                  <div className="min-w-0">
                    <span className="block text-caption-2-medium text-text-tertiary">PAN Number</span>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        dir="ltr"
                        className="truncate font-mono text-body-2-medium text-text-primary"
                      >
                        {viewingCustomer.pan_number || "N/A"}
                      </span>
                      {viewingCustomer.pan_number && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              viewingCustomer.pan_number,
                              `drawer_card_pan_${viewingCustomer.id || viewingCustomer.pan_number}`,
                              "PAN",
                            )
                          }
                          aria-label="Copy PAN number"
                          className="shrink-0 cursor-pointer text-foreground-icon-tertiary hover:text-text-primary"
                        >
                          {copiedField ===
                          `drawer_card_pan_${viewingCustomer.id || viewingCustomer.pan_number}` ? (
                            <RiCheckLine className="size-3.5 text-status-lime-text" aria-hidden />
                          ) : (
                            <RiFileCopyLine className="size-3.5" aria-hidden />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-caption-2-medium text-text-tertiary">Phone</span>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        dir="ltr"
                        className="truncate font-mono text-body-2-medium tabular-nums text-text-primary"
                      >
                        {viewingCustomer.phone_number || "N/A"}
                      </span>
                      {viewingCustomer.phone_number && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              viewingCustomer.phone_number,
                              `drawer_phone_${viewingCustomer.id || viewingCustomer.pan_number}`,
                              "Phone",
                            )
                          }
                          aria-label="Copy phone number"
                          className="shrink-0 cursor-pointer text-foreground-icon-tertiary hover:text-text-primary"
                        >
                          {copiedField ===
                          `drawer_phone_${viewingCustomer.id || viewingCustomer.pan_number}` ? (
                            <RiCheckLine className="size-3.5 text-status-lime-text" aria-hidden />
                          ) : (
                            <RiFileCopyLine className="size-3.5" aria-hidden />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <DetailField label="Email" value={viewingCustomer.email_id} ltr />
                  {(normalizeCategoryKey(viewingCustomer) === "loans" ||
                    viewingCustomer.aadhar_number) && (
                    <DetailField
                      label="Aadhaar"
                      value={viewingCustomer.aadhar_number}
                      mono
                      ltr
                    />
                  )}
                  <DetailField
                    label="Branch"
                    value={formatDisplayLocation(viewingCustomer.entry_location)}
                  />
                  <DetailField
                    label="Association Date"
                    value={viewingCustomer.association_date}
                    mono
                  />
                  <DetailField
                    label="Entered By"
                    value={viewingCustomer.entry_person_name}
                  />
                </div>

                {/* Loan Extended Info */}
                {(normalizeCategoryKey(viewingCustomer) === "loans" ||
                  viewingCustomer.father_name ||
                  viewingCustomer.designation ||
                  viewingCustomer.salary_bank_name) && (
                  <>
                    {/* Family & Personal */}
                    <DrawerSection icon={RiGroupLine} title="Family & Personal">
                      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-3">
                        <DetailField
                          label="Father's Name"
                          value={viewingCustomer.father_name}
                        />
                        <DetailField
                          label="Mother's Name"
                          value={viewingCustomer.mother_name}
                        />
                        <DetailField label="DOB" value={viewingCustomer.birthday} mono />
                        <DetailField
                          label="Marital Status"
                          value={viewingCustomer.marital_status}
                        />
                        {viewingCustomer.spouse_name && (
                          <DetailField
                            label="Spouse Name"
                            value={viewingCustomer.spouse_name}
                          />
                        )}
                        <DetailField
                          label="Education"
                          value={viewingCustomer.education_qualification}
                        />
                      </div>
                    </DrawerSection>

                    {/* Business Entity & Statutory Details */}
                    {(viewingCustomer.business_details ||
                      viewingCustomer.business_pan ||
                      viewingCustomer.gst_number ||
                      viewingCustomer.cin_number ||
                      viewingCustomer.udyam_number) &&
                      (() => {
                        const bd = viewingCustomer.business_details || {};
                        const bizPan = viewingCustomer.business_pan || bd.business_pan;
                        const gst = viewingCustomer.gst_number || bd.gst_number;
                        const cin = viewingCustomer.cin_number || bd.cin_number;
                        const udyam = viewingCustomer.udyam_number || bd.udyam_number;
                        const acctType =
                          bd.business_account_type === "cc_od"
                            ? "Cash Credit (CC) / OD"
                            : "Current Account";

                        return (
                          <DrawerSection
                            icon={RiBuilding2Line}
                            title="Business Entity & Statutory Details"
                            badge={
                              bd.vintage_label ? (
                                <Chip variant="caption" color="lime" className="py-0.5">
                                  {bd.vintage_label} vintage
                                </Chip>
                              ) : undefined
                            }
                          >
                            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-3">
                              <DetailField label="Entity Type" value={bd.entity_type} />
                              <DetailField
                                label="Business PAN"
                                value={bizPan}
                                mono
                                ltr
                              />
                              <DetailField
                                label="GSTIN"
                                value={bd.not_gst_registered ? "Not Registered" : gst}
                                mono
                                ltr
                              />
                              <DetailField label="CIN / LLPIN" value={cin} mono ltr />
                              <DetailField label="Udyam / MSME" value={udyam} mono ltr />
                              <DetailField
                                label="Trade License"
                                value={bd.trade_license_number}
                                mono
                                ltr
                              />
                              <DetailField label="Sector" value={bd.business_sector} />
                              <DetailField
                                label="Industry"
                                value={bd.industry_category}
                              />
                              <DetailField
                                label="Premises"
                                value={bd.premises_ownership}
                              />
                              {bd.annual_turnover != null && (
                                <DetailField
                                  label="Annual Turnover"
                                  value={formatInr(bd.annual_turnover)}
                                  mono
                                />
                              )}
                              <DetailField label="Account Type" value={acctType} />
                              {bd.business_account_type === "cc_od" &&
                                (bd.cc_sanctioned_limit || bd.cc_drawing_power) && (
                                  <DetailField
                                    label="CC Limit / DP"
                                    value={`${formatInr(bd.cc_sanctioned_limit || 0)} / ${formatInr(bd.cc_drawing_power || 0)}`}
                                    mono
                                  />
                                )}
                            </div>
                          </DrawerSection>
                        );
                      })()}

                    {/* Employment & Workplace */}
                    <DrawerSection icon={RiBriefcaseLine} title="Employment & Workplace">
                      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-3">
                        <DetailField
                          label="Designation"
                          value={viewingCustomer.designation}
                        />
                        <DetailField label="Company" value={viewingCustomer.company_name} />
                        <DetailField
                          label="Income Type"
                          value={viewingCustomer.income_type}
                        />
                        <DetailField
                          label="Yearly Income"
                          value={viewingCustomer.yearly_income_range}
                        />
                        <DetailField
                          label="Office Phone"
                          value={viewingCustomer.office_phone}
                          mono
                          ltr
                        />
                        <DetailField
                          label="Office Email"
                          value={viewingCustomer.official_email}
                          ltr
                        />
                        <div className="col-span-2 sm:col-span-3">
                          <span className="block text-caption-2-medium text-text-tertiary">
                            Office Address
                          </span>
                          <p className="mt-0.5 text-body-2-regular text-text-primary">
                            {[
                              viewingCustomer.office_address,
                              viewingCustomer.office_landmark
                                ? `Landmark: ${viewingCustomer.office_landmark}`
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" | ") || "N/A"}
                          </p>
                        </div>
                      </div>
                    </DrawerSection>

                    {/* Residential Stability */}
                    <DrawerSection icon={RiHome4Line} title="Residential Stability">
                      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-3">
                        <DetailField
                          label="Ownership"
                          value={viewingCustomer.residence_type}
                        />
                        <DetailField
                          label="Years in Residence"
                          value={viewingCustomer.years_in_current_residence}
                        />
                        <DetailField
                          label="Years in City"
                          value={viewingCustomer.years_in_current_city}
                        />
                        {viewingCustomer.tenure && (
                          <DetailField
                            label="Loan Tenure"
                            value={viewingCustomer.tenure}
                            mono
                          />
                        )}
                        <div className="col-span-2 sm:col-span-3">
                          <span className="block text-caption-2-medium text-text-tertiary">
                            Permanent Address
                          </span>
                          <p className="mt-0.5 text-body-2-regular text-text-primary">
                            {[
                              viewingCustomer.permanent_address,
                              viewingCustomer.permanent_address_landmark
                                ? `Landmark: ${viewingCustomer.permanent_address_landmark}`
                                : "",
                              viewingCustomer.permanent_phone
                                ? `Phone: ${viewingCustomer.permanent_phone}`
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" | ") || "Same as current address"}
                          </p>
                        </div>
                      </div>
                    </DrawerSection>

                    {/* Salary Account & References */}
                    <DrawerSection icon={RiBankLine} title="Salary Account & References">
                      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-2">
                        <DetailField
                          label="Salary Bank"
                          value={viewingCustomer.salary_bank_name}
                        />
                        <DetailField
                          label="Account Number"
                          value={viewingCustomer.salary_account_number}
                          mono
                          ltr
                        />
                        {viewingCustomer.ref1_name && (
                          <div className="rounded-xl border border-separator-border bg-background-secondary-default p-3">
                            <p className="text-caption-1-semibold text-text-primary">
                              Ref 1: {viewingCustomer.ref1_name}
                            </p>
                            <p className="mt-0.5 text-caption-2-regular text-text-secondary">
                              {viewingCustomer.ref1_phone} (
                              {viewingCustomer.ref1_relation || "Relation N/A"})
                            </p>
                            {viewingCustomer.ref1_address && (
                              <p className="mt-0.5 truncate text-caption-2-regular text-text-tertiary">
                                {viewingCustomer.ref1_address}
                              </p>
                            )}
                          </div>
                        )}
                        {viewingCustomer.ref2_name && (
                          <div className="rounded-xl border border-separator-border bg-background-secondary-default p-3">
                            <p className="text-caption-1-semibold text-text-primary">
                              Ref 2: {viewingCustomer.ref2_name}
                            </p>
                            <p className="mt-0.5 text-caption-2-regular text-text-secondary">
                              {viewingCustomer.ref2_phone} (
                              {viewingCustomer.ref2_relation || "Relation N/A"})
                            </p>
                            {viewingCustomer.ref2_address && (
                              <p className="mt-0.5 truncate text-caption-2-regular text-text-tertiary">
                                {viewingCustomer.ref2_address}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </DrawerSection>

                    {/* Sourcing & Branch Governance */}
                    <DrawerSection
                      icon={RiUserStarLine}
                      title="Sourcing & Branch Governance"
                    >
                      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-3">
                        <DetailField
                          label="Data Enterer"
                          value={viewingCustomer.entry_person_name || "System Record"}
                        />
                        <DetailField
                          label="Consultant / Partner"
                          value={viewingCustomer.consultant_name || "Direct / Walk-in"}
                        />
                        <DetailField
                          label="Branch Manager"
                          value={viewingCustomer.manager_name}
                        />
                        <DetailField
                          label="Channel Partner"
                          value={viewingCustomer.channel_partner}
                        />
                        <DetailField
                          label="Tracking Number"
                          value={viewingCustomer.tracking_number}
                          mono
                          ltr
                        />
                      </div>
                    </DrawerSection>

                    {/* Loan Eligibility & FOIR Status */}
                    <DrawerSection
                      icon={RiCalculatorLine}
                      title="Loan Eligibility & FOIR Status"
                    >
                      {viewingCustomer.eligibility_skip_reason ||
                      viewingCustomer.loan_eligibility?.skipped ? (
                        <div className="flex flex-col gap-3 rounded-2xl border border-status-yellow-border bg-status-yellow-background/60 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-body-2-semibold text-status-yellow-text">
                              <RiAlertLine className="size-4 shrink-0" aria-hidden />
                              <span>Eligibility Skipped at Data Entry</span>
                            </span>
                            {viewingCustomer.loan_eligibility?.skipped_at_step && (
                              <Chip variant="caption" color="yellow" className="py-0.5">
                                Saved at Step {viewingCustomer.loan_eligibility.skipped_at_step}
                              </Chip>
                            )}
                          </div>

                          <div className="rounded-xl border border-separator-border bg-background-primary-default p-3">
                            <span className="block text-caption-2-medium text-text-tertiary">
                              Reason Recorded by Staff
                            </span>
                            <p className="mt-1 text-body-2-medium text-text-primary">
                              &ldquo;
                              {viewingCustomer.eligibility_skip_reason ||
                                viewingCustomer.loan_eligibility?.skip_reason ||
                                "No remarks provided"}
                              &rdquo;
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-caption-2-regular text-text-secondary">
                            <span>
                              Staff:{" "}
                              <strong className="text-text-primary">
                                {viewingCustomer.loan_eligibility?.skipped_by ||
                                  viewingCustomer.entry_person_name ||
                                  "Staff Member"}
                              </strong>
                            </span>
                            {viewingCustomer.loan_eligibility?.skipped_at && (
                              <span>
                                {new Date(
                                  viewingCustomer.loan_eligibility.skipped_at,
                                ).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : viewingCustomer.loan_eligibility?.results?.grossEligibleLoan ? (
                        <div className="flex flex-col gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4">
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            <div className="rounded-xl border border-separator-border bg-background-secondary-default p-3">
                              <span className="block text-caption-2-medium text-text-tertiary">
                                Max Eligible Loan
                              </span>
                              <span className="mt-0.5 block font-mono text-body-medium tabular-nums text-accent-700">
                                {formatInr(
                                  viewingCustomer.loan_eligibility.results.grossEligibleLoan,
                                )}
                              </span>
                            </div>
                            <div className="rounded-xl border border-separator-border bg-background-secondary-default p-3">
                              <span className="block text-caption-2-medium text-text-tertiary">
                                Est. Monthly EMI
                              </span>
                              <span className="mt-0.5 block font-mono text-body-medium tabular-nums text-text-primary">
                                {formatInr(
                                  viewingCustomer.loan_eligibility.results.estEmi || 0,
                                )}
                              </span>
                            </div>
                            <div className="rounded-xl border border-separator-border bg-background-secondary-default p-3">
                              <span className="block text-caption-2-medium text-text-tertiary">
                                Applied FOIR
                              </span>
                              <span className="mt-0.5 block text-body-medium tabular-nums text-text-primary">
                                {viewingCustomer.loan_eligibility.results.appliedFoir || 0}%
                              </span>
                            </div>
                            <div className="rounded-xl border border-separator-border bg-background-secondary-default p-3">
                              <span className="block text-caption-2-medium text-text-tertiary">
                                Net In-Hand (After BT)
                              </span>
                              <span className="mt-0.5 block font-mono text-body-medium tabular-nums text-status-lime-text">
                                {formatInr(
                                  viewingCustomer.loan_eligibility.results.netLoanInHand ||
                                    viewingCustomer.loan_eligibility.results.grossEligibleLoan,
                                )}
                              </span>
                            </div>
                          </div>

                          {viewingCustomer.loan_eligibility.results.totalBtReliefEmi > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-separator-border bg-background-secondary-default px-3 py-2 text-caption-1-regular text-text-secondary">
                              <span>
                                Balance Transfer Relief:{" "}
                                <strong className="font-mono tabular-nums text-text-primary">
                                  {formatInr(
                                    viewingCustomer.loan_eligibility.results.totalBtReliefEmi,
                                  )}
                                  /mo EMI
                                </strong>
                              </span>
                              <span className="font-mono text-caption-1-semibold tabular-nums text-status-lime-text">
                                Principal BT:{" "}
                                {formatInr(
                                  viewingCustomer.loan_eligibility.results.totalBtPrincipal || 0,
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 text-body-2-regular text-text-tertiary">
                          Eligibility has not been calculated for this record.
                        </div>
                      )}
                    </DrawerSection>
                  </>
                )}

                {/* Current Address */}
                <DrawerSection
                  icon={RiMapPinLine}
                  title="Current Address"
                  badge={
                    viewingCustomer.has_current_address_proof ? (
                      <Chip variant="caption" color="lime" className="gap-1 py-0.5">
                        <RiCheckLine className="size-3.5" aria-hidden />
                        <span>Address Proof Verified</span>
                      </Chip>
                    ) : undefined
                  }
                >
                  <div className="flex flex-col gap-1.5 rounded-2xl border border-separator-border bg-background-primary-default p-4">
                    <p className="text-body-2-medium text-text-primary">
                      {[
                        viewingCustomer.address,
                        viewingCustomer.city,
                        viewingCustomer.district,
                        viewingCustomer.state,
                        viewingCustomer.pincode ? `PIN: ${viewingCustomer.pincode}` : "",
                      ]
                        .filter(Boolean)
                        .join(", ") || "N/A"}
                    </p>
                    {viewingCustomer.current_address_landmark && (
                      <p className="text-caption-1-regular text-text-secondary">
                        Landmark: {viewingCustomer.current_address_landmark}
                      </p>
                    )}
                    {viewingCustomer.current_address_proof_url && (
                      <a
                        href={viewingCustomer.current_address_proof_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex w-fit items-center gap-1 text-caption-1-semibold text-accent-600 hover:underline"
                      >
                        <RiFileTextLine className="size-3.5" aria-hidden />
                        <span>View Address Proof Document</span>
                        <RiExternalLinkLine className="size-3.5" aria-hidden />
                      </a>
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
              {isAdmin ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="small"
                    leadingIcon={RiArrowLeftRightLine}
                    onClick={() => {
                      const target = viewingCustomer;
                      setViewingCustomer(null);
                      setShiftingCustomer(target);
                    }}
                  >
                    Shift Branch
                  </Button>
                  <Button
                    variant="secondary"
                    size="small"
                    leadingIcon={RiEditLine}
                    onClick={() => {
                      const target = viewingCustomer;
                      setViewingCustomer(null);
                      setEditingCustomer(target);
                    }}
                  >
                    Edit Profile
                  </Button>
                </div>
              ) : (
                <div />
              )}
              <Button
                variant="primary"
                size="small"
                onClick={() => setViewingCustomer(null)}
              >
                Close
              </Button>
            </DrawerFooter>
          </div>
        )}
      </Drawer>
    </div>
  );
}
