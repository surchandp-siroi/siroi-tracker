import { useState, useMemo, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { Focusable } from 'react-aria-components';
import { useAuthStore, isSharjuAccount } from '@/store/useAuthStore';
import { useDataStore } from '@/store/useDataStore';
import { Avatar } from '@/components/base/avatar/avatar';
import { Chip } from '@/components/base/badges/chip';
import { StatusDot } from '@/components/base/badges/status-dot';
import { Button as BuiButton } from '@/components/base/buttons/button';
import { IconButton } from '@/components/base/buttons/icon-button';
import { TextField, InputBase } from '@/components/base/input/input';
import { Pagination } from '@/components/base/pagination/pagination';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@/components/base/segmented-control/segmented-control';
import { Select, SelectItem } from '@/components/base/select/select';
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/base/table/table';
import { toast } from '@/components/base/toast/toast';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';
import { StatCards, type Stat } from '@/components/application/dashboard/stat-cards';
import { ChevronSortDown } from '@/components/foundations/icons/chevrons';
import { ScrollFade, useScrollFade } from '@/components/foundations/scroll-fade/scroll-fade';
import { parseDate, type CalendarDate } from '@internationalized/date';
import { DatePicker } from '@/components/base/date-picker/date-picker';
import { MonthPicker } from '@/components/ui/month-picker';
import { triggerNotification } from '@/lib/notifications';
import { getBankLogoPath } from '@/utils/bankMapper';
import { cx } from '@/utils/cx';
import {
  RiCheckLine,
  RiCoinsFill,
  RiContractLeftLine,
  RiEditLine,
  RiExpandRightLine,
  RiFileExcel2Line,
  RiFullscreenExitLine,
  RiFullscreenLine,
  RiHandCoinFill,
  RiLineChartFill,
  RiLoader4Line,
  RiMailLine,
  RiSearchLine,
  RiTimeLine,
  RiUser3Line,
  RiWallet3Fill,
} from '@remixicon/react';
import * as XLSX from 'xlsx';

const MAX_PAYOUT_PERCENT = 50;
const NORMAL_PAGE_SIZE = 10;
const FULLSCREEN_PAGE_SIZE = 25;

type ViewMode = 'normal' | 'fullscreen';

type SortField = 'entryDate' | 'disbursedDate' | 'consultantName' | 'customerName' | 'disbursedAmount' | 'revenue';
type SortDirection = 'asc' | 'desc';
type AvatarTint = 'blue' | 'lime' | 'pink' | 'neutral';

const AVATAR_TINTS: AvatarTint[] = ['blue', 'lime', 'pink', 'neutral'];

function initialsOf(name?: string | null): string {
  const clean = (name || '').trim();
  if (!clean) return '?';
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();
}

function avatarColorOf(name?: string | null): AvatarTint {
  const clean = (name || '').trim().toLowerCase();
  if (!clean) return 'neutral';
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TINTS[hash % AVATAR_TINTS.length];
}

function SortChevron({ active, dir }: { active: boolean; dir: SortDirection }) {
  return (
    <ChevronSortDown
      className={cx(
        'size-5 shrink-0 transition-[transform,color] duration-150 ease-out',
        active && dir === 'asc' && 'rotate-180',
        active ? 'text-text-secondary' : 'text-text-tertiary'
      )}
    />
  );
}

function ChannelLogoCell({ channel }: { channel?: string }) {
  const [imgError, setImgError] = useState(false);
  const label = (channel || '').trim();
  if (!label || label === '-') {
    return <span className="text-body-medium text-text-tertiary">—</span>;
  }

  const logoPath = !imgError ? getBankLogoPath(label) : null;

  return (
    <TooltipTrigger delay={150}>
      <Focusable>
        <span
          tabIndex={0}
          aria-label={label}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border-button-default bg-background-secondary-default p-1.5 outline-none transition-colors duration-150 ease-out hover:border-border-button-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          {logoPath ? (
            <img
              src={logoPath}
              alt={label}
              onError={() => setImgError(true)}
              className="size-full object-contain"
            />
          ) : (
            <span className="text-caption-1-semibold text-text-secondary select-none">
              {initialsOf(label)}
            </span>
          )}
        </span>
      </Focusable>
      <Tooltip size="md">{label}</Tooltip>
    </TooltipTrigger>
  );
}

function EmailActionCell({ email }: { email?: string }) {
  if (!email || email === '-') {
    return <span className="text-body-medium text-text-tertiary">—</span>;
  }

  const handleCopy = () => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(email).then(() => {
        toast.success(`Copied ${email}`);
      }).catch(() => {});
    }
  };

  return (
    <TooltipTrigger delay={150}>
      <Focusable>
        <IconButton
          icon={RiMailLine}
          size="small"
          aria-label={`Copy email ${email}`}
          onClick={handleCopy}
        />
      </Focusable>
      <Tooltip size="md">{email}</Tooltip>
    </TooltipTrigger>
  );
}

const formatDate = (dateStr: string | undefined | null) => {
  if (!dateStr || dateStr === '-') return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = String(d.getFullYear()).slice(-2);
  return `${day} ${month} ${year}`;
};

const isoToCalendarDate = (raw?: string | null): CalendarDate | null => {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  if (!match) return null;
  try {
    return parseDate(match[1]);
  } catch {
    return null;
  }
};

const calendarDateToIso = (date: CalendarDate | null): string => {
  if (!date) return '';
  return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
};

const formatInr = (val?: number | null) => {
  if (val === null || val === undefined || isNaN(val)) return '₹0';
  return '₹' + Math.round(val).toLocaleString('en-IN');
};

const computePayoutMetrics = (
  disbursedAmount: number = 0,
  payoutPct: number = 0,
  commissionPct: number = 0
) => {
  const grossPayout = disbursedAmount * (payoutPct / 100);
  const netPayout = grossPayout * 0.98; // Deduct 2% TDS

  const grossCommission = disbursedAmount * (commissionPct / 100);
  const netSettlement = grossCommission * 0.98; // Deduct 2% TDS

  const netRevenue = netPayout - netSettlement;

  return {
    grossPayout,
    netPayout: Math.round(netPayout * 100) / 100,
    grossCommission,
    netSettlement: Math.round(netSettlement * 100) / 100,
    netRevenue: Math.round(netRevenue * 100) / 100,
  };
};

const parseIsoYearMonthDay = (
  raw?: string | null
): { year: number; month: number; day: number } | null => {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return null;
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const rawDay = Number(match[3]);
    if (year >= 1900 && month >= 1 && month <= 12) {
      return { year, month, day: rawDay >= 1 && rawDay <= 31 ? rawDay : 1 };
    }
    return null;
  }
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) return null;
  return {
    year: parsed.getFullYear(),
    month: parsed.getMonth() + 1,
    day: parsed.getDate(),
  };
};

const addMonthsYM = (year: number, month: number, deltaMonths: number): string => {
  const d = new Date(year, month - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/**
 * Maps a disbursed loan item to its consultant settlement month (YYYY-MM):
 * - HDFC Bank: 24th prev -> 23rd curr (day <= 23 => +0 months; day >= 24 => +1 month)
 * - ICICI Bank: 21st prev -> 20th curr (day <= 20 => +0 months; day >= 21 => +1 month)
 * - All other channel partners: stays in its exact disbursed month (+0 months)
 */
const getPayoutMonth = (item: {
  disbursedDate?: string | null;
  _entryDate?: string | null;
  channel?: string | null;
}): string | null => {
  const parsed =
    parseIsoYearMonthDay(item.disbursedDate) ?? parseIsoYearMonthDay(item._entryDate);
  if (!parsed) return null;

  const ch = (item.channel || '').trim().toLowerCase();
  let offsetMonths = 0;
  if (ch.includes('hdfc')) {
    offsetMonths = parsed.day >= 24 ? 1 : 0;
  } else if (ch.includes('icici')) {
    offsetMonths = parsed.day >= 21 ? 1 : 0;
  }
  return addMonthsYM(parsed.year, parsed.month, offsetMonths);
};

export default function ConsultantPayoutsPage() {
  const { user, isInitialized } = useAuthStore();
  const isSharju = isSharjuAccount(user?.email);
  const { entries, branches, updateCommission } = useDataStore();

  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const [filterMonth, setFilterMonth] = useState(currentMonthStr);
  const [filterLocation, setFilterLocation] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'Settled' | 'Not Settled'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [viewMode, setViewMode] = useState<ViewMode>('normal');
  const isFullscreen = viewMode === 'fullscreen';
  const [isCustomerExpanded, setIsCustomerExpanded] = useState(false);
  const scrollFade = useScrollFade();

  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [currentPage, setCurrentPage] = useState(1);

  const [payoutPercentages, setPayoutPercentages] = useState<Record<string, string>>({});
  const [draftIncomeDates, setDraftIncomeDates] = useState<Record<string, string>>({});
  const [commissions, setCommissions] = useState<Record<string, string>>({});
  const [draftStatuses, setDraftStatuses] = useState<Record<string, 'Not Settled' | 'Settled'>>({});
  const [draftDates, setDraftDates] = useState<Record<string, string>>({});
  const [editingIds, setEditingIds] = useState<Record<string, boolean>>({});
  const [isSavingAll, setIsSavingAll] = useState(false);

  // Reset pagination whenever filters or view mode change
  useEffect(() => {
    setCurrentPage(1);
    scrollFade.reset();
  }, [filterMonth, filterLocation, filterStatus, searchQuery, isFullscreen, scrollFade.reset]);

  // Lock background scroll & support Escape to exit Fullscreen cleanly (without closing open popovers prematurely)
  useEffect(() => {
    if (!isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // Let any open Select listbox or MonthPicker popover close first on Escape
      const openOverlay = document.querySelector('[role="listbox"], [role="dialog"]');
      if (openOverlay) return;
      setViewMode('normal');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
    setCurrentPage(1);
  };

  const handlePayoutChange = (itemId: string, rawValue: string) => {
    const cleaned = rawValue.replace(/%/g, '').trim();
    if (cleaned === '') {
      setPayoutPercentages((prev) => ({ ...prev, [itemId]: '' }));
      return;
    }
    if (!/^\d*\.?\d{0,2}$/.test(cleaned)) return;

    const numeric = parseFloat(cleaned);
    if (!isNaN(numeric) && numeric > MAX_PAYOUT_PERCENT) {
      setPayoutPercentages((prev) => ({ ...prev, [itemId]: String(MAX_PAYOUT_PERCENT) }));
      return;
    }
    setPayoutPercentages((prev) => ({ ...prev, [itemId]: cleaned }));
  };

  const handlePayoutBlur = (itemId: string) => {
    const current = payoutPercentages[itemId];
    if (current === undefined || current === '') return;
    const numeric = parseFloat(current);
    if (isNaN(numeric) || numeric <= 0) {
      toast.error('Payout (%) must be non-zero (greater than 0% and up to 50%).');
      setPayoutPercentages((prev) => ({ ...prev, [itemId]: '' }));
      return;
    }
    if (numeric > MAX_PAYOUT_PERCENT) {
      setPayoutPercentages((prev) => ({ ...prev, [itemId]: String(MAX_PAYOUT_PERCENT) }));
    }
  };

  const handleCommissionChange = (itemId: string, rawValue: string) => {
    const cleaned = rawValue.replace(/%/g, '').trim();
    if (cleaned === '') {
      setCommissions((prev) => ({ ...prev, [itemId]: '' }));
      return;
    }
    if (!/^\d*\.?\d{0,2}$/.test(cleaned)) return;

    const numeric = parseFloat(cleaned);
    if (!isNaN(numeric) && numeric > MAX_PAYOUT_PERCENT) {
      setCommissions((prev) => ({ ...prev, [itemId]: String(MAX_PAYOUT_PERCENT) }));
      return;
    }
    setCommissions((prev) => ({ ...prev, [itemId]: cleaned }));
  };

  const handleIncomeDateChange = (itemId: string, val: string) => {
    setDraftIncomeDates((prev) => ({ ...prev, [itemId]: val }));
  };

  const handleStatusChange = (itemId: string, val: 'Not Settled' | 'Settled', existingSettlementDate?: string) => {
    setDraftStatuses((prev) => ({ ...prev, [itemId]: val }));
    if (val === 'Settled' && !draftDates[itemId] && !existingSettlementDate) {
      const todayIso = new Date().toISOString().split('T')[0];
      setDraftDates((prev) => ({ ...prev, [itemId]: todayIso }));
    }
  };

  const handleDateChange = (itemId: string, val: string) => {
    setDraftDates((prev) => ({ ...prev, [itemId]: val }));
  };

  const filteredItems = useMemo(() => {
    let items = entries
      .filter((entry) => !entry.recordType || entry.recordType === 'achievement')
      .flatMap((entry) =>
        entry.items.map((item, itemIdx) => ({
          ...item,
          _uniqueId: `${entry.id}-${itemIdx}`,
          _entryId: entry.id,
          _itemIdx: itemIdx,
          _entryDate: entry.entryDate,
          _branchId: entry.branchId,
        }))
      );

    // Only include rows where a consultant is mentioned
    items = items.filter((item) => item.consultantName?.trim() || item.consultantEmail?.trim());

    // Only include disbursed Loan items with a completed EMI date
    items = items.filter((item) => {
      const isLoan = item.category === 'Loan' || (!item.category && Boolean(item.product));
      if (!isLoan) return false;

      const isDisbursed = (item.fileStatus || '').trim().toLowerCase() === 'disbursed';
      const hasEmiDate = Boolean(item.emiDate && item.emiDate.trim() !== '' && item.emiDate !== '-');
      return isDisbursed && hasEmiDate;
    });

    if (filterMonth) {
      items = items.filter((item) => getPayoutMonth(item) === filterMonth);
    }

    if (filterLocation !== 'all') {
      const selectedBranch = branches.find((b) => b.id === filterLocation || b.name === filterLocation);
      const branchIdMatch = selectedBranch ? selectedBranch.id : filterLocation;
      const branchNameMatch = selectedBranch ? selectedBranch.name : filterLocation;

      items = items.filter(
        (item) =>
          item._branchId === branchIdMatch ||
          item.branchLocation === branchNameMatch ||
          item.branchLocation === branchIdMatch
      );
    }

    if (filterStatus !== 'all') {
      items = items.filter((item) => {
        const effectiveStatus = draftStatuses[item._uniqueId] ?? (item.settlementStatus || 'Not Settled');
        return effectiveStatus === filterStatus;
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      items = items.filter(
        (item) =>
          (item.consultantName || '').toLowerCase().includes(q) ||
          (item.customerName || '').toLowerCase().includes(q) ||
          (item.consultantEmail || '').toLowerCase().includes(q) ||
          (item.channel || '').toLowerCase().includes(q)
      );
    }

    return items;
  }, [entries, filterMonth, filterLocation, filterStatus, searchQuery, branches, draftStatuses]);

  const sortedItems = useMemo(() => {
    if (!sortField) return filteredItems;
    const copy = [...filteredItems];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'entryDate') {
        cmp = String(a._entryDate || '').localeCompare(String(b._entryDate || ''));
      } else if (sortField === 'disbursedDate') {
        cmp = String(a.disbursedDate || '').localeCompare(String(b.disbursedDate || ''));
      } else if (sortField === 'consultantName') {
        cmp = String(a.consultantName || '').localeCompare(String(b.consultantName || ''));
      } else if (sortField === 'customerName') {
        cmp = String(a.customerName || '').localeCompare(String(b.customerName || ''));
      } else if (sortField === 'disbursedAmount') {
        cmp = (Number(a.disbursedAmount) || 0) - (Number(b.disbursedAmount) || 0);
      } else if (sortField === 'revenue') {
        const revA = computePayoutMetrics(
          Number(a.disbursedAmount) || 0,
          a.payoutPercentage || 0,
          a.commissionPercentage || 0
        ).netRevenue;
        const revB = computePayoutMetrics(
          Number(b.disbursedAmount) || 0,
          b.payoutPercentage || 0,
          b.commissionPercentage || 0
        ).netRevenue;
        cmp = revA - revB;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filteredItems, sortField, sortDir]);

  const effectivePageSize = isFullscreen ? FULLSCREEN_PAGE_SIZE : NORMAL_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(sortedItems.length / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * effectivePageSize;
    return sortedItems.slice(start, start + effectivePageSize);
  }, [sortedItems, safePage, effectivePageSize]);

  // Aggregated Monthly KPI Overview
  const monthlyMetrics = useMemo(() => {
    let totalDisbursed = 0;
    let totalPayoutAmount = 0;
    let totalSettlement = 0;
    let totalRevenue = 0;
    let settledCount = 0;

    filteredItems.forEach((item) => {
      const disb = Number(item.disbursedAmount) || 0;
      totalDisbursed += disb;

      const pDraft = payoutPercentages[item._uniqueId];
      const pVal = pDraft !== undefined && pDraft !== '' ? parseFloat(pDraft) : item.payoutPercentage || 0;

      const cDraft = commissions[item._uniqueId];
      const cVal = cDraft !== undefined && cDraft !== '' ? parseFloat(cDraft) : item.commissionPercentage || 0;

      const { netPayout, netSettlement, netRevenue } = computePayoutMetrics(disb, pVal, cVal);

      if (pVal > 0) totalPayoutAmount += netPayout;
      if (cVal > 0) totalSettlement += netSettlement;
      if (pVal > 0 || cVal > 0) totalRevenue += netRevenue;

      const status = draftStatuses[item._uniqueId] ?? item.settlementStatus;
      if (status === 'Settled') settledCount++;
    });

    return {
      totalDisbursed,
      totalPayoutAmount,
      totalSettlement,
      totalRevenue,
      settledCount,
      totalCount: filteredItems.length,
    };
  }, [filteredItems, payoutPercentages, commissions, draftStatuses]);

  // Items with pending draft edits
  const pendingSaves = useMemo(() => {
    return filteredItems.filter((item) => {
      const isUntouchedRow =
        item.commissionPercentage === undefined &&
        item.payoutPercentage === undefined &&
        !item.incomeRecordedDate &&
        item.settlementStatus !== 'Settled';
      const isEditing = editingIds[item._uniqueId] || isUntouchedRow;
      const pRaw = payoutPercentages[item._uniqueId];
      const hasValidDraftPayout =
        pRaw !== undefined &&
        pRaw !== '' &&
        parseFloat(pRaw) > 0 &&
        parseFloat(pRaw) <= MAX_PAYOUT_PERCENT;
      return (
        isEditing &&
        (hasValidDraftPayout ||
          draftIncomeDates[item._uniqueId] !== undefined ||
          (commissions[item._uniqueId] !== undefined && commissions[item._uniqueId] !== '') ||
          draftStatuses[item._uniqueId] !== undefined ||
          draftDates[item._uniqueId] !== undefined)
      );
    });
  }, [filteredItems, editingIds, payoutPercentages, draftIncomeDates, commissions, draftStatuses, draftDates]);

  // Single Item Save Handler (supports independent Bank Income vs Spot Consultant Payout saves)
  const handleSaveItem = async (item: any) => {
    const pStr = payoutPercentages[item._uniqueId];
    if (pStr !== undefined && pStr !== '') {
      const parsedP = parseFloat(pStr);
      if (isNaN(parsedP) || parsedP <= 0 || parsedP > MAX_PAYOUT_PERCENT) {
        toast.error('Payout (%) must be greater than 0% and at most 50%.');
        return false;
      }
    }
    const pVal =
      pStr !== undefined
        ? pStr === ''
          ? undefined
          : parseFloat(pStr)
        : item.payoutPercentage;
    if (pVal !== undefined && (isNaN(pVal) || pVal <= 0 || pVal > MAX_PAYOUT_PERCENT)) {
      toast.error('Payout (%) must be greater than 0% and at most 50%.');
      return false;
    }

    const cStr = commissions[item._uniqueId];
    const cVal =
      cStr !== undefined
        ? cStr === ''
          ? undefined
          : parseFloat(cStr)
        : item.commissionPercentage;

    const newIncomeDate =
      draftIncomeDates[item._uniqueId] !== undefined
        ? draftIncomeDates[item._uniqueId]
        : item.incomeRecordedDate || '';

    const newStatus = draftStatuses[item._uniqueId] ?? (item.settlementStatus || 'Not Settled');
    const newDate =
      draftDates[item._uniqueId] !== undefined
        ? draftDates[item._uniqueId]
        : item.settlementDate || '';

    if (newStatus === 'Settled' && !newDate) {
      toast.error('Please select a Payout date before marking as Settled.');
      return false;
    }

    const updates: {
      payoutPercentage?: number;
      incomeRecordedDate?: string;
      commissionPercentage?: number;
      settlementStatus?: 'Not Settled' | 'Settled';
      settlementDate?: string;
    } = {
      incomeRecordedDate: newIncomeDate,
      settlementStatus: newStatus,
      settlementDate: newDate,
    };

    if (pVal !== undefined && !isNaN(pVal)) updates.payoutPercentage = pVal;
    if (cVal !== undefined && !isNaN(cVal)) updates.commissionPercentage = cVal;

    const success = await updateCommission(item._entryId, item._itemIdx, updates);
    if (success) {
      setEditingIds((prev) => ({ ...prev, [item._uniqueId]: false }));
      setPayoutPercentages((prev) => {
        const next = { ...prev };
        delete next[item._uniqueId];
        return next;
      });
      setDraftIncomeDates((prev) => {
        const next = { ...prev };
        delete next[item._uniqueId];
        return next;
      });
      setCommissions((prev) => {
        const next = { ...prev };
        delete next[item._uniqueId];
        return next;
      });
      setDraftStatuses((prev) => {
        const next = { ...prev };
        delete next[item._uniqueId];
        return next;
      });
      setDraftDates((prev) => {
        const next = { ...prev };
        delete next[item._uniqueId];
        return next;
      });
      toast.success(`Saved payout record for ${item.customerName || item.consultantName || 'row'}`);

      // Consultant settlement email fires strictly on transition to Settled
      if (newStatus === 'Settled' && item.settlementStatus !== 'Settled') {
        const { netSettlement } = computePayoutMetrics(item.disbursedAmount, pVal || 0, cVal || 0);
        triggerNotification('payout_settled', {
          email: item.consultantEmail,
          name: item.consultantName,
          amount: Math.round(netSettlement),
        });
      }
    }
    return success;
  };

  // Batch Save All Handler
  const handleSaveAll = async () => {
    setIsSavingAll(true);
    for (const item of pendingSaves) {
      await handleSaveItem(item);
    }
    setIsSavingAll(false);
  };

  // Export 13-column reconciliation sheet matching Sharju's specification
  const handleExportExcel = () => {
    const dataToExport = filteredItems.map((item) => {
      const pDraft = payoutPercentages[item._uniqueId];
      const pVal = pDraft !== undefined && pDraft !== '' ? parseFloat(pDraft) : item.payoutPercentage || 0;

      const cDraft = commissions[item._uniqueId];
      const cVal = cDraft !== undefined && cDraft !== '' ? parseFloat(cDraft) : item.commissionPercentage || 0;

      const status = draftStatuses[item._uniqueId] ?? (item.settlementStatus || 'Not Settled');
      const iDate =
        draftIncomeDates[item._uniqueId] !== undefined
          ? draftIncomeDates[item._uniqueId] || '-'
          : item.incomeRecordedDate || '-';
      const sDate =
        draftDates[item._uniqueId] !== undefined
          ? draftDates[item._uniqueId] || '-'
          : item.settlementDate || '-';

      const { netPayout, netSettlement, netRevenue } = computePayoutMetrics(
        item.disbursedAmount,
        pVal,
        cVal
      );

      return {
        'ENTRY DATE': item._entryDate || '-',
        'DISBURSED DATE': item.disbursedDate || '-',
        'CONSULTANT NAME': item.consultantName || 'Unknown',
        'CONSULTANT EMAIL': item.consultantEmail || '-',
        'CUSTOMER NAME': item.customerName || '-',
        'CHANNEL PARTNER': item.channel || '-',
        'DISBURSED AMOUNT': item.disbursedAmount || 0,
        'PAYOUT (%)': pVal || 0,
        'PAYOUT AMOUNT': pVal > 0 ? netPayout : 0,
        'INCOME DATE': iDate,
        'COMMISSION (%)': cVal || 0,
        'SETTLEMENT': cVal > 0 ? netSettlement : 0,
        'STATUS': status,
        'PAYOUT DATE': sDate,
        'REVENUE': pVal > 0 || cVal > 0 ? netRevenue : 0,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Consultant Payouts');
    XLSX.writeFile(workbook, `Consultant_Payouts_${filterMonth || 'all'}.xlsx`);
  };

  const avatarSize = 'sm' as const;
  const chipBoldVariant = 'bold' as const;
  const chipSubtleVariant = 'subtle' as const;

  const payoutKpiStats: Stat[] = [
    {
      icon: RiWallet3Fill,
      label: 'Disbursed Volume',
      value: formatInr(monthlyMetrics.totalDisbursed),
      caption: 'Active Period',
      delta: `${monthlyMetrics.totalCount} ${monthlyMetrics.totalCount === 1 ? 'File' : 'Files'}`,
      deltaColor: 'lime',
      tone: 'teal',
      hint: 'Total disbursed loan volume across consultant-referred files in the selected period.',
    },
    {
      icon: RiCoinsFill,
      label: 'Lender Payout (Net)',
      value: formatInr(monthlyMetrics.totalPayoutAmount),
      caption: 'After 2% TDS',
      delta: 'Bank Inflow',
      deltaColor: 'lime',
      tone: 'teal',
      hint: 'Net payout received from lending partner banks after 2% TDS deduction.',
    },
    {
      icon: RiHandCoinFill,
      label: 'Consultant Settlement',
      value: formatInr(monthlyMetrics.totalSettlement),
      caption: 'After 2% TDS',
      delta: `${monthlyMetrics.settledCount}/${monthlyMetrics.totalCount} Settled`,
      deltaColor:
        monthlyMetrics.settledCount > 0 && monthlyMetrics.settledCount === monthlyMetrics.totalCount
          ? 'lime'
          : 'neutral',
      tone: 'teal',
      hint: 'Net settlement payable to consultants after 2% TDS deduction.',
    },
    {
      icon: RiLineChartFill,
      label: 'SIROI Net Revenue',
      value: formatInr(monthlyMetrics.totalRevenue),
      caption: 'Payout − Settlement',
      delta: 'Net Margin',
      deltaColor:
        monthlyMetrics.totalRevenue < 0
          ? 'rose'
          : monthlyMetrics.totalRevenue > 0
            ? 'lime'
            : 'neutral',
      tone: 'teal',
      hint: 'Retained net revenue (Lender Payout minus Consultant Settlement).',
    },
  ];

  if (isInitialized && !isSharju) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="w-full space-y-6">
      {/* Header & BoardUI KPI Stat Cards — constrained to Dashboard width (1200px) */}
      <div className="mx-auto w-full max-w-[1200px] space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-title-1-semibold text-text-primary">
            Consultant Payout & Settlement Ledger
          </h1>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <BuiButton
              variant="secondary"
              size="small"
              leadingIcon={RiFileExcel2Line}
              onClick={handleExportExcel}
              title="Export reconciliation sheet as Excel"
            >
              Export Excel
            </BuiButton>
          </div>
        </div>

        {/* BoardUI KPI Stat Cards */}
        <StatCards variant="footer" stats={payoutKpiStats} columns={4} />
      </div>

      {/* BoardUI Data Table Section (Expands seamlessly in-place to Fullscreen Workspace) */}
      <div
        className={cx(
          'flex w-full flex-col items-center',
          isFullscreen
            ? 'fixed inset-0 z-100 bg-background-full p-4 sm:p-6 gap-3.5 overflow-hidden'
            : 'gap-5'
        )}
      >
        {/* Fullscreen Top Workspace Bar (Live Totals + Export + Quick Exit) */}
        {isFullscreen && (
          <div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-title-2-medium text-text-primary">
                Consultant Payout & Settlement Ledger
              </h2>
              <div className="hidden xl:flex items-center gap-2">
                <Chip variant="subtle" color="gray" className="tabular-nums">
                  Disbursed: {formatInr(monthlyMetrics.totalDisbursed)}
                </Chip>
                <Chip variant="subtle" color="cyan" className="tabular-nums">
                  Lender Payout: {formatInr(monthlyMetrics.totalPayoutAmount)}
                </Chip>
                <Chip variant="subtle" color="orange" className="tabular-nums">
                  Settlement: {formatInr(monthlyMetrics.totalSettlement)}
                </Chip>
                <Chip
                  variant="bold"
                  color={
                    monthlyMetrics.totalRevenue < 0
                      ? 'rose'
                      : monthlyMetrics.totalRevenue > 0
                        ? 'lime'
                        : 'neutral'
                  }
                  className="tabular-nums"
                >
                  Net Revenue: {formatInr(monthlyMetrics.totalRevenue)}
                </Chip>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <BuiButton
                variant="secondary"
                size="small"
                leadingIcon={RiFileExcel2Line}
                onClick={handleExportExcel}
                title="Export 13-column reconciliation sheet as Excel"
              >
                Export Excel
              </BuiButton>
              <TooltipTrigger delay={150}>
                <Focusable>
                  <IconButton
                    icon={RiFullscreenExitLine}
                    size="small"
                    aria-label="Exit fullscreen"
                    onClick={() => setViewMode('normal')}
                  />
                </Focusable>
                <Tooltip size="md">Exit fullscreen (Esc)</Tooltip>
              </TooltipTrigger>
            </div>
          </div>
        )}

        <section
          className={cx(
            'flex w-full flex-col overflow-hidden rounded-2xl border border-border-table bg-background-primary-default',
            isFullscreen && 'min-h-0 flex-1 shadow-sm',
            totalPages > 1 ? 'pb-3.5' : 'pb-0'
          )}
        >
          {/* BoardUI Table Toolbar */}
          <div className="flex w-full flex-col items-start gap-3 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col justify-center gap-0.5">
              <p className="text-body-regular whitespace-nowrap text-text-tertiary">Total Results</p>
              <p className="text-body-medium whitespace-nowrap text-text-primary tabular-nums">
                {sortedItems.length.toLocaleString('en-IN')}{' '}
                {sortedItems.length === 1 ? 'consultant record' : 'consultant records'}
              </p>
            </div>

            <div className="-mx-5 flex w-[calc(100%+2.5rem)] items-center gap-2.5 overflow-x-auto px-5 lg:mx-0 lg:w-auto lg:flex-wrap lg:justify-end lg:overflow-visible lg:px-0">
              {/* Month Filter */}
              <div className="shrink-0">
                <MonthPicker
                  value={filterMonth}
                  onChange={setFilterMonth}
                  buttonClassName="h-9 px-2.5 rounded-2lg bg-background-primary-default hover:bg-background-primary-hover border border-border-button-default hover:border-border-button-hover text-body-medium text-text-primary shadow-xs"
                />
              </div>

              {/* Branch Filter (BoardUI Select) */}
              <Select
                aria-label="Filter by branch location"
                className="shrink-0"
                popoverClassName="min-w-44"
                selectedKey={filterLocation}
                onSelectionChange={(k) => setFilterLocation(String(k))}
              >
                <SelectItem id="all" textValue="All locations">
                  All locations
                </SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} id={b.name} textValue={b.name}>
                    {b.name}
                  </SelectItem>
                ))}
              </Select>

              {/* Settlement Status Filter (BoardUI Select with StatusDot) */}
              <Select
                aria-label="Filter by settlement status"
                className="shrink-0"
                popoverClassName="min-w-40"
                selectedKey={filterStatus}
                onSelectionChange={(k) => setFilterStatus(k as 'all' | 'Settled' | 'Not Settled')}
              >
                <SelectItem id="all" textValue="All statuses">
                  All statuses
                </SelectItem>
                <SelectItem id="Settled" textValue="Settled">
                  <StatusDot color="green" />
                  Settled
                </SelectItem>
                <SelectItem id="Not Settled" textValue="Not Settled">
                  <StatusDot color="yellow" />
                  Not Settled
                </SelectItem>
              </Select>

              {/* BoardUI Pill Search Input */}
              <InputBase
                aria-label="Search consultant or customer"
                placeholder="Search..."
                leadingIcon={RiSearchLine}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                fieldClassName="min-w-[175px] flex-1 rounded-full bg-background-secondary-default sm:w-[195px] sm:min-w-0 sm:flex-none"
                className="text-body-medium"
              />

              {/* Batch Save All */}
              {pendingSaves.length > 0 && (
                <BuiButton
                  variant="primary"
                  size="medium"
                  leadingIcon={isSavingAll ? RiLoader4Line : RiCheckLine}
                  onClick={handleSaveAll}
                  disabled={isSavingAll}
                  className={cx('shrink-0', isSavingAll && '[&>svg:first-child]:animate-spin')}
                >
                  {isSavingAll ? 'Saving...' : `Save All (${pendingSaves.length})`}
                </BuiButton>
              )}
            </div>
          </div>

          {/* BoardUI Accessible Table Primitive */}
          <div className={cx('relative', isFullscreen && 'min-h-0 flex-1')}>
            <div
              onScroll={isFullscreen ? scrollFade.onScroll : undefined}
              className={cx(isFullscreen && 'h-full overflow-auto')}
            >
              <Table
                aria-label="Consultant Payout & Settlement Ledger"
                size="md"
                selectionMode="none"
                containerClassName={cx(isFullscreen && 'overflow-visible')}
                className={cx(
                  'w-full [&_th:first-child]:ps-5 [&_td:first-child]:ps-5 [&_th:last-child]:pe-5 [&_td:last-child]:pe-5',
                  isCustomerExpanded ? 'min-w-[1620px]' : 'min-w-[1500px]',
                  isFullscreen && '[&_th]:sticky [&_th]:top-0 [&_th]:z-20'
                )}
              >
              <TableHeader>
                <TableColumn id="entryDate" className="min-w-[112px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('entryDate')}
                    className="inline-flex cursor-pointer items-center gap-1 text-text-tertiary hover:text-text-secondary transition-colors whitespace-nowrap"
                  >
                    Entry date
                    <SortChevron active={sortField === 'entryDate'} dir={sortDir} />
                  </button>
                </TableColumn>

                <TableColumn id="disbursedDate" className="min-w-[126px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('disbursedDate')}
                    className="inline-flex cursor-pointer items-center gap-1 text-text-tertiary hover:text-text-secondary transition-colors whitespace-nowrap"
                  >
                    Disbursed date
                    <SortChevron active={sortField === 'disbursedDate'} dir={sortDir} />
                  </button>
                </TableColumn>

                <TableColumn id="consultant" isRowHeader className="min-w-[210px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('consultantName')}
                    className="inline-flex cursor-pointer items-center gap-1 text-text-tertiary hover:text-text-secondary transition-colors whitespace-nowrap"
                  >
                    Consultant
                    <SortChevron active={sortField === 'consultantName'} dir={sortDir} />
                  </button>
                </TableColumn>

                <TableColumn id="email" className="min-w-[68px]">
                  Email
                </TableColumn>

                <TableColumn
                  id="customer"
                  className={cx(
                    'transition-[width,min-width] duration-150 ease-out',
                    isCustomerExpanded ? 'min-w-[176px]' : 'w-[58px] min-w-[58px]'
                  )}
                >
                  {isCustomerExpanded ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('customerName')}
                        className="inline-flex cursor-pointer items-center gap-1 text-text-tertiary hover:text-text-secondary transition-colors whitespace-nowrap"
                      >
                        Customer
                        <SortChevron active={sortField === 'customerName'} dir={sortDir} />
                      </button>
                      <TooltipTrigger delay={150}>
                        <Focusable>
                          <button
                            type="button"
                            onClick={() => setIsCustomerExpanded(false)}
                            aria-label="Collapse customer column"
                            className="inline-flex size-5 cursor-pointer items-center justify-center rounded-md text-foreground-icon-tertiary transition-colors hover:bg-background-secondary-hover hover:text-foreground-icon-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                          >
                            <RiContractLeftLine className="size-3.5" aria-hidden />
                          </button>
                        </Focusable>
                        <Tooltip size="md">Collapse customer</Tooltip>
                      </TooltipTrigger>
                    </div>
                  ) : (
                    <TooltipTrigger delay={150}>
                      <Focusable>
                        <button
                          type="button"
                          onClick={() => setIsCustomerExpanded(true)}
                          aria-label="Expand customer column"
                          className="inline-flex cursor-pointer items-center gap-0.5 rounded-md px-1 py-0.5 text-text-tertiary transition-colors hover:bg-background-secondary-hover hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                        >
                          <RiUser3Line className="size-3.5" aria-hidden />
                          <RiExpandRightLine className="size-3" aria-hidden />
                        </button>
                      </Focusable>
                      <Tooltip size="md">Expand customer names</Tooltip>
                    </TooltipTrigger>
                  )}
                </TableColumn>

                <TableColumn id="channel" className="min-w-[76px]">
                  Channel
                </TableColumn>

                <TableColumn id="disbursedAmt" className="min-w-[132px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('disbursedAmount')}
                    className="inline-flex cursor-pointer items-center gap-1 text-text-tertiary hover:text-text-secondary transition-colors whitespace-nowrap"
                  >
                    Disbursed amt
                    <SortChevron active={sortField === 'disbursedAmount'} dir={sortDir} />
                  </button>
                </TableColumn>

                <TableColumn id="payoutPct" className="min-w-[116px]">
                  Payout (%)
                </TableColumn>

                <TableColumn id="payoutAmt" className="min-w-[118px]">
                  Payout amt
                </TableColumn>

                <TableColumn id="incomeDate" className="min-w-[164px]">
                  Income date
                </TableColumn>

                <TableColumn id="commissionPct" className="min-w-[120px]">
                  Commission (%)
                </TableColumn>

                <TableColumn id="settlementAmt" className="min-w-[116px]">
                  Settlement
                </TableColumn>

                <TableColumn id="status" className="min-w-[154px]">
                  Status
                </TableColumn>

                <TableColumn id="settlementDate" className="min-w-[164px]">
                  Payout date
                </TableColumn>

                <TableColumn id="revenue" className="min-w-[120px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('revenue')}
                    className="inline-flex cursor-pointer items-center gap-1 text-text-tertiary hover:text-text-secondary transition-colors whitespace-nowrap"
                  >
                    Revenue
                    <SortChevron active={sortField === 'revenue'} dir={sortDir} />
                  </button>
                </TableColumn>

                <TableColumn id="actions" className="min-w-[96px] text-end">
                  Actions
                </TableColumn>
              </TableHeader>

              <TableBody
                renderEmptyState={() => (
                  <div className="flex h-44 flex-col items-center justify-center gap-2 text-center">
                    <span className="flex size-9 items-center justify-center rounded-full bg-background-secondary-default text-foreground-icon-tertiary">
                      <RiTimeLine className="size-4" aria-hidden />
                    </span>
                    <p className="text-body-medium text-text-tertiary">
                      No consultant payout records match your filters.
                    </p>
                  </div>
                )}
              >
                {paginatedItems.map((item) => {
                  const isUntouchedRow =
                    item.commissionPercentage === undefined &&
                    item.payoutPercentage === undefined &&
                    !item.incomeRecordedDate &&
                    item.settlementStatus !== 'Settled';
                  const isEditing = editingIds[item._uniqueId] || isUntouchedRow;

                  const draftPayout =
                    payoutPercentages[item._uniqueId] !== undefined
                      ? payoutPercentages[item._uniqueId]
                      : item.payoutPercentage !== undefined && item.payoutPercentage > 0
                        ? item.payoutPercentage.toString()
                        : '';

                  const draftIncomeDate =
                    draftIncomeDates[item._uniqueId] !== undefined
                      ? draftIncomeDates[item._uniqueId]
                      : item.incomeRecordedDate || '';

                  const draftComm =
                    commissions[item._uniqueId] !== undefined
                      ? commissions[item._uniqueId]
                      : item.commissionPercentage !== undefined
                        ? item.commissionPercentage.toString()
                        : '';

                  const draftStatus =
                    draftStatuses[item._uniqueId] ?? (item.settlementStatus || 'Not Settled');
                  const draftDate =
                    draftDates[item._uniqueId] !== undefined
                      ? draftDates[item._uniqueId]
                      : item.settlementDate || '';

                  const rawPVal =
                    draftPayout !== '' ? parseFloat(draftPayout) : item.payoutPercentage || 0;
                  const pVal =
                    !isNaN(rawPVal) && rawPVal > 0 ? Math.min(MAX_PAYOUT_PERCENT, rawPVal) : 0;
                  const isDraftPayoutInvalid =
                    draftPayout !== '' &&
                    draftPayout !== '0.' &&
                    (isNaN(rawPVal) || rawPVal <= 0 || rawPVal > MAX_PAYOUT_PERCENT);

                  const rawCVal =
                    draftComm !== '' ? parseFloat(draftComm) : item.commissionPercentage || 0;
                  const cVal = !isNaN(rawCVal) && rawCVal > 0 ? rawCVal : 0;
                  const disb = Number(item.disbursedAmount) || 0;

                  const { netPayout, netSettlement, netRevenue } = computePayoutMetrics(
                    disb,
                    pVal,
                    cVal
                  );

                  const branchName =
                    branches.find((b) => b.id === item._branchId)?.name ||
                    item.branchLocation ||
                    'Guwahati';

                  return (
                    <TableRow
                      key={item._uniqueId}
                      id={item._uniqueId}
                      className="hover:bg-background-secondary-default/60"
                    >
                      {/* 1. Entry Date */}
                      <TableCell className="whitespace-nowrap tabular-nums text-text-secondary">
                        {formatDate(item._entryDate)}
                      </TableCell>

                      {/* 2. Disbursed Date */}
                      <TableCell className="whitespace-nowrap tabular-nums text-text-secondary">
                        {formatDate(item.disbursedDate)}
                      </TableCell>

                      {/* 3. Consultant Name + BoardUI Avatar */}
                      <TableCell>
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar
                            size={avatarSize}
                            color={avatarColorOf(item.consultantName)}
                            initials={initialsOf(item.consultantName)}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-body-medium text-text-primary">
                              {item.consultantName || 'Unknown'}
                            </p>
                            <p className="truncate text-caption-1-medium text-text-tertiary">
                              {branchName}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      {/* 4. Email */}
                      <TableCell>
                        <EmailActionCell email={item.consultantEmail} />
                      </TableCell>

                      {/* 5. Customer Name (Collapsible — compact tooltip icon by default, click to expand) */}
                      <TableCell className="whitespace-nowrap">
                        {isCustomerExpanded ? (
                          <span className="text-body-medium text-text-primary">
                            {item.customerName || '—'}
                          </span>
                        ) : item.customerName ? (
                          <TooltipTrigger delay={150}>
                            <Focusable>
                              <IconButton
                                icon={RiUser3Line}
                                size="small"
                                aria-label={`Customer: ${item.customerName} (click to expand)`}
                                onClick={() => setIsCustomerExpanded(true)}
                              />
                            </Focusable>
                            <Tooltip size="md">{item.customerName}</Tooltip>
                          </TooltipTrigger>
                        ) : (
                          <span className="text-body-medium text-text-tertiary">—</span>
                        )}
                      </TableCell>

                      {/* 6. Channel Partner (Bank Logo Only) */}
                      <TableCell className="whitespace-nowrap">
                        <ChannelLogoCell channel={item.channel} />
                      </TableCell>

                      {/* 6. Disbursed Amount (BoardUI Price Chip) */}
                      <TableCell className="whitespace-nowrap">
                        <Chip
                          variant={chipSubtleVariant}
                          color={disb > 0 ? 'gray' : 'soft'}
                          className="tabular-nums"
                        >
                          {formatInr(disb)}
                        </Chip>
                      </TableCell>

                      {/* 7. Payout (%) Direct Input (> 0% up to 50%) */}
                      <TableCell>
                        {isEditing ? (
                          <TextField
                            size="small"
                            value={draftPayout}
                            onChange={(val) => handlePayoutChange(item._uniqueId, val)}
                            isInvalid={isDraftPayoutInvalid}
                            aria-label={`Payout percentage for ${item.customerName || 'customer'}`}
                            className="w-[96px]"
                          >
                            <InputBase
                              inputMode="decimal"
                              placeholder="0.1–50"
                              onBlur={() => handlePayoutBlur(item._uniqueId)}
                              onKeyDown={(e) => e.stopPropagation()}
                              className={cx(
                                'text-body-2-medium tabular-nums text-end pe-0.5 ps-0.5',
                                isDraftPayoutInvalid && 'text-text-error-primary'
                              )}
                              trailingAddon={
                                <span className="text-caption-1-semibold text-text-tertiary select-none pointer-events-none">
                                  %
                                </span>
                              }
                            />
                          </TextField>
                        ) : item.payoutPercentage !== undefined && item.payoutPercentage > 0 ? (
                          <Chip variant={chipBoldVariant} color="purple" className="tabular-nums">
                            {item.payoutPercentage}%
                          </Chip>
                        ) : (
                          <span className="text-text-tertiary">—</span>
                        )}
                      </TableCell>

                      {/* 8. Payout Amount (₹) */}
                      <TableCell className="whitespace-nowrap">
                        {pVal > 0 && disb > 0 ? (
                          <Chip variant={chipBoldVariant} color="cyan" className="tabular-nums">
                            {formatInr(netPayout)}
                          </Chip>
                        ) : (
                          <span className="text-text-tertiary">—</span>
                        )}
                      </TableCell>

                      {/* 8b. Income Date (Recorded in Branch P&L — strict BoardUI calendar dropdown) */}
                      <TableCell className="whitespace-nowrap">
                        {isEditing ? (
                          <DatePicker
                            value={isoToCalendarDate(draftIncomeDate)}
                            onChange={(val) =>
                              handleIncomeDateChange(item._uniqueId, calendarDateToIso(val))
                            }
                            strictCalendarOnly
                            allowClear
                            placeholder="Select date"
                            aria-label={`Income date for ${item.customerName || 'customer'}`}
                            className="h-8 w-[148px] gap-1.5 px-2.5 py-1"
                          />
                        ) : item.incomeRecordedDate ? (
                          <span className="text-body-medium tabular-nums text-text-secondary">
                            {formatDate(item.incomeRecordedDate)}
                          </span>
                        ) : (
                          <span className="text-text-tertiary">—</span>
                        )}
                      </TableCell>

                      {/* 9. Commission (%) */}
                      <TableCell>
                        {isEditing ? (
                          <TextField
                            size="small"
                            value={draftComm}
                            onChange={(val) => handleCommissionChange(item._uniqueId, val)}
                            aria-label={`Commission percentage for ${item.customerName || 'customer'}`}
                            className="w-[92px]"
                          >
                            <InputBase
                              inputMode="decimal"
                              placeholder="0.0"
                              onKeyDown={(e) => e.stopPropagation()}
                              className="text-body-2-medium tabular-nums text-end pe-0.5 ps-0.5"
                              trailingAddon={
                                <span className="text-caption-1-semibold text-text-tertiary select-none pointer-events-none">
                                  %
                                </span>
                              }
                            />
                          </TextField>
                        ) : item.commissionPercentage !== undefined &&
                          item.commissionPercentage > 0 ? (
                          <Chip variant={chipBoldVariant} color="blue" className="tabular-nums">
                            {item.commissionPercentage}%
                          </Chip>
                        ) : (
                          <span className="text-text-tertiary">—</span>
                        )}
                      </TableCell>

                      {/* 10. Settlement (₹) */}
                      <TableCell className="whitespace-nowrap">
                        {cVal > 0 && disb > 0 ? (
                          <Chip variant={chipSubtleVariant} color="orange" className="tabular-nums">
                            {formatInr(netSettlement)}
                          </Chip>
                        ) : (
                          <span className="text-text-tertiary">—</span>
                        )}
                      </TableCell>

                      {/* 11. Status (BoardUI Select with StatusDot / Status Chip) */}
                      <TableCell className="whitespace-nowrap">
                        {isEditing ? (
                          <Select
                            aria-label={`Settlement status for ${item.customerName || 'customer'}`}
                            size="md"
                            selectedKey={draftStatus}
                            onSelectionChange={(k) =>
                              handleStatusChange(
                                item._uniqueId,
                                k as 'Not Settled' | 'Settled',
                                item.settlementDate
                              )
                            }
                            className="w-[144px]"
                          >
                            <SelectItem id="Not Settled" textValue="Not Settled">
                              <StatusDot color="yellow" />
                              Not Settled
                            </SelectItem>
                            <SelectItem id="Settled" textValue="Settled">
                              <StatusDot color="green" />
                              Settled
                            </SelectItem>
                          </Select>
                        ) : (
                          <Chip
                            variant={chipBoldVariant}
                            color={item.settlementStatus === 'Settled' ? 'lime' : 'rose'}
                          >
                            {item.settlementStatus || 'Not Settled'}
                          </Chip>
                        )}
                      </TableCell>

                      {/* 12. Payout Date (strict BoardUI calendar dropdown) */}
                      <TableCell className="whitespace-nowrap">
                        {isEditing && draftStatus === 'Settled' ? (
                          <DatePicker
                            value={isoToCalendarDate(draftDate)}
                            onChange={(val) =>
                              handleDateChange(item._uniqueId, calendarDateToIso(val))
                            }
                            strictCalendarOnly
                            placeholder="Select date"
                            aria-label={`Payout date for ${item.customerName || 'customer'}`}
                            className="h-8 w-[148px] gap-1.5 px-2.5 py-1"
                          />
                        ) : item.settlementStatus === 'Settled' ? (
                          <span className="text-body-medium tabular-nums text-text-secondary">
                            {formatDate(item.settlementDate)}
                          </span>
                        ) : (
                          <span className="text-text-tertiary">—</span>
                        )}
                      </TableCell>

                      {/* 13. Revenue (₹) */}
                      <TableCell className="whitespace-nowrap">
                        {(pVal > 0 || cVal > 0) && disb > 0 ? (
                          <Chip
                            variant={chipBoldVariant}
                            color={
                              netRevenue > 0 ? 'lime' : netRevenue < 0 ? 'rose' : 'neutral'
                            }
                            className="tabular-nums"
                          >
                            {formatInr(netRevenue)}
                          </Chip>
                        ) : (
                          <span className="text-text-tertiary">—</span>
                        )}
                      </TableCell>

                      {/* 14. Actions */}
                      <TableCell className="whitespace-nowrap text-end">
                        <div className="flex items-center justify-end gap-2">
                          {isEditing ? (
                            <BuiButton
                              variant="primary"
                              size="small"
                              leadingIcon={RiCheckLine}
                              onClick={() => handleSaveItem(item)}
                            >
                              Save
                            </BuiButton>
                          ) : (
                            <TooltipTrigger delay={200}>
                              <Focusable>
                                <IconButton
                                  icon={RiEditLine}
                                  size="small"
                                  aria-label={`Edit payout record for ${item.customerName || 'customer'}`}
                                  onClick={() =>
                                    setEditingIds((prev) => ({ ...prev, [item._uniqueId]: true }))
                                  }
                                />
                              </Focusable>
                              <Tooltip size="md">Edit row</Tooltip>
                            </TooltipTrigger>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </div>
            {isFullscreen && (
              <ScrollFade
                progress={scrollFade.progress}
                surfaceClassName="from-background-primary-default"
                className="top-[45px] z-10"
              />
            )}
          </div>

          {/* BoardUI Pagination Footer */}
          {totalPages > 1 && (
            <div className="shrink-0 border-t border-separator-border px-5 pt-3.5">
              <Pagination
                page={safePage}
                totalPages={totalPages}
                onChange={(page) => setCurrentPage(page)}
              />
            </div>
          )}
        </section>

        {/* BoardUI View Mode Toggle (Normal default / Fullscreen) */}
        <SegmentedControl
          aria-label="Table view mode"
          className="shrink-0"
          selectedKeys={new Set([viewMode])}
          onSelectionChange={(keys) => {
            const next = [...keys][0];
            if (next === 'normal' || next === 'fullscreen') {
              setViewMode(next);
            }
          }}
        >
          <SegmentedControlItem id="normal">Normal</SegmentedControlItem>
          <SegmentedControlItem id="fullscreen">
            <span className="inline-flex items-center gap-1.5">
              <RiFullscreenLine className="size-4" aria-hidden />
              Fullscreen
            </span>
          </SegmentedControlItem>
        </SegmentedControl>
      </div>
    </div>
  );
}
