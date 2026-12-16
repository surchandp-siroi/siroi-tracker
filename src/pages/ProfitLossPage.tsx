"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Focusable } from "react-aria-components";
import * as XLSX from "xlsx";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  RiAddLine,
  RiArrowDownCircleFill,
  RiArrowLeftDownLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiArrowRightUpLine,
  RiBarChartGroupedLine,
  RiBuilding2Fill,
  RiCheckLine,
  RiCloseLine,
  RiCoinsFill,
  RiDeleteBinLine,
  RiDownload2Line,
  RiEditLine,
  RiFileList3Line,
  RiPieChartLine,
  RiRefreshLine,
  RiScales3Line,
  RiShieldKeyholeLine,
  RiStackLine,
} from "@remixicon/react";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useDataStore } from "@/store/useDataStore";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { ProgressTrack } from "@/components/base/progress/progress";
import { SearchField } from "@/components/base/search-field/search-field";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { toast } from "@/components/base/toast/toast";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import {
  AddFinancialEntryDialog,
  INCOME_CATEGORIES,
} from "@/components/AddFinancialEntryDialog";
import { cx } from "@/utils/cx";

export interface FinancialRecord {
  id: string;
  branch_name: string;
  month_year: string;
  entry_date: string;
  entry_type: "income" | "expense";
  category: string;
  sub_category?: string;
  amount: number;
  description?: string;
  voucher_ref?: string;
  created_by?: string;
  created_at: string;
}

export const DISPLAY_BRANCHES = [
  { id: "Guwahati", name: "Guwahati", displayName: "Guwahati Branch", state: "Assam" },
  { id: "Imphal", name: "Imphal", displayName: "Imphal / Manipur Branch", state: "Manipur" },
  { id: "Itanagar", name: "Itanagar", displayName: "Itanagar Branch", state: "Arunachal Pradesh" },
  {
    id: "Nagaland & Mizoram",
    name: "Nagaland & Mizoram",
    displayName: "Nagaland & Mizoram Branch",
    state: "Nagaland / Mizoram",
  },
  { id: "HO", name: "HO", displayName: "Head Office (HO)", state: "Corporate" },
];

type TabId = "matrix" | "deepdive" | "ledger" | "analytics";
type LedgerTypeFilter = "all" | "income" | "expense";

const BRANCH_AVATAR_COLORS: Record<string, "blue" | "lime" | "pink" | "neutral"> = {
  Guwahati: "pink",
  Imphal: "blue",
  Itanagar: "lime",
  "Nagaland & Mizoram": "neutral",
  HO: "blue",
};

const normalizeBranchName = (raw?: string): string => {
  if (!raw) return "Guwahati";
  const clean = raw.toLowerCase().trim();
  if (clean.includes("imphal") || clean.includes("manipur")) return "Imphal";
  if (clean.includes("itanagar") || clean.includes("arunachal")) return "Itanagar";
  if (
    clean.includes("nagaland") ||
    clean.includes("mizoram") ||
    clean.includes("dimapur") ||
    clean.includes("aizawl")
  ) {
    return "Nagaland & Mizoram";
  }
  if (clean === "ho" || clean.includes("head office")) return "HO";
  return "Guwahati";
};

const formatInr = (val?: number | string | null) => {
  if (val === null || val === undefined || isNaN(Number(val))) return "₹0.00";
  const num = Number(val);
  const absFormatted = Math.abs(num).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${num < 0 ? "-" : ""}₹${absFormatted}`;
};

const formatCompactAxisInr = (val: number) => {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `${sign}₹${Math.round(abs / 1e3)}K`;
  return `${sign}₹${Math.round(abs)}`;
};

const getBranchInitials = (name: string) => {
  const words = name
    .replace(/&/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "BR";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
};

export default function ProfitLossPage() {
  const { user } = useAuthStore();
  const { entries, branches } = useDataStore();

  // Strict Access Guard for Sharju & Surchand (plus Developer Tomas & Executive)
  const isAuthorized = useMemo(() => {
    const email = user?.email?.toLowerCase().trim() || "";
    const authorizedEmails = [
      "sharjuthoudam@siroiforex.com",
      "surchanddsingh@siroiforex.com",
      "tomas@siroiforex.com",
      "executive@siroiforex.com",
    ];
    return authorizedEmails.includes(email) || user?.role === "admin";
  }, [user]);

  const currentMonthKey = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [activeTab, setActiveTab] = useState<TabId>("matrix");
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>("all");
  const [deepDiveBranch, setDeepDiveBranch] = useState<string>("Guwahati");

  // Database Records & State
  const [records, setRecords] = useState<FinancialRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<LedgerTypeFilter>("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Dialog State
  const [isEntryDialogOpen, setIsEntryDialogOpen] = useState(false);
  const [dialogEntryType, setDialogEntryType] = useState<"income" | "expense">("income");
  const [dialogBranch, setDialogBranch] = useState<string>("Guwahati");
  const [editingRecord, setEditingRecord] = useState<FinancialRecord | null>(null);

  const handlePrevMonth = () => {
    const [year, month] = selectedMonth.split("-").map(Number);
    const d = new Date(year, month - 2, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

  const handleNextMonth = () => {
    const [year, month] = selectedMonth.split("-").map(Number);
    const d = new Date(year, month, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

  const handleCurrentMonth = () => {
    setSelectedMonth(currentMonthKey);
  };

  const formattedMonthLabel = useMemo(() => {
    const [year, month] = selectedMonth.split("-").map(Number);
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }, [selectedMonth]);

  // Fetch Financial Records from Supabase
  const fetchRecords = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("branch_financial_records")
        .select("*")
        .eq("month_year", selectedMonth)
        .order("entry_date", { ascending: false });

      if (error) throw error;
      setRecords((data as FinancialRecord[]) || []);
    } catch (err: any) {
      console.error("Failed to load financial records:", err);
      toast.error("Could not load P&L records", {
        id: "pnl-fetch-error",
        description: err?.message || "Please try refreshing.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    if (isAuthorized) {
      void fetchRecords();
    }
  }, [isAuthorized, fetchRecords]);

  // Real-time Loan Income (by incomeRecordedDate) & Consultant Payouts (by settlementDate) — Net after 2% TDS
  const autoPayoutFinancials = useMemo(() => {
    const loanIncome: Record<string, number> = {
      Guwahati: 0,
      Imphal: 0,
      Itanagar: 0,
      "Nagaland & Mizoram": 0,
      HO: 0,
    };
    const consultantPayouts: Record<string, number> = {
      Guwahati: 0,
      Imphal: 0,
      Itanagar: 0,
      "Nagaland & Mizoram": 0,
      HO: 0,
    };

    entries
      .filter((entry) => !entry.recordType || entry.recordType === "achievement")
      .forEach((entry) => {
        (entry.items || []).forEach((item) => {
          const disb = Number(item.disbursedAmount) || 0;
          if (disb <= 0) return;

          const rawBranch =
            item.branchLocation ||
            branches.find((b) => b.id === entry.branchId)?.name ||
            "Guwahati";
          const bName = normalizeBranchName(rawBranch);

          // 1. Siroi Loan Income: booked strictly in the month of `incomeRecordedDate` (Net after 2% TDS)
          const incomeDate = (item.incomeRecordedDate || "").trim();
          const payoutPct = Number(item.payoutPercentage) || 0;
          if (incomeDate && incomeDate.startsWith(selectedMonth) && payoutPct > 0) {
            const netLoanIncome = Math.round(disb * (payoutPct / 100) * 0.98 * 100) / 100;
            loanIncome[bName] = (loanIncome[bName] || 0) + netLoanIncome;
          }

          // 2. Consultant Payout Expense: booked strictly in the month of `settlementDate` when Settled (Net after 2% TDS)
          const hasConsultant = Boolean(item.consultantName?.trim() || item.consultantEmail?.trim());
          const payoutDate = (item.settlementDate || "").trim();
          const commPct = Number(item.commissionPercentage) || 0;
          if (
            hasConsultant &&
            item.settlementStatus === "Settled" &&
            payoutDate &&
            payoutDate.startsWith(selectedMonth) &&
            commPct > 0
          ) {
            const netConsultantPayout = Math.round(disb * (commPct / 100) * 0.98 * 100) / 100;
            consultantPayouts[bName] = (consultantPayouts[bName] || 0) + netConsultantPayout;
          }
        });
      });

    return { loanIncome, consultantPayouts };
  }, [entries, selectedMonth, branches]);

  // Aggregate P&L Matrix per branch
  const branchPnlMatrix = useMemo(() => {
    return DISPLAY_BRANCHES.map((branch) => {
      const branchRecords = records.filter((r) => normalizeBranchName(r.branch_name) === branch.id);

      const incomeStreams: Record<string, number> = {
        Forex: 0,
        Loans: 0,
        Insurance: 0,
        Wealth: 0,
        "Professional Services": 0,
        Advisory: 0,
        Other: 0,
      };

      branchRecords
        .filter((r) => r.entry_type === "income")
        .forEach((r) => {
          const cat = r.category in incomeStreams ? r.category : "Other";
          incomeStreams[cat] += Number(r.amount) || 0;
        });

      const manualLoanIncome = incomeStreams.Loans;
      const autoLoanIncome = autoPayoutFinancials.loanIncome[branch.id] || 0;
      incomeStreams.Loans = manualLoanIncome + autoLoanIncome;

      const totalIncome = Object.values(incomeStreams).reduce((a, b) => a + b, 0);

      let operatingExpenses = 0;
      let miscellaneousExpenses = 0;
      let manualConsultantPayouts = 0;

      branchRecords
        .filter((r) => r.entry_type === "expense")
        .forEach((r) => {
          const amt = Number(r.amount) || 0;
          if (r.category === "Operating Expenses") {
            operatingExpenses += amt;
          } else if (r.category === "Miscellaneous Expenses") {
            miscellaneousExpenses += amt;
          } else if (r.category === "Consultant Commission") {
            manualConsultantPayouts += amt;
          } else {
            operatingExpenses += amt;
          }
        });

      const autoPayout = autoPayoutFinancials.consultantPayouts[branch.id] || 0;
      const consultantPayout = autoPayout + manualConsultantPayouts;
      const totalExpenses = operatingExpenses + miscellaneousExpenses + consultantPayout;
      const netProfit = totalIncome - totalExpenses;
      const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

      return {
        ...branch,
        incomeStreams,
        autoLoanIncome,
        manualLoanIncome,
        totalIncome,
        operatingExpenses,
        miscellaneousExpenses,
        consultantPayout,
        autoConsultantPayout: autoPayout,
        manualConsultantPayout: manualConsultantPayouts,
        totalExpenses,
        netProfit,
        profitMargin,
      };
    });
  }, [records, autoPayoutFinancials]);

  // Scoped branches for matrix & analytics
  const displayedBranchRows = useMemo(() => {
    if (selectedBranchFilter === "all") return branchPnlMatrix;
    return branchPnlMatrix.filter((b) => b.id === selectedBranchFilter);
  }, [branchPnlMatrix, selectedBranchFilter]);

  // Scoped Summary (respects Scope dropdown cleanly!)
  const scopedSummary = useMemo(() => {
    let totalIncome = 0;
    let totalOperating = 0;
    let totalMisc = 0;
    let totalConsultant = 0;

    displayedBranchRows.forEach((b) => {
      totalIncome += b.totalIncome;
      totalOperating += b.operatingExpenses;
      totalMisc += b.miscellaneousExpenses;
      totalConsultant += b.consultantPayout;
    });

    const totalExpenses = totalOperating + totalMisc + totalConsultant;
    const netProfit = totalIncome - totalExpenses;
    const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

    return {
      totalIncome,
      totalOperating,
      totalMisc,
      totalConsultant,
      totalExpenses,
      netProfit,
      profitMargin,
    };
  }, [displayedBranchRows]);

  // Consolidated company totals (used for Excel export totals)
  const companySummary = useMemo(() => {
    let totalIncome = 0;
    let totalOperating = 0;
    let totalMisc = 0;
    let totalConsultant = 0;

    branchPnlMatrix.forEach((b) => {
      totalIncome += b.totalIncome;
      totalOperating += b.operatingExpenses;
      totalMisc += b.miscellaneousExpenses;
      totalConsultant += b.consultantPayout;
    });

    const totalExpenses = totalOperating + totalMisc + totalConsultant;
    const netProfit = totalIncome - totalExpenses;
    const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

    return {
      totalIncome,
      totalOperating,
      totalMisc,
      totalConsultant,
      totalExpenses,
      netProfit,
      profitMargin,
    };
  }, [branchPnlMatrix]);

  // Consolidated income streams for Analytics tab
  const consolidatedIncomeStreams = useMemo(() => {
    return INCOME_CATEGORIES.map((cat) => {
      const amount = displayedBranchRows.reduce(
        (sum, b) => sum + (b.incomeStreams[cat.id] || 0),
        0,
      );
      const pct = scopedSummary.totalIncome > 0 ? (amount / scopedSummary.totalIncome) * 100 : 0;
      return { ...cat, amount, pct };
    }).sort((a, b) => b.amount - a.amount);
  }, [displayedBranchRows, scopedSummary.totalIncome]);

  // Performance rankings
  const performanceTags = useMemo(() => {
    let highestIncomeId = "";
    let highestIncomeVal = 0;
    let highestProfitId = "";
    let highestProfitVal = -Infinity;

    branchPnlMatrix.forEach((b) => {
      if (b.totalIncome > highestIncomeVal && b.totalIncome > 0) {
        highestIncomeVal = b.totalIncome;
        highestIncomeId = b.id;
      }
      if (b.netProfit > highestProfitVal && b.netProfit > 0) {
        highestProfitVal = b.netProfit;
        highestProfitId = b.id;
      }
    });

    const maxAbsNetProfit = Math.max(
      ...displayedBranchRows.map((b) => Math.abs(b.netProfit)),
      1,
    );
    const rankedBranches = [...displayedBranchRows].sort((a, b) => b.netProfit - a.netProfit);

    return {
      highestIncomeId,
      highestProfitId,
      maxAbsNetProfit,
      rankedBranches,
    };
  }, [branchPnlMatrix, displayedBranchRows]);

  const currentDeepDiveData = useMemo(() => {
    return branchPnlMatrix.find((b) => b.id === deepDiveBranch) || branchPnlMatrix[0];
  }, [branchPnlMatrix, deepDiveBranch]);

  const scopedLedgerRecords = useMemo(() => {
    if (selectedBranchFilter === "all") return records;
    return records.filter((r) => normalizeBranchName(r.branch_name) === selectedBranchFilter);
  }, [records, selectedBranchFilter]);

  const filteredLedgerRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedLedgerRecords.filter((r) => {
      if (ledgerTypeFilter !== "all" && r.entry_type !== ledgerTypeFilter) return false;
      if (!q) return true;
      return (
        (r.description || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.sub_category || "").toLowerCase().includes(q) ||
        (r.voucher_ref || "").toLowerCase().includes(q) ||
        (r.branch_name || "").toLowerCase().includes(q)
      );
    });
  }, [scopedLedgerRecords, ledgerTypeFilter, searchQuery]);

  const ledgerCounts = useMemo(() => {
    let income = 0;
    let expense = 0;
    scopedLedgerRecords.forEach((r) => {
      if (r.entry_type === "income") income += 1;
      else expense += 1;
    });
    return { all: scopedLedgerRecords.length, income, expense };
  }, [scopedLedgerRecords]);

  // Analytics Recharts data
  const chartData = useMemo(() => {
    return displayedBranchRows.map((b) => ({
      name: b.id === "Nagaland & Mizoram" ? "Naga & Mizo" : b.name,
      fullName: b.displayName,
      income: Math.round(b.totalIncome),
      expenses: Math.round(b.totalExpenses),
      netProfit: Math.round(b.netProfit),
    }));
  }, [displayedBranchRows]);

  const openEntryDialog = (
    type: "income" | "expense",
    branchName?: string,
    record: FinancialRecord | null = null,
  ) => {
    setDialogEntryType(type);
    setDialogBranch(
      branchName || (selectedBranchFilter !== "all" ? selectedBranchFilter : "Guwahati"),
    );
    setEditingRecord(record);
    setIsEntryDialogOpen(true);
  };

  // Delete Record Handler
  const handleDeleteRecord = async (id: string) => {
    setDeletingId(id);
    try {
      const { error } = await supabase.from("branch_financial_records").delete().eq("id", id);
      if (error) throw error;
      setRecords((prev) => prev.filter((r) => r.id !== id));
      setConfirmDeleteId(null);
      toast.success("Voucher deleted");
    } catch (err: any) {
      toast.error("Failed to delete entry", {
        id: "pnl-delete-error",
        description: err?.message || "Unknown error",
      });
    } finally {
      setDeletingId(null);
    }
  };

  // Export P&L Report to Excel
  const handleExportExcel = () => {
    const summaryRows = branchPnlMatrix.map((b) => ({
      Branch: b.displayName,
      "Forex Income": b.incomeStreams.Forex,
      "Loan Business Income": b.incomeStreams.Loans,
      "Insurance Income": b.incomeStreams.Insurance,
      "Wealth Income": b.incomeStreams.Wealth,
      "Professional Services Income": b.incomeStreams["Professional Services"],
      "Advisory Income": b.incomeStreams.Advisory,
      "Other Income": b.incomeStreams.Other,
      "TOTAL INCOME": b.totalIncome,
      "Operating Expenses": b.operatingExpenses,
      "Consultant Commission": b.consultantPayout,
      "Miscellaneous Expenses": b.miscellaneousExpenses,
      "TOTAL EXPENSES": b.totalExpenses,
      "NET PROFIT / (LOSS)": b.netProfit,
      "PROFIT MARGIN (%)": Number(b.profitMargin.toFixed(2)),
    }));

    summaryRows.push({
      Branch: "TOTAL (ALL BRANCHES)",
      "Forex Income": branchPnlMatrix.reduce((s, b) => s + b.incomeStreams.Forex, 0),
      "Loan Business Income": branchPnlMatrix.reduce((s, b) => s + b.incomeStreams.Loans, 0),
      "Insurance Income": branchPnlMatrix.reduce((s, b) => s + b.incomeStreams.Insurance, 0),
      "Wealth Income": branchPnlMatrix.reduce((s, b) => s + b.incomeStreams.Wealth, 0),
      "Professional Services Income": branchPnlMatrix.reduce(
        (s, b) => s + b.incomeStreams["Professional Services"],
        0,
      ),
      "Advisory Income": branchPnlMatrix.reduce((s, b) => s + b.incomeStreams.Advisory, 0),
      "Other Income": branchPnlMatrix.reduce((s, b) => s + b.incomeStreams.Other, 0),
      "TOTAL INCOME": companySummary.totalIncome,
      "Operating Expenses": companySummary.totalOperating,
      "Consultant Commission": companySummary.totalConsultant,
      "Miscellaneous Expenses": companySummary.totalMisc,
      "TOTAL EXPENSES": companySummary.totalExpenses,
      "NET PROFIT / (LOSS)": companySummary.netProfit,
      "PROFIT MARGIN (%)": Number(companySummary.profitMargin.toFixed(2)),
    });

    const ledgerRows = records.map((r) => ({
      Date: r.entry_date,
      Branch: r.branch_name,
      Type: r.entry_type.toUpperCase(),
      Category: r.category,
      "Sub Category": r.sub_category || "—",
      "Amount (INR)": Number(r.amount),
      Description: r.description || "—",
      "Voucher Ref": r.voucher_ref || "—",
      "Recorded By": r.created_by || "—",
    }));

    const wb = XLSX.utils.book_new();
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    const wsLedger = XLSX.utils.json_to_sheet(ledgerRows);

    XLSX.utils.book_append_sheet(wb, wsSummary, "Branch P&L Summary");
    XLSX.utils.book_append_sheet(wb, wsLedger, "Voucher Ledger");

    XLSX.writeFile(wb, `Siroi_Branch_PnL_${selectedMonth}.xlsx`);
    toast.success(`Exported Siroi_Branch_PnL_${selectedMonth}.xlsx`);
  };

  // Access Denied Fallback
  if (!isAuthorized) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-status-rose-background text-status-rose-text shadow-xs">
          <RiShieldKeyholeLine className="size-7" aria-hidden />
        </span>
        <h2 className="text-title-2-semibold text-text-primary">Restricted Access</h2>
        <p className="text-body-2-regular text-text-secondary">
          The Financial Operations and Profit &amp; Loss terminal is restricted to authorized
          administrators.
        </p>
      </div>
    );
  }

  const kpiStats: Stat[] = [
    {
      icon: RiArrowDownCircleFill,
      label: "Total Cash Income",
      value: formatInr(scopedSummary.totalIncome),
      delta: "7 Streams",
      deltaColor: "lime",
      tone: "emerald",
      caption: selectedBranchFilter === "all" ? "Cash Inflow" : `${selectedBranchFilter} Inflow`,
      hint: "Consolidated cash income across Forex, Loans (net 2% TDS), Insurance, Wealth, Services & Advisory.",
    },
    {
      icon: RiBuilding2Fill,
      label: "Operating & Misc Expenses",
      value: formatInr(scopedSummary.totalOperating + scopedSummary.totalMisc),
      delta: "Rent & Ops",
      deltaColor: "neutral",
      tone: "orange",
      caption: "Branch Operations",
      hint: "Rent, staff salaries, travel, marketing, electricity and office utilities.",
    },
    {
      icon: RiCoinsFill,
      label: "Consultant Commissions",
      value: formatInr(scopedSummary.totalConsultant),
      delta: "Auto-Synced",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Partner Share",
      hint: "Settled consultant payouts (net 2% TDS) plus manual commission vouchers.",
    },
    {
      icon: RiScales3Line,
      label: "Net Profit / (Loss)",
      value: formatInr(scopedSummary.netProfit),
      delta: `${scopedSummary.profitMargin >= 0 ? "+" : ""}${scopedSummary.profitMargin.toFixed(1)}% Margin`,
      deltaColor: scopedSummary.netProfit >= 0 ? "lime" : "rose",
      tone: scopedSummary.netProfit >= 0 ? "blue" : "pink",
      caption: scopedSummary.netProfit >= 0 ? "Profitable" : "Deficit",
      hint: "Net bottom-line profitability after deducting operating expenses, overheads, and consultant commissions.",
    },
  ];

  const netRetentionPct =
    scopedSummary.totalIncome > 0
      ? Math.min(100, Math.max(0, (scopedSummary.netProfit / scopedSummary.totalIncome) * 100))
      : 0;
  const operatingSharePct =
    scopedSummary.totalIncome > 0
      ? Math.min(
          100,
          ((scopedSummary.totalOperating + scopedSummary.totalMisc) / scopedSummary.totalIncome) *
            100,
        )
      : 0;
  const commissionSharePct =
    scopedSummary.totalIncome > 0
      ? Math.min(100, (scopedSummary.totalConsultant / scopedSummary.totalIncome) * 100)
      : 0;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-20">
      {/* Page Header */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-title-1-semibold tracking-tight text-text-primary">
              Branch Profit &amp; Loss
            </h1>
            {selectedBranchFilter !== "all" && (
              <Chip variant="caption" color="blue" className="py-0.5">
                {selectedBranchFilter}
              </Chip>
            )}
          </div>
        </div>

        {/* Single-Row Executive Action Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* BoardUI Month Navigator */}
          <div className="inline-flex items-center gap-0.5 rounded-xl border border-border-button-default bg-background-primary-default p-1 shadow-xs">
            <TooltipTrigger delay={120}>
              <Focusable>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-foreground-icon-secondary transition-colors duration-150 hover:bg-background-secondary-hover hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <RiArrowLeftSLine className="size-4" aria-hidden />
                </button>
              </Focusable>
              <Tooltip size="sm">Previous month</Tooltip>
            </TooltipTrigger>

            <span className="min-w-[126px] px-2 text-center font-mono text-caption-1-semibold tabular-nums text-text-primary">
              {formattedMonthLabel}
            </span>

            <TooltipTrigger delay={120}>
              <Focusable>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-foreground-icon-secondary transition-colors duration-150 hover:bg-background-secondary-hover hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <RiArrowRightSLine className="size-4" aria-hidden />
                </button>
              </Focusable>
              <Tooltip size="sm">Next month</Tooltip>
            </TooltipTrigger>

            {selectedMonth !== currentMonthKey && (
              <Button
                variant="ghost"
                size="xs"
                onClick={handleCurrentMonth}
                className="ms-1"
              >
                Today
              </Button>
            )}
          </div>

          <Button
            variant="primary"
            size="small"
            leadingIcon={RiArrowLeftDownLine}
            onClick={() => openEntryDialog("income")}
          >
            Add Income
          </Button>

          <Button
            variant="danger"
            size="small"
            leadingIcon={RiArrowRightUpLine}
            onClick={() => openEntryDialog("expense")}
          >
            Add Expense
          </Button>

          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiDownload2Line}
            onClick={handleExportExcel}
          >
            Export Excel
          </Button>
        </div>
      </div>

      {/* BoardUI KPI Stat Cards */}
      <StatCards variant="footer" stats={kpiStats} columns={4} />

      {/* Main BoardUI P&L Operations Shell */}
      <section className="flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-4 sm:p-5">
        {/* Unified Toolbar: View Tabs + Branch Scope Dropdown + Refresh */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="overflow-x-auto pb-0.5 lg:pb-0">
            <SegmentedControl
              aria-label="Profit and loss sections"
              selectedKeys={[activeTab]}
              onSelectionChange={(keys) => {
                const next = [...(keys as Set<string>)][0] as TabId | undefined;
                if (next) setActiveTab(next);
              }}
            >
              <SegmentedControlItem id="matrix" className="gap-1.5">
                <RiStackLine className="size-4 shrink-0" aria-hidden />
                <span>P&amp;L Matrix</span>
              </SegmentedControlItem>
              <SegmentedControlItem id="deepdive" className="gap-1.5">
                <RiPieChartLine className="size-4 shrink-0" aria-hidden />
                <span>Branch Statement</span>
              </SegmentedControlItem>
              <SegmentedControlItem id="ledger" className="gap-1.5">
                <RiFileList3Line className="size-4 shrink-0" aria-hidden />
                <span>Voucher Ledger</span>
                <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                  ({scopedLedgerRecords.length})
                </span>
              </SegmentedControlItem>
              <SegmentedControlItem id="analytics" className="gap-1.5">
                <RiBarChartGroupedLine className="size-4 shrink-0" aria-hidden />
                <span>Analytics</span>
              </SegmentedControlItem>
            </SegmentedControl>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <Select
                aria-label="Filter by branch scope"
                size="sm"
                selectedKey={selectedBranchFilter}
                onSelectionChange={(k) => {
                  const next = String(k);
                  setSelectedBranchFilter(next);
                  if (next !== "all") setDeepDiveBranch(next);
                }}
                className="w-full"
                triggerClassName="h-9 w-full bg-background-primary-default"
              >
                <SelectItem id="all" textValue={`All Branches (${DISPLAY_BRANCHES.length})`}>
                  <span className="flex w-full items-center justify-between gap-2">
                    <span>All Branches</span>
                    <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                      {DISPLAY_BRANCHES.length}
                    </span>
                  </span>
                </SelectItem>
                {DISPLAY_BRANCHES.map((b) => (
                  <SelectItem key={b.id} id={b.id} textValue={b.displayName}>
                    {b.displayName}
                  </SelectItem>
                ))}
              </Select>
            </div>

            <TooltipTrigger delay={120}>
              <Focusable>
                <IconButton
                  icon={RiRefreshLine}
                  size="small"
                  disabled={isLoading}
                  aria-label="Refresh P&L records"
                  onClick={() => void fetchRecords()}
                  className={cx(isLoading && "[&>svg]:animate-spin")}
                />
              </Focusable>
              <Tooltip size="sm">Click to refresh financial vouchers for {formattedMonthLabel}</Tooltip>
            </TooltipTrigger>
          </div>
        </div>

        {/* Loading Skeleton */}
        {isLoading && records.length === 0 ? (
          <div className="flex flex-col gap-4" aria-busy="true">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <Skeleton shape="rect" className="h-48 rounded-2xl lg:col-span-7" />
              <Skeleton shape="rect" className="h-48 rounded-2xl lg:col-span-5" />
            </div>
            <Skeleton shape="rect" className="h-64 rounded-2xl" />
          </div>
        ) : (
          <>
            {/* TAB 1: P&L MATRIX */}
            {activeTab === "matrix" && (
              <div className="flex flex-col gap-5">
                {/* Allocation Summary + Net P&L Ranked */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Left (7 cols): Cash P&L Allocation Summary */}
                  <div className="flex flex-col justify-between gap-4 rounded-2xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 lg:col-span-7">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-separator-border pb-3">
                      <div>
                        <h2 className="text-headline-medium text-text-primary">
                          Cash P&amp;L Allocation Summary
                        </h2>
                        <p className="mt-0.5 text-caption-1-regular text-text-secondary">
                          Proportion of gross revenue retained as net profit vs. operating costs
                          and partner commissions.
                        </p>
                      </div>
                      <Chip variant="caption" color="soft" className="font-mono py-0.5">
                        {formattedMonthLabel}
                      </Chip>
                    </div>

                    {/* Stacked Proportional Retention Bar */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-caption-1-semibold text-text-secondary">
                          Revenue Retention
                        </span>
                        <Chip
                          variant="caption"
                          color={scopedSummary.profitMargin >= 0 ? "lime" : "rose"}
                          className="font-mono tabular-nums py-0.5"
                        >
                          {scopedSummary.profitMargin >= 0 ? "+" : ""}
                          {scopedSummary.profitMargin.toFixed(1)}% Net Margin
                        </Chip>
                      </div>

                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-border-button-default">
                        <div
                          className="bg-chart-2 transition-[width] duration-500 ease-out"
                          style={{ width: `${netRetentionPct}%` }}
                          title={`Net Profit: ${formatInr(scopedSummary.netProfit)}`}
                        />
                        <div
                          className="bg-status-rose-text transition-[width] duration-500 ease-out"
                          style={{ width: `${operatingSharePct}%` }}
                          title={`Operating & Misc: ${formatInr(scopedSummary.totalOperating + scopedSummary.totalMisc)}`}
                        />
                        <div
                          className="bg-accent-500 transition-[width] duration-500 ease-out"
                          style={{ width: `${commissionSharePct}%` }}
                          title={`Consultant Commissions: ${formatInr(scopedSummary.totalConsultant)}`}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-caption-1-regular text-text-secondary">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-chart-2" aria-hidden />
                          <span>
                            Net Profit{" "}
                            <strong dir="ltr" className="font-mono tabular-nums text-text-primary">
                              ({formatInr(scopedSummary.netProfit)})
                            </strong>
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-status-rose-text" aria-hidden />
                          <span>
                            Operating{" "}
                            <strong dir="ltr" className="font-mono tabular-nums text-text-primary">
                              ({formatInr(scopedSummary.totalOperating + scopedSummary.totalMisc)})
                            </strong>
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2.5 rounded-full bg-accent-500" aria-hidden />
                          <span>
                            Commissions{" "}
                            <strong dir="ltr" className="font-mono tabular-nums text-text-primary">
                              ({formatInr(scopedSummary.totalConsultant)})
                            </strong>
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* 3 Clean Raised Summary Tiles */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div className="rounded-xl border border-separator-border bg-background-primary-default p-3">
                        <span className="block text-caption-2-medium text-text-tertiary">
                          Total Income
                        </span>
                        <span
                          dir="ltr"
                          className="mt-0.5 block truncate font-mono text-body-2-medium tabular-nums text-status-lime-text"
                        >
                          {formatInr(scopedSummary.totalIncome)}
                        </span>
                      </div>
                      <div className="rounded-xl border border-separator-border bg-background-primary-default p-3">
                        <span className="block text-caption-2-medium text-text-tertiary">
                          Total Expenses
                        </span>
                        <span
                          dir="ltr"
                          className="mt-0.5 block truncate font-mono text-body-2-medium tabular-nums text-status-rose-text"
                        >
                          {formatInr(scopedSummary.totalExpenses)}
                        </span>
                      </div>
                      <div className="rounded-xl border border-separator-border bg-background-primary-default p-3">
                        <span className="block text-caption-2-medium text-text-tertiary">
                          Net Bottom Line
                        </span>
                        <span
                          dir="ltr"
                          className={cx(
                            "mt-0.5 block truncate font-mono text-body-2-medium tabular-nums",
                            scopedSummary.netProfit >= 0
                              ? "text-status-lime-text"
                              : "text-status-rose-text",
                          )}
                        >
                          {formatInr(scopedSummary.netProfit)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right (5 cols): Net P&L by Branch (Ranked) */}
                  <div className="flex flex-col gap-3.5 rounded-2xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 lg:col-span-5">
                    <div className="flex items-start justify-between gap-2 border-b border-separator-border pb-3">
                      <div>
                        <h2 className="text-headline-medium text-text-primary">
                          Net P&amp;L by Branch
                        </h2>
                        <p className="mt-0.5 text-caption-1-regular text-text-secondary">
                          {formattedMonthLabel} · Cash basis
                        </p>
                      </div>
                      <Chip variant="caption" color="neutral" className="py-0.5">
                        Ranked
                      </Chip>
                    </div>

                    <div className="flex flex-col gap-3">
                      {performanceTags.rankedBranches.map((branch) => {
                        const isPositive = branch.netProfit >= 0;
                        const pct = Math.min(
                          100,
                          Math.max(
                            branch.netProfit === 0 ? 0 : 6,
                            (Math.abs(branch.netProfit) / performanceTags.maxAbsNetProfit) * 100,
                          ),
                        );

                        return (
                          <button
                            key={branch.id}
                            type="button"
                            onClick={() => {
                              setDeepDiveBranch(branch.id);
                              setActiveTab("deepdive");
                            }}
                            className="group flex w-full cursor-pointer flex-col gap-1.5 rounded-xl p-1.5 text-start transition-colors duration-150 hover:bg-background-primary-default outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-body-2-medium text-text-primary group-hover:text-accent-600">
                                {branch.name}
                              </span>
                              <span
                                dir="ltr"
                                className={cx(
                                  "shrink-0 font-mono text-caption-1-semibold tabular-nums",
                                  isPositive ? "text-text-primary" : "text-status-rose-text",
                                )}
                              >
                                {formatInr(branch.netProfit)}
                              </span>
                            </div>
                            <ProgressTrack
                              percentage={pct}
                              size="md"
                              className={isPositive ? "text-status-lime-text" : "text-status-rose-text"}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Master Branch Profitability Table */}
                <div className="overflow-x-auto rounded-2xl border border-border-table">
                  <table className="w-full min-w-[960px] border-collapse text-start">
                    <thead>
                      <tr className="border-b border-border-table bg-background-secondary-default text-caption-1-semibold text-text-secondary">
                        <th className="px-4 py-3 text-start">Branch</th>
                        <th className="px-3 py-3 text-end">Income</th>
                        <th className="px-3 py-3 text-end">Operating Exp.</th>
                        <th className="px-3 py-3 text-end">Consultant Payout</th>
                        <th className="px-3 py-3 text-end">Total Expenses</th>
                        <th className="px-3 py-3 text-end">Net Profit / (Loss)</th>
                        <th className="px-3 py-3 text-end">Margin</th>
                        <th className="px-3 py-3 text-start">Performance</th>
                        <th className="px-4 py-3 text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-table bg-background-primary-default">
                      {displayedBranchRows.map((row) => {
                        const isProfit = row.netProfit >= 0;
                        return (
                          <tr
                            key={row.id}
                            onClick={() => {
                              setDeepDiveBranch(row.id);
                              setActiveTab("deepdive");
                            }}
                            className="cursor-pointer transition-colors duration-150 hover:bg-background-secondary-hover"
                          >
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <Avatar
                                  size="sm"
                                  color={BRANCH_AVATAR_COLORS[row.id] || "neutral"}
                                  initials={getBranchInitials(row.name)}
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-body-2-medium text-text-primary">
                                    {row.name}
                                  </p>
                                  <p className="truncate text-caption-2-regular text-text-tertiary">
                                    {row.state}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-3 py-3.5 text-end">
                              <span
                                dir="ltr"
                                title={
                                  row.autoLoanIncome > 0
                                    ? `Auto Loan Payouts (net 2% TDS): ${formatInr(row.autoLoanIncome)} | Manual Income: ${formatInr(row.totalIncome - row.autoLoanIncome)}`
                                    : undefined
                                }
                                className="font-mono text-body-2-medium tabular-nums text-status-lime-text"
                              >
                                {formatInr(row.totalIncome)}
                              </span>
                            </td>

                            <td className="px-3 py-3.5 text-end">
                              <span
                                dir="ltr"
                                className="font-mono text-caption-1-medium tabular-nums text-text-secondary"
                              >
                                {formatInr(row.operatingExpenses + row.miscellaneousExpenses)}
                              </span>
                            </td>

                            <td className="px-3 py-3.5 text-end">
                              <span
                                dir="ltr"
                                title={`Auto settled (net 2% TDS): ${formatInr(row.autoConsultantPayout)} | Manual vouchers: ${formatInr(row.manualConsultantPayout)}`}
                                className="font-mono text-caption-1-medium tabular-nums text-text-secondary"
                              >
                                {formatInr(row.consultantPayout)}
                              </span>
                            </td>

                            <td className="px-3 py-3.5 text-end">
                              <span
                                dir="ltr"
                                className="font-mono text-body-2-medium tabular-nums text-status-rose-text"
                              >
                                {formatInr(row.totalExpenses)}
                              </span>
                            </td>

                            <td className="px-3 py-3.5 text-end">
                              <Chip
                                variant="caption"
                                color={isProfit ? "lime" : "rose"}
                                className="font-mono tabular-nums py-0.5"
                              >
                                {formatInr(row.netProfit)}
                              </Chip>
                            </td>

                            <td className="px-3 py-3.5 text-end">
                              <span
                                dir="ltr"
                                className={cx(
                                  "font-mono text-caption-1-semibold tabular-nums",
                                  isProfit ? "text-status-lime-text" : "text-status-rose-text",
                                )}
                              >
                                {row.profitMargin >= 0 ? "+" : ""}
                                {row.profitMargin.toFixed(1)}%
                              </span>
                            </td>

                            <td className="px-3 py-3.5" onClick={(e) => e.stopPropagation()}>
                              <div className="flex flex-wrap items-center gap-1">
                                {row.id === performanceTags.highestIncomeId && (
                                  <Chip variant="caption" color="lime" className="py-0.5">
                                    Highest income
                                  </Chip>
                                )}
                                {row.id === performanceTags.highestProfitId && (
                                  <Chip variant="caption" color="blue" className="py-0.5">
                                    Highest profit
                                  </Chip>
                                )}
                                {row.netProfit < 0 && (
                                  <Chip variant="caption" color="rose" className="py-0.5">
                                    Loss
                                  </Chip>
                                )}
                                {row.netProfit >= 0 &&
                                  row.id !== performanceTags.highestProfitId &&
                                  row.id !== performanceTags.highestIncomeId && (
                                    <Chip variant="caption" color="neutral" className="py-0.5">
                                      Profitable
                                    </Chip>
                                  )}
                              </div>
                            </td>

                            <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-1">
                                <TooltipTrigger delay={120}>
                                  <Focusable>
                                    <IconButton
                                      icon={RiAddLine}
                                      size="small"
                                      aria-label={`Add income to ${row.name}`}
                                      onClick={() => openEntryDialog("income", row.id)}
                                    />
                                  </Focusable>
                                  <Tooltip size="sm">
                                    Click to record an income voucher for {row.name}
                                  </Tooltip>
                                </TooltipTrigger>

                                <TooltipTrigger delay={120}>
                                  <Focusable>
                                    <IconButton
                                      icon={RiArrowRightUpLine}
                                      size="small"
                                      aria-label={`Open ${row.name} statement`}
                                      onClick={() => {
                                        setDeepDiveBranch(row.id);
                                        setActiveTab("deepdive");
                                      }}
                                    />
                                  </Focusable>
                                  <Tooltip size="sm">
                                    Click to open full branch statement for {row.name}
                                  </Tooltip>
                                </TooltipTrigger>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-separator-border-strong bg-background-secondary-default">
                        <td className="px-4 py-3.5 text-caption-1-semibold text-text-primary">
                          {selectedBranchFilter === "all"
                            ? "TOTAL (ALL BRANCHES)"
                            : `TOTAL (${selectedBranchFilter.toUpperCase()})`}
                        </td>
                        <td className="px-3 py-3.5 text-end font-mono text-body-2-medium tabular-nums text-status-lime-text">
                          {formatInr(scopedSummary.totalIncome)}
                        </td>
                        <td className="px-3 py-3.5 text-end font-mono text-caption-1-semibold tabular-nums text-text-primary">
                          {formatInr(scopedSummary.totalOperating + scopedSummary.totalMisc)}
                        </td>
                        <td className="px-3 py-3.5 text-end font-mono text-caption-1-semibold tabular-nums text-text-primary">
                          {formatInr(scopedSummary.totalConsultant)}
                        </td>
                        <td className="px-3 py-3.5 text-end font-mono text-body-2-medium tabular-nums text-status-rose-text">
                          {formatInr(scopedSummary.totalExpenses)}
                        </td>
                        <td className="px-3 py-3.5 text-end">
                          <Chip
                            variant="caption"
                            color={scopedSummary.netProfit >= 0 ? "lime" : "rose"}
                            className="font-mono tabular-nums py-0.5"
                          >
                            {formatInr(scopedSummary.netProfit)}
                          </Chip>
                        </td>
                        <td
                          className={cx(
                            "px-3 py-3.5 text-end font-mono text-body-2-medium tabular-nums",
                            scopedSummary.profitMargin >= 0
                              ? "text-status-lime-text"
                              : "text-status-rose-text",
                          )}
                        >
                          {scopedSummary.profitMargin >= 0 ? "+" : ""}
                          {scopedSummary.profitMargin.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3.5 text-caption-2-medium text-text-tertiary">
                          {displayedBranchRows.length}{" "}
                          {displayedBranchRows.length === 1 ? "Branch" : "Branches"}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: BRANCH STATEMENT DEEP DIVE */}
            {activeTab === "deepdive" && currentDeepDiveData && (
              <div className="flex flex-col gap-5">
                {/* Branch Selector + Quick Entry Bar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-separator-border bg-background-secondary-default p-3.5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="overflow-x-auto pb-0.5 lg:pb-0">
                    <SegmentedControl
                      aria-label="Select branch statement"
                      selectedKeys={[deepDiveBranch]}
                      onSelectionChange={(keys) => {
                        const next = [...(keys as Set<string>)][0];
                        if (next) setDeepDiveBranch(next);
                      }}
                    >
                      {DISPLAY_BRANCHES.map((b) => (
                        <SegmentedControlItem key={b.id} id={b.id}>
                          {b.name}
                        </SegmentedControlItem>
                      ))}
                    </SegmentedControl>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="small"
                      leadingIcon={RiAddLine}
                      onClick={() => openEntryDialog("income", deepDiveBranch)}
                    >
                      Income · {deepDiveBranch}
                    </Button>
                    <Button
                      variant="danger"
                      size="small"
                      leadingIcon={RiAddLine}
                      onClick={() => openEntryDialog("expense", deepDiveBranch)}
                    >
                      Expense · {deepDiveBranch}
                    </Button>
                  </div>
                </div>

                {/* Side-by-Side Income & Expense Statements */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {/* Income Streams (7 Categories) */}
                  <div className="flex flex-col justify-between gap-4 rounded-2xl border border-separator-border bg-background-secondary-default p-4 sm:p-5">
                    <div className="flex flex-col gap-3.5">
                      <div className="flex items-center justify-between gap-2 border-b border-separator-border pb-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-xl bg-status-lime-background text-status-lime-text">
                            <RiArrowLeftDownLine className="size-4" aria-hidden />
                          </span>
                          <div>
                            <h3 className="text-headline-medium text-text-primary">
                              Income Streams ({deepDiveBranch})
                            </h3>
                            <p className="text-caption-2-regular text-text-tertiary">
                              7 Revenue Categories
                            </p>
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className="font-mono text-headline-medium tabular-nums text-status-lime-text"
                        >
                          {formatInr(currentDeepDiveData.totalIncome)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        {INCOME_CATEGORIES.map((cat) => {
                          const amt = currentDeepDiveData.incomeStreams[cat.id] || 0;
                          const pct =
                            currentDeepDiveData.totalIncome > 0
                              ? (amt / currentDeepDiveData.totalIncome) * 100
                              : 0;
                          return (
                            <div
                              key={cat.id}
                              className="flex flex-col gap-2 rounded-xl border border-separator-border bg-background-primary-default p-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-body-2-medium text-text-primary">
                                      {cat.name}
                                    </span>
                                    {cat.id === "Loans" &&
                                      currentDeepDiveData.autoLoanIncome > 0 && (
                                        <Chip variant="caption" color="lime" className="py-0">
                                          Auto
                                        </Chip>
                                      )}
                                  </div>
                                  <p className="mt-0.5 text-caption-2-regular text-text-tertiary">
                                    {cat.id === "Loans" && currentDeepDiveData.autoLoanIncome > 0
                                      ? `Auto payouts (net 2% TDS): ${formatInr(currentDeepDiveData.autoLoanIncome)} · Manual: ${formatInr(currentDeepDiveData.manualLoanIncome)}`
                                      : cat.examples}
                                  </p>
                                </div>
                                <div className="shrink-0 text-end">
                                  <span
                                    dir="ltr"
                                    className="block font-mono text-caption-1-semibold tabular-nums text-text-primary"
                                  >
                                    {formatInr(amt)}
                                  </span>
                                  <span className="font-mono text-caption-2-regular tabular-nums text-text-tertiary">
                                    {pct.toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                              <ProgressTrack
                                percentage={pct}
                                size="sm"
                                className="text-status-lime-text"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-status-lime-background px-4 py-3 text-status-lime-text">
                      <span className="text-caption-1-semibold">Total Branch Income</span>
                      <span dir="ltr" className="font-mono text-body-medium tabular-nums">
                        {formatInr(currentDeepDiveData.totalIncome)}
                      </span>
                    </div>
                  </div>

                  {/* Expenses Breakdown (3 Categories) */}
                  <div className="flex flex-col justify-between gap-4 rounded-2xl border border-separator-border bg-background-secondary-default p-4 sm:p-5">
                    <div className="flex flex-col gap-3.5">
                      <div className="flex items-center justify-between gap-2 border-b border-separator-border pb-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-xl bg-status-rose-background text-status-rose-text">
                            <RiArrowRightUpLine className="size-4" aria-hidden />
                          </span>
                          <div>
                            <h3 className="text-headline-medium text-text-primary">
                              Expenses Breakdown ({deepDiveBranch})
                            </h3>
                            <p className="text-caption-2-regular text-text-tertiary">
                              Operating, Sundry &amp; Consultant Payouts
                            </p>
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className="font-mono text-headline-medium tabular-nums text-status-rose-text"
                        >
                          {formatInr(currentDeepDiveData.totalExpenses)}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        {[
                          {
                            id: "operating",
                            title: "Operating Expenses",
                            subtitle: "Rent, Staff Salaries, Travel, Marketing, Electricity",
                            amount: currentDeepDiveData.operatingExpenses,
                            barClass: "text-status-rose-text",
                            autoBadge: false,
                          },
                          {
                            id: "misc",
                            title: "Miscellaneous Expenses",
                            subtitle: "Office repairs, unexpected overheads, stationery",
                            amount: currentDeepDiveData.miscellaneousExpenses,
                            barClass: "text-status-yellow-text",
                            autoBadge: false,
                          },
                          {
                            id: "commission",
                            title: "Consultant Commission / Payouts",
                            subtitle: `Auto settled (net 2% TDS): ${formatInr(currentDeepDiveData.autoConsultantPayout)} · Manual: ${formatInr(currentDeepDiveData.manualConsultantPayout)}`,
                            amount: currentDeepDiveData.consultantPayout,
                            barClass: "text-accent-500",
                            autoBadge: true,
                          },
                        ].map((bucket) => {
                          const pct =
                            currentDeepDiveData.totalExpenses > 0
                              ? (bucket.amount / currentDeepDiveData.totalExpenses) * 100
                              : 0;
                          return (
                            <div
                              key={bucket.id}
                              className="flex flex-col gap-2 rounded-xl border border-separator-border bg-background-primary-default p-3.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-body-2-medium text-text-primary">
                                      {bucket.title}
                                    </span>
                                    {bucket.autoBadge && (
                                      <Chip variant="caption" color="blue" className="py-0">
                                        Auto
                                      </Chip>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-caption-2-regular text-text-tertiary">
                                    {bucket.subtitle}
                                  </p>
                                </div>
                                <div className="shrink-0 text-end">
                                  <span
                                    dir="ltr"
                                    className="block font-mono text-caption-1-semibold tabular-nums text-text-primary"
                                  >
                                    {formatInr(bucket.amount)}
                                  </span>
                                  <span className="font-mono text-caption-2-regular tabular-nums text-text-tertiary">
                                    {pct.toFixed(1)}% of costs
                                  </span>
                                </div>
                              </div>
                              <ProgressTrack
                                percentage={pct}
                                size="sm"
                                className={bucket.barClass}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-status-rose-background px-4 py-3 text-status-rose-text">
                      <span className="text-caption-1-semibold">Total Branch Expenses</span>
                      <span dir="ltr" className="font-mono text-body-medium tabular-nums">
                        {formatInr(currentDeepDiveData.totalExpenses)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Net Result Banner */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-separator-border bg-background-secondary-default p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-caption-1-semibold text-text-secondary">
                        {currentDeepDiveData.name} · {formattedMonthLabel}
                      </span>
                      <Chip
                        variant="caption"
                        color={currentDeepDiveData.netProfit >= 0 ? "lime" : "rose"}
                        className="py-0.5"
                      >
                        {currentDeepDiveData.netProfit >= 0
                          ? "Net Branch Profit"
                          : "Net Branch Loss"}
                      </Chip>
                    </div>
                    <p className="mt-1 text-caption-1-regular text-text-secondary">
                      Income ({formatInr(currentDeepDiveData.totalIncome)}) − Expenses (
                      {formatInr(currentDeepDiveData.totalExpenses)})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-5">
                    <div className="text-start sm:text-end">
                      <span className="block text-caption-2-medium text-text-tertiary">
                        Profit Margin
                      </span>
                      <span
                        dir="ltr"
                        className={cx(
                          "font-mono text-title-3-semibold tabular-nums",
                          currentDeepDiveData.profitMargin >= 0
                            ? "text-status-lime-text"
                            : "text-status-rose-text",
                        )}
                      >
                        {currentDeepDiveData.profitMargin >= 0 ? "+" : ""}
                        {currentDeepDiveData.profitMargin.toFixed(2)}%
                      </span>
                    </div>

                    <div
                      dir="ltr"
                      className={cx(
                        "rounded-xl px-4 py-2.5 font-mono text-title-2-semibold tabular-nums",
                        currentDeepDiveData.netProfit >= 0
                          ? "bg-status-lime-background text-status-lime-text"
                          : "bg-status-rose-background text-status-rose-text",
                      )}
                    >
                      {formatInr(currentDeepDiveData.netProfit)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: VOUCHER LEDGER */}
            {activeTab === "ledger" && (
              <div className="flex flex-col gap-4">
                {/* Ledger Filter Row */}
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 flex-1 md:max-w-md">
                    <SearchField
                      aria-label="Search financial vouchers"
                      placeholder="Search description, category, voucher ref, or branch..."
                      value={searchQuery}
                      onChange={setSearchQuery}
                      shape="pill"
                      size="medium"
                    />
                  </div>

                  <SegmentedControl
                    aria-label="Filter voucher type"
                    selectedKeys={[ledgerTypeFilter]}
                    onSelectionChange={(keys) => {
                      const next = [...(keys as Set<string>)][0] as LedgerTypeFilter | undefined;
                      if (next) setLedgerTypeFilter(next);
                    }}
                  >
                    <SegmentedControlItem id="all">
                      All ({ledgerCounts.all})
                    </SegmentedControlItem>
                    <SegmentedControlItem id="income">
                      Income ({ledgerCounts.income})
                    </SegmentedControlItem>
                    <SegmentedControlItem id="expense">
                      Expenses ({ledgerCounts.expense})
                    </SegmentedControlItem>
                  </SegmentedControl>
                </div>

                {/* Ledger Table */}
                <div className="overflow-x-auto rounded-2xl border border-border-table">
                  <table className="w-full min-w-[860px] border-collapse text-start">
                    <thead>
                      <tr className="border-b border-border-table bg-background-secondary-default text-caption-1-semibold text-text-secondary">
                        <th className="px-4 py-3 text-start">Date</th>
                        <th className="px-3 py-3 text-start">Branch</th>
                        <th className="px-3 py-3 text-start">Type</th>
                        <th className="px-3 py-3 text-start">Category</th>
                        <th className="px-3 py-3 text-start">Description</th>
                        <th className="px-3 py-3 text-start">Voucher Ref</th>
                        <th className="px-3 py-3 text-end">Amount</th>
                        <th className="px-4 py-3 text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-table bg-background-primary-default">
                      {filteredLedgerRecords.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="px-6 py-12 text-center text-body-2-regular text-text-secondary"
                          >
                            No financial vouchers found for {formattedMonthLabel}. Click &ldquo;Add
                            Income&rdquo; or &ldquo;Add Expense&rdquo; to record an entry.
                          </td>
                        </tr>
                      ) : (
                        filteredLedgerRecords.map((r) => {
                          const isInc = r.entry_type === "income";
                          const isConfirming = confirmDeleteId === r.id;
                          return (
                            <tr
                              key={r.id}
                              className="transition-colors duration-150 hover:bg-background-secondary-hover"
                            >
                              <td
                                dir="ltr"
                                className="px-4 py-3 font-mono text-caption-1-medium tabular-nums text-text-secondary"
                              >
                                {r.entry_date}
                              </td>
                              <td className="px-3 py-3 text-body-2-medium text-text-primary">
                                {r.branch_name}
                              </td>
                              <td className="px-3 py-3">
                                <Chip
                                  variant="caption"
                                  color={isInc ? "lime" : "rose"}
                                  className="gap-1 py-0.5 capitalize"
                                >
                                  {isInc ? (
                                    <RiArrowLeftDownLine className="size-3" aria-hidden />
                                  ) : (
                                    <RiArrowRightUpLine className="size-3" aria-hidden />
                                  )}
                                  <span>{r.entry_type}</span>
                                </Chip>
                              </td>
                              <td className="px-3 py-3 text-body-2-medium text-text-primary">
                                {r.category}
                              </td>
                              <td className="px-3 py-3">
                                <p className="max-w-xs truncate text-caption-1-regular text-text-secondary">
                                  {r.description || "—"}
                                </p>
                                {r.sub_category && (
                                  <span className="font-mono text-caption-2-medium text-accent-600">
                                    #{r.sub_category}
                                  </span>
                                )}
                              </td>
                              <td
                                dir="ltr"
                                className="px-3 py-3 font-mono text-caption-1-regular text-text-tertiary"
                              >
                                {r.voucher_ref || "—"}
                              </td>
                              <td className="px-3 py-3 text-end">
                                <span
                                  dir="ltr"
                                  className={cx(
                                    "font-mono text-body-2-medium tabular-nums",
                                    isInc ? "text-status-lime-text" : "text-status-rose-text",
                                  )}
                                >
                                  {formatInr(r.amount)}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-end gap-1">
                                  {isConfirming ? (
                                    <>
                                      <TooltipTrigger delay={120}>
                                        <Focusable>
                                          <IconButton
                                            icon={RiCheckLine}
                                            size="small"
                                            disabled={deletingId === r.id}
                                            aria-label="Confirm delete voucher"
                                            onClick={() => void handleDeleteRecord(r.id)}
                                            className="border-status-rose-text/30 bg-status-rose-background text-status-rose-text"
                                          />
                                        </Focusable>
                                        <Tooltip size="sm">Confirm delete voucher</Tooltip>
                                      </TooltipTrigger>
                                      <TooltipTrigger delay={120}>
                                        <Focusable>
                                          <IconButton
                                            icon={RiCloseLine}
                                            size="small"
                                            aria-label="Cancel delete"
                                            onClick={() => setConfirmDeleteId(null)}
                                          />
                                        </Focusable>
                                        <Tooltip size="sm">Cancel</Tooltip>
                                      </TooltipTrigger>
                                    </>
                                  ) : (
                                    <>
                                      <TooltipTrigger delay={120}>
                                        <Focusable>
                                          <IconButton
                                            icon={RiEditLine}
                                            size="small"
                                            aria-label={`Edit voucher ${r.voucher_ref || r.category}`}
                                            onClick={() =>
                                              openEntryDialog(r.entry_type, r.branch_name, r)
                                            }
                                          />
                                        </Focusable>
                                        <Tooltip size="sm">Click to edit voucher</Tooltip>
                                      </TooltipTrigger>

                                      <TooltipTrigger delay={120}>
                                        <Focusable>
                                          <IconButton
                                            icon={RiDeleteBinLine}
                                            size="small"
                                            aria-label={`Delete voucher ${r.voucher_ref || r.category}`}
                                            onClick={() => setConfirmDeleteId(r.id)}
                                          />
                                        </Focusable>
                                        <Tooltip size="sm">Click to delete voucher</Tooltip>
                                      </TooltipTrigger>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: LIVE P&L ANALYTICS */}
            {activeTab === "analytics" && (
              <div className="flex flex-col gap-5">
                {/* Live Branch Comparison Chart */}
                <div className="flex flex-col gap-4 rounded-2xl border border-separator-border bg-background-secondary-default p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-separator-border pb-3">
                    <div>
                      <h2 className="text-headline-medium text-text-primary">
                        Income vs. Expenses vs. Net Profit by Branch
                      </h2>
                      <p className="mt-0.5 text-caption-1-regular text-text-secondary">
                        Live cash-basis comparison for {formattedMonthLabel}.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-caption-1-medium text-text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-full bg-chart-2" aria-hidden />
                        <span>Income</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-full bg-status-rose-text" aria-hidden />
                        <span>Expenses</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-full bg-accent-500" aria-hidden />
                        <span>Net Profit</span>
                      </span>
                    </div>
                  </div>

                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                        barGap={6}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--color-separator-border)"
                        />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "var(--color-text-secondary)", fontSize: 12 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={formatCompactAxisInr}
                          tick={{ fill: "var(--color-text-tertiary)", fontSize: 11 }}
                          width={64}
                        />
                        <RechartsTooltip
                          cursor={{ fill: "var(--color-chart-cursor)", opacity: 0.45 }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const d = payload[0]?.payload;
                            return (
                              <div className="flex flex-col gap-1.5 rounded-xl border border-border-button-default bg-background-primary-default p-3 shadow-dropdown">
                                <span className="text-caption-1-semibold text-text-primary">
                                  {d?.fullName}
                                </span>
                                <div className="flex flex-col gap-1 font-mono text-caption-1-medium tabular-nums">
                                  <span className="text-status-lime-text">
                                    Income: {formatInr(d?.income)}
                                  </span>
                                  <span className="text-status-rose-text">
                                    Expenses: {formatInr(d?.expenses)}
                                  </span>
                                  <span className="text-accent-600">
                                    Net P&amp;L: {formatInr(d?.netProfit)}
                                  </span>
                                </div>
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="income"
                          name="Income"
                          fill="var(--color-chart-2)"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={28}
                        />
                        <Bar
                          dataKey="expenses"
                          name="Expenses"
                          fill="var(--color-status-rose-text)"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={28}
                        />
                        <Bar
                          dataKey="netProfit"
                          name="Net Profit"
                          fill="var(--color-accent-500)"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={28}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Consolidated Revenue Streams + Cost Ratios */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {/* Consolidated Income Streams */}
                  <div className="flex flex-col gap-3.5 rounded-2xl border border-separator-border bg-background-secondary-default p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-separator-border pb-3">
                      <div>
                        <h3 className="text-headline-medium text-text-primary">
                          Revenue Mix by Stream
                        </h3>
                        <p className="text-caption-2-regular text-text-tertiary">
                          Share of consolidated cash income
                        </p>
                      </div>
                      <span
                        dir="ltr"
                        className="font-mono text-body-2-medium tabular-nums text-status-lime-text"
                      >
                        {formatInr(scopedSummary.totalIncome)}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {consolidatedIncomeStreams.map((stream) => (
                        <div
                          key={stream.id}
                          className="flex flex-col gap-1.5 rounded-xl border border-separator-border bg-background-primary-default p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-body-2-medium text-text-primary">
                              {stream.name}
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono text-caption-1-semibold tabular-nums text-text-primary"
                            >
                              {formatInr(stream.amount)}{" "}
                              <span className="text-text-tertiary">({stream.pct.toFixed(1)}%)</span>
                            </span>
                          </div>
                          <ProgressTrack
                            percentage={stream.pct}
                            size="sm"
                            className="text-status-lime-text"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Cost-to-Income & Expense Mix */}
                  <div className="flex flex-col gap-3.5 rounded-2xl border border-separator-border bg-background-secondary-default p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 border-b border-separator-border pb-3">
                      <div>
                        <h3 className="text-headline-medium text-text-primary">
                          Cost Structure &amp; Efficiency
                        </h3>
                        <p className="text-caption-2-regular text-text-tertiary">
                          Expense components as a % of total expenditure
                        </p>
                      </div>
                      <Chip
                        variant="caption"
                        color={scopedSummary.netProfit >= 0 ? "lime" : "rose"}
                        className="font-mono tabular-nums py-0.5"
                      >
                        {scopedSummary.totalIncome > 0
                          ? `${((scopedSummary.totalExpenses / scopedSummary.totalIncome) * 100).toFixed(1)}% Cost Ratio`
                          : "0% Cost Ratio"}
                      </Chip>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {[
                        {
                          label: "Operating Expenses",
                          amount: scopedSummary.totalOperating,
                          barClass: "text-status-rose-text",
                        },
                        {
                          label: "Consultant Commissions",
                          amount: scopedSummary.totalConsultant,
                          barClass: "text-accent-500",
                        },
                        {
                          label: "Miscellaneous Expenses",
                          amount: scopedSummary.totalMisc,
                          barClass: "text-status-yellow-text",
                        },
                      ].map((cost) => {
                        const share =
                          scopedSummary.totalExpenses > 0
                            ? (cost.amount / scopedSummary.totalExpenses) * 100
                            : 0;
                        return (
                          <div
                            key={cost.label}
                            className="flex flex-col gap-1.5 rounded-xl border border-separator-border bg-background-primary-default p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-body-2-medium text-text-primary">
                                {cost.label}
                              </span>
                              <span
                                dir="ltr"
                                className="font-mono text-caption-1-semibold tabular-nums text-text-primary"
                              >
                                {formatInr(cost.amount)}{" "}
                                <span className="text-text-tertiary">({share.toFixed(1)}%)</span>
                              </span>
                            </div>
                            <ProgressTrack
                              percentage={share}
                              size="sm"
                              className={cost.barClass}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Add / Edit Financial Entry Dialog */}
      <AddFinancialEntryDialog
        isOpen={isEntryDialogOpen}
        onClose={() => {
          setIsEntryDialogOpen(false);
          setEditingRecord(null);
        }}
        onSuccess={fetchRecords}
        defaultType={dialogEntryType}
        defaultBranch={dialogBranch}
        defaultMonth={selectedMonth}
        existingRecord={editingRecord}
      />
    </div>
  );
}
