"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Focusable } from "react-aria-components";
import {
  RiBarChartBoxLine,
  RiBuilding2Line,
  RiCalendarCheckLine,
  RiCheckLine,
  RiEyeLine,
  RiFileCopyLine,
  RiFocus3Line,
  RiFundsLine,
  RiLayoutGridLine,
  RiListCheck2,
  RiLockLine,
  RiLockUnlockLine,
  RiMailLine,
  RiMapPinLine,
  RiShieldCheckLine,
  RiTimeLine,
  RiUser3Line,
} from "@remixicon/react";
import { useDataStore, filterEntriesForViewer, type Branch } from "@/store/useDataStore";
import { useAuthStore, BRANCH_ACCOUNTS } from "@/store/useAuthStore";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Drawer, DrawerFooter, DrawerHeader } from "@/components/base/drawer/drawer";
import { ProgressBar, ProgressTrack } from "@/components/base/progress/progress";
import { SearchField } from "@/components/base/search-field/search-field";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { toast } from "@/components/base/toast/toast";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { cx } from "@/utils/cx";

type ViewMode = "cards" | "table";
type StatusFilter = "All" | "achieved" | "in_progress";

const BRANCH_AVATAR_COLORS: Record<string, "blue" | "lime" | "pink" | "neutral"> = {
  Guwahati: "pink",
  Manipur: "blue",
  Itanagar: "lime",
  "Nagaland & Mizoram": "neutral",
};

const AVATAR_FALLBACK_COLORS = ["blue", "lime", "pink", "neutral"] as const;

function getBranchAvatarColor(name: string): "blue" | "lime" | "pink" | "neutral" {
  if (BRANCH_AVATAR_COLORS[name]) return BRANCH_AVATAR_COLORS[name];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_FALLBACK_COLORS[Math.abs(hash) % AVATAR_FALLBACK_COLORS.length];
}

function getBranchInitials(name: string): string {
  const words = name
    .replace(/&/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "BR";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount || 0).toLocaleString("en-IN")}`;
}

function formatCompactInr(amount: number): string {
  const abs = Math.abs(amount || 0);
  if (abs >= 1e7) return `₹${(amount / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(amount / 1e5).toFixed(2)} L`;
  return `₹${Math.round(amount || 0).toLocaleString("en-IN")}`;
}

/* ── IST Time Helpers ── */
function getISTDate(): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 5.5 * 3600000);
}

function getISTHoursMinutes(): { h: number; m: number } {
  const ist = getISTDate();
  return { h: ist.getHours(), m: ist.getMinutes() };
}

/** Projection window: before 11:00 AM IST */
function isProjectionWindowOpen(): boolean {
  const { h } = getISTHoursMinutes();
  return h < 11;
}

/** Achievement window: 4:30 PM – 6:00 PM IST (16:30 – 18:00) */
function isAchievementWindowOpen(): boolean {
  const { h, m } = getISTHoursMinutes();
  const minutesSinceMidnight = h * 60 + m;
  return minutesSinceMidnight >= 990 && minutesSinceMidnight < 1080;
}

function DrawerSection({
  icon: Icon,
  title,
  badge,
  children,
}: {
  icon: typeof RiBuilding2Line;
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

function DetailField({
  label,
  value,
  mono = false,
  ltr = false,
  onCopy,
  isCopied,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  ltr?: boolean;
  onCopy?: () => void;
  isCopied?: boolean;
}) {
  const display = value?.trim() || "—";
  const canCopy = Boolean(onCopy && value?.trim());
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-caption-2-medium text-text-tertiary">{label}</span>
      <div className="flex items-center gap-1.5">
        <span
          dir={ltr ? "ltr" : undefined}
          className={cx(
            "min-w-0 truncate text-body-2-medium text-text-primary",
            mono && "font-mono tabular-nums",
          )}
        >
          {display}
        </span>
        {canCopy && (
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-1 text-foreground-icon-secondary transition-colors duration-150 hover:bg-background-secondary-hover hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            aria-label={`Copy ${label}`}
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

export default function BranchesPage() {
  const { branches, entries, hiddenConsultantLookup } = useDataStore();
  const { user, activePerspective, activeManagerBranchId } = useAuthStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [viewingBranch, setViewingBranch] = useState<Branch | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const drawerFade = useScrollFade();

  useEffect(() => {
    drawerFade.reset();
  }, [viewingBranch?.id]);

  const isRealAdmin =
    user?.role === "admin" ||
    [
      "tomas@siroiforex.com",
      "surchanddsingh@siroiforex.com",
      "sharjuthoudam@siroiforex.com",
      "executive@siroiforex.com",
    ].includes(user?.email?.toLowerCase() || "");
  const isRealManager = user?.role === "manager";

  const isAdmin = isRealAdmin && activePerspective === "admin";
  const isManager = isRealManager || (isRealAdmin && activePerspective === "manager");

  const managerBranchAccount = user?.email
    ? BRANCH_ACCOUNTS[user.email.toLowerCase()]
    : null;
  const managerBranchId = isRealManager
    ? user?.branchId || managerBranchAccount?.branchId || ""
    : activeManagerBranchId || "b1";

  // Filter branches strictly for branch managers
  const visibleBranches = useMemo(() => {
    if (isManager && managerBranchId) {
      const matched = branches.filter((b) => b.id === managerBranchId);
      if (matched.length > 0) return matched;
      if (managerBranchAccount?.branchName) {
        const byName = branches.filter(
          (b) => b.name.toLowerCase() === managerBranchAccount.branchName.toLowerCase(),
        );
        if (byName.length > 0) return byName;
      }
    }
    return branches;
  }, [branches, isManager, managerBranchId, managerBranchAccount]);

  // Live clock tick — re-check IST submission windows every 30 seconds
  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  const projOpen = isProjectionWindowOpen();
  const achvOpen = isAchievementWindowOpen();

  // Compute gross business, entry count, and category breakdown per branch
  const { branchStats, branchEntryCounts, branchCategoryBreakdown } = useMemo(() => {
    const totals: Record<string, number> = {};
    const counts: Record<string, number> = {};
    const byCategory: Record<string, Record<string, number>> = {};

    const scopedEntries = filterEntriesForViewer(entries, hiddenConsultantLookup, isManager);
    scopedEntries.forEach((entry) => {
      totals[entry.branchId] = (totals[entry.branchId] || 0) + entry.totalAmount;
      counts[entry.branchId] = (counts[entry.branchId] || 0) + 1;

      if (!byCategory[entry.branchId]) byCategory[entry.branchId] = {};
      (entry.items || []).forEach((item) => {
        const cat = item.category || "Other";
        byCategory[entry.branchId][cat] =
          (byCategory[entry.branchId][cat] || 0) + (Number(item.amount) || 0);
      });
    });

    return {
      branchStats: totals,
      branchEntryCounts: counts,
      branchCategoryBreakdown: byCategory,
    };
  }, [entries, hiddenConsultantLookup, isManager]);

  const enrichedBranches = useMemo(() => {
    return visibleBranches.map((branch) => {
      const achievement = branchStats[branch.id] || 0;
      const target = branch.monthlyTarget || 0;
      const progressPct = target > 0 ? Math.min(100, (achievement / target) * 100) : 0;
      const rawPct = target > 0 ? (achievement / target) * 100 : 0;
      const isAchieved = progressPct >= 100;
      const entryCount = branchEntryCounts[branch.id] || 0;
      return {
        branch,
        achievement,
        target,
        progressPct,
        rawPct,
        isAchieved,
        entryCount,
      };
    });
  }, [visibleBranches, branchStats, branchEntryCounts]);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedBranches.filter(({ branch, isAchieved }) => {
      if (statusFilter === "achieved" && !isAchieved) return false;
      if (statusFilter === "in_progress" && isAchieved) return false;
      if (!q) return true;
      return (
        branch.name.toLowerCase().includes(q) ||
        branch.managerName.toLowerCase().includes(q) ||
        branch.managerEmail.toLowerCase().includes(q)
      );
    });
  }, [enrichedBranches, searchQuery, statusFilter]);

  const statusCounts = useMemo(() => {
    let achieved = 0;
    let inProgress = 0;
    enrichedBranches.forEach(({ isAchieved }) => {
      if (isAchieved) achieved += 1;
      else inProgress += 1;
    });
    return { achieved, inProgress };
  }, [enrichedBranches]);

  const kpiStats = useMemo<Stat[]>(() => {
    const totalBranches = enrichedBranches.length;
    const totalAchievement = enrichedBranches.reduce((sum, b) => sum + b.achievement, 0);
    const totalTarget = enrichedBranches.reduce((sum, b) => sum + b.target, 0);
    const totalProjection = enrichedBranches.reduce(
      (sum, b) => sum + (b.branch.dailyProjection || 0),
      0,
    );
    const overallPct =
      totalTarget > 0 ? Math.min(100, (totalAchievement / totalTarget) * 100) : 0;

    return [
      {
        icon: RiBuilding2Line,
        label: isManager ? "Assigned Branch" : "Active Branches",
        value: String(totalBranches),
        delta: `${statusCounts.achieved}/${totalBranches} Achieved`,
        deltaColor: statusCounts.achieved > 0 ? "lime" : "neutral",
      },
      {
        icon: RiFundsLine,
        label: "Current Month Gross",
        value: formatCompactInr(totalAchievement),
        delta: `${overallPct.toFixed(0)}% of target`,
        deltaColor: overallPct >= 100 ? "lime" : "neutral",
      },
      {
        icon: RiFocus3Line,
        label: "Monthly Target",
        value: formatCompactInr(totalTarget),
        delta: isManager ? "Branch goal" : "Combined",
        deltaColor: "neutral",
      },
      {
        icon: RiCalendarCheckLine,
        label: "Daily Projection",
        value: formatCompactInr(totalProjection),
        delta: projOpen ? "Window open" : "Locked",
        deltaColor: projOpen ? "lime" : "neutral",
      },
    ];
  }, [enrichedBranches, statusCounts.achieved, isManager, projOpen]);

  const handleCopy = (value: string | undefined | null, fieldId: string, label: string) => {
    const clean = value?.trim();
    if (!clean) return;
    navigator.clipboard.writeText(clean);
    setCopiedField(fieldId);
    toast.success(`${label} copied`);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const activeFiltersExist = Boolean(searchQuery.trim()) || statusFilter !== "All";
  const clearAllFilters = () => {
    setSearchQuery("");
    setStatusFilter("All");
  };

  const viewingMetrics = useMemo(() => {
    if (!viewingBranch) return null;
    const found = enrichedBranches.find((b) => b.branch.id === viewingBranch.id);
    if (!found) return null;
    const categories = Object.entries(branchCategoryBreakdown[viewingBranch.id] || {})
      .filter(([, amt]) => amt > 0)
      .sort((a, b) => b[1] - a[1]);
    return { ...found, categories };
  }, [viewingBranch, enrichedBranches, branchCategoryBreakdown]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-20">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-title-1-semibold tracking-tight text-text-primary">
              {isManager
                ? `${visibleBranches[0]?.name || "Branch"} Management`
                : "Branch Management"}
            </h1>
            {isManager && (
              <Chip variant="caption" color="lime" className="gap-1 py-0.5">
                <RiShieldCheckLine className="size-3.5" aria-hidden />
                <span>Single-Branch View</span>
              </Chip>
            )}
          </div>
          {isManager && (
            <p className="mt-1 text-body-regular text-text-secondary">
              Operational metrics and daily submission windows for{" "}
              {visibleBranches[0]?.name || "your assigned location"}.
            </p>
          )}
        </div>

        {/* Live IST Submission Window Status Pills */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <TooltipTrigger delay={120}>
            <Focusable>
              <span tabIndex={0} className="inline-flex outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring rounded-full">
                <Chip
                  variant="caption"
                  color={projOpen ? "lime" : "neutral"}
                  className="gap-1.5 rounded-full px-3 py-1"
                >
                  <RiTimeLine className="size-3.5 shrink-0" aria-hidden />
                  <span>Projection {projOpen ? "Open" : "Closed"}</span>
                  <span className="opacity-70">(Before 11 AM)</span>
                </Chip>
              </span>
            </Focusable>
            <Tooltip size="sm">
              Daily projection submissions are open before 11:00 AM IST.
            </Tooltip>
          </TooltipTrigger>

          <TooltipTrigger delay={120}>
            <Focusable>
              <span tabIndex={0} className="inline-flex outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring rounded-full">
                <Chip
                  variant="caption"
                  color={achvOpen ? "lime" : "neutral"}
                  className="gap-1.5 rounded-full px-3 py-1"
                >
                  <RiTimeLine className="size-3.5 shrink-0" aria-hidden />
                  <span>Achievement {achvOpen ? "Open" : "Closed"}</span>
                  <span className="opacity-70">(4:30 – 6 PM)</span>
                </Chip>
              </span>
            </Focusable>
            <Tooltip size="sm">
              Daily achievement submissions are open from 4:30 PM to 6:00 PM IST.
            </Tooltip>
          </TooltipTrigger>
        </div>
      </div>

      {/* BoardUI KPI Stat Cards */}
      <StatCards variant="plain" stats={kpiStats} columns={4} />

      {/* Main Directory Shell */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-4 sm:p-5">
        {/* Single-Row BoardUI Toolbar: Search, Status Dropdown, Icon-Only View Switcher */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 lg:max-w-xl">
            <SearchField
              aria-label="Search branches"
              placeholder="Search branch name, manager, or email..."
              value={searchQuery}
              onChange={setSearchQuery}
              shape="pill"
              size="medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isManager && (
              <div className="w-48">
                <Select
                  aria-label="Filter by target status"
                  size="sm"
                  selectedKey={statusFilter}
                  onSelectionChange={(k) => setStatusFilter(String(k) as StatusFilter)}
                  className="w-full"
                  triggerClassName="h-9 w-full bg-background-primary-default"
                >
                  <SelectItem id="All" textValue={`All Statuses (${enrichedBranches.length})`}>
                    <span className="flex w-full items-center justify-between gap-2">
                      <span>All Statuses</span>
                      <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                        {enrichedBranches.length}
                      </span>
                    </span>
                  </SelectItem>
                  <SelectItem
                    id="achieved"
                    textValue={`Target Achieved (${statusCounts.achieved})`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span>Target Achieved</span>
                      <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                        {statusCounts.achieved}
                      </span>
                    </span>
                  </SelectItem>
                  <SelectItem
                    id="in_progress"
                    textValue={`In Progress (${statusCounts.inProgress})`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span>In Progress</span>
                      <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                        {statusCounts.inProgress}
                      </span>
                    </span>
                  </SelectItem>
                </Select>
              </div>
            )}

            <SegmentedControl
              aria-label="Branches view layout"
              selectedKeys={[viewMode]}
              onSelectionChange={(keys) => {
                const next = [...(keys as Set<string>)][0] as ViewMode | undefined;
                if (next) setViewMode(next);
              }}
            >
              <SegmentedControlItem id="cards" aria-label="Cards view" className="px-2.5">
                <RiLayoutGridLine className="size-4" aria-hidden />
              </SegmentedControlItem>
              <SegmentedControlItem id="table" aria-label="Table view" className="px-2.5">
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
        {filteredBranches.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-separator-border bg-background-secondary-default px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-background-primary-default text-foreground-icon-secondary shadow-xs">
              <RiBuilding2Line className="size-6" aria-hidden />
            </span>
            <div className="flex max-w-md flex-col gap-1">
              <h2 className="text-headline-medium text-text-primary">No branches found</h2>
              <p className="text-body-2-regular text-text-secondary">
                {searchQuery
                  ? `No branches matched "${searchQuery}". Try another keyword or clear filters.`
                  : "No branches match the selected status filter."}
              </p>
            </div>
            {activeFiltersExist && (
              <Button variant="secondary" size="small" onClick={clearAllFilters}>
                Clear filters
              </Button>
            )}
          </div>
        ) : viewMode === "cards" ? (
          /* Minimized Soft-Grey BoardUI Branch Cards */
          <div
            className={cx(
              "grid grid-cols-1 gap-3.5",
              filteredBranches.length === 1 ? "max-w-xl" : "md:grid-cols-2 lg:grid-cols-3",
            )}
          >
            {filteredBranches.map(({ branch, achievement, target, progressPct, isAchieved }) => (
              <article
                key={branch.id}
                onClick={() => setViewingBranch(branch)}
                className="group flex cursor-pointer flex-col justify-between gap-3.5 rounded-2xl border border-border-button-default bg-background-secondary-default p-4 transition-[background-color,border-color,box-shadow] duration-150 ease-out hover:border-border-button-hover hover:bg-background-secondary-hover hover:shadow-card"
              >
                {/* Top Row: Branch Avatar + Name + Manager | Quick Open Action */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar
                      size="md"
                      color={getBranchAvatarColor(branch.name)}
                      initials={getBranchInitials(branch.name)}
                    />
                    <div className="min-w-0">
                      <h3
                        className="truncate text-headline-medium text-text-primary"
                        title={branch.name}
                      >
                        {branch.name}
                      </h3>
                      <p
                        className="truncate text-caption-1-regular text-text-secondary"
                        title={`${branch.managerName} · ${branch.managerEmail}`}
                      >
                        {branch.managerName}
                      </p>
                    </div>
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <TooltipTrigger delay={120}>
                      <Focusable>
                        <IconButton
                          icon={RiEyeLine}
                          size="small"
                          aria-label={`View ${branch.name} details`}
                          onClick={() => setViewingBranch(branch)}
                        />
                      </Focusable>
                      <Tooltip size="sm">
                        Click to open branch metrics, windows &amp; manager contact
                      </Tooltip>
                    </TooltipTrigger>
                  </div>
                </div>

                {/* Middle Row: Gross Business vs Monthly Target + BoardUI ProgressTrack */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-caption-2-medium text-text-tertiary">
                        Current Month Gross
                      </span>
                      <span
                        dir="ltr"
                        className="block truncate font-mono text-title-3-semibold tabular-nums text-text-primary"
                      >
                        {formatInr(achievement)}
                      </span>
                    </div>
                    <div className="shrink-0 text-end">
                      <span className="block text-caption-2-medium text-text-tertiary">
                        Target
                      </span>
                      <span
                        dir="ltr"
                        className="block font-mono text-caption-1-semibold tabular-nums text-text-secondary"
                      >
                        {formatInr(target)}
                      </span>
                    </div>
                  </div>

                  <ProgressTrack
                    percentage={progressPct}
                    size="md"
                    className={isAchieved ? "text-status-lime-text" : "text-accent-500"}
                  />
                </div>

                {/* Bottom Row: Target Status (Left) | Daily Projection Pill (Right) */}
                <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Chip
                      variant="caption"
                      color={isAchieved ? "lime" : "blue"}
                      className="py-0.5"
                    >
                      {isAchieved ? "Target Achieved" : "In Progress"}
                    </Chip>
                    <span className="font-mono text-caption-1-semibold tabular-nums text-text-secondary">
                      {progressPct.toFixed(0)}%
                    </span>
                  </div>

                  <TooltipTrigger delay={120}>
                    <Focusable>
                      <span
                        tabIndex={0}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-separator-border bg-background-primary-default px-1.5 py-0.5 font-mono text-caption-1-medium tabular-nums text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                      >
                        {projOpen ? (
                          <RiLockUnlockLine
                            className="size-3 shrink-0 text-status-lime-text"
                            aria-hidden
                          />
                        ) : (
                          <RiLockLine
                            className="size-3 shrink-0 text-foreground-icon-tertiary"
                            aria-hidden
                          />
                        )}
                        <span>{formatInr(branch.dailyProjection)}</span>
                      </span>
                    </Focusable>
                    <Tooltip size="sm">
                      Expected daily projection ({projOpen ? "Window open" : "Locked after 11 AM"})
                    </Tooltip>
                  </TooltipTrigger>
                </div>
              </article>
            ))}
          </div>
        ) : (
          /* Dense BoardUI Table View */
          <div className="overflow-x-auto rounded-2xl border border-border-table">
            <table className="w-full min-w-[820px] border-collapse text-start">
              <thead>
                <tr className="border-b border-border-table bg-background-secondary-default text-caption-1-semibold text-text-secondary">
                  <th className="px-4 py-3 text-start">Branch &amp; Manager</th>
                  <th className="px-3 py-3 text-end">Month Gross</th>
                  <th className="px-3 py-3 text-end">Monthly Target</th>
                  <th className="px-3 py-3 text-start">Completion</th>
                  <th className="px-3 py-3 text-end">Daily Projection</th>
                  <th className="px-3 py-3 text-start">Status</th>
                  <th className="px-4 py-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-table bg-background-primary-default">
                {filteredBranches.map(
                  ({ branch, achievement, target, progressPct, isAchieved }) => (
                    <tr
                      key={branch.id}
                      onClick={() => setViewingBranch(branch)}
                      className="cursor-pointer transition-colors duration-150 hover:bg-background-secondary-hover"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            size="sm"
                            color={getBranchAvatarColor(branch.name)}
                            initials={getBranchInitials(branch.name)}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-body-2-medium text-text-primary">
                              {branch.name}
                            </p>
                            <p className="truncate text-caption-2-regular text-text-tertiary">
                              {branch.managerName}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-end">
                        <span
                          dir="ltr"
                          className="font-mono text-body-2-medium tabular-nums text-text-primary"
                        >
                          {formatInr(achievement)}
                        </span>
                      </td>

                      <td className="px-3 py-3 text-end">
                        <span
                          dir="ltr"
                          className="font-mono text-caption-1-medium tabular-nums text-text-secondary"
                        >
                          {formatInr(target)}
                        </span>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex w-32 flex-col gap-1">
                          <span className="font-mono text-caption-2-medium tabular-nums text-text-secondary">
                            {progressPct.toFixed(1)}%
                          </span>
                          <ProgressTrack
                            percentage={progressPct}
                            size="sm"
                            className={isAchieved ? "text-status-lime-text" : "text-accent-500"}
                          />
                        </div>
                      </td>

                      <td className="px-3 py-3 text-end">
                        <span
                          dir="ltr"
                          className="font-mono text-caption-1-medium tabular-nums text-text-primary"
                        >
                          {formatInr(branch.dailyProjection)}
                        </span>
                      </td>

                      <td className="px-3 py-3">
                        <Chip
                          variant="caption"
                          color={isAchieved ? "lime" : "blue"}
                          className="py-0.5"
                        >
                          {isAchieved ? "Target Achieved" : "In Progress"}
                        </Chip>
                      </td>

                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <TooltipTrigger delay={120}>
                            <Focusable>
                              <IconButton
                                icon={RiEyeLine}
                                size="small"
                                aria-label={`View ${branch.name} details`}
                                onClick={() => setViewingBranch(branch)}
                              />
                            </Focusable>
                            <Tooltip size="sm">
                              Click to open branch metrics, windows &amp; manager contact
                            </Tooltip>
                          </TooltipTrigger>
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* BoardUI Expanded Branch Profile Drawer with ScrollFade */}
      <Drawer
        isOpen={Boolean(viewingMetrics)}
        onOpenChange={(open) => {
          if (!open) setViewingBranch(null);
        }}
        placement="end"
        size="lg"
        className="max-w-[560px]"
        aria-label="Branch Performance Details"
      >
        {viewingMetrics && (() => {
          const {
            branch,
            achievement,
            target,
            progressPct,
            rawPct,
            isAchieved,
            entryCount,
            categories,
          } = viewingMetrics;
          const variance = achievement - target;

          return (
            <div className="flex min-h-0 flex-1 flex-col">
              <DrawerHeader icon={RiBuilding2Line} tone="primary" title={branch.name}>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <Chip
                    variant="caption"
                    color={isAchieved ? "lime" : "blue"}
                    className="py-0.5"
                  >
                    {isAchieved ? "Target Achieved" : "In Progress"}
                  </Chip>
                  <Chip variant="caption" color="soft" className="gap-1 py-0.5">
                    <RiMapPinLine className="size-3 text-accent-600" aria-hidden />
                    <span>{branch.managerName}</span>
                  </Chip>
                  <Chip variant="caption" color="neutral" className="tabular-nums py-0.5">
                    {entryCount} logged {entryCount === 1 ? "entry" : "entries"}
                  </Chip>
                </div>
              </DrawerHeader>

              <div className="relative mt-3 flex min-h-0 flex-1 flex-col border-t border-separator-border bg-background-secondary-default">
                <div
                  onScroll={drawerFade.onScroll}
                  className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-6 py-5"
                >
                  {/* Performance Overview */}
                  <DrawerSection
                    icon={RiFundsLine}
                    title="Monthly Performance"
                    badge={
                      <Chip
                        variant="caption"
                        color={isAchieved ? "lime" : "neutral"}
                        className="tabular-nums py-0.5"
                      >
                        {rawPct.toFixed(1)}% achieved
                      </Chip>
                    }
                  >
                    <div className="flex flex-col gap-4 rounded-2xl border border-separator-border bg-background-primary-default p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-caption-2-medium text-text-tertiary">
                            Current Month Gross
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono text-title-2-semibold tabular-nums text-text-primary"
                          >
                            {formatInr(achievement)}
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-caption-2-medium text-text-tertiary">
                            Monthly Target
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono text-title-2-semibold tabular-nums text-text-secondary"
                          >
                            {formatInr(target)}
                          </span>
                        </div>
                      </div>

                      <ProgressBar
                        label="Target Completion"
                        value={progressPct}
                        size="lg"
                        description={
                          target > 0
                            ? variance >= 0
                              ? `${formatInr(variance)} above monthly target`
                              : `${formatInr(Math.abs(variance))} remaining to reach target`
                            : "No monthly target configured yet"
                        }
                      />
                    </div>
                  </DrawerSection>

                  {/* Submission Windows & Daily Inputs */}
                  <DrawerSection icon={RiTimeLine} title="Daily Submission Windows">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {/* Expected Daily Projection */}
                      <div className="flex flex-col gap-2.5 rounded-2xl border border-separator-border bg-background-primary-default p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-caption-1-semibold text-text-secondary">
                            Expected Daily Projection
                          </span>
                          <div className="flex items-center gap-1">
                            <Chip
                              variant="caption"
                              color={projOpen ? "lime" : "yellow"}
                              className="py-0.5"
                            >
                              {projOpen ? "Open" : "Locked"}
                            </Chip>
                            {isAdmin && (
                              <Chip variant="caption" color="blue" className="py-0.5">
                                Admin
                              </Chip>
                            )}
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className="font-mono text-title-3-semibold tabular-nums text-text-primary"
                        >
                          {formatInr(branch.dailyProjection)}
                        </span>
                        <span className="text-caption-2-regular text-text-tertiary">
                          Submission window: Before 11:00 AM IST
                        </span>
                      </div>

                      {/* Daily Achievement Input */}
                      <div className="flex flex-col gap-2.5 rounded-2xl border border-separator-border bg-background-primary-default p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-caption-1-semibold text-text-secondary">
                            Daily Achievement Input
                          </span>
                          <div className="flex items-center gap-1">
                            <Chip
                              variant="caption"
                              color={achvOpen ? "lime" : "yellow"}
                              className="py-0.5"
                            >
                              {achvOpen ? "Open" : "4:30–6 PM"}
                            </Chip>
                            <Chip variant="caption" color="neutral" className="py-0.5">
                              Manager
                            </Chip>
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className="font-mono text-title-3-semibold tabular-nums text-text-primary"
                        >
                          {formatInr(achievement)}
                        </span>
                        <span className="text-caption-2-regular text-text-tertiary">
                          Submission window: 4:30 PM – 6:00 PM IST
                        </span>
                      </div>
                    </div>
                  </DrawerSection>

                  {/* Product Category Mix (if entries exist) */}
                  {categories.length > 0 && (
                    <DrawerSection icon={RiBarChartBoxLine} title="Business Mix by Product">
                      <div className="flex flex-col gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4">
                        {categories.map(([cat, amt]) => {
                          const sharePct = achievement > 0 ? (amt / achievement) * 100 : 0;
                          return (
                            <div key={cat} className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-body-2-medium text-text-primary">{cat}</span>
                                <span
                                  dir="ltr"
                                  className="font-mono text-caption-1-semibold tabular-nums text-text-secondary"
                                >
                                  {formatInr(amt)}{" "}
                                  <span className="text-text-tertiary">
                                    ({sharePct.toFixed(1)}%)
                                  </span>
                                </span>
                              </div>
                              <ProgressTrack percentage={sharePct} size="sm" />
                            </div>
                          );
                        })}
                      </div>
                    </DrawerSection>
                  )}

                  {/* Branch Leadership & Contact */}
                  <DrawerSection icon={RiUser3Line} title="Branch Leadership">
                    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 sm:grid-cols-2">
                      <DetailField label="Branch Head / Manager" value={branch.managerName} />
                      <DetailField
                        label="Official Email"
                        value={branch.managerEmail}
                        mono
                        ltr
                        isCopied={copiedField === `email_${branch.id}`}
                        onCopy={() =>
                          handleCopy(branch.managerEmail, `email_${branch.id}`, "Manager email")
                        }
                      />
                    </div>
                  </DrawerSection>
                </div>
                <ScrollFade
                  progress={drawerFade.progress}
                  surfaceClassName="from-background-secondary-default"
                />
              </div>

              <DrawerFooter className="flex items-center justify-between gap-3 border-t border-separator-border pt-4">
                <span className="inline-flex items-center gap-1.5 text-caption-1-regular text-text-tertiary">
                  <RiMailLine className="size-3.5" aria-hidden />
                  <span dir="ltr" className="font-mono">
                    {branch.managerEmail}
                  </span>
                </span>
                <Button
                  variant="primary"
                  size="small"
                  onClick={() => setViewingBranch(null)}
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
