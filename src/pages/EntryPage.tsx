import { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import { format } from 'date-fns';
import { useAuthStore, isSharjuAccount } from '@/store/useAuthStore';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { supabase } from '@/lib/supabase';
import { Button, Card, CardContent, CardHeader, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import { parseDate, type CalendarDate } from '@internationalized/date';
import { Chip } from '@/components/base/badges/chip';
import { Button as BuiButton } from '@/components/base/buttons/button';
import { IconButton as BuiIconButton } from '@/components/base/buttons/icon-button';
import { DatePicker as BuiDatePicker } from '@/components/base/date-picker/date-picker';
import { DateRangePicker as BuiDateRangePicker } from '@/components/base/date-picker/date-range-picker';
import { Pagination as BuiPagination } from '@/components/base/pagination/pagination';
import {
    Modal as BuiModal,
    ModalBody as BuiModalBody,
    ModalFooter as BuiModalFooter,
    ModalHeader as BuiModalHeader,
} from '@/components/base/modal/modal';
import { SearchField as BuiSearchField } from '@/components/base/search-field/search-field';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { Select as BuiSelect, SelectItem as BuiSelectItem } from '@/components/base/select/select';
import { SpinnerGlyph } from '@/components/base/spinner/spinner';
import { toast } from '@/components/base/toast/toast';
import { cx } from '@/utils/cx';
import {
    RiAddLine,
    RiArrowLeftLine,
    RiArrowRightLine,
    RiBankLine,
    RiBox3Line,
    RiBuilding2Line,
    RiCloseLine,
    RiContractLeftRightLine,
    RiDeleteBinLine,
    RiDownload2Line,
    RiExpandLeftRightLine,
    RiFileEditLine,
    RiFullscreenExitLine,
    RiFullscreenLine,
    RiLoader4Line,
    RiLockLine,
    RiLogoutBoxRLine,
    RiSave3Line,
    RiTimeLine,
    RiUploadCloud2Line,
} from '@remixicon/react';
import { UploadCloud, FileSpreadsheet, Loader2, Save, LogOut, CheckCircle2, Trash2, IndianRupee, Layers, Tag, Network, AlertTriangle, X, AlertCircle, Download, Calendar, ChevronDown, Search, Filter, Check, Plus, ArrowRight, Lock, Clock, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useDataStore, EntryItem, isEntryItemFromHiddenConsultant, isCustomerFromHiddenConsultant, normalizeEntryCategory } from '@/store/useDataStore';
import * as XLSX from 'xlsx';
import { NumericFormat } from 'react-number-format';
import { ThemeSelect, SelectOption } from '../components/ThemeSelect';
import { BranchSelect } from '@/components/BranchSelect';
import { AppSelect } from '@/components/AppSelect';
import { CustomerSearchSelect, type CustomerSearchOption } from '@/components/CustomerSearchSelect';
import { CustomerAvatar } from '@/components/CustomerAvatar';
import { BankLogoBadge } from '@/components/BankLogoBadge';
import { EntryTopRow } from '@/components/EntryTopRow';
import { DailyProjectionModal } from '@/components/DailyProjectionModal';
import { ConfidentialExportModal, type ExportApprover, type StaffExportOption } from '@/components/ConfidentialExportModal';
import { DataEntryHelpChat } from '@/components/DataEntryHelpChat';
import { ProjectionNotificationCenter } from '@/components/ProjectionNotificationCenter';
import type { EntryLiveContext } from '@/utils/entryAssistantEngine';
import { StaffNameResolutionDialog } from '@/components/StaffNameResolutionDialog';
import { ColumnMappingDialog, ColumnMapping } from '@/components/ColumnMappingDialog';
import { CustomDatePicker } from '@/components/CustomDatePicker';
import { MonthPicker } from '@/components/ui/month-picker';
import { formatCustomerName, mapCustomerTypeToCategory } from '@/utils/formatCustomerName';

const normalizeItem = (it: any): EntryItem => {
    if (!it) return it;
    return {
        ...it,
        category: normalizeEntryCategory(it.category, it.product),
        phoneNumber: it.phoneNumber != null ? String(it.phoneNumber) : '',
        trackingNumber: it.trackingNumber != null ? String(it.trackingNumber) : '',
        customerName: it.customerName != null ? String(it.customerName) : '',
        relationshipManagerName: it.relationshipManagerName != null ? String(it.relationshipManagerName) : '',
        channel: it.channel != null ? String(it.channel) : '',
        product: it.product != null ? String(it.product) : '',
        staffName: it.staffName != null ? String(it.staffName) : '',
        managerName: it.managerName != null ? String(it.managerName) : '',
        consultantName: it.consultantName != null ? String(it.consultantName) : '',
        emailId: it.emailId != null ? String(it.emailId) : '',
        customerAddress: it.customerAddress != null ? String(it.customerAddress) : '',
        firmName: it.firmName != null ? String(it.firmName) : '',
        fileStatus: it.fileStatus != null ? String(it.fileStatus) : '',
        rejectionRemark: it.rejectionRemark != null ? String(it.rejectionRemark) : '',
        repaymentBank: it.repaymentBank != null ? String(it.repaymentBank) : '',
    };
};

const toCalendarDate = (raw?: string | null): CalendarDate | null => {
    if (!raw) return null;
    const match = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (!match) return null;
    try {
        return parseDate(match[1]);
    } catch {
        return null;
    }
};

const fromCalendarDate = (d: CalendarDate | null): string => {
    if (!d) return '';
    return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
};

const isValidProjectionRecord = (proj: any): boolean => {
    if (!proj) return false;
    if ((Number(proj.totalAmount) || 0) > 0) return true;
    const reason = (proj.items || []).find((it: any) => it?.reason)?.reason;
    return reason === 'Holiday';
};

const ADMIN_RELOG_PROJECTION_EMAILS = new Set([
    'executive@siroiforex.com',
    'sharjuthoudam@siroiforex.com',
    'surchanddsingh@siroiforex.com',
]);

const isAdminReloggedEmail = (email?: string | null): boolean =>
    ADMIN_RELOG_PROJECTION_EMAILS.has((email || '').toLowerCase().trim());

const isReloggedProjectionRecord = (proj: any): boolean => {
    if (!isValidProjectionRecord(proj)) return false;
    if (isAdminReloggedEmail(proj.authorEmail)) return true;
    return Array.isArray(proj.items) && proj.items.some((it: any) => Boolean(it?.isRelogged));
};

const normalizeEmployeeName = (raw?: string | null): string => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return '';
    if (trimmed.toLowerCase() === 'ramesh') return 'Ramesh Singh';
    return trimmed;
};

const getStatusChipColor = (status?: string | null): 'lime' | 'yellow' | 'orange' | 'rose' | 'purple' | 'cyan' | 'neutral' => {
    switch (status) {
        case 'Disbursed':
        case 'Issued':
        case 'POLICY ISSUED':
        case 'Sold':
            return 'lime';
        case 'Sanctioned':
        case 'Not Issued':
            return 'yellow';
        case 'Customer Reject':
            return 'orange';
        case 'Rejected':
            return 'rose';
        case 'Underwriting':
        case 'Processing':
            return 'purple';
        case 'Login':
            return 'cyan';
        default:
            return 'neutral';
    }
};

const INSURANCE_CHANNELS = [
    'Bajaj Allianz',
    'Aditya Birla',
    'LIC',
    'ICICI Lombard',
    'Niva Bupa',
    'Tata AIG',
    'Manipal Cigna',
    'Star Health',
    'Care Health',
    'SBI',
    'Magma',
    'Galaxy Health',
    'SIROI',
    'Bank of Baroda',
    'Punjab & Sind Bank',
    'BANK OF INDIA',
];

const HOUSING_LOAN_CHANNELS = [
    'Bank of Baroda',
    'Punjab & Sind Bank',
    'BANK OF INDIA',
];

const REPAYMENT_BANKS = [
    'State Bank of India (SBI)',
    'Punjab National Bank (PNB)',
    'Bank of Baroda (BOB)',
    'Canara Bank',
    'Union Bank of India',
    'Bank of India (BOI)',
    'Indian Bank',
    'Central Bank of India',
    'Indian Overseas Bank',
    'UCO Bank',
    'Bank of Maharashtra',
    'Punjab & Sind Bank',
    'HDFC Bank',
    'ICICI Bank',
    'Axis Bank',
    'Kotak Mahindra Bank',
    'IndusInd Bank',
    'IDFC First Bank',
    'Yes Bank',
    'Bandhan Bank',
    'Federal Bank',
    'IDBI Bank',
    'AU Small Finance Bank',
    'RBL Bank',
    'South Indian Bank',
    'Karnataka Bank',
    'Standard Chartered Bank',
    'Ujjivan Small Finance Bank',
    'Manipur Rural Bank',
    'Airtel Payments Bank',
    'Paytm Payments Bank',
];

const CATEGORY_OPTIONS: Array<{
    id: string;
    label: string;
    haloClass: string;
    dotClass: string;
}> = [
    { id: 'Loan', label: 'Loan', haloClass: 'bg-chart-1/25', dotClass: 'bg-chart-1-active' },
    { id: 'Insurance', label: 'Insurance', haloClass: 'bg-chart-2/25', dotClass: 'bg-chart-2-active' },
    { id: 'Forex', label: 'Forex', haloClass: 'bg-chart-3/25', dotClass: 'bg-chart-3-active' },
    { id: 'Consultancy', label: 'Consulting', haloClass: 'bg-chart-4/25', dotClass: 'bg-chart-4-active' },
    { id: 'Investments', label: 'Investments', haloClass: 'bg-chart-8/25', dotClass: 'bg-chart-8-active' },
];

const getCategoryOption = (category?: string | null) =>
    CATEGORY_OPTIONS.find((c) => c.id === category) ?? CATEGORY_OPTIONS[0];

interface StaffColorToken {
    haloClass: string;
    dotClass: string;
    tagClass: string;
}

const STAFF_CHART_PALETTE: StaffColorToken[] = [
    {
        haloClass: 'bg-chart-1/25',
        dotClass: 'bg-chart-1-active',
        tagClass: 'bg-status-blue-background text-status-blue-text',
    },
    {
        haloClass: 'bg-chart-2/25',
        dotClass: 'bg-chart-2-active',
        tagClass: 'bg-status-lime-background text-status-lime-text',
    },
    {
        haloClass: 'bg-chart-3/25',
        dotClass: 'bg-chart-3-active',
        tagClass: 'bg-calendar-event-pink-background text-calendar-event-pink-title',
    },
    {
        haloClass: 'bg-chart-4/25',
        dotClass: 'bg-chart-4-active',
        tagClass: 'bg-status-cyan-background text-status-cyan-text',
    },
    {
        haloClass: 'bg-chart-8/25',
        dotClass: 'bg-chart-8-active',
        tagClass: 'bg-status-yellow-background text-status-yellow-text',
    },
    {
        haloClass: 'bg-chart-7/25',
        dotClass: 'bg-chart-7-active',
        tagClass: 'bg-calendar-event-emerald-background text-calendar-event-emerald-title',
    },
    {
        haloClass: 'bg-status-orange-background',
        dotClass: 'bg-status-orange-text',
        tagClass: 'bg-status-orange-background text-status-orange-text',
    },
    {
        haloClass: 'bg-status-rose-background',
        dotClass: 'bg-status-rose-text',
        tagClass: 'bg-status-rose-background text-status-rose-text',
    },
];

const hashStringIndex = (str: string, mod: number): number => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return hash % mod;
};

function HaloDot({
    haloClass,
    dotClass,
    className,
}: {
    haloClass: string;
    dotClass: string;
    className?: string;
}) {
    return (
        <span
            aria-hidden
            className={cx(
                'inline-flex size-3.5 shrink-0 items-center justify-center rounded-full',
                haloClass,
                className,
            )}
        >
            <span className={cx('size-1.5 rounded-full', dotClass)} />
        </span>
    );
}

const TABLE_SELECT_TRIGGER =
    'h-[34px] w-full bg-background-primary-default disabled:bg-input-disabled-background disabled:text-text-secondary disabled:hover:bg-input-disabled-background disabled:hover:border-border-button-default';

function InlineDatePicker({
    value,
    onChange,
    disabled,
    className,
    placeholder = 'Select date',
    allowClear = true,
    yearRange,
    min,
}: {
    value?: string | null;
    onChange: (val: string) => void;
    disabled?: boolean;
    className?: string;
    placeholder?: string;
    allowClear?: boolean;
    yearRange?: [number, number];
    min?: string;
}) {
    return (
        <BuiDatePicker
            aria-label={placeholder}
            value={toCalendarDate(value)}
            onChange={(val) => onChange(fromCalendarDate(val))}
            isDisabled={disabled}
            strictCalendarOnly
            allowClear={allowClear}
            showYearMonthSelect
            yearRange={yearRange}
            minValue={toCalendarDate(min)}
            placeholder={placeholder}
            className={cx(
                'h-[34px] w-full justify-between gap-1.5 bg-background-primary-default px-2.5 disabled:bg-input-disabled-background',
                className,
            )}
        />
    );
}

const generateDailyOptions = () => {
    const options = [];
    const start = new Date(2026, 0, 1);
    const end = new Date();
    let current = new Date(start);
    while (current <= end) {
        const year = current.getFullYear();
        const month = String(current.getMonth() + 1).padStart(2, '0');
        const day = String(current.getDate()).padStart(2, '0');
        const dStr = `${year}-${month}-${day}`;
        const display = current.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        options.push({ id: dStr, name: display });
        current.setDate(current.getDate() + 1);
    }
    const tYear = end.getFullYear();
    const tMonth = String(end.getMonth() + 1).padStart(2, '0');
    const tDay = String(end.getDate()).padStart(2, '0');
    const todayStr = `${tYear}-${tMonth}-${tDay}`;
    if (!options.find(o => o.id === todayStr)) {
        options.push({ id: todayStr, name: end.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) });
    }
    return options.reverse();
};

const generateMonthlyOptions = () => {
    const options = [];
    const start = new Date(2026, 0, 1);
    const end = new Date();
    let current = new Date(start);
    current.setDate(1);

    const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);

    while (current <= endMonth) {
        const year = current.getFullYear();
        const month = String(current.getMonth() + 1).padStart(2, '0');
        const dStr = `${year}-${month}-01`;
        const display = current.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
        options.push({ id: dStr, name: display });
        current.setMonth(current.getMonth() + 1);
    }
    return options.reverse();
};

const DAILY_OPTIONS = generateDailyOptions();
const MONTHLY_OPTIONS = generateMonthlyOptions();

const getMonthDateBounds = (isoOrYm: string): { ym: string; monthStart: string; monthEnd: string } => {
    const safeYm = /^\d{4}-\d{2}/.test(isoOrYm || '')
        ? isoOrYm.substring(0, 7)
        : new Date().toISOString().substring(0, 7);
    const [yearNum, monthNum] = safeYm.split('-').map(Number);
    const lastDay = new Date(yearNum, monthNum, 0).getDate();
    return {
        ym: safeYm,
        monthStart: `${safeYm}-01`,
        monthEnd: `${safeYm}-${String(lastDay).padStart(2, '0')}`,
    };
};

const matchesStatusFilter = (item: EntryItem, targetStatus: string): boolean => {
    if (targetStatus === 'ALL') return true;
    const itemStatus = String(item.fileStatus || '').trim();
    const itemCategory = String(item.category || '').trim();
    const isLoanItem = itemCategory === 'Loan' || (!itemCategory && Boolean(item.product));

    if (targetStatus === 'Disbursed') {
        return isLoanItem && itemStatus === 'Disbursed';
    }
    if (targetStatus === 'Issued') {
        return itemStatus === 'Issued' || itemStatus === 'POLICY ISSUED';
    }
    if (targetStatus === 'Sold') {
        return itemStatus === 'Sold' || (itemCategory === 'Forex' && itemStatus === 'Disbursed');
    }
    return itemStatus === targetStatus;
};

export default function DataEntryTerminal() {
    const { user, isInitialized, logout } = useAuthStore();
    const navigate = useNavigate();
    const { products, channels, branches, branchTargets, orgMembers, consultants, hiddenConsultantLookup } = useDataStore();

    const [entryMode, setEntryMode] = useState<'daily' | 'monthly'>(
        new Date() >= new Date('2026-01-01T00:00:00Z') ? 'daily' : 'monthly'
    );
    const [dateStr, setDateStr] = useState<string>(() => {
        const today = new Date().toISOString().split('T')[0];
        return today >= '2026-01-01' ? today : '2026-01-01';
    });
    const [showDatePicker, setShowDatePicker] = useState(false);

    // Date Range States
    const [dateSelectionType, setDateSelectionType] = useState<'single' | 'range'>('single');
    const [startDateStr, setStartDateStr] = useState<string>(() => {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        return d.toISOString().split('T')[0];
    });
    const [endDateStr, setEndDateStr] = useState<string>(() => {
        return new Date().toISOString().split('T')[0];
    });
    const [showStartDatePicker, setShowStartDatePicker] = useState(false);
    const [showEndDatePicker, setShowEndDatePicker] = useState(false);

    const { ym: selectedMonthYm, monthStart, monthEnd } = useMemo(
        () => getMonthDateBounds(dateStr),
        [dateStr],
    );
    const isMultiEntryView = entryMode === 'monthly' || dateSelectionType === 'range';
    const defaultRowDate = useMemo(() => {
        if (entryMode === 'monthly') {
            const todayIso = new Date().toISOString().split('T')[0];
            return todayIso.startsWith(selectedMonthYm) ? todayIso : monthStart;
        }
        return dateSelectionType === 'range' ? endDateStr : dateStr;
    }, [entryMode, selectedMonthYm, monthStart, dateSelectionType, endDateStr, dateStr]);

    const [items, setItems] = useState<EntryItem[]>([]);
    const [smartPrompt, setSmartPrompt] = useState<string>('');
    const [isParsing, setIsParsing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [transferDate, setTransferDate] = useState<string>('');
    const [isTransferring, setIsTransferring] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [stagedItems, setStagedItems] = useState<EntryItem[]>([]);
    const [stagedFile, setStagedFile] = useState<File | null>(null);
    const [uploadProgress, setUploadProgress] = useState<number>(0);
    const [isStagingModalOpen, setIsStagingModalOpen] = useState(false);
    const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
    const [refreshTrigger, setRefreshTrigger] = useState(0);
    const [lodgeName, setLodgeName] = useState('');
    const [lodgeEmail, setLodgeEmail] = useState('');
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(50);
    // Staff name resolution dialog (bulk upload)
    const [pendingParsed, setPendingParsed] = useState<any[]>([]);
    const [rawHeaders, setRawHeaders] = useState<string[]>([]);
    const [rawJsonData, setRawJsonData] = useState<any[]>([]);
    const [isMappingDialogOpen, setIsMappingDialogOpen] = useState(false);
    const [isResolutionDialogOpen, setIsResolutionDialogOpen] = useState(false);

    // Projection states
    const [isProjectionLodged, setIsProjectionLodged] = useState(false);
    const [isProjectionRelogged, setIsProjectionRelogged] = useState(false);
    const [lodgedProjectionAmount, setLodgedProjectionAmount] = useState(0);
    const [isProjectionModalOpen, setIsProjectionModalOpen] = useState(false);
    const [projectionInputs, setProjectionInputs] = useState<Record<string, number>>({
        'Personal Loan': 0, 'Business Loan': 0, 'Housing Loan/LAP': 0, 'MSME Working Capital': 0, 'MSME Term Loan': 0, 'Life Insurance': 0, 'General Insurance': 0, 'Livlong Loan Protector': 0, 'Mutual Fund/SIP': 0, 'Retail Forex': 0, 'GST filing': 0, 'ITR filing': 0
    });
    const [projectionReason, setProjectionReason] = useState<string>('Business as Usual');
    const [isLodgingProjection, setIsLodgingProjection] = useState(false);

    const [hasExistingEntry, setHasExistingEntry] = useState(false);
    const [currentEntryId, setCurrentEntryId] = useState<string | null>(null);
    const [entryCreatedAt, setEntryCreatedAt] = useState<string | null>(null);
    const [isLoadingExisting, setIsLoadingExisting] = useState(false);
    const [branchDetails, setBranchDetails] = useState<any>(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
    const [isTableWide, setIsTableWide] = useState(false);
    const [isTableFullscreen, setIsTableFullscreen] = useState(false);
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const [isExportingTable, setIsExportingTable] = useState(false);
    const [isHelpChatOpen, setIsHelpChatOpen] = useState(false);
    const [invalidCell, setInvalidCell] = useState<{ rowIndex: number; field: string } | null>(null);
    const [executiveAuditLogs, setExecutiveAuditLogs] = useState<any[]>([]);
    const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);

    const fetchExecutiveAuditLogs = async () => {
        try {
            setLoadingAuditLogs(true);
            const { data, error } = await supabase
                .from('upload_audit_logs')
                .select('*')
                .eq('email_id', user?.email || '')
                .order('uploaded_at', { ascending: false });

            if (error) throw error;
            setExecutiveAuditLogs(data || []);
        } catch (err) {
            console.error('Error fetching audit logs:', err);
        } finally {
            setLoadingAuditLogs(false);
        }
    };

    const handleTransferToDaily = async () => {
        if (!currentEntryId || !transferDate) return;
        try {
            setIsTransferring(true);
            const { error } = await supabase
                .from('entries')
                .update({ mode: 'daily', entryDate: transferDate })
                .eq('id', currentEntryId);

            if (error) throw error;

            setSuccess('Successfully transferred entries to Daily mode');
            setIsTransferModalOpen(false);
            // switch mode and date to view the transferred entries
            setEntryMode('daily');
            setDateStr(transferDate);
            setRefreshTrigger(p => p + 1);
        } catch (e: any) {
            console.error(e);
            setError(e.message || 'Error transferring entries');
        } finally {
            setIsTransferring(false);
        }
    };

    const [showContextModal, setShowContextModal] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [showRepaymentBankWindowModal, setShowRepaymentBankWindowModal] = useState(false);
    const hasShownRepaymentBankModalRef = useRef(false);
    const [nowTick, setNowTick] = useState<number>(() => Date.now());
    const [selectedDeleteIndices, setSelectedDeleteIndices] = useState<Set<number>>(new Set());

    useEffect(() => {
        const timer = window.setInterval(() => setNowTick(Date.now()), 60_000);
        return () => window.clearInterval(timer);
    }, []);

    // Admin Context
    const [adminSelectedBranch, setAdminSelectedBranch] = useState<string>('');

    // Adaptive Viewport Auto-Scaling (Instantly fits dashboard on laptops with 125%/150%/200% scaling or height < 900px)
    const [adaptiveScale, setAdaptiveScale] = useState<number>(1);

    useEffect(() => {
        const updateScale = () => {
            if (typeof window === 'undefined') return;
            if (Capacitor.isNativePlatform()) {
                setAdaptiveScale(1);
                return;
            }

            // 1. Calculate browser zoom ratio from outerWidth vs innerWidth
            let zoomFactor = 1;
            if (window.outerWidth && window.innerWidth) {
                const ratio = window.outerWidth / window.innerWidth;
                if (ratio >= 0.97 && ratio <= 1.03) {
                    zoomFactor = 1;
                } else {
                    zoomFactor = ratio;
                }
            }

            // 2. Exact inverse scale (1 / zoomFactor) to keep visual scale 1.00x on screen
            let scale = zoomFactor !== 1 ? 1 / zoomFactor : 1;

            // 3. If on a very short height viewport (< 850px), adjust scale slightly to prevent vertical cutoff
            const effectiveHeight = window.innerHeight * zoomFactor;
            if (effectiveHeight < 850) {
                const heightFit = effectiveHeight / 850;
                scale = Math.min(scale, scale * heightFit);
            }

            const finalScale = parseFloat(scale.toFixed(4));
            setAdaptiveScale(Math.max(0.05, Math.min(5.0, finalScale)));
        };

        updateScale();
        window.addEventListener('resize', updateScale);
        return () => window.removeEventListener('resize', updateScale);
    }, []);

    const fetchCache = useRef<Record<string, any>>({});
    const fetchSeqRef = useRef<number>(0);
    const loadedContextKeyRef = useRef<string | null>(null);
    const [fetchError, setFetchError] = useState(false);

    const [metricCategory, setMetricCategory] = useState<string>('All');
    const [kpiTimeContext, setKpiTimeContext] = useState<'MTD' | 'YTD'>('MTD');
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    const categoryScopedItems = useMemo(() => {
        return metricCategory === 'All'
            ? items
            : items.filter(i => {
                const cat = (i.category || 'Loan') as string;
                if (metricCategory === 'Consulting' || metricCategory === 'Consultancy') {
                    return cat === 'Consultancy' || cat === 'Consulting';
                }
                return cat === metricCategory;
            });
    }, [items, metricCategory]);

    const filteredItemsWithIndex = useMemo(() => {
        return items.map((item, originalIndex) => ({ item, originalIndex })).filter(({ item }) => {
            // 1. Centralised Product / Category Filter
            if (metricCategory && metricCategory !== 'All') {
                const itemCat = (item.category || 'Loan') as string;
                if (metricCategory === 'Consulting' || metricCategory === 'Consultancy') {
                    if (itemCat !== 'Consultancy' && itemCat !== 'Consulting') return false;
                } else if (itemCat !== metricCategory) {
                    return false;
                }
            }

            // 2. Status Filter (shared predicate with toolbar status pills)
            if (statusFilter !== 'ALL' && !matchesStatusFilter(item, statusFilter)) {
                return false;
            }

            // 3. Search query filter
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchName = String(item.customerName ?? '').toLowerCase().includes(q);
                const matchTrack = String(item.trackingNumber ?? '').toLowerCase().includes(q);
                const matchRM = String(item.relationshipManagerName ?? '').toLowerCase().includes(q);
                const matchChannel = String(item.channel ?? '').toLowerCase().includes(q);
                const matchProduct = String(item.product ?? '').toLowerCase().includes(q);
                const matchStaff = String(item.staffName ?? '').toLowerCase().includes(q);
                const matchManager = String(item.managerName ?? '').toLowerCase().includes(q);
                const matchConsultant = String(item.consultantName ?? '').toLowerCase().includes(q);
                const matchPhone = String(item.phoneNumber ?? '').toLowerCase().includes(q);
                const matchEmail = String(item.emailId ?? '').toLowerCase().includes(q);
                const matchAddress = String(item.customerAddress ?? '').toLowerCase().includes(q);
                const matchFirm = String(item.firmName ?? '').toLowerCase().includes(q);
                const matchStatus = String(item.fileStatus ?? '').toLowerCase().includes(q);
                const matchAmount = item.amount != null ? String(item.amount).includes(q) : false;
                const matchSanctioned = item.sanctionedAmount != null ? String(item.sanctionedAmount).includes(q) : false;
                const matchDisbursed = item.disbursedAmount != null ? String(item.disbursedAmount).includes(q) : false;
                const matchRemark = String(item.rejectionRemark ?? '').toLowerCase().includes(q);

                return !!(matchName || matchTrack || matchRM || matchChannel || matchProduct || matchStaff || matchManager || matchConsultant || matchPhone || matchEmail || matchAddress || matchFirm || matchStatus || matchAmount || matchSanctioned || matchDisbursed || matchRemark);
            }

            return true;
        });
    }, [items, metricCategory, searchQuery, statusFilter]);

    // 60-day deletion window from entry creation date
    const daysSinceCreation = entryCreatedAt
        ? Math.floor((Date.now() - new Date(entryCreatedAt).getTime()) / (1000 * 60 * 60 * 24))
        : 0;
    const allowDeletion = hasExistingEntry && (user?.role === 'admin' || daysSinceCreation < 60);
    const daysRemaining = Math.max(0, 60 - daysSinceCreation);

    const isSharju = isSharjuAccount(user?.email);
    const isExecutive = user?.email?.toLowerCase().trim() === 'executive@siroiforex.com';
    const isBackdoor = isSharju || isExecutive;
    const activeBranchId = isBackdoor ? adminSelectedBranch : user?.branchId;
    const isExecutiveOverride = hasExistingEntry && isExecutive;
    const isMIS = user?.email?.toLowerCase().startsWith('mis.');

    // Projection logic
    const currentJsDate = new Date();
    const isSunday = currentJsDate.getDay() === 0;
    const isPastMay1 = currentJsDate >= new Date('2026-05-01T00:00:00');
    const isPast11AM = currentJsDate.getHours() >= 11;
    const isTimeLocked = isPastMay1 && isPast11AM;
    const isProjectionLocked = isSunday || isTimeLocked || isProjectionLodged;

    const normalizeIsoDateOnly = (val?: string | null): string => {
        const raw = String(val || '').trim();
        if (!raw || raw === '-') return '';
        const m = raw.match(/^(\d{4}-\d{2}-\d{2})/);
        return m ? m[1] : '';
    };

    const addOneDayIso = (isoDate?: string | null): string | undefined => {
        const clean = normalizeIsoDateOnly(isoDate);
        if (!clean) return undefined;
        const [y, m, d] = clean.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d + 1));
        const yy = dt.getUTCFullYear();
        const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(dt.getUTCDate()).padStart(2, '0');
        return `${yy}-${mm}-${dd}`;
    };

    const isEmiDateInvalidVsDisbursed = (emiDate?: string | null, disbursedDate?: string | null): boolean => {
        const cleanEmi = normalizeIsoDateOnly(emiDate);
        const cleanDisb = normalizeIsoDateOnly(disbursedDate);
        if (!cleanEmi || !cleanDisb) return false;
        return cleanEmi <= cleanDisb;
    };

    // Extended 120-hour Consultant Details Backfill Window (Timer starts Nov 5th, 2026 06:00 AM IST -> Auto-locks Nov 10th, 2026 06:00 AM IST)
    const CONSULTANT_UNLOCK_START_MS = new Date('2026-11-05T06:00:00+05:30').getTime();
    const CONSULTANT_UNLOCK_END_MS = CONSULTANT_UNLOCK_START_MS + 120 * 60 * 60 * 1000;
    // Repayment Bank Backfill Window — LOCKED NOW (closed early on Dec 16th, 2026 11:00 AM IST)
    const REPAYMENT_BANK_UNLOCK_START_MS = new Date('2026-12-14T12:00:00+05:30').getTime();
    const REPAYMENT_BANK_UNLOCK_END_MS = new Date('2026-12-16T11:00:00+05:30').getTime();
    // 48-hour EMI Date Correction Window for all Loan rows from Oct 2026 onward (Dec 16, 2026 12:00 PM IST -> Auto-locks Dec 18, 2026 12:00 PM IST)
    const EMI_DATE_UNLOCK_START_MS = new Date('2026-12-16T12:00:00+05:30').getTime();
    const EMI_DATE_UNLOCK_END_MS = EMI_DATE_UNLOCK_START_MS + 48 * 60 * 60 * 1000;
    // 24-hour Loan Disbursement Date Correction Window for all Loan rows from Sep 2026 onward (Dec 18, 2026 10:15 AM IST -> Auto-locks Dec 19, 2026 10:15 AM IST)
    const DISBURSED_DATE_UNLOCK_START_MS = new Date('2026-12-18T10:15:00+05:30').getTime();
    const DISBURSED_DATE_UNLOCK_END_MS = DISBURSED_DATE_UNLOCK_START_MS + 24 * 60 * 60 * 1000;
    const nowTimestamp = nowTick;
    const isConsultantUnlockWindowActive = nowTimestamp < CONSULTANT_UNLOCK_END_MS;
    const isRepaymentBankUnlockWindowActive =
        nowTimestamp >= REPAYMENT_BANK_UNLOCK_START_MS && nowTimestamp < REPAYMENT_BANK_UNLOCK_END_MS;
    const isEmiDateUnlockWindowActive =
        nowTimestamp >= EMI_DATE_UNLOCK_START_MS && nowTimestamp < EMI_DATE_UNLOCK_END_MS;
    const isDisbursedDateUnlockWindowActive =
        nowTimestamp >= DISBURSED_DATE_UNLOCK_START_MS && nowTimestamp < DISBURSED_DATE_UNLOCK_END_MS;

    const consultantUnlockCountdown = (() => {
        if (!isConsultantUnlockWindowActive) return '';
        const remainingMs = nowTimestamp < CONSULTANT_UNLOCK_START_MS
            ? 120 * 60 * 60 * 1000
            : Math.max(0, CONSULTANT_UNLOCK_END_MS - nowTimestamp);
        const hrs = Math.floor(remainingMs / (1000 * 60 * 60));
        const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
        return nowTimestamp < CONSULTANT_UNLOCK_START_MS
            ? '120h from Nov 5, 6:00 AM'
            : `${hrs}h ${mins}m left`;
    })();

    const repaymentBankUnlockCountdown = (() => {
        if (!isRepaymentBankUnlockWindowActive) return '';
        const remainingMs = Math.max(0, REPAYMENT_BANK_UNLOCK_END_MS - nowTimestamp);
        const hrs = Math.floor(remainingMs / (1000 * 60 * 60));
        const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
        return `${hrs}h ${mins}m left`;
    })();

    const emiDateUnlockCountdown = (() => {
        if (!isEmiDateUnlockWindowActive) return '';
        const remainingMs = Math.max(0, EMI_DATE_UNLOCK_END_MS - nowTimestamp);
        const hrs = Math.floor(remainingMs / (1000 * 60 * 60));
        const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
        return `${hrs}h ${mins}m left`;
    })();

    const disbursedDateUnlockCountdown = (() => {
        if (!isDisbursedDateUnlockWindowActive) return '';
        const remainingMs = Math.max(0, DISBURSED_DATE_UNLOCK_END_MS - nowTimestamp);
        const hrs = Math.floor(remainingMs / (1000 * 60 * 60));
        const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
        return `${hrs}h ${mins}m left`;
    })();

    // Show the 24-hour Loan Disbursement Date Correction popup whenever a branch user opens Data Entry during the active window
    useEffect(() => {
        if (
            isInitialized &&
            user &&
            !isBackdoor &&
            user.role !== 'admin' &&
            isDisbursedDateUnlockWindowActive &&
            !hasShownRepaymentBankModalRef.current
        ) {
            hasShownRepaymentBankModalRef.current = true;
            setShowRepaymentBankWindowModal(true);
        }
    }, [isInitialized, user, isBackdoor, isDisbursedDateUnlockWindowActive]);

    const isItemMissingConsultantSinceAug2026 = (item: any) =>
        (item.category === 'Loan' || (!item.category && item.product)) &&
        Boolean(((item._entryDate || (dateSelectionType === 'range' ? item.date || startDateStr : dateStr)) >= '2026-08-01') || (item.date && item.date >= '2026-08-01') || (item.disbursedDate && item.disbursedDate >= '2026-08-01')) &&
        !(item.consultantName && item.consultantName.trim() !== '' && item.consultantName !== '-' && item.consultantEmail && item.consultantEmail.trim() !== '' && item.consultantEmail !== '-');

    const isItemMissingRepaymentBank = (item: any) =>
        (item.category === 'Loan' || (!item.category && item.product)) &&
        item.fileStatus === 'Disbursed' &&
        (!item.repaymentBank || !String(item.repaymentBank).trim() || String(item.repaymentBank).trim() === '-');

    const isItemEligibleForEmiDateCorrectionSinceOct2026 = (item: any) => {
        const isLoan = item.category === 'Loan' || (!item.category && Boolean(item.product));
        if (!isLoan) return false;
        const effectiveDate = item._entryDate || (dateSelectionType === 'range' ? item.date || startDateStr : dateStr);
        return Boolean(
            (effectiveDate && effectiveDate >= '2026-10-01') ||
            (item.date && item.date >= '2026-10-01') ||
            (item.disbursedDate && item.disbursedDate >= '2026-10-01')
        );
    };

    const isItemEligibleForDisbursedDateCorrectionSinceSep2026 = (item: any) => {
        const isLoan = item.category === 'Loan' || (!item.category && Boolean(item.product));
        if (!isLoan) return false;
        const effectiveDate = item._entryDate || (dateSelectionType === 'range' ? item.date || startDateStr : dateStr);
        return Boolean(
            (effectiveDate && effectiveDate >= '2026-09-01') ||
            (item.date && item.date >= '2026-09-01') ||
            (item.disbursedDate && item.disbursedDate >= '2026-09-01')
        );
    };

    const hasPendingRepaymentBank =
        isRepaymentBankUnlockWindowActive &&
        items.some(
            (item) =>
                isItemMissingRepaymentBank(item) ||
                Boolean((item as any)._isRepaymentBankBackfillEditing)
        );
    const hasPendingEmiDateCorrection =
        isEmiDateUnlockWindowActive &&
        items.some(
            (item) =>
                isItemEligibleForEmiDateCorrectionSinceOct2026(item) ||
                Boolean((item as any)._isEmiDateCorrectionEditing)
        );
    const hasPendingDisbursedDateCorrection =
        isDisbursedDateUnlockWindowActive &&
        items.some(
            (item) =>
                isItemEligibleForDisbursedDateCorrectionSinceSep2026(item) ||
                Boolean((item as any)._isDisbursedDateCorrectionEditing)
        );
    const hasPendingConsultant =
        isConsultantUnlockWindowActive &&
        items.some((item) => isItemMissingConsultantSinceAug2026(item) || Boolean((item as any)._isSessionEditing));
    const hasPendingBackfill =
        hasPendingRepaymentBank ||
        hasPendingEmiDateCorrection ||
        hasPendingDisbursedDateCorrection ||
        hasPendingConsultant;
    const isBypassedForPendingBackfill = hasExistingEntry && hasPendingBackfill;

    const isNormallyGridBlocked =
        (entryMode === 'daily' && !isProjectionLodged && user?.role !== 'admin' && !isBackdoor) ||
        (isSunday && !isBackdoor);
    const normallyAllowEdit = !hasExistingEntry || daysSinceCreation <= 60;
    const normallyCanModify = (normallyAllowEdit || isExecutiveOverride) && !isNormallyGridBlocked;

    const isGridBlocked = !isBypassedForPendingBackfill && isNormallyGridBlocked;
    const allowEdit = normallyAllowEdit || hasPendingBackfill;
    const canModify = (allowEdit || isExecutiveOverride) && !isGridBlocked;
    const isRepaymentBankOnlyBackfill = !normallyCanModify && isBypassedForPendingBackfill && hasPendingRepaymentBank;
    const isEmiDateOnlyBackfill = !normallyCanModify && isBypassedForPendingBackfill && hasPendingEmiDateCorrection;
    const isDisbursedDateOnlyBackfill = !normallyCanModify && isBypassedForPendingBackfill && hasPendingDisbursedDateCorrection;
    const isFieldRestrictedBackfill =
        isRepaymentBankOnlyBackfill || isEmiDateOnlyBackfill || isDisbursedDateOnlyBackfill;

    // Derive active branch name and scoped staff list for the Staff Name dropdown
    const activeBranchName = branches.find(b => b.id === activeBranchId)?.name ?? '';

    // Reset to first page when search, filter, or date/branch change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, statusFilter, metricCategory, activeBranchId, dateStr, startDateStr, endDateStr, dateSelectionType, entryMode]);

    // Surface success messages via BoardUI bottom-right toaster instead of an inline banner inside the table
    useEffect(() => {
        if (!success) return;
        if (success !== 'Daily Projection lodged successfully.') {
            toast.saved(success, { id: 'entry-success' });
        }
        setSuccess('');
    }, [success]);

    const totalPages = pageSize === -1
        ? 1
        : Math.max(1, Math.ceil(filteredItemsWithIndex.length / pageSize));
    const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

    const paginatedItemsWithIndex = useMemo(() => {
        if (pageSize === -1) return filteredItemsWithIndex;
        const start = (safeCurrentPage - 1) * pageSize;
        return filteredItemsWithIndex.slice(start, start + pageSize);
    }, [filteredItemsWithIndex, safeCurrentPage, pageSize]);

    const branchStaff = useMemo(() => {
        const aBranch = activeBranchName.toLowerCase();
        const isRameshBranch =
            aBranch.includes('nagaland') ||
            aBranch.includes('mizoram') ||
            aBranch.includes('guwahati');
        const seen = new Map<string, { id: string; name: string }>();

        orgMembers.forEach((m) => {
            if (!m.branch || !m.name) return;
            const mBranch = m.branch.toLowerCase();
            if (mBranch.includes(aBranch) || aBranch.includes(mBranch)) {
                const canonical = normalizeEmployeeName(m.name);
                const key = canonical.toLowerCase();
                if (canonical && !seen.has(key)) {
                    seen.set(key, { id: m.id, name: canonical });
                }
            }
        });

        if (isRameshBranch && !seen.has('ramesh singh')) {
            seen.set('ramesh singh', { id: 'ramesh-singh-shared', name: 'Ramesh Singh' });
        }

        return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
    }, [orgMembers, activeBranchName]);

    // Assign every employee in the active branch a unique BoardUI chart-theory color token
    const staffColorMap = useMemo(() => {
        const map = new Map<string, StaffColorToken>();
        branchStaff.forEach((member, idx) => {
            map.set(member.name.toLowerCase(), STAFF_CHART_PALETTE[idx % STAFF_CHART_PALETTE.length]);
        });
        return map;
    }, [branchStaff]);

    const getStaffColorToken = useCallback((staffName?: string | null): StaffColorToken => {
        const canonical = normalizeEmployeeName(staffName);
        if (!canonical) return STAFF_CHART_PALETTE[0];
        const key = canonical.toLowerCase();
        return staffColorMap.get(key) ?? STAFF_CHART_PALETTE[hashStringIndex(key, STAFF_CHART_PALETTE.length)];
    }, [staffColorMap]);

    // Exit full-screen table mode on Escape (only when export modal isn't open)
    useEffect(() => {
        if (!isTableFullscreen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isExportModalOpen) {
                setIsTableFullscreen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isTableFullscreen, isExportModalOpen]);

    // Staff dropdown options strictly scoped to the active branch location
    const exportStaffOptions = useMemo<StaffExportOption[]>(() => {
        const seen = new Map<string, StaffExportOption>();
        const addMember = (id: string, rawName?: string | null) => {
            const canonical = normalizeEmployeeName(rawName);
            if (!canonical) return;
            const key = canonical.toLowerCase();
            if (!seen.has(key)) {
                const pal = getStaffColorToken(canonical);
                seen.set(key, {
                    id,
                    name: canonical,
                    haloClass: pal.haloClass,
                    dotClass: pal.dotClass,
                });
            }
        };

        branchStaff.forEach((m) => addMember(m.id, m.name));
        if (seen.size === 0) {
            orgMembers.forEach((m) => addMember(m.id, m.name));
        }
        return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
    }, [branchStaff, orgMembers, getStaffColorToken]);

    const exportPeriodLabel = useMemo(() => {
        if (entryMode === 'monthly') {
            return selectedMonthYm;
        }
        if (dateSelectionType === 'range') {
            return `${startDateStr} to ${endDateStr}`;
        }
        return dateStr;
    }, [dateSelectionType, startDateStr, endDateStr, entryMode, selectedMonthYm, dateStr]);

    const assistantLiveContext = useMemo<EntryLiveContext>(() => {
        const missingRepaymentBankRows = items.filter((it) => {
            const isLoan = it.category === 'Loan' || (!it.category && it.product);
            return isLoan && it.fileStatus === 'Disbursed' && (!it.repaymentBank || !it.repaymentBank.trim() || it.repaymentBank.trim() === '-');
        }).length;
        const missingEmiDateRows = items.filter((it) => {
            const isLoan = it.category === 'Loan' || (!it.category && it.product);
            return isLoan && it.fileStatus === 'Disbursed' && (!it.emiDate || !it.emiDate.trim() || it.emiDate.trim() === '-');
        }).length;
        const isPastEleven = new Date().getHours() >= 11;
        const projectionStatus: EntryLiveContext['projectionStatus'] = isProjectionLodged
            ? 'logged'
            : isPastEleven
              ? 'missed'
              : 'pending';

        return {
            branchName: activeBranchName || 'Branch',
            branchId: activeBranchId || undefined,
            entryDate: dateStr,
            dateLabel: exportPeriodLabel,
            mode: entryMode,
            userEmail: user?.email || '',
            isBranchUser: Boolean(isMIS),
            projectionStatus,
            projectionAmount: lodgedProjectionAmount,
            totalRows: items.length,
            missingRepaymentBankRows,
            missingEmiDateRows,
            isSunday,
            isGridBlocked,
            lastError: error || undefined,
        };
    }, [
        items,
        isProjectionLodged,
        activeBranchName,
        activeBranchId,
        dateStr,
        exportPeriodLabel,
        entryMode,
        user?.email,
        isMIS,
        lodgedProjectionAmount,
        isSunday,
        isGridBlocked,
        error,
    ]);

    const handleConfidentialExport = async ({
        staffName,
        approver,
    }: {
        staffName: string;
        approver: ExportApprover;
    }) => {
        if (filteredItemsWithIndex.length === 0) return;
        setIsExportingTable(true);
        try {
            const branchLabel = (branches.find((b) => b.id === activeBranchId)?.name || 'Branch').trim();
            const safeBranch = branchLabel.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Branch';
            const safePeriod = exportPeriodLabel.replace(/[^a-zA-Z0-9-]+/g, '_');
            const fileName = `Siroi_${safeBranch}_${safePeriod}.xlsx`;

            const exportRows = filteredItemsWithIndex.map(({ item }) => ({
                'Customer Name': item.customerName || '',
                'Category': item.category || '',
                'Product': item.product || '',
                'Login Amt (₹)': Number(item.amount) || 0,
                'Staff Name': normalizeEmployeeName(item.staffName),
                'Login Date': item.date || '',
                'RM Name': item.relationshipManagerName || '',
                'Tracking #': item.trackingNumber || '',
                'Channel Partner': item.channel || '',
                'Branch': item.branchLocation || branchLabel,
                'Customer DOB': item.customerDOB || '',
                'Phone No.': item.phoneNumber || '',
                'Email ID': item.emailId || '',
                'Address': item.customerAddress || '',
                'Firm Name': item.firmName || '',
                'File Status': item.fileStatus || '',
                'Sanctioned (₹)': Number(item.sanctionedAmount) || 0,
                'Disbursed (₹)': Number(item.disbursedAmount) || 0,
                'Disbursed Date': item.disbursedDate || '',
                'EMI Date': item.emiDate || '',
                'Repayment Bank': item.repaymentBank || '',
                'Manager': normalizeEmployeeName(item.managerName),
                'Consultant': item.consultantName || '',
                'Consultant Email': item.consultantEmail || '',
                'Rejection Remark': item.rejectionRemark || '',
            }));

            // 1. Record download in Audit Log
            const auditLabel = `[CONFIDENTIAL EXPORT] ${fileName} (${exportRows.length} rows · ${branchLabel} · ${exportPeriodLabel} · Notified: ${approver.name})`;
            const { error: auditErr } = await supabase.from('upload_audit_logs').insert({
                filename: auditLabel,
                uploaded_by: `${staffName} (Notified ${approver.name})`,
                email_id: user?.email || '',
                file_url: 'TABLE_EXPORT',
            });
            if (auditErr) {
                console.error('Audit log insert failed for export:', auditErr);
            }

            // 2. Dispatch notification to Sharju or Surchand
            let notifyDispatched = false;
            try {
                const { error: notifyErr } = await supabase.functions.invoke('notify', {
                    body: {
                        action: 'confidential_export',
                        payload: {
                            recipientEmail: approver.email,
                            recipientName: approver.name,
                            staffName,
                            accountEmail: user?.email || '',
                            branchName: branchLabel,
                            periodLabel: exportPeriodLabel,
                            recordCount: exportRows.length,
                            fileName,
                        },
                    },
                });
                notifyDispatched = !notifyErr;
                if (notifyErr) {
                    console.warn('Confidential export notification warning:', notifyErr);
                }
            } catch (notifyErr) {
                console.warn('Could not dispatch confidential export notification:', notifyErr);
            }

            // 3. Build and download .xlsx file
            const worksheet = XLSX.utils.json_to_sheet(exportRows);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Entry Export');
            XLSX.writeFile(workbook, fileName);

            setIsExportModalOpen(false);
            toast.saved('Confidential table exported', {
                id: 'table-export-success',
                description: notifyDispatched
                    ? `Logged to Audit Log under ${staffName} and notified ${approver.name}.`
                    : `Logged to Audit Log under ${staffName} (Notified: ${approver.name}).`,
            });
        } catch (err: any) {
            console.error('Error exporting table:', err);
            toast.error('Export failed', {
                id: 'table-export-error',
                description: err?.message || 'Could not export the table. Please try again.',
            });
        } finally {
            setIsExportingTable(false);
        }
    };

    const branchConsultants = useMemo(() => {
        return consultants.filter(c => {
            if (!isSharju && c.hidden_from_statehead) return false;
            if (!c.associated_branch) return true;
            const cb = c.associated_branch.toLowerCase().trim();
            const ab = activeBranchName.toLowerCase().trim();
            if (cb === ab || cb.includes(ab) || ab.includes(cb)) return true;
            if (ab.includes('&')) {
                const parts = ab.split('&').map(p => p.trim());
                return parts.some(p => cb.includes(p) || (c.state && c.state.toLowerCase().includes(p)));
            }
            return false;
        });
    }, [consultants, activeBranchName, isSharju]);

    const locationEmployeesCache = useRef<Record<string, string[]>>({});
    useEffect(() => {
        locationEmployeesCache.current = {};
    }, [branches, activeBranchId, activeBranchName, orgMembers]);

    const getLocationEmployees = useCallback((branchLocationName?: string) => {
        const targetBranchName = (branchLocationName || activeBranchName || '').trim();
        const cacheKey = targetBranchName.toLowerCase();
        if (locationEmployeesCache.current[cacheKey]) {
            return locationEmployeesCache.current[cacheKey];
        }
        const targetBranch = branches.find(b =>
            (targetBranchName && b.name.toLowerCase() === targetBranchName.toLowerCase()) ||
            b.id === activeBranchId
        );
        const deduped = new Map<string, string>();
        const addName = (raw?: string | null) => {
            const canonical = normalizeEmployeeName(raw);
            if (!canonical) return;
            const key = canonical.toLowerCase();
            if (!deduped.has(key)) deduped.set(key, canonical);
        };

        if (targetBranch?.managerName?.trim()) {
            addName(targetBranch.managerName);
        }
        const tB = targetBranchName.toLowerCase();
        orgMembers.forEach(m => {
            if (!m.branch || !m.name) return;
            const mB = m.branch.toLowerCase();
            if (!tB || mB.includes(tB) || tB.includes(mB)) {
                addName(m.name);
            }
        });

        // Ramesh Singh works across both Nagaland & Mizoram and Guwahati (single canonical entry)
        if (tB.includes('nagaland') || tB.includes('mizoram') || tB.includes('guwahati')) {
            addName('Ramesh Singh');
        }

        const result = Array.from(deduped.values()).sort((a, b) => a.localeCompare(b));
        locationEmployeesCache.current[cacheKey] = result;
        return result;
    }, [branches, activeBranchId, activeBranchName, orgMembers]);

    // Customer Directory from Customer Data Portal (active for entries >= 2026-11-16)
    const [customerRecords, setCustomerRecords] = useState<any[]>([]);

    useEffect(() => {
        let isMounted = true;
        const loadCustomerDirectory = async () => {
            const { data, error: custErr } = await supabase
                .from('customer_data')
                .select('id, customer_name, phone_number, email_id, address, current_address_landmark, city, district, state, pincode, permanent_address, company_name, entry_location, entry_person_name, consultant_name, pan_number, created_at, category, product, amount')
                .order('customer_name', { ascending: true });
            if (!custErr && data && isMounted) {
                setCustomerRecords(data);
            }
        };
        loadCustomerDirectory();

        const channel = supabase
            .channel('entry_customer_data_realtime')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'customer_data' },
                () => {
                    loadCustomerDirectory();
                }
            )
            .subscribe();

        return () => {
            isMounted = false;
            supabase.removeChannel(channel);
        };
    }, [refreshTrigger]);

    const scopedCustomerCache = useRef<Record<string, any[]>>({});
    const scopedCustomerOptionsCache = useRef<Record<string, CustomerSearchOption[]>>({});
    useEffect(() => {
        scopedCustomerCache.current = {};
        scopedCustomerOptionsCache.current = {};
    }, [customerRecords, activeBranchName, hiddenConsultantLookup, isSharju]);

    const getScopedCustomers = useCallback((branchLocationName?: string) => {
        const targetBranch = (branchLocationName || activeBranchName || '').toLowerCase().trim();
        if (scopedCustomerCache.current[targetBranch]) {
            return scopedCustomerCache.current[targetBranch];
        }
        const filtered = customerRecords.filter(c => {
            if (!c.customer_name || !c.customer_name.trim()) return false;
            if (!isSharju && isCustomerFromHiddenConsultant(c, hiddenConsultantLookup)) return false;
            if (!targetBranch || !c.entry_location) return true;
            const loc = String(c.entry_location).toLowerCase().trim();
            if (loc === targetBranch || loc.includes(targetBranch) || targetBranch.includes(loc)) return true;
            if (targetBranch.includes('guwahati') && (loc === 'ho' || loc.includes('guwahati'))) return true;
            if (targetBranch.includes('manipur') && loc.includes('imphal')) return true;
            if (targetBranch.includes('itanagar') && loc.includes('arunachal')) return true;
            if (targetBranch.includes('&')) {
                const parts = targetBranch.split('&').map(p => p.trim());
                if (parts.some(p => loc.includes(p)) || loc.includes('dimapur') || loc.includes('aizawl')) return true;
            }
            return false;
        });
        // Deduplicate by normalized name + phone while keeping alphabetical order
        const seen = new Set<string>();
        const result = filtered.filter(c => {
            const key = `${String(c.customer_name).trim().toLowerCase()}_${String(c.phone_number || '').replace(/\D/g, '')}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
        scopedCustomerCache.current[targetBranch] = result;
        return result;
    }, [customerRecords, activeBranchName, hiddenConsultantLookup, isSharju]);

    const getScopedCustomerOptions = useCallback((branchLocationName?: string): CustomerSearchOption[] => {
        const targetBranch = (branchLocationName || activeBranchName || '').toLowerCase().trim();
        if (scopedCustomerOptionsCache.current[targetBranch]) {
            return scopedCustomerOptionsCache.current[targetBranch];
        }
        const opts = getScopedCustomers(branchLocationName).map((c: any) => ({
            id: String(c.id),
            name: String(c.customer_name || '').trim(),
        }));
        scopedCustomerOptionsCache.current[targetBranch] = opts;
        return opts;
    }, [activeBranchName, getScopedCustomers]);

    // Unsaved Guard
    const isDirty = !hasExistingEntry && items.length > 0;

    useEffect(() => {
        if (isInitialized && !user) {
            navigate('/');
            return;
        }
        if (isInitialized && user && !isSharju && !isExecutive && !isMIS) {
            navigate('/dashboard', { replace: true });
            return;
        }
        // Auto-select first branch for Sharju / Executive
        if (isBackdoor && branches.length > 0 && !adminSelectedBranch) {
            const available = branches.filter(b => b.name !== 'HO' && b.name !== 'Test Branch');
            if (available.length > 0) {
                setAdminSelectedBranch(available[0].id);
            }
        }
    }, [user, isInitialized, navigate, branches, adminSelectedBranch, isBackdoor, isSharju, isExecutive, isMIS]);

    // Invalidate entry cache if consultant visibility flags change
    useEffect(() => {
        fetchCache.current = {};
        setRefreshTrigger(p => p + 1);
    }, [hiddenConsultantLookup]);

    // Derived mode
    const isDailyMode = entryMode === 'daily';
    const modeLabel = isDailyMode ? 'Daily Direct Tracking' : 'Monthly Batch Tracking';
    const activeContextKey = entryMode === 'monthly'
        ? `${activeBranchId}_${selectedMonthYm}_monthly`
        : dateSelectionType === 'single'
            ? `${activeBranchId}_${dateStr}_daily`
            : `${activeBranchId}_${startDateStr}_${endDateStr}_daily`;

    useEffect(() => {
        if (!activeBranchId) return;

        let isCancelled = false;
        const reqId = ++fetchSeqRef.current;

        const cacheKey = activeContextKey;

        const fetchContext = async () => {
            loadedContextKeyRef.current = null;
            setIsLoadingExisting(true);
            setHasExistingEntry(false);
            setFetchError(false);
            setItems([]); // Clear items immediately when branch/date changes to prevent stale UI

            try {
                // Get branch info
                const b = branches.find(br => br.id === activeBranchId);
                if (b) setBranchDetails(b);

                if (fetchCache.current[cacheKey]) {
                    const data = fetchCache.current[cacheKey];
                    if (data.empty) {
                        setHasExistingEntry(false);
                        setItems((data.items || []).map(normalizeItem));
                        setCurrentEntryId(null);
                        setEntryCreatedAt(null);
                    } else {
                        setHasExistingEntry(true);
                        setItems((data.items || []).map(normalizeItem));
                        setCurrentEntryId(data.id || null);
                        setEntryCreatedAt(data.createdAt || null);
                    }

                    if (data._projSummary) {
                        setIsProjectionLodged(Boolean(data._projSummary.lodged));
                        setIsProjectionRelogged(Boolean(data._projSummary.relogged));
                        setLodgedProjectionAmount(Number(data._projSummary.totalAmount) || 0);
                        setProjectionInputs({ Loan: 0, Insurance: 0, Forex: 0, Consultancy: 0, Investments: 0 });
                    } else if (isValidProjectionRecord(data._proj)) {
                        setIsProjectionLodged(true);
                        setIsProjectionRelogged(isReloggedProjectionRecord(data._proj));
                        setLodgedProjectionAmount(data._proj.totalAmount || 0);

                        const fetchedInputs = { Loan: 0, Insurance: 0, Forex: 0, Consultancy: 0, Investments: 0 };
                        if (data._proj.items) {
                            data._proj.items.forEach((item: any) => {
                                if (item.category && item.category in fetchedInputs) {
                                    fetchedInputs[item.category as keyof typeof fetchedInputs] = item.projectionAmt || item.amount || 0;
                                }
                            });
                        }
                        setProjectionInputs(fetchedInputs);
                    } else {
                        setIsProjectionLodged(false);
                        setIsProjectionRelogged(false);
                        setLodgedProjectionAmount(0);
                        setProjectionInputs({ Loan: 0, Insurance: 0, Forex: 0, Consultancy: 0, Investments: 0 });
                    }

                    loadedContextKeyRef.current = cacheKey;
                    setIsLoadingExisting(false);
                    return;
                }

                let fetchPromise;
                if (entryMode === 'monthly') {
                    // Month mode aggregates all entries across the entire selected month (daily + any legacy monthly rows)
                    fetchPromise = supabase
                        .from('entries')
                        .select('*')
                        .eq('branchId', activeBranchId)
                        .gte('entryDate', monthStart)
                        .lte('entryDate', monthEnd)
                        .order('entryDate', { ascending: true });
                } else if (dateSelectionType === 'single') {
                    fetchPromise = supabase
                        .from('entries')
                        .select('*')
                        .eq('branchId', activeBranchId)
                        .eq('entryDate', dateStr)
                        .eq('mode', 'daily');
                } else {
                    fetchPromise = supabase
                        .from('entries')
                        .select('*')
                        .eq('branchId', activeBranchId)
                        .gte('entryDate', startDateStr)
                        .lte('entryDate', endDateStr)
                        .eq('mode', 'daily')
                        .order('entryDate', { ascending: true });
                }

                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('TIMEOUT')), 10000)
                );

                const { data: snap } = await Promise.race([fetchPromise, timeoutPromise]) as any;

                // Ignore stale responses if the user switched branch/date/mode before this query completed
                if (isCancelled || reqId !== fetchSeqRef.current) return;

                if (snap && snap.length > 0) {
                    if (!isMultiEntryView) {
                        const achievementData = snap.find((e: any) => !e.recordType || e.recordType === 'achievement');
                        const projectionData = snap.find((e: any) => e.recordType === 'projection');

                        if (achievementData) {
                            const rawNormItems = (achievementData.items || []).map((it: any) => {
                                const norm = normalizeItem({
                                    ...it,
                                    _entryId: achievementData.id,
                                    _entryDate: achievementData.entryDate,
                                    _entryMode: achievementData.mode || 'daily',
                                    _entryCreatedAt: achievementData.createdAt || null,
                                });
                                const isLegacyMissingBank =
                                    (norm.category === 'Loan' || (!norm.category && norm.product)) &&
                                    norm.fileStatus === 'Disbursed' &&
                                    (!norm.repaymentBank || !norm.repaymentBank.trim() || norm.repaymentBank.trim() === '-');
                                return isLegacyMissingBank ? ({ ...norm, _loadedMissingRepaymentBank: true } as any) : norm;
                            });
                            const visibleNormItems = isSharju
                                ? rawNormItems
                                : rawNormItems.filter((it: any) => !isEntryItemFromHiddenConsultant(it, hiddenConsultantLookup));
                            setHasExistingEntry(visibleNormItems.length > 0 || isSharju);
                            fetchCache.current[cacheKey] = {
                                ...achievementData,
                                empty: visibleNormItems.length === 0 && !isSharju,
                                items: visibleNormItems,
                                _proj: projectionData,
                            };
                            setItems(visibleNormItems);
                            setCurrentEntryId(achievementData.id);
                            setEntryCreatedAt(achievementData.createdAt || null);
                        } else {
                            fetchCache.current[cacheKey] = { empty: true, items: [], _proj: projectionData };
                            setHasExistingEntry(false);
                            setItems([]);
                            setCurrentEntryId(null);
                            setEntryCreatedAt(null);
                        }

                        if (isValidProjectionRecord(projectionData)) {
                            setIsProjectionLodged(true);
                            setIsProjectionRelogged(isReloggedProjectionRecord(projectionData));
                            setLodgedProjectionAmount(projectionData.totalAmount || 0);

                            const fetchedInputs = { Loan: 0, Insurance: 0, Forex: 0, Consultancy: 0, Investments: 0 };
                            if (projectionData.items) {
                                projectionData.items.forEach((item: any) => {
                                    if (item.category && item.category in fetchedInputs) {
                                        fetchedInputs[item.category as keyof typeof fetchedInputs] = item.projectionAmt || item.amount || 0;
                                    }
                                });
                            }
                            setProjectionInputs(fetchedInputs);
                        } else {
                            setIsProjectionLodged(false);
                            setIsProjectionRelogged(false);
                            setLodgedProjectionAmount(0);
                            setProjectionInputs({ Loan: 0, Insurance: 0, Forex: 0, Consultancy: 0, Investments: 0 });
                        }
                    } else {
                        // Range / Month mode: Aggregate items across all achievement entries in the window
                        const achievementEntries = snap.filter((e: any) => !e.recordType || e.recordType === 'achievement');
                        const projectionEntries = snap.filter((e: any) => e.recordType === 'projection');

                        const aggregatedItems: EntryItem[] = [];
                        achievementEntries.forEach((entry: any) => {
                            (entry.items || []).forEach((it: any) => {
                                if (!isSharju && isEntryItemFromHiddenConsultant(it, hiddenConsultantLookup)) {
                                    return;
                                }
                                const normAgg = normalizeItem({
                                    ...it,
                                    date: it.date || entry.entryDate,
                                    _entryId: entry.id,
                                    _entryDate: entry.entryDate,
                                    _entryMode: entry.mode || 'daily',
                                    _entryCreatedAt: entry.createdAt || null,
                                });
                                const isLegacyMissingBank =
                                    (normAgg.category === 'Loan' || (!normAgg.category && normAgg.product)) &&
                                    normAgg.fileStatus === 'Disbursed' &&
                                    (!normAgg.repaymentBank || !normAgg.repaymentBank.trim() || normAgg.repaymentBank.trim() === '-');
                                aggregatedItems.push(
                                    isLegacyMissingBank ? ({ ...normAgg, _loadedMissingRepaymentBank: true } as any) : normAgg
                                );
                            });
                        });

                        const validProjectionEntries = projectionEntries.filter(isValidProjectionRecord);
                        const totalProj = validProjectionEntries.reduce((sum: number, p: any) => sum + (Number(p.totalAmount) || 0), 0);
                        const projSummary = {
                            lodged: validProjectionEntries.length > 0,
                            relogged: validProjectionEntries.length > 0 && validProjectionEntries.every(isReloggedProjectionRecord),
                            totalAmount: totalProj,
                        };

                        if (achievementEntries.length > 0) {
                            setHasExistingEntry(true);
                            fetchCache.current[cacheKey] = {
                                items: aggregatedItems,
                                _proj: projectionEntries[0] || null,
                                _projSummary: projSummary,
                                id: achievementEntries[0].id,
                                createdAt: achievementEntries[0].createdAt,
                            };
                            setItems(aggregatedItems);
                            setCurrentEntryId(achievementEntries[0].id);
                            setEntryCreatedAt(achievementEntries[0].createdAt || null);
                        } else {
                            fetchCache.current[cacheKey] = {
                                empty: true,
                                items: [],
                                _proj: projectionEntries[0] || null,
                                _projSummary: projSummary,
                            };
                            setHasExistingEntry(false);
                            setItems([]);
                            setCurrentEntryId(null);
                            setEntryCreatedAt(null);
                        }

                        if (projSummary.lodged) {
                            setIsProjectionLodged(true);
                            setIsProjectionRelogged(projSummary.relogged);
                            setLodgedProjectionAmount(projSummary.totalAmount);
                        } else {
                            setIsProjectionLodged(false);
                            setIsProjectionRelogged(false);
                            setLodgedProjectionAmount(0);
                        }
                    }
                } else {
                    fetchCache.current[cacheKey] = { empty: true, items: [] };
                    setItems([]);
                    setHasExistingEntry(false);
                    setCurrentEntryId(null);
                    setEntryCreatedAt(null);
                    setIsProjectionLodged(false);
                    setIsProjectionRelogged(false);
                    setLodgedProjectionAmount(0);
                    setProjectionInputs({ Loan: 0, Insurance: 0, Forex: 0, Consultancy: 0, Investments: 0 });
                }

                loadedContextKeyRef.current = cacheKey;
            } catch (err: any) {
                if (isCancelled || reqId !== fetchSeqRef.current) return;
                console.error("Failed to load context", err);
                if (err.message === 'TIMEOUT') {
                    setFetchError(true);
                }
            } finally {
                if (!isCancelled && reqId === fetchSeqRef.current) {
                    setIsLoadingExisting(false);
                }
            }
        };
        fetchContext();

        return () => {
            isCancelled = true;
        };
    }, [activeBranchId, activeContextKey, dateStr, startDateStr, endDateStr, dateSelectionType, entryMode, isMultiEntryView, monthStart, monthEnd, branches, refreshTrigger]);

    const processFile = async (file: File) => {
        setIsParsing(true);
        setUploadProgress(0);
        setError('');

        try {
            const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
                const reader = new FileReader();
                reader.onprogress = (e) => {
                    if (e.lengthComputable) {
                        setUploadProgress(Math.round((e.loaded / e.total) * 30));
                    }
                };
                reader.onload = () => resolve(reader.result as ArrayBuffer);
                reader.onerror = () => reject(reader.error);
                reader.readAsArrayBuffer(file);
            });

            setUploadProgress(40);
            await new Promise(resolve => setTimeout(resolve, 50));

            const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
            setUploadProgress(50);
            await new Promise(resolve => setTimeout(resolve, 50));

            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const _rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: "", raw: true });

            // Pre-process all dates and strings before filtering
            const rawJson = _rawJson.map((row: any) => {
                const newRow: any = {};
                for (const key in row) {
                    let val = row[key];
                    if (val instanceof Date) {
                        val.setHours(val.getHours() + 12);
                        val = val.toISOString().split('T')[0];
                    } else if (typeof val === 'string') {
                        const match = val.trim().match(/^(\d{1,2})[-\/.\s](\d{1,2})[-\/.\s](\d{4})$/);
                        if (match) {
                            const d = match[1].padStart(2, '0');
                            const m = match[2].padStart(2, '0');
                            const y = match[3];
                            val = y + '-' + m + '-' + d;
                        }
                    }
                    newRow[key] = val;
                }
                return newRow;
            });

            const json = rawJson.filter((row: any) => {
                return Object.values(row).some(val => {
                    if (val === undefined || val === null) return false;
                    const str = String(val).trim();
                    return str !== "" && str !== "-";
                });
            });

            if (json.length === 0) {
                setError("The uploaded file appears to be empty or contains no valid data rows.");
                setIsParsing(false);
                return;
            }

            // Extract headers
            const headers = Array.from(new Set(json.flatMap((row: any) => Object.keys(row || {}))));
            setRawHeaders(headers);
            setRawJsonData(json);
            setStagedFile(file);
            setIsMappingDialogOpen(true);
            setIsParsing(false);
        } catch (e: any) {
            console.error("AI Parse Error:", e);
            setError(`Failed to read file. Error: ${e.message}`);
            setIsParsing(false);
        }
    };

    const handleMappingConfirm = async (mapping: ColumnMapping) => {
        setIsMappingDialogOpen(false);
        setIsParsing(true);
        setUploadProgress(60);

        try {
            // Transform raw data using mapping
            const mappedJson = rawJsonData.map((row: any) => {
                const mappedRow: any = {};
                for (const [sysKey, excelHeader] of Object.entries(mapping)) {
                    if (excelHeader && row[excelHeader] !== undefined) {
                        let val = row[excelHeader];

                        // Handle Excel serial dates natively
                        if ((sysKey === 'date' || sysKey === 'customerDOB' || sysKey === 'disbursedDate' || sysKey === 'emiDate')) {
                            if (typeof val === 'number') {
                                const utc_days = Math.floor(val - 25569);
                                const date_info = new Date(utc_days * 86400 * 1000);
                                val = date_info.toISOString().split('T')[0];
                            } else if (typeof val === 'string') {
                                const str = val.trim();
                                // Check for DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
                                const match = str.match(/^(\d{1,2})[-\/.\s](\d{1,2})[-\/.\s](\d{4})$/);
                                if (match) {
                                    const d = match[1].padStart(2, '0');
                                    const m = match[2].padStart(2, '0');
                                    const y = match[3];
                                    val = `${y}-${m}-${d}`; // YYYY-MM-DD
                                }
                            }
                        }
                        mappedRow[sysKey] = val;
                    }
                }
                // Force projectionAmt to 0 if missing to prevent AI hallucination
                if (mappedRow['projectionAmt'] === undefined || mappedRow['projectionAmt'] === null || mappedRow['projectionAmt'] === '') {
                    mappedRow['projectionAmt'] = 0;
                }
                return mappedRow;
            });

            const prompt = `
            You are a strict data extraction AI. Extract financial entry data from the following JSON representing an uploaded Excel sheet.
            The user has ALREADY mapped the columns perfectly to your expected keys. Just clean the data, format the dates to YYYY-MM-DD, and map the enums correctly.
            Ignore junk rows like headers, footers, totals, or blank lines.
            
            Return ONLY a valid JSON array of objects without markdown formatting.
            Each object MUST represent a valid row and have these EXACT keys:
            - "date": string (Format strictly YYYY-MM-DD). Convert string dates (like dd-mm-yyyy) into valid YYYY-MM-DD format.
            - "staffName": string
            - "customerName": string
            - "category": Must be one of ["Loan", "Insurance", "Forex", "Consultancy", "Investments"].
            - "product": Must be one of: ${products.map((p: any) => p.name).join(', ')}
            - "relationshipManagerName": string
            - "fileLogin": string (e.g. WBO, EXPRESS LINK, ILENS) or empty
            - "trackingNumber": string or empty
            - "channel": Must be one of: ${channels.map((c: any) => c.name).join(', ')}. Or Bajaj Allianz, Aditya Birla, LIC, ICICI Lombard, Niva Bupa, Tata AIG, Manipal Cigna, Star Health, Care Health, SBI, Magma, Galaxy Health, SIROI, Bank of Baroda, Punjab & Sind Bank, BANK OF INDIA if Insurance.
            - "branchLocation": Map to Branch name exactly as: ${branches.map((b: any) => b.name).join(', ')}. Use the specific branch for the row.
            - "customerDOB": string
            - "phoneNumber": string
            - "emailId": string
            - "customerAddress": string
            - "firmName": string
            - "amount": number. (This is Login Amount) If missing, return 0.
            - "projectionAmt": number. If missing, return 0. Do NOT duplicate 'amount'.
            - "fileStatus": string. If Insurance: "Issued" or "Not Issued". If Loan/Other: "Login", "Underwriting", "Processing", "Sanctioned", "Disbursed", "Customer Reject", or "Rejected".
            - "sanctionedAmount": number
            - "disbursedAmount": number.
            - "disbursedDate": string
            - "emiDate": string
            - "repaymentBank": string
            - "managerName": string
            - "consultantName": string
            - "consultantEmail": string
            - "rejectionRemark": string
            
            Mapped Spreadsheet JSON:
            ${JSON.stringify(mappedJson).substring(0, 50000)} // Limiting to ~50k chars
          `;

            let parsed: any[] = [];
            try {
                setUploadProgress(70);
                const { data, error: funcError } = await supabase.functions.invoke('parse-excel', {
                    body: { prompt }
                });

                if (funcError) {
                    throw new Error(funcError.message || "Failed to invoke Edge Function");
                }
                if (data?.error) {
                    throw new Error(data.error);
                }

                setUploadProgress(90);

                const text = data?.text || "[]";
                const _clean = text.replace(new RegExp('```json', 'g'), '').replace(new RegExp('```', 'g'), '').trim();
                parsed = JSON.parse(_clean);
            } catch (aiErr) {
                console.warn("AI parsing failed/timed out, falling back to local mapped parsing:", aiErr);
                parsed = mappedJson;
            }

            setUploadProgress(100);

            if (Array.isArray(parsed) && parsed.length > 0) {
                parsed = parsed.map((p: any) => {
                    let prod = p.product || '';
                    if (prod) {
                        const plMatch = prod.match(/^PL\s*(.*)$/i);
                        if (plMatch) {
                            prod = plMatch[1] ? `Personal Loan (${plMatch[1].trim()})` : "Personal Loan";
                        } else {
                            const blMatch = prod.match(/^BL\s*(.*)$/i);
                            if (blMatch) {
                                prod = blMatch[1] ? `Business Loan (${blMatch[1].trim()})` : "Business Loan";
                            }
                        }
                    }
                    let fsVal = p.fileStatus || '';
                    if (fsVal && typeof fsVal === 'string') {
                        fsVal = fsVal.trim().toLowerCase();
                        fsVal = fsVal.charAt(0).toUpperCase() + fsVal.slice(1);
                        if (fsVal === 'Under writing' || fsVal === 'Under-writing' || fsVal === 'Under_writing') fsVal = 'Underwriting';
                    }
                    return { ...p, product: prod, fileStatus: fsVal, isManual: true, projectionAmt: Number(p.projectionAmt) || 0, amount: Number(p.amount) || 0, disbursedAmount: Number(p.disbursedAmount) || 0 };
                });
                setPendingParsed(parsed);
                setIsResolutionDialogOpen(true);
            } else {
                setError("Could not extract valid entries from the file.");
            }
        } catch (e: any) {
            console.error("Parse Error:", e);
            setError(`Failed to process file. Error: ${e.message}`);
        } finally {
            setIsParsing(false);
            setTimeout(() => setUploadProgress(0), 1000);
        }
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        await processFile(file);
        e.target.value = ''; // Reset file input
    };

    const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (canModify && !isFieldRestrictedBackfill && !isParsing) setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = async (e: React.DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);

        if (!canModify || isFieldRestrictedBackfill || isParsing) return;

        const file = e.dataTransfer.files?.[0];
        if (!file) return;

        await processFile(file);
    };

    const handleAddItem = () => {
        const lastItem = items.length > 0 ? items[items.length - 1] : null;
        setItems([...items, {
            date: defaultRowDate,
            staffName: lastItem?.staffName || '',
            customerName: '',
            category: (metricCategory && metricCategory !== 'All' ? (metricCategory === 'Consulting' ? 'Consultancy' : metricCategory as any) : (lastItem?.category || 'Loan')),
            product: '',
            channel: lastItem?.channel || '',
            amount: 0,
            status: '',
            isManual: true,
            projectionAmt: 0,
            fileLogin: '',
            trackingNumber: '',
            branchLocation: branchDetails?.name || '',
            customerDOB: '',
            phoneNumber: '',
            emailId: '',
            customerAddress: '',
            firmName: '',
            fileStatus: '',
            sanctionedAmount: 0,
            disbursedAmount: 0,
            disbursedDate: '',
            emiDate: '',
            repaymentBank: '',
            managerName: lastItem?.managerName || '',
            consultantName: '',
            consultantEmail: '',
            rejectionRemark: ''
        }]);
        if (pageSize !== -1) {
            const nextTotal = filteredItemsWithIndex.length + 1;
            setCurrentPage(Math.ceil(nextTotal / pageSize));
        }
    };

    const handleUpdateItem = (index: number, key: string, val: any) => {
        setItems(prevItems => {
            const arr = [...prevItems];
            const nextVal = key === 'customerName' ? formatCustomerName(String(val || '')) : val;
            const isRepaymentBankBackfillTarget =
                key === 'repaymentBank' &&
                isRepaymentBankUnlockWindowActive &&
                (isItemMissingRepaymentBank(arr[index]) ||
                    Boolean((arr[index] as any)._loadedMissingRepaymentBank) ||
                    Boolean((arr[index] as any)._isRepaymentBankBackfillEditing));
            const isEmiDateCorrectionTarget =
                key === 'emiDate' &&
                isEmiDateUnlockWindowActive &&
                (Boolean((arr[index] as any)._entryId) || hasExistingEntry) &&
                isItemEligibleForEmiDateCorrectionSinceOct2026(arr[index]);
            const isDisbursedDateCorrectionTarget =
                key === 'disbursedDate' &&
                isDisbursedDateUnlockWindowActive &&
                (Boolean((arr[index] as any)._entryId) || hasExistingEntry) &&
                isItemEligibleForDisbursedDateCorrectionSinceSep2026(arr[index]);

            // Keep frozen/saved/past-60-day rows locked on all other fields during date-only correction
            const rowCreatedAt = (arr[index] as any)._entryCreatedAt || entryCreatedAt;
            const rowIsPast60Days =
                Boolean((arr[index] as any)._entryId) &&
                Boolean(rowCreatedAt) &&
                Math.floor((nowTimestamp - new Date(rowCreatedAt).getTime()) / (1000 * 60 * 60 * 24)) > 60 &&
                !isExecutiveOverride;
            const isLockedRowDateOnlyEdit =
                (isEmiDateCorrectionTarget || isDisbursedDateCorrectionTarget) &&
                !Boolean((arr[index] as any)._isSessionEditing) &&
                (arr[index].fileStatus === 'Disbursed' ||
                    rowIsPast60Days ||
                    isEmiDateOnlyBackfill ||
                    isDisbursedDateOnlyBackfill ||
                    Boolean((arr[index] as any)._loadedMissingRepaymentBank));

            arr[index] = {
                ...arr[index],
                [key]: nextVal,
                ...(isLockedRowDateOnlyEdit ? {} : { _isSessionEditing: true }),
                ...(isRepaymentBankBackfillTarget ? { _isRepaymentBankBackfillEditing: true } : {}),
                ...(isEmiDateCorrectionTarget ? { _isEmiDateCorrectionEditing: true } : {}),
                ...(isDisbursedDateCorrectionTarget ? { _isDisbursedDateCorrectionEditing: true } : {}),
            } as any;

            // Auto-populate basic customer info when selected from Customer Data Portal dropdown
            if (key === 'customerName') {
                const scopedList = getScopedCustomers(arr[index].branchLocation);
                const matchedCustomer =
                    scopedList.find(c => formatCustomerName(String(c.customer_name || ''), true) === String(nextVal || '').trim()) ||
                    customerRecords.find(c => formatCustomerName(String(c.customer_name || ''), true) === String(nextVal || '').trim());
                if (matchedCustomer) {
                    const cleanPhone = String(matchedCustomer.phone_number || '').replace(/\D/g, '');
                    const cleanEmail = matchedCustomer.email_id && matchedCustomer.email_id !== 'N/A'
                        ? String(matchedCustomer.email_id).trim()
                        : '';
                    const cleanCity = matchedCustomer.city && matchedCustomer.city !== 'N/A'
                        ? String(matchedCustomer.city).trim()
                        : '';
                    const cleanCompany = matchedCustomer.company_name && matchedCustomer.company_name !== 'N/A'
                        ? String(matchedCustomer.company_name).trim()
                        : '';
                    if (cleanPhone) arr[index].phoneNumber = cleanPhone;
                    arr[index].emailId = cleanEmail;

                    // Compile detailed full address from address, landmark, city, district, state, and pincode
                    const addressTokens = [
                        matchedCustomer.address && matchedCustomer.address !== 'N/A' ? String(matchedCustomer.address).trim() : '',
                        matchedCustomer.current_address_landmark && matchedCustomer.current_address_landmark !== 'N/A' ? `Near ${String(matchedCustomer.current_address_landmark).trim()}` : '',
                        matchedCustomer.city && matchedCustomer.city !== 'N/A' && matchedCustomer.city !== matchedCustomer.address ? String(matchedCustomer.city).trim() : '',
                        matchedCustomer.district && matchedCustomer.district !== 'N/A' && matchedCustomer.district !== matchedCustomer.city ? String(matchedCustomer.district).trim() : '',
                        matchedCustomer.state && matchedCustomer.state !== 'N/A' ? String(matchedCustomer.state).trim() : '',
                        matchedCustomer.pincode && matchedCustomer.pincode !== 'N/A' ? `PIN: ${String(matchedCustomer.pincode).trim()}` : ''
                    ].filter(Boolean);

                    const detailedCustomerAddress = addressTokens.length > 0
                        ? addressTokens.join(', ')
                        : (matchedCustomer.address && matchedCustomer.address !== 'N/A' ? String(matchedCustomer.address).trim() : cleanCity);

                    if (detailedCustomerAddress) arr[index].customerAddress = detailedCustomerAddress;
                    if (cleanCompany) arr[index].firmName = cleanCompany;

                    // Auto-populate Category, Product, Amount from Customer Data Portal
                    const targetCat = matchedCustomer.category || mapCustomerTypeToCategory(matchedCustomer.customer_type);
                    if (targetCat) {
                        arr[index].category = targetCat;
                        if (targetCat !== 'Loan') {
                            arr[index].consultantName = '';
                            arr[index].consultantEmail = '';
                        }
                        if (targetCat === 'Insurance') {
                            arr[index].fileStatus = arr[index].fileStatus || '';
                        } else if (targetCat === 'Forex') {
                            arr[index].fileStatus = arr[index].fileStatus || 'Sold';
                            arr[index].fileLogin = arr[index].fileLogin || 'Online';
                        } else {
                            arr[index].fileStatus = arr[index].fileStatus || 'Login';
                        }
                    }
                    if (matchedCustomer.product) {
                        arr[index].product = matchedCustomer.product;
                    }
                    if (matchedCustomer.amount != null && matchedCustomer.amount !== '') {
                        arr[index].amount = Number(matchedCustomer.amount) || 0;
                    }
                }
            }

            // Auto-update product if category changes
            if (key === 'category') {
                arr[index].product = ''; // reset
                if (val !== 'Loan') {
                    arr[index].consultantName = '';
                    arr[index].consultantEmail = '';
                }
                if (val === 'Insurance') {
                    arr[index].fileStatus = '';
                } else if (val === 'Forex') {
                    arr[index].fileStatus = 'Sold';
                    arr[index].fileLogin = 'Online';
                    arr[index].channel = 'SIROI';
                    arr[index].disbursedAmount = Number(arr[index].amount) || 0;
                    arr[index].disbursedDate = arr[index].date || defaultRowDate;
                    arr[index].emiDate = '';
                    arr[index].sanctionedAmount = 0;
                    arr[index].repaymentBank = '';
                } else {
                    if (['Issued', 'POLICY ISSUED', 'Not Issued', 'Sold'].includes(arr[index].fileStatus || '')) {
                        arr[index].fileStatus = '';
                    }
                }
            }

            if (key === 'product') {
                if (arr[index].category === 'Loan' && (val === 'Housing Loan/LAP' || val === 'Mortgage' || val === 'Home Loan')) {
                    arr[index].fileLogin = 'lead force';
                    if (arr[index].channel !== 'Bank of Baroda' && arr[index].channel !== 'Punjab & Sind Bank' && arr[index].channel !== 'BANK OF INDIA') {
                        arr[index].channel = '';
                    }
                }
            }

            // Automatically update achievement for Insurance
            if (arr[index].category === 'Insurance') {
                if (key === 'fileStatus') {
                    if (val === 'Issued' || val === 'POLICY ISSUED') {
                        arr[index].disbursedAmount = arr[index].amount;
                    } else if (val === 'Not Issued') {
                        arr[index].disbursedAmount = 0;
                    }
                }
                if (key === 'amount' && (arr[index].fileStatus === 'Issued' || arr[index].fileStatus === 'POLICY ISSUED')) {
                    arr[index].disbursedAmount = Number(val) || 0;
                }
            }

            // Automatically sync achievement for Forex (Login Amount on Login Date = Sold Achievement)
            if (arr[index].category === 'Forex') {
                if (key === 'amount') {
                    arr[index].disbursedAmount = Number(val) || 0;
                }
                if (key === 'date') {
                    arr[index].disbursedDate = val;
                }
                if (key === 'fileStatus' && (val === 'Sold' || val === 'Disbursed')) {
                    arr[index].disbursedAmount = Number(arr[index].amount) || 0;
                    arr[index].disbursedDate = arr[index].date || defaultRowDate;
                }
            }

            return arr;
        });

        // Enforce EMI Date > Disbursement Date immediately when either date changes on a Loan row
        if (key === 'emiDate' || key === 'disbursedDate') {
            const target = items[index];
            const isLoanRow = target && (target.category === 'Loan' || (!target.category && target.product));
            if (isLoanRow) {
                const candidateEmi = key === 'emiDate' ? String(val || '') : String(target?.emiDate || '');
                const candidateDisb = key === 'disbursedDate' ? String(val || '') : String(target?.disbursedDate || '');
                if (isEmiDateInvalidVsDisbursed(candidateEmi, candidateDisb)) {
                    toast.error('EMI Date must be later than Disbursement Date', {
                        id: 'emi-after-disbursed-error',
                        description: `Please select an EMI Date strictly after ${normalizeIsoDateOnly(candidateDisb)}.`,
                    });
                }
            }
        }

        // Notify immediately if a Loan is marked Disbursed without a Repayment Bank
        if (key === 'fileStatus' && val === 'Disbursed') {
            const target = items[index];
            const isLoanRow = target && (target.category === 'Loan' || (!target.category && target.product));
            const rb = (target?.repaymentBank || '').trim();
            if (isLoanRow && (!rb || rb === '-')) {
                toast.info('Repayment Bank is mandatory', {
                    id: 'repayment-bank-reminder',
                    description: 'Please select a Repayment Bank before saving this loan as Disbursed.',
                });
            }
        }
    };

    const handleRemoveItem = async (index: number) => {
        const removedItem = items[index];
        const remaining = items.filter((_, i) => i !== index);
        setItems(remaining);
        // Immediately clear in-memory cache to prevent stale restoration
        fetchCache.current = {};

        const stripMeta = (it: any) => {
            const { _entryId, _entryDate, _entryMode, _entryCreatedAt, _isSessionEditing, _isRepaymentBankBackfillEditing, _isEmiDateCorrectionEditing, _isDisbursedDateCorrectionEditing, _loadedMissingRepaymentBank, ...rest } = it;
            return rest;
        };

        // If single-day mode and entry was already lodged in database, update or delete it directly
        if (!isMultiEntryView && hasExistingEntry && currentEntryId) {
            try {
                let preservedHiddenItems: any[] = [];
                if (!isSharju) {
                    const { data: dbRow } = await supabase
                        .from('entries')
                        .select('items')
                        .eq('id', currentEntryId)
                        .maybeSingle();
                    if (dbRow?.items && Array.isArray(dbRow.items)) {
                        preservedHiddenItems = dbRow.items.filter((it: any) =>
                            isEntryItemFromHiddenConsultant(it, hiddenConsultantLookup)
                        );
                    }
                }

                const combinedItems = [...remaining.map(stripMeta), ...preservedHiddenItems];
                if (combinedItems.length === 0) {
                    const { error: delErr } = await supabase
                        .from('entries')
                        .delete()
                        .eq('id', currentEntryId);
                    if (delErr) throw delErr;
                    setHasExistingEntry(false);
                    setCurrentEntryId(null);
                    setEntryCreatedAt(null);
                    setSuccess("Record removed from database.");
                } else {
                    const newTotal = combinedItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                    const { error: updErr } = await supabase
                        .from('entries')
                        .update({ items: combinedItems, totalAmount: newTotal })
                        .eq('id', currentEntryId);
                    if (updErr) throw updErr;
                    if (remaining.length === 0 && !isSharju) {
                        setHasExistingEntry(false);
                    }
                    setSuccess("Line item deleted and saved.");
                }
                setRefreshTrigger(p => p + 1);
            } catch (e: any) {
                console.error("Failed to sync item removal to DB:", e);
                setError("Failed to sync deletion to database: " + (e.message || ''));
            }
        } else if (isMultiEntryView && (removedItem as any)?._entryId) {
            // In range/month mode, immediately sync the specific entry that held this item
            const targetEntryId = (removedItem as any)._entryId;
            const remainingForThisEntry = remaining.filter(it => (it as any)._entryId === targetEntryId);
            try {
                let preservedHiddenItems: any[] = [];
                if (!isSharju) {
                    const { data: dbRow } = await supabase
                        .from('entries')
                        .select('items')
                        .eq('id', targetEntryId)
                        .maybeSingle();
                    if (dbRow?.items && Array.isArray(dbRow.items)) {
                        preservedHiddenItems = dbRow.items.filter((it: any) =>
                            isEntryItemFromHiddenConsultant(it, hiddenConsultantLookup)
                        );
                    }
                }

                const combinedItems = [...remainingForThisEntry.map(stripMeta), ...preservedHiddenItems];
                if (combinedItems.length === 0) {
                    await supabase.from('entries').delete().eq('id', targetEntryId);
                } else {
                    const total = combinedItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
                    await supabase.from('entries').update({ items: combinedItems, totalAmount: total }).eq('id', targetEntryId);
                }
                setSuccess("Line item deleted from date range.");
                setRefreshTrigger(p => p + 1);
            } catch (e: any) {
                console.error("Failed to sync range item removal:", e);
            }
        }
    };

    const scrollToRowAndField = useCallback((origIndex: number, field: string) => {
        setInvalidCell({ rowIndex: origIndex, field });

        // Ensure we navigate to the page where this item is located
        const filteredIdx = filteredItemsWithIndex.findIndex(f => f.originalIndex === origIndex);
        if (filteredIdx !== -1 && pageSize !== -1) {
            const targetPage = Math.floor(filteredIdx / pageSize) + 1;
            if (targetPage !== currentPage) {
                setCurrentPage(targetPage);
            }
        }

        setTimeout(() => {
            const el = document.getElementById(`cell-row-${origIndex}-${field}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
                if ('focus' in el) {
                    (el as HTMLElement).focus();
                }
            }
        }, 150);

        setTimeout(() => {
            setInvalidCell(prev => (prev?.rowIndex === origIndex && prev?.field === field ? null : prev));
        }, 6000);
    }, [filteredItemsWithIndex, pageSize, currentPage]);

    const handleSubmit = async () => {
        if (isSunday && !isBackdoor && !isBypassedForPendingBackfill) {
            setError("Tracking submission is restricted on Sundays. Enjoy your holiday!");
            return;
        }
        if (!activeBranchId) {
            setError("You do not have a branch assigned yet. Contact Administrator.");
            return;
        }

        const expectedContextKey = activeContextKey;
        if (isLoadingExisting || loadedContextKeyRef.current !== expectedContextKey) {
            setError("Data for the selected date is still loading. Please wait a moment and try again.");
            return;
        }

        if (items.length === 0) {
            if (hasExistingEntry && currentEntryId && !isMultiEntryView) {
                const confirmDel = window.confirm("All line items have been removed. Do you want to permanently delete this record?");
                if (confirmDel) {
                    setIsSaving(true);
                    try {
                        const { error: deleteError } = await supabase
                            .from('entries')
                            .delete()
                            .eq('id', currentEntryId);
                        if (deleteError) throw new Error(deleteError.message);

                        fetchCache.current = {};
                        setHasExistingEntry(false);
                        setItems([]);
                        setCurrentEntryId(null);
                        setEntryCreatedAt(null);
                        setSuccess("Record permanently deleted.");
                        setRefreshTrigger(p => p + 1);
                    } catch (err: any) {
                        setError(err.message || "Failed to delete record.");
                    } finally {
                        setIsSaving(false);
                    }
                    return;
                }
            }
            setError("Please add at least one line item.");
            return;
        }

        if (nowTimestamp >= REPAYMENT_BANK_UNLOCK_END_MS && items.some((it) => Boolean((it as any)._isRepaymentBankBackfillEditing))) {
            setError('The Repayment Bank backfill window is now closed. Repayment Bank on legacy entries is locked.');
            return;
        }

        if (nowTimestamp >= EMI_DATE_UNLOCK_END_MS && items.some((it) => Boolean((it as any)._isEmiDateCorrectionEditing))) {
            setError('The 48-hour EMI Date correction window closed on 18 Dec 2026 at 12:00 PM IST. Saved entries are now locked.');
            return;
        }

        if (nowTimestamp >= DISBURSED_DATE_UNLOCK_END_MS && items.some((it) => Boolean((it as any)._isDisbursedDateCorrectionEditing))) {
            setError('The 24-hour Loan Disbursement Date correction window closed on 19 Dec 2026 at 10:15 AM IST. Saved entries are now locked.');
            return;
        }

        const hasRepaymentBankBackfillEdits = items.some((it) => Boolean((it as any)._isRepaymentBankBackfillEditing));
        const hasEmiDateCorrectionEdits = items.some((it) => Boolean((it as any)._isEmiDateCorrectionEditing));
        const hasDisbursedDateCorrectionEdits = items.some((it) => Boolean((it as any)._isDisbursedDateCorrectionEditing));
        const hasAnyDateCorrectionEdits = hasEmiDateCorrectionEdits || hasDisbursedDateCorrectionEdits;
        const isPureRepaymentBankBackfillSave =
            isRepaymentBankOnlyBackfill ||
            (hasExistingEntry &&
                hasRepaymentBankBackfillEdits &&
                items.every(
                    (it) =>
                        !Boolean((it as any)._isSessionEditing) ||
                        Boolean((it as any)._isRepaymentBankBackfillEditing)
                ));
        const isPureDateCorrectionSave =
            !isPureRepaymentBankBackfillSave &&
            (isEmiDateOnlyBackfill ||
                isDisbursedDateOnlyBackfill ||
                (hasExistingEntry &&
                    hasAnyDateCorrectionEdits &&
                    items.every(
                        (it) =>
                            !Boolean((it as any)._isSessionEditing) ||
                            Boolean((it as any)._isEmiDateCorrectionEditing) ||
                            Boolean((it as any)._isDisbursedDateCorrectionEditing)
                    )));

        if (isPureRepaymentBankBackfillSave) {
            const editedRows = items
                .map((item, idx) => ({ item, idx }))
                .filter(({ item }) => Boolean((item as any)._isRepaymentBankBackfillEditing));

            if (editedRows.length === 0) {
                const firstMissingIdx = items.findIndex((item) => isItemMissingRepaymentBank(item));
                const msg =
                    firstMissingIdx !== -1
                        ? `Row ${firstMissingIdx + 1} (${items[firstMissingIdx].customerName || 'Customer'}) is missing Repayment Bank. Please select a Repayment Bank before saving.`
                        : 'Please update at least one Repayment Bank before saving.';
                setError(msg);
                if (firstMissingIdx !== -1) scrollToRowAndField(firstMissingIdx, 'repaymentBank');
                return;
            }

            for (const { item, idx } of editedRows) {
                if (!item.repaymentBank || !item.repaymentBank.trim() || item.repaymentBank.trim() === '-') {
                    const msg = `Row ${idx + 1} (${item.customerName || 'Customer'}) cannot be saved as Disbursed. Repayment Bank is mandatory for disbursed loans.`;
                    setError(msg);
                    toast.error('Repayment Bank is mandatory', {
                        id: 'repayment-bank-required',
                        description: msg,
                    });
                    scrollToRowAndField(idx, 'repaymentBank');
                    return;
                }
            }
        } else if (isPureDateCorrectionSave) {
            const editedRows = items
                .map((item, idx) => ({ item, idx }))
                .filter(
                    ({ item }) =>
                        Boolean((item as any)._isEmiDateCorrectionEditing) ||
                        Boolean((item as any)._isDisbursedDateCorrectionEditing)
                );

            if (editedRows.length === 0) {
                const msg = isDisbursedDateUnlockWindowActive
                    ? 'Please update at least one Loan Disbursement Date before saving.'
                    : 'Please update at least one EMI Date before saving.';
                setError(msg);
                return;
            }

            for (const { item, idx } of editedRows) {
                const editedDisbursed = Boolean((item as any)._isDisbursedDateCorrectionEditing);
                const editedEmi = Boolean((item as any)._isEmiDateCorrectionEditing);
                if (editedDisbursed && item.fileStatus === 'Disbursed' && (!item.disbursedDate || !item.disbursedDate.trim() || item.disbursedDate.trim() === '-')) {
                    const msg = `Row ${idx + 1} (${item.customerName || 'Customer'}): Disbursement Date is mandatory for disbursed loans.`;
                    setError(msg);
                    toast.error('Disbursement Date is mandatory', {
                        id: 'disbursed-date-required',
                        description: msg,
                    });
                    scrollToRowAndField(idx, 'disbursedDate');
                    return;
                }
                if (editedEmi && (item.fileStatus === 'Disbursed' || item.disbursedDate) && (!item.emiDate || !item.emiDate.trim() || item.emiDate.trim() === '-')) {
                    const msg = `Row ${idx + 1} (${item.customerName || 'Customer'}): EMI Date is mandatory for disbursed loans.`;
                    setError(msg);
                    toast.error('EMI Date is mandatory', {
                        id: 'emi-date-required',
                        description: msg,
                    });
                    scrollToRowAndField(idx, 'emiDate');
                    return;
                }
                if (isEmiDateInvalidVsDisbursed(item.emiDate, item.disbursedDate)) {
                    const msg = `Row ${idx + 1} (${item.customerName || 'Customer'}): EMI Date (${normalizeIsoDateOnly(item.emiDate)}) must be strictly later than Disbursement Date (${normalizeIsoDateOnly(item.disbursedDate)}).`;
                    setError(msg);
                    toast.error('Invalid Disbursement / EMI Date', {
                        id: 'emi-after-disbursed-error',
                        description: msg,
                    });
                    scrollToRowAndField(idx, editedDisbursed && !editedEmi ? 'disbursedDate' : 'emiDate');
                    return;
                }
            }
        } else {
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                // Never block saving an edited/new row because a separate untouched legacy row from DB lacks a newer mandatory field
                const isUntouchedExistingRow =
                    Boolean((item as any)._entryId) &&
                    !Boolean((item as any)._isSessionEditing) &&
                    !Boolean((item as any)._isRepaymentBankBackfillEditing) &&
                    !Boolean((item as any)._isEmiDateCorrectionEditing) &&
                    !Boolean((item as any)._isDisbursedDateCorrectionEditing);
                if (isUntouchedExistingRow) continue;

                if (!item.customerName || !item.customerName.trim()) {
                    setError(`Row ${i + 1} is missing Customer Name. Please fill it before logging.`);
                    scrollToRowAndField(i, 'customerName');
                    return;
                }
                if (!item.category) {
                    setError(`Row ${i + 1} is missing Category. Please select one before logging.`);
                    scrollToRowAndField(i, 'category');
                    return;
                }
                if (!item.product) {
                    setError(`Row ${i + 1} is missing Product. Please select one before logging.`);
                    scrollToRowAndField(i, 'product');
                    return;
                }
                if (!item.staffName || !item.staffName.trim()) {
                    setError(`Row ${i + 1} is missing Staff Name. Please fill it before logging.`);
                    scrollToRowAndField(i, 'staffName');
                    return;
                }
                const isLoan = item.category === 'Loan' || (!item.category && item.product);
                if (isLoan && (!item.channel || !item.channel.trim())) {
                    setError(`Row ${i + 1} is missing Bank Name / Channel. Please select one before logging.`);
                    scrollToRowAndField(i, 'channel');
                    return;
                }
                if ((item.amount || 0) < 0 || (item.disbursedAmount || 0) < 0) {
                    setError(`Row ${i + 1} requires valid amounts (>= 0).`);
                    scrollToRowAndField(i, 'amount');
                    return;
                }
                if (!item.fileStatus || !item.fileStatus.trim()) {
                    setError(`Row ${i + 1} is missing File Status. Please fill it before logging.`);
                    scrollToRowAndField(i, 'fileStatus');
                    return;
                }
                if (isLoan && isEmiDateInvalidVsDisbursed(item.emiDate, item.disbursedDate)) {
                    const msg = `Row ${i + 1} (${item.customerName || 'Customer'}): EMI Date (${normalizeIsoDateOnly(item.emiDate)}) must be strictly later than Disbursement Date (${normalizeIsoDateOnly(item.disbursedDate)}).`;
                    setError(msg);
                    toast.error('Invalid EMI Date', {
                        id: 'emi-after-disbursed-error',
                        description: msg,
                    });
                    scrollToRowAndField(i, 'emiDate');
                    return;
                }
                if ((item.fileStatus === 'Disbursed' || item.disbursedDate) && isLoan) {
                    if (!Boolean((item as any)._isRepaymentBankBackfillEditing) && (!item.emiDate || !item.emiDate.trim())) {
                        setError(`Row ${i + 1} (${item.customerName || 'Customer'}) is Disbursed. EMI Date is mandatory for disbursed loans.`);
                        scrollToRowAndField(i, 'emiDate');
                        return;
                    }
                    if (
                        !Boolean((item as any)._isEmiDateCorrectionEditing) &&
                        !Boolean((item as any)._isDisbursedDateCorrectionEditing) &&
                        (!item.repaymentBank || !item.repaymentBank.trim() || item.repaymentBank.trim() === '-')
                    ) {
                        const msg = `Row ${i + 1} (${item.customerName || 'Customer'}) cannot be saved as Disbursed. Repayment Bank is mandatory for disbursed loans.`;
                        setError(msg);
                        toast.error('Repayment Bank is mandatory', {
                            id: 'repayment-bank-required',
                            description: msg,
                        });
                        scrollToRowAndField(i, 'repaymentBank');
                        return;
                    }
                }
            }
        }

        setIsSaving(true);
        setError('');
        setSuccess('');

        try {
            if (!isMultiEntryView) {
                const totalAmount = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

                const payload = {
                    branchId: activeBranchId,
                    entryDate: dateStr,
                    mode: entryMode,
                    recordType: 'achievement',
                    items: items.map(it => {
                        const { _entryId, _entryDate, _entryMode, _entryCreatedAt, _isSessionEditing, _isRepaymentBankBackfillEditing, _isEmiDateCorrectionEditing, _isDisbursedDateCorrectionEditing, _loadedMissingRepaymentBank, ...rest } = it as any;
                        return rest;
                    }),
                    totalAmount,
                    authorId: user?.id,
                    authorEmail: user?.email,
                    location: user?.latestLocation || null,
                };

                // Check if an entry already exists for this branch+date+mode+recordType
                const { data: existing } = await supabase
                    .from('entries')
                    .select('id, items, recordType')
                    .eq('branchId', activeBranchId)
                    .eq('entryDate', dateStr)
                    .eq('mode', entryMode);

                const achievementRow = existing?.find(e => !e.recordType || e.recordType === 'achievement');
                let savedId: string | null = null;

                if (achievementRow) {
                    const preservedHiddenItems = isSharju
                        ? []
                        : ((achievementRow.items || []) as any[]).filter((it: any) =>
                            isEntryItemFromHiddenConsultant(it, hiddenConsultantLookup)
                        );
                    const finalItems = [...payload.items, ...preservedHiddenItems];
                    const finalTotal = finalItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);

                    // Update the existing achievement entry with verification
                    const { data: updateData, error: updateError } = await supabase
                        .from('entries')
                        .update({ items: finalItems, totalAmount: finalTotal, recordType: 'achievement', authorId: user?.id, authorEmail: user?.email, location: user?.latestLocation || null })
                        .eq('id', achievementRow.id)
                        .select('id');
                    if (updateError) throw new Error(updateError.message);
                    if (!updateData || updateData.length === 0) {
                        throw new Error("Unable to save: Database permissions prevented the update. Please check branch assignment.");
                    }
                    savedId = achievementRow.id;
                } else {
                    // Insert new entry and capture the returned ID
                    const { data: insertData, error: insertError } = await supabase
                        .from('entries')
                        .insert([{ ...payload, createdAt: new Date().toISOString() }])
                        .select('id');
                    if (insertError) throw new Error(insertError.message);
                    savedId = insertData?.[0]?.id || null;
                }

                setCurrentEntryId(savedId);
            } else {
                // Range / Month Mode: Update existing entries by their exact _entryId (preserving mode),
                // and upsert brand-new rows into their target daily entryDate.
                const windowStart = entryMode === 'monthly' ? monthStart : startDateStr;
                const windowEnd = entryMode === 'monthly' ? monthEnd : endDateStr;

                let existingQuery = supabase
                    .from('entries')
                    .select('id, entryDate, mode, items, recordType')
                    .eq('branchId', activeBranchId)
                    .gte('entryDate', windowStart)
                    .lte('entryDate', windowEnd);
                if (entryMode !== 'monthly') {
                    existingQuery = existingQuery.eq('mode', 'daily');
                }
                const { data: existingEntries } = await existingQuery;

                const achievementEntries = existingEntries?.filter(e => !e.recordType || e.recordType === 'achievement') || [];
                const byEntryId = new Map<string, any>(achievementEntries.map(e => [e.id, e]));

                // Group items by existing _entryId when available, otherwise by date (merged into daily entry for that date)
                const groupsByEntryId = new Map<string, EntryItem[]>();
                const newItemsByDate = new Map<string, EntryItem[]>();

                items.forEach(item => {
                    const existingId = (item as any)._entryId as string | undefined;
                    if (existingId && byEntryId.has(existingId)) {
                        const arr = groupsByEntryId.get(existingId) || [];
                        arr.push(item);
                        groupsByEntryId.set(existingId, arr);
                    } else {
                        const targetDateKey = (item as any)._entryDate || item.date || defaultRowDate;
                        const existingDailyForDate = achievementEntries.find(
                            e => e.entryDate === targetDateKey && (e.mode || 'daily') === 'daily'
                        );
                        if (existingDailyForDate) {
                            const arr = groupsByEntryId.get(existingDailyForDate.id) || [];
                            arr.push(item);
                            groupsByEntryId.set(existingDailyForDate.id, arr);
                        } else {
                            const arr = newItemsByDate.get(targetDateKey) || [];
                            arr.push(item);
                            newItemsByDate.set(targetDateKey, arr);
                        }
                    }
                });

                const stripItemMeta = (it: any) => {
                    const { _entryId, _entryDate, _entryMode, _entryCreatedAt, _isSessionEditing, _isRepaymentBankBackfillEditing, _isEmiDateCorrectionEditing, _isDisbursedDateCorrectionEditing, _loadedMissingRepaymentBank, ...rest } = it;
                    return rest;
                };

                for (const [entryId, groupItems] of groupsByEntryId.entries()) {
                    const existingRow = byEntryId.get(entryId);
                    if (!existingRow) continue;
                    // Dirty-only write: skip untouched dates in Month/Range mode to avoid unnecessary DB writes & preserve original metadata
                    const hasDirtyItemInGroup = groupItems.some(
                        (it: any) =>
                            Boolean(it._isSessionEditing) ||
                            Boolean(it._isRepaymentBankBackfillEditing) ||
                            Boolean(it._isEmiDateCorrectionEditing) ||
                            Boolean(it._isDisbursedDateCorrectionEditing) ||
                            !Boolean(it._entryId)
                    );
                    if (!hasDirtyItemInGroup) continue;

                    const cleanGroupItems = groupItems.map(stripItemMeta);
                    const preservedHidden = isSharju
                        ? []
                        : ((existingRow.items || []) as any[]).filter((it: any) =>
                            isEntryItemFromHiddenConsultant(it, hiddenConsultantLookup)
                        );
                    const finalRangeItems = [...cleanGroupItems, ...preservedHidden];
                    const groupTotal = finalRangeItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);

                    const { data: updData, error: updErr } = await supabase
                        .from('entries')
                        .update({
                            items: finalRangeItems,
                            totalAmount: groupTotal,
                            recordType: 'achievement',
                            authorId: user?.id,
                            authorEmail: user?.email,
                            location: user?.latestLocation || null
                        })
                        .eq('id', entryId)
                        .select('id');
                    if (updErr) throw updErr;
                    if (!updData || updData.length === 0) {
                        throw new Error(`Unable to update records for ${existingRow.entryDate}: Database permissions prevented update.`);
                    }
                }

                for (const [d, groupItems] of newItemsByDate.entries()) {
                    const cleanGroupItems = groupItems.map(stripItemMeta);
                    const groupTotal = cleanGroupItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
                    const { error: insErr } = await supabase
                        .from('entries')
                        .insert([{
                            branchId: activeBranchId,
                            entryDate: d,
                            mode: 'daily',
                            recordType: 'achievement',
                            items: cleanGroupItems,
                            totalAmount: groupTotal,
                            authorId: user?.id,
                            authorEmail: user?.email,
                            location: user?.latestLocation || null,
                            createdAt: new Date().toISOString()
                        }])
                        .select('id');
                    if (insErr) throw insErr;
                }

                // Multi-entry Mode intentionally ONLY upserts entries present in the groups above.
                // Never silently delete untouched dates in the window during Save; explicit deletions are
                // handled per-item in `handleRemoveItem` and per-selection in `handleDelete`.
            }

            fetchCache.current = {};
            setSuccess("Tracking submitted successfully.");
            setShowSuccessModal(true);
            setHasExistingEntry(true);
            setRefreshTrigger(p => p + 1);
        } catch (err: any) {
            console.error("Save error:", err);
            setError(err.message || "Failed to submit tracking data.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleOpenProjection = () => {
        // Projection time-window lock applies strictly to branch logins, not Sharju or Executive
        if (isBackdoor) {
            setIsProjectionModalOpen(true);
            return;
        }

        const now = new Date();
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const currentHour = now.getHours();
        const isToday = dateStr === todayIso;
        const isFutureDate = dateStr > todayIso;
        const isPastDate = dateStr < todayIso;
        const isBefore6AM = currentHour < 6;
        const isAfter11AM = currentHour >= 11;

        if (isFutureDate) {
            toast.info('Projection not allowed for future dates', {
                id: 'projection-guard',
                description: 'Projections can be made only on the day from 06:00 hrs to 11:00 hrs.',
            });
            return;
        }

        if (isToday && isBefore6AM) {
            toast.info('Projection window not open yet', {
                id: 'projection-guard',
                description: 'Projections can be made only on the day from 06:00 hrs to 11:00 hrs.',
            });
            return;
        }

        if (isProjectionLodged && (isAfter11AM || isPastDate)) {
            toast.info("Already marked today's projection", {
                id: 'projection-guard',
                description: isPastDate
                    ? `Projection for ${dateStr} (₹${lodgedProjectionAmount.toLocaleString('en-IN')}) is frozen and cannot be modified.`
                    : `Today's projection (₹${lodgedProjectionAmount.toLocaleString('en-IN')}) is frozen after 11:00 hrs.`,
            });
            return;
        }

        if (!isProjectionLodged && (isAfter11AM || isPastDate || (isToday && now.getDay() === 0))) {
            toast.error('Projection window missed', {
                id: 'projection-guard',
                description: isToday && now.getDay() === 0
                    ? 'Projections are closed on Sundays.'
                    : 'You missed the 11:00 AM window to mark the projection. Projections can be made only on the day from 06:00 hrs to 11:00 hrs.',
            });
            return;
        }

        setIsProjectionModalOpen(true);
    };

    const handleLodgeProjection = async () => {
        if (!activeBranchId) {
            setError("You do not have a branch assigned yet. Contact Administrator.");
            return;
        }

        if (!isBackdoor) {
            const now = new Date();
            const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const currentHour = now.getHours();
            if (dateStr > todayIso || (dateStr === todayIso && currentHour < 6)) {
                setIsProjectionModalOpen(false);
                toast.info('Projection window not open', {
                    id: 'projection-guard',
                    description: 'Projections can be made only on the day from 06:00 hrs to 11:00 hrs.',
                });
                return;
            }
            if (dateStr < todayIso || currentHour >= 11) {
                setIsProjectionModalOpen(false);
                if (isProjectionLodged) {
                    toast.info("Already marked today's projection", {
                        id: 'projection-guard',
                        description: "Today's projection is frozen after 11:00 hrs.",
                    });
                } else {
                    toast.error('Projection window missed', {
                        id: 'projection-guard',
                        description: 'You missed the 11:00 AM window to mark the projection.',
                    });
                }
                return;
            }
        }

        setIsLodgingProjection(true);
        setError('');
        setSuccess('');

        try {
            const totalProjectionAmtInput = Object.values(projectionInputs).reduce((sum, val) => sum + (val || 0), 0);
            if (totalProjectionAmtInput <= 0 && projectionReason !== 'Holiday') {
                toast.info('Enter a projection amount', {
                    id: 'projection-zero-guard',
                    description: 'Projection total must be greater than ₹0 unless Day Type is Holiday.',
                });
                setIsLodgingProjection(false);
                return;
            }

            const reloggedByAdmin = isAdminReloggedEmail(user?.email);

            const payload = {
                branchId: activeBranchId,
                entryDate: dateStr,
                mode: entryMode,
                recordType: 'projection',
                items: Object.entries(projectionInputs).map(([prod, amt]) => {
                    let cat = 'Loan';
                    if (prod.includes('Insurance') || prod.includes('Protector')) cat = 'Insurance';
                    else if (prod.includes('Mutual Fund') || prod.includes('SIP')) cat = 'Investments';
                    else if (prod.includes('Forex')) cat = 'Forex';
                    else if (prod.includes('filing') || prod.includes('Consult')) cat = 'Consultancy';

                    return {
                        isManual: true,
                        category: cat,
                        product: prod,
                        projectionAmt: amt || 0,
                        amount: amt || 0,
                        reason: projectionReason,
                        ...(reloggedByAdmin ? { isRelogged: true } : {}),
                    };
                }),
                totalAmount: totalProjectionAmtInput,
                authorId: user?.id,
                authorEmail: user?.email,
                location: user?.latestLocation || null,
            };

            const { data: existing } = await supabase
                .from('entries')
                .select('id')
                .eq('branchId', activeBranchId)
                .eq('entryDate', dateStr)
                .eq('recordType', 'projection')
                .limit(1);

            if (existing && existing.length > 0) {
                const { error: updateError } = await supabase
                    .from('entries')
                    .update({ ...payload })
                    .eq('id', existing[0].id);
                if (updateError) throw new Error(updateError.message);
            } else {
                const { error: insertError } = await supabase
                    .from('entries')
                    .insert([{ ...payload, createdAt: new Date().toISOString() }]);
                if (insertError) throw new Error(insertError.message);
            }

            fetchCache.current = {};
            setSuccess("Daily Projection lodged successfully.");
            toast.saved(
                reloggedByAdmin
                    ? 'Daily projection re-logged'
                    : isProjectionLodged
                        ? 'Daily projection updated'
                        : 'Daily projection lodged',
                {
                    description: `${resolvedBranchDisplay} · ₹${totalProjectionAmtInput.toLocaleString('en-IN')}`,
                },
            );
            setIsProjectionLodged(true);
            setIsProjectionRelogged(reloggedByAdmin);
            setLodgedProjectionAmount(totalProjectionAmtInput);
            setIsProjectionModalOpen(false);
            setRefreshTrigger(p => p + 1);

            try {
                // Notify the admins via Push Notifications
                const branchNameStr = activeBranchId === 'B-01' ? 'Imphal' :
                    activeBranchId === 'B-02' ? 'Churachandpur' :
                        activeBranchId === 'B-03' ? 'Senapati' :
                            activeBranchId === 'B-04' ? 'Ukhrul' : 'Branch';

                await supabase.functions.invoke('notify', {
                    body: {
                        action: 'projection_updated',
                        payload: {
                            branchName: branchNameStr,
                            totalAmount: totalProjectionAmtInput,
                            authorName: user?.displayName || user?.email?.split('@')[0] || 'An executive'
                        }
                    }
                });
            } catch (notifyErr) {
                console.warn("Could not send push notification:", notifyErr);
            }
        } catch (err: any) {
            console.error("Projection error:", err);
            setError(err.message || "Failed to lodge projection.");
        } finally {
            setIsLodgingProjection(false);
        }
    };

    const handleDelete = async () => {
        if (!currentEntryId && !isMultiEntryView) return;

        setIsDeleting(true);
        setError('');
        setSuccess('');

        try {
            const selectedCount = selectedDeleteIndices.size;
            const totalCount = items.length;

            if (selectedCount === 0) {
                setError("Please select at least one line item to delete.");
                setIsDeleting(false);
                return;
            }

            // Immediately clear in-memory cache to prevent stale re-render
            fetchCache.current = {};

            const stripMeta = (it: any) => {
                const { _entryId, _entryDate, _entryMode, _isSessionEditing, ...rest } = it;
                return rest;
            };

            if (isMultiEntryView) {
                // Group affected entries by their own `_entryId` so deleting in Range Mode never merges/overwrites another day
                const affectedEntryIds = new Set<string>();
                items.forEach((it, idx) => {
                    if (selectedDeleteIndices.has(idx) && (it as any)._entryId) {
                        affectedEntryIds.add((it as any)._entryId);
                    }
                });

                const remainingVisibleItems = items.filter((_, idx) => !selectedDeleteIndices.has(idx));

                for (const entryId of affectedEntryIds) {
                    const remainingForEntry = remainingVisibleItems.filter(it => (it as any)._entryId === entryId);
                    let preservedHiddenItems: any[] = [];
                    if (!isSharju) {
                        const { data: dbRow } = await supabase
                            .from('entries')
                            .select('items')
                            .eq('id', entryId)
                            .maybeSingle();
                        if (dbRow?.items && Array.isArray(dbRow.items)) {
                            preservedHiddenItems = dbRow.items.filter((it: any) =>
                                isEntryItemFromHiddenConsultant(it, hiddenConsultantLookup)
                            );
                        }
                    }

                    const combinedItems = [...remainingForEntry.map(stripMeta), ...preservedHiddenItems];
                    if (combinedItems.length === 0) {
                        const { error: deleteError } = await supabase
                            .from('entries')
                            .delete()
                            .eq('id', entryId);
                        if (deleteError) throw new Error(deleteError.message);
                    } else {
                        const newTotal = combinedItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                        const { error: updateError } = await supabase
                            .from('entries')
                            .update({ items: combinedItems, totalAmount: newTotal })
                            .eq('id', entryId);
                        if (updateError) throw new Error(updateError.message);
                    }
                }

                setItems(remainingVisibleItems);
                if (remainingVisibleItems.length === 0) {
                    setHasExistingEntry(false);
                    setCurrentEntryId(null);
                    setEntryCreatedAt(null);
                }
                setSuccess(`${selectedCount} line item${selectedCount > 1 ? 's' : ''} permanently deleted. ${remainingVisibleItems.length} remaining.`);
            } else {
                let preservedHiddenItems: any[] = [];
                if (!isSharju) {
                    const { data: dbRow } = await supabase
                        .from('entries')
                        .select('items')
                        .eq('id', currentEntryId!)
                        .maybeSingle();
                    if (dbRow?.items && Array.isArray(dbRow.items)) {
                        preservedHiddenItems = dbRow.items.filter((it: any) =>
                            isEntryItemFromHiddenConsultant(it, hiddenConsultantLookup)
                        );
                    }
                }

                if (selectedCount === totalCount && preservedHiddenItems.length === 0) {
                    // Delete entire entry
                    const { error: deleteError } = await supabase
                        .from('entries')
                        .delete()
                        .eq('id', currentEntryId!);

                    if (deleteError) throw new Error(deleteError.message);

                    setSuccess("Entire record permanently deleted.");
                    setHasExistingEntry(false);
                    setItems([]);
                    setCurrentEntryId(null);
                    setEntryCreatedAt(null);
                    setSmartPrompt('');
                } else {
                    // Delete selected line items only — update the entry with remaining + preserved hidden items
                    const remainingVisibleItems = items.filter((_, idx) => !selectedDeleteIndices.has(idx));
                    const combinedItems = [...remainingVisibleItems.map(stripMeta), ...preservedHiddenItems];
                    const newTotal = combinedItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

                    const { error: updateError } = await supabase
                        .from('entries')
                        .update({ items: combinedItems, totalAmount: newTotal })
                        .eq('id', currentEntryId!);

                    if (updateError) throw new Error(updateError.message);

                    setSuccess(`${selectedCount} line item${selectedCount > 1 ? 's' : ''} permanently deleted. ${remainingVisibleItems.length} remaining.`);
                    setItems(remainingVisibleItems);
                    if (remainingVisibleItems.length === 0 && !isSharju) {
                        setHasExistingEntry(false);
                    }
                }
            }

            setSelectedDeleteIndices(new Set());
            setShowDeleteModal(false);
            setRefreshTrigger(p => p + 1);
        } catch (err: any) {
            console.error("Delete error:", err);
            setError(err.message || "Failed to delete record.");
        } finally {
            setIsDeleting(false);
        }
    };

    const handleBulkSubmit = async () => {
        if (isSunday && !isBackdoor) {
            setError("Bulk upload is restricted on Sundays. Enjoy your holiday!");
            return;
        }

        if (!stagedFile || stagedItems.length === 0) return;
        if (!activeBranchId) {
            setError("You do not have a branch assigned yet. Contact Administrator.");
            return;
        }

        setIsBulkSubmitting(true);
        setError('');
        setSuccess('');

        try {
            const fileExt = stagedFile.name.split('.').pop();
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('bulk_uploads')
                .upload(fileName, stagedFile);

            if (uploadError) throw new Error(`File upload failed: ${uploadError.message}`);

            const fileUrl = uploadData.path;

            const { error: auditError } = await supabase
                .from('upload_audit_logs')
                .insert({
                    filename: stagedFile.name,
                    uploaded_by: lodgeName,
                    email_id: lodgeEmail,
                    file_url: fileUrl
                });

            if (auditError) throw new Error(`Audit log failed: ${auditError.message}`);

            for (let i = 0; i < stagedItems.length; i++) {
                const item = stagedItems[i];
                const isStagedLoan = item.category === 'Loan' || (!item.category && item.product);
                if ((item.fileStatus === 'Disbursed' || item.disbursedDate) && isStagedLoan) {
                    if (!item.emiDate || !item.emiDate.trim()) {
                        setError(`Staged Row ${i + 1} (${item.customerName || 'Customer'}) is Disbursed. EMI Date is mandatory for disbursed loans.`);
                        return;
                    }
                    if (isEmiDateInvalidVsDisbursed(item.emiDate, item.disbursedDate)) {
                        setError(`Staged Row ${i + 1} (${item.customerName || 'Customer'}): EMI Date must be strictly later than Disbursement Date.`);
                        return;
                    }
                    if (!item.repaymentBank || !item.repaymentBank.trim() || item.repaymentBank.trim() === '-') {
                        const msg = `Staged Row ${i + 1} (${item.customerName || 'Customer'}) cannot be saved as Disbursed. Repayment Bank is mandatory for disbursed loans.`;
                        setError(msg);
                        toast.error('Repayment Bank is mandatory', {
                            id: 'repayment-bank-required',
                            description: msg,
                        });
                        return;
                    }
                }
            }

            const itemsByDate = new Map<string, EntryItem[]>();
            stagedItems.forEach(item => {
                const d = item.date || dateStr;
                if (!itemsByDate.has(d)) itemsByDate.set(d, []);
                itemsByDate.get(d)!.push(item);
            });

            for (const [rowDate, rItems] of itemsByDate.entries()) {
                const { data: existing } = await supabase
                    .from('entries')
                    .select('id, items, recordType')
                    .eq('branchId', activeBranchId)
                    .eq('entryDate', rowDate)
                    .eq('mode', entryMode);

                const achievementRow = existing?.find(e => !e.recordType || e.recordType === 'achievement');
                let mergedItems = rItems;
                let existingId = undefined;

                if (achievementRow) {
                    existingId = achievementRow.id;
                    const existingItems = achievementRow.items || [];
                    const existingPhones = new Set(existingItems.map((i: any) => i.phoneNumber).filter(Boolean));
                    const duplicateFound = rItems.some((i: any) => i.phoneNumber && existingPhones.has(i.phoneNumber));

                    if (duplicateFound) {
                        if (!window.confirm(`Duplicate records found for ${rowDate}. Proceeding will overwrite existing data. Continue?`)) {
                            continue;
                        }
                    }

                    mergedItems = [...existingItems];
                    rItems.forEach((newItem: any) => {
                        let replaced = false;
                        for (let i = 0; i < mergedItems.length; i++) {
                            const existingItem = mergedItems[i];
                            if (newItem.phoneNumber && existingItem.phoneNumber === newItem.phoneNumber) {
                                mergedItems[i] = newItem;
                                replaced = true;
                                break;
                            }
                        }
                        if (!replaced) {
                            mergedItems.push(newItem);
                        }
                    });
                }

                const mergedTotal = mergedItems.reduce((sum: number, item: any) => sum + (Number(item.amount) || 0), 0);
                const payload = {
                    branchId: activeBranchId,
                    entryDate: rowDate,
                    mode: entryMode,
                    recordType: 'achievement',
                    items: mergedItems,
                    totalAmount: mergedTotal,
                    authorId: user?.id,
                    authorEmail: user?.email,
                    location: user?.latestLocation || null,
                };

                if (existingId) {
                    const { error: upsertError } = await supabase
                        .from('entries')
                        .upsert({ ...payload, id: existingId }, { onConflict: 'id' });
                    if (upsertError) throw new Error(upsertError.message);
                } else {
                    const { error: upsertError } = await supabase
                        .from('entries')
                        .upsert({ ...payload, createdAt: new Date().toISOString() });
                    if (upsertError) throw new Error(upsertError.message);
                }
            }

            fetchCache.current = {}; setRefreshTrigger(prev => prev + 1);
            setSuccess("Bulk upload successfully lodged to respective dates.");
            setIsStagingModalOpen(false);
            setStagedItems([]);
            setStagedFile(null);

        } catch (e: any) {
            console.error("Bulk submit error:", e);
            setError(e.message || "Failed to lodge bulk upload.");
        } finally {
            setIsBulkSubmitting(false);
        }
    };

    if (!isInitialized || !user) {
        return <div className="min-h-screen flex items-center justify-center text-slate-500"><Loader2 className="animate-spin mr-2" /> Initializing Identity...</div>;
    }

    const allowedProducts = (category: string) => products.filter((p: any) => p.category === category);

    const getFileStatusColor = (status: string) => {
        switch (status) {
            case 'Sold': return 'bg-accent-100 dark:bg-accent-500/20 text-accent-700 dark:text-accent-400 border-accent-200 dark:border-accent-500/30 font-semibold';
            case 'Login': return 'bg-slate-100 dark:bg-slate-500/20 text-slate-700 dark:text-slate-400 border-slate-200 dark:border-slate-500/30';
            case 'Processing': return 'bg-accent-100 dark:bg-accent-500/20 text-accent-700 dark:text-accent-400 border-accent-200 dark:border-accent-500/30';
            case 'Underwriting': return 'bg-accent-100 dark:bg-accent-500/20 text-accent-700 dark:text-accent-400 border-accent-200 dark:border-accent-500/30';
            case 'Sanctioned': return 'bg-amber-100 dark:bg-yellow-500/20 text-amber-700 dark:text-yellow-400 border-amber-200 dark:border-yellow-500/30';
            case 'Disbursed': return 'bg-emerald-100 dark:bg-green-500/20 text-emerald-700 dark:text-green-400 border-emerald-200 dark:border-green-500/30 font-semibold';
            case 'Customer Reject': return 'bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-500/30 font-semibold';
            case 'Rejected': return 'bg-rose-100 dark:bg-red-500/20 text-rose-700 dark:text-red-400 border-rose-200 dark:border-red-500/30';
            case 'Issued': return 'bg-emerald-100 dark:bg-green-500/20 text-emerald-700 dark:text-green-400 border-emerald-200 dark:border-green-500/30';
            case 'Not Issued': return 'bg-amber-100 dark:bg-yellow-500/20 text-amber-700 dark:text-yellow-400 border-amber-200 dark:border-yellow-500/30';
            default: return 'bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
        }
    };


    const isFieldMissing = (item: any, field: string) => {
        const isLoan = item.category === 'Loan' || (!item.category && item.product);
        if (item.category === 'Forex') {
            if (['emiDate', 'disbursedDate', 'disbursedAmount', 'sanctionedAmount', 'repaymentBank', 'channel'].includes(field)) return false;
        }
        if (field === 'emiDate' && isLoan && ((item.fileStatus === 'Disbursed' && (!item.emiDate || !item.emiDate.trim() || item.emiDate === '-')) || isEmiDateInvalidVsDisbursed(item.emiDate, item.disbursedDate))) return true;
        if (field === 'repaymentBank' && item.fileStatus === 'Disbursed' && isLoan && (!item.repaymentBank || !item.repaymentBank.trim() || item.repaymentBank === '-')) return true;
        if (field === 'disbursedDate' && item.fileStatus === 'Disbursed' && item.category !== 'Forex' && (!item.disbursedDate || !item.disbursedDate.trim())) return true;
        if (field === 'disbursedAmount' && item.fileStatus === 'Disbursed' && item.category !== 'Forex' && (item.disbursedAmount === undefined || item.disbursedAmount === null || Number(item.disbursedAmount) <= 0)) return true;
        if (field === 'staffName' && (!item.staffName || !item.staffName.trim())) return true;
        if (field === 'category' && !item.category) return true;
        if (field === 'product' && !item.product) return true;
        if (field === 'channel') {
            // Channel partner is ONLY required for Loan products
            if (!isLoan) return false;
            return (!item.channel || !item.channel.trim());
        }
        if (field === 'customerName' && (!item.customerName || !item.customerName.trim())) return true;
        if (field === 'amount' && (item.amount === undefined || item.amount === null)) return true;
        if (field === 'fileStatus' && (!item.fileStatus || !item.fileStatus.trim())) return true;
        return false;
    };

    // Calculate dynamic metrics based on the current items and selected metricCategory
    let metricLogin = 0;
    let metricDisbursed = 0;
    let insuranceIssued = 0;
    let insuranceNotIssued = 0;

    items.forEach((item: any) => {
        const cat = (item.category || 'Loan') as string;
        const matchesCategory = metricCategory === 'All'
            ? true
            : (metricCategory === 'Consulting' || metricCategory === 'Consultancy')
                ? (cat === 'Consultancy' || cat === 'Consulting')
                : cat === metricCategory;

        if (matchesCategory) {
            metricLogin += (Number(item.amount) || 0);
            if (cat === 'Forex') {
                metricDisbursed += (Number(item.amount) || Number(item.disbursedAmount) || 0);
            } else {
                metricDisbursed += (Number(item.disbursedAmount) || 0);
            }

            if (cat === 'Insurance') {
                if (item.fileStatus === 'Issued' || item.fileStatus === 'POLICY ISSUED') insuranceIssued += (Number(item.amount) || 0);
                if (item.fileStatus === 'Not Issued') insuranceNotIssued += (Number(item.amount) || 0);
            }
        }
    });

    const terminalTargetObj = branchTargets?.find(
        (t) => t.branchId === activeBranchId && t.monthYear === dateStr.substring(0, 7)
    );
    const terminalCatKey = metricCategory === 'Consulting' ? 'Consultancy' : metricCategory;
    const terminalTargetAmount =
        metricCategory !== 'All' && terminalTargetObj?.productTargets?.[terminalCatKey] !== undefined
            ? Number(terminalTargetObj.productTargets[terminalCatKey]) || 0
            : Number(terminalTargetObj?.targetAmount || branchDetails?.monthlyTarget || 0);

    const terminalSummary = {
        targetLabel: metricCategory !== 'All' ? metricCategory : dateStr.substring(0, 7),
        targetAmount: terminalTargetAmount,
        totalsLabel: entryMode === 'daily' ? 'Daily' : 'Monthly',
        isInsurance: metricCategory === 'Insurance',
        metricLogin,
        metricDisbursed,
        insuranceIssued,
        insuranceNotIssued,
    };

    const resolvedBranchDisplay = branchDetails
        ? branchDetails.name
        : user.role === 'admin' || user.role === 'statehead'
            ? 'Global Access'
            : 'Unknown Branch';

    const canSelectBranch = user.role === 'admin' || isBackdoor || isExecutive;
    const projectionDisplayAmount = isProjectionLodged
        ? lodgedProjectionAmount
        : (branchDetails?.dailyProjection || 0);
    const totalLoginAmount = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);

    const formatCompactInr = (val: number): string => {
        if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
        if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L`;
        return `₹${val.toLocaleString('en-IN')}`;
    };

    const formatCompactDateRange = (startIso: string, endIso: string): string => {
        const s = toCalendarDate(startIso);
        const e = toCalendarDate(endIso);
        if (!s || !e) return 'Select range';
        const sDate = new Date(s.year, s.month - 1, s.day);
        const eDate = new Date(e.year, e.month - 1, e.day);
        const sDay = String(s.day).padStart(2, '0');
        const eDay = String(e.day).padStart(2, '0');
        const sMon = sDate.toLocaleDateString('en-GB', { month: 'short' });
        const eMon = eDate.toLocaleDateString('en-GB', { month: 'short' });
        const sYr = String(s.year).slice(-2);
        const eYr = String(e.year).slice(-2);

        if (s.year === e.year && s.month === e.month) {
            return `${sDay} – ${eDay} ${eMon} ${eYr}`;
        }
        if (s.year === e.year) {
            return `${sDay} ${sMon} – ${eDay} ${eMon}`;
        }
        return `${sDay} ${sMon} ${sYr}–${eDay} ${eMon} ${eYr}`;
    };

    return (
        <div
            className="h-screen max-h-screen bg-background-full p-2.5 md:p-4 flex flex-col w-full overflow-hidden"
            style={adaptiveScale < 1 ? ({
                zoom: adaptiveScale,
                width: `${(100 / adaptiveScale)}vw`,
                height: `${(100 / adaptiveScale)}vh`,
            } as React.CSSProperties) : undefined}
        >
            <div className="mx-auto flex w-full flex-1 min-h-0 flex-col">
            <div className="mx-auto w-full max-w-[1200px] shrink-0">
            {/* Row 1 — BoardUI Data Entry Terminal & KPI Cards */}
            <EntryTopRow
                timeContext={kpiTimeContext}
                dateStr={entryMode === 'monthly' ? monthEnd : dateSelectionType === 'range' ? endDateStr : dateStr}
                branchId={activeBranchId}
                branchName={resolvedBranchDisplay}
                fallbackMonthlyTarget={Number(branchDetails?.monthlyTarget) || 0}
                mode={entryMode}
                showAuditLogsButton={!isMIS}
                showDashboardButton={isSharju || isExecutive}
                terminalSummary={terminalSummary}
                notificationSlot={
                    <ProjectionNotificationCenter
                        mode={
                            user?.email &&
                            ['sharjuthoudam@siroiforex.com', 'surchanddsingh@siroiforex.com'].includes(
                                user.email.toLowerCase().trim()
                            )
                                ? 'admin'
                                : 'branch'
                        }
                        buttonSize="small"
                        buttonVariant="primary"
                        userId={user?.id}
                        userEmail={user?.email}
                        userDisplayName={user?.displayName}
                        branchId={activeBranchId}
                        onProjectionApproved={() => {
                            fetchCache.current = {};
                            setRefreshTrigger((p) => p + 1);
                        }}
                    />
                }
                bulkUploadSlot={
                    !isMIS ? (
                        <label
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            className={cx(
                                'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 text-body-medium shadow-xs transition-[background-color,border-color,color] duration-150 ease-out outline-none focus-within:ring-2 focus-within:ring-border-focus-ring',
                                !canModify || isFieldRestrictedBackfill || isParsing
                                    ? 'cursor-not-allowed border-border-button-default bg-background-primary-disabled text-text-disabled shadow-none'
                                    : isDragging
                                        ? 'border-border-focus-ring bg-background-secondary-default text-text-primary'
                                        : 'border-border-button-default bg-background-primary-default text-text-primary hover:border-border-button-hover hover:bg-background-primary-hover active:border-border-button-active active:bg-background-primary-active'
                            )}
                        >
                            {isParsing ? (
                                <RiLoader4Line className="size-4 shrink-0 animate-spin text-foreground-icon-secondary" aria-hidden />
                            ) : (
                                <RiUploadCloud2Line className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                            )}
                            <span className="whitespace-nowrap">
                                {isParsing ? `Processing ${uploadProgress}%` : isDragging ? 'Drop File' : 'Bulk Upload'}
                            </span>
                            <input
                                type="file"
                                accept=".xlsx, .xls, .csv"
                                className="hidden"
                                disabled={!canModify || isFieldRestrictedBackfill || isParsing}
                                onChange={handleFileUpload}
                            />
                        </label>
                    ) : undefined
                }
                onOpenHelpChat={() => setIsHelpChatOpen(true)}
                onOpenAuditLogs={() => {
                    setIsAuditModalOpen(true);
                    fetchExecutiveAuditLogs();
                }}
                onNavigateDashboard={() => navigate('/dashboard')}
            />

            {/* Row 2 — 4 BoardUI KPI-Style Control Cards (Same 160px height as Row 1) */}
            <div className="z-20 mb-3 grid w-full shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_2.55fr]">
                {/* Card 1: Branch (Equal width to Total Target & pixel-locked 3-row alignment) */}
                <section className="grid min-h-[160px] min-w-0 grid-rows-[28px_1fr_34px] rounded-2xl bg-background-secondary-default p-2">
                    <div className="flex items-center justify-between gap-2 px-2">
                        <span className="truncate text-body-medium text-status-yellow-text">Branch</span>
                        <RiBuilding2Line className="size-4 shrink-0 text-status-yellow-text" aria-hidden />
                    </div>

                    <div className="flex items-center px-2">
                        {canSelectBranch ? (
                            <BuiSelect
                                aria-label="Branch Context"
                                size="md"
                                selectedKey={adminSelectedBranch || ''}
                                onSelectionChange={(k) => {
                                    const val = String(k);
                                    if (val === adminSelectedBranch) return;
                                    if (isDirty && !window.confirm("You have unsaved rows. Switching branch will discard them. Continue?")) return;
                                    setAdminSelectedBranch(val);
                                }}
                                className="w-full"
                                triggerClassName="h-9 w-full bg-background-primary-default"
                            >
                                {branches
                                    .filter((b) => b.name !== 'HO' && b.name !== 'Test Branch')
                                    .map((b) => (
                                        <BuiSelectItem key={b.id} id={b.id} textValue={b.name}>
                                            <span className="truncate">{b.name}</span>
                                        </BuiSelectItem>
                                    ))}
                            </BuiSelect>
                        ) : (
                            <div className="flex h-9 items-center">
                                <p className="truncate text-title-3-semibold text-text-primary">
                                    {resolvedBranchDisplay}
                                </p>
                            </div>
                        )}
                    </div>

                    <div aria-hidden />
                </section>

                {/* Card 2: Product (Equal width, height, and pixel-locked 3-row alignment) */}
                <section className="grid min-h-[160px] min-w-0 grid-rows-[28px_1fr_34px] rounded-2xl bg-background-secondary-default p-2">
                    <div className="flex items-center justify-between gap-2 px-2">
                        <span className="truncate text-body-medium text-status-yellow-text">Product</span>
                        <RiBox3Line className="size-4 shrink-0 text-status-yellow-text" aria-hidden />
                    </div>

                    <div className="flex items-center px-2">
                        <BuiSelect
                            aria-label="Product Type"
                            size="md"
                            selectedKey={metricCategory}
                            onSelectionChange={(k) => setMetricCategory(String(k))}
                            className="w-full"
                            triggerClassName="h-9 w-full bg-background-primary-default"
                        >
                            <BuiSelectItem id="All" textValue="All Products">
                                All Products
                            </BuiSelectItem>
                            <BuiSelectItem id="Loan" textValue="Loan">
                                Loan
                            </BuiSelectItem>
                            <BuiSelectItem id="Insurance" textValue="Insurance">
                                Insurance
                            </BuiSelectItem>
                            <BuiSelectItem id="Forex" textValue="Forex">
                                Forex
                            </BuiSelectItem>
                            <BuiSelectItem id="Consultancy" textValue="Consulting">
                                Consulting
                            </BuiSelectItem>
                            <BuiSelectItem id="Investments" textValue="Investments">
                                Investments
                            </BuiSelectItem>
                        </BuiSelect>
                    </div>

                    <div aria-hidden />
                </section>

                {/* Card 3: Time Filter (Equal width, height & pixel-locked 3-row alignment with Branch & Product) */}
                <section className="grid min-h-[160px] min-w-0 grid-rows-[28px_1fr_34px] rounded-2xl bg-background-secondary-default p-2">
                    <div className="flex items-center justify-between gap-1.5 px-2">
                        <span className="truncate text-body-medium text-status-yellow-text">Time Filter</span>
                        <SegmentedControl
                            aria-label="KPI Period"
                            selectedKeys={new Set([kpiTimeContext])}
                            onSelectionChange={(keys) => {
                                const next = Array.from(keys)[0] as 'MTD' | 'YTD' | undefined;
                                if (next) setKpiTimeContext(next);
                            }}
                            className="p-0.5"
                        >
                            <SegmentedControlItem id="MTD" className="px-1.5 py-0.5 text-caption-2-medium">
                                MTD
                            </SegmentedControlItem>
                            <SegmentedControlItem id="YTD" className="px-1.5 py-0.5 text-caption-2-medium">
                                YTD
                            </SegmentedControlItem>
                        </SegmentedControl>
                    </div>

                    <div className="flex items-center px-2">
                        {entryMode === 'monthly' ? (
                            <MonthPicker
                                value={dateStr.substring(0, 7)}
                                onChange={(val) => {
                                    if (isDirty && !window.confirm("You have unsaved rows. Changing date will discard them. Continue?")) return;
                                    setDateStr(val + '-01');
                                }}
                                buttonClassName="h-9 w-full justify-between rounded-2lg border-border-button-default bg-background-primary-default px-2.5 text-body-2-medium text-text-primary shadow-xs"
                            />
                        ) : dateSelectionType === 'single' ? (
                            <BuiDatePicker
                                aria-label="Entry Date"
                                value={toCalendarDate(dateStr)}
                                onChange={(val) => {
                                    const iso = fromCalendarDate(val);
                                    if (!iso || iso === dateStr) return;
                                    if (isDirty && !window.confirm("You have unsaved rows. Changing date will discard them. Continue?")) return;
                                    setDateStr(iso);
                                }}
                                strictCalendarOnly
                                placeholder="Select date"
                                className="h-9 w-full justify-between gap-1 bg-background-primary-default px-2.5"
                            />
                        ) : (
                            <BuiDateRangePicker
                                aria-label="Entry Date Range"
                                value={
                                    toCalendarDate(startDateStr) && toCalendarDate(endDateStr)
                                        ? {
                                            start: toCalendarDate(startDateStr)!,
                                            end: toCalendarDate(endDateStr)!,
                                        }
                                        : null
                                }
                                onChange={(range) => {
                                    if (!range) return;
                                    const nextStart = fromCalendarDate(range.start);
                                    const nextEnd = fromCalendarDate(range.end);
                                    if (nextStart === startDateStr && nextEnd === endDateStr) return;
                                    if (isDirty && !window.confirm("You have unsaved rows. Changing date range will discard them. Continue?")) return;
                                    setStartDateStr(nextStart);
                                    setEndDateStr(nextEnd);
                                }}
                                triggerContent={
                                    <span
                                        className="min-w-0 flex-1 truncate text-start text-caption-1-medium tabular-nums text-text-primary"
                                        title={`${startDateStr} to ${endDateStr}`}
                                    >
                                        {formatCompactDateRange(startDateStr, endDateStr)}
                                    </span>
                                }
                                className="h-9 w-full min-w-0 overflow-hidden gap-1.5 bg-background-primary-default px-2.5"
                            />
                        )}
                    </div>

                    <div className="flex h-[34px] w-full items-center justify-between gap-1 rounded-2lg bg-background-inner-default px-1.5 py-1 shadow-card">
                        {(isMIS || isBackdoor || isExecutive) ? (
                            <SegmentedControl
                                aria-label="Data Mode"
                                selectedKeys={new Set([entryMode])}
                                onSelectionChange={(keys) => {
                                    const next = Array.from(keys)[0] as 'monthly' | 'daily' | undefined;
                                    if (!next || next === entryMode) return;
                                    if (isDirty && !window.confirm("You have unsaved rows. Switching mode will discard them. Continue?")) return;
                                    setEntryMode(next);
                                    const today = new Date().toISOString().split('T')[0];
                                    if (next === 'monthly') {
                                        const anchorDate = dateSelectionType === 'range' ? endDateStr : dateStr;
                                        const anchorYm = anchorDate >= '2026-01-01' ? anchorDate.substring(0, 7) : today.substring(0, 7);
                                        setDateStr(anchorYm + '-01');
                                    } else {
                                        setDateStr(today >= '2026-01-01' ? today : '2026-01-01');
                                    }
                                }}
                                className="p-0.5"
                            >
                                <SegmentedControlItem id="monthly" className="px-1.5 py-0.5 text-caption-2-medium">
                                    Month
                                </SegmentedControlItem>
                                <SegmentedControlItem id="daily" className="px-1.5 py-0.5 text-caption-2-medium">
                                    Daily
                                </SegmentedControlItem>
                            </SegmentedControl>
                        ) : (
                            <span className="px-1 text-caption-1-semibold text-text-primary">
                                {entryMode === 'daily' ? 'Daily' : 'Monthly'}
                            </span>
                        )}

                        {entryMode === 'daily' && (
                            <SegmentedControl
                                aria-label="Date Selection Mode"
                                selectedKeys={new Set([dateSelectionType])}
                                onSelectionChange={(keys) => {
                                    const next = Array.from(keys)[0] as 'single' | 'range' | undefined;
                                    if (!next || next === dateSelectionType) return;
                                    if (isDirty && !window.confirm("You have unsaved rows. Switching date mode will discard them. Continue?")) return;
                                    setDateSelectionType(next);
                                }}
                                className="p-0.5"
                            >
                                <SegmentedControlItem id="single" className="px-1.5 py-0.5 text-caption-2-medium">
                                    1D
                                </SegmentedControlItem>
                                <SegmentedControlItem id="range" className="px-1.5 py-0.5 text-caption-2-medium">
                                    Range
                                </SegmentedControlItem>
                            </SegmentedControl>
                        )}
                    </div>
                </section>

                {/* Card 4: 40% Left (Projection, Total Login, Status) / 60% Right (Record Actions) */}
                <section className="grid min-h-[160px] min-w-0 grid-cols-1 gap-3 rounded-2xl bg-background-secondary-default p-2 sm:col-span-2 sm:grid-cols-[2fr_3fr] lg:col-span-1">
                    {/* Left 40%: Projection (+ circle button), Stacked Figures & Bottom-Right Status Text */}
                    <div className="flex min-w-0 flex-col justify-between gap-2 px-2 py-1 sm:border-e sm:border-border-button-hover sm:pe-3.5">
                        {/* Block 1: Projection title & compact figure (roomy spacing) + circular + button */}
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <span className="truncate text-body-medium text-status-yellow-text">
                                    Projection
                                </span>
                                <p
                                    className="whitespace-nowrap text-title-3-semibold tabular-nums text-text-primary"
                                    title={`₹${projectionDisplayAmount.toLocaleString('en-IN')}`}
                                >
                                    {formatCompactInr(projectionDisplayAmount)}
                                </p>
                            </div>

                            <BuiButton
                                iconOnly
                                variant="primary"
                                size="small"
                                leadingIcon={RiAddLine}
                                aria-label="Mark Projection"
                                title="Mark Projection"
                                onClick={handleOpenProjection}
                                className="size-8 shrink-0 rounded-full bg-gradient-to-br from-accent-500 to-accent-700 text-text-white shadow-xs ring-1 ring-white/10"
                            />
                        </div>

                        <div aria-hidden className="h-px w-full bg-border-button-hover" />

                        {/* Block 2: Total Login title pushed cleanly up with roomy spacing above figure */}
                        <div className="flex flex-col gap-1.5 pb-0.5">
                            <span className="truncate text-body-medium text-status-yellow-text">
                                Total Login ({items.length})
                            </span>
                            <div className="flex items-baseline justify-between gap-2">
                                <p
                                    className="whitespace-nowrap text-title-3-semibold tabular-nums text-text-primary"
                                    title={`₹${totalLoginAmount.toLocaleString('en-IN')}`}
                                >
                                    {formatCompactInr(totalLoginAmount)}
                                </p>

                                {isProjectionLodged ? (
                                    isProjectionRelogged ? (
                                        <span className="shrink-0 text-caption-1-semibold text-status-rose-text">
                                            Re-logged
                                        </span>
                                    ) : (
                                        <span className="shrink-0 text-caption-1-semibold text-status-lime-text">
                                            Logged
                                        </span>
                                    )
                                ) : (() => {
                                    const now = new Date();
                                    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                                    const isMissed = dateStr < todayIso || (dateStr === todayIso && (isTimeLocked || isSunday));
                                    return isMissed ? (
                                        <span className="shrink-0 text-caption-1-semibold text-status-rose-text">
                                            Missed
                                        </span>
                                    ) : (
                                        <span className="shrink-0 text-caption-1-medium text-text-tertiary">
                                            Pending
                                        </span>
                                    );
                                })()}
                            </div>
                        </div>
                    </div>

                    {/* Right 60%: Record Actions Header & Aligned 2x2 Action Buttons */}
                    <div className="flex min-w-0 flex-col justify-between gap-2 px-1 py-1">
                        {/* Top strip: Record Actions title + optional Transfer to Daily + meaningful icon */}
                        <div className="flex h-7 items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                                <span className="truncate text-body-medium text-status-yellow-text">
                                    Record Actions
                                </span>
                                {hasExistingEntry && entryMode === 'monthly' && items.some((it: any) => it._entryMode === 'monthly') && (user?.role === 'admin' || isBackdoor) && (
                                    <BuiButton
                                        variant="amber"
                                        size="xs"
                                        onClick={() => setIsTransferModalOpen(true)}
                                        className="h-6 rounded-lg px-2"
                                    >
                                        Transfer to Daily
                                    </BuiButton>
                                )}
                            </div>

                            <RiFileEditLine className="size-4 shrink-0 text-status-yellow-text" aria-hidden />
                        </div>

                        {/* Middle row: + Add Row & Save Record */}
                        <div className="grid w-full grid-cols-2 gap-2">
                            {canModify ? (
                                <>
                                    <BuiButton
                                        variant="secondary"
                                        size="xs"
                                        leadingIcon={RiAddLine}
                                        disabled={isFieldRestrictedBackfill}
                                        onClick={() => {
                                            if (items.length === 0) {
                                                setShowContextModal(true);
                                            } else {
                                                handleAddItem();
                                            }
                                        }}
                                        className="h-7 w-full justify-center rounded-lg"
                                    >
                                        Add Row
                                    </BuiButton>

                                    <BuiButton
                                        variant="primary"
                                        size="xs"
                                        leadingIcon={isSaving ? RiLoader4Line : RiSave3Line}
                                        disabled={isSaving || items.length === 0}
                                        onClick={handleSubmit}
                                        className="h-7 w-full justify-center rounded-lg"
                                    >
                                        {hasExistingEntry ? 'Save Record' : 'Lodge Record'}
                                    </BuiButton>
                                </>
                            ) : (
                                <span aria-hidden className="col-span-2 h-7" />
                            )}
                        </div>

                        {/* Bottom row: Delete Row & Log Out (exact same width as row above) */}
                        <div className="grid w-full grid-cols-2 gap-2">
                            {hasExistingEntry && !isFieldRestrictedBackfill && (allowDeletion || isExecutive) ? (
                                <BuiButton
                                    variant="danger"
                                    size="xs"
                                    leadingIcon={RiDeleteBinLine}
                                    disabled={isDeleting}
                                    onClick={() => {
                                        setSelectedDeleteIndices(new Set(items.map((_, i) => i)));
                                        setShowDeleteModal(true);
                                    }}
                                    className="h-7 w-full justify-center rounded-lg"
                                >
                                    Delete Row
                                </BuiButton>
                            ) : (
                                <span aria-hidden />
                            )}

                            <BuiButton
                                variant="secondary"
                                size="xs"
                                leadingIcon={RiLogoutBoxRLine}
                                onClick={() => {
                                    logout();
                                    navigate('/');
                                }}
                                className="h-7 w-full justify-center rounded-lg"
                            >
                                Log Out
                            </BuiButton>
                        </div>
                    </div>
                </section>
            </div>
            </div>

            {/* Full-screen backdrop */}
            {isTableFullscreen && (
                <div
                    className="fixed inset-0 z-40 bg-background-full/85 backdrop-blur-xs"
                    aria-hidden
                    onClick={() => setIsTableFullscreen(false)}
                />
            )}

            {/* BoardUI Data Table Section */}
            <section
                className={cx(
                    'flex flex-col overflow-hidden rounded-2xl border border-border-table bg-background-primary-default transition-[max-width] duration-200 ease-out',
                    isTableFullscreen
                        ? 'fixed inset-3 md:inset-4 z-50 shadow-2xl'
                        : cx(
                              'mx-auto w-full flex-1 min-h-0',
                              isTableWide ? 'max-w-full' : 'max-w-[1200px]',
                          ),
                )}
            >
                {/* Conditional Validation Error Alert (with Click-to-Jump) */}
                {error && (
                    <div className="shrink-0 flex flex-wrap items-center gap-2 border-b border-separator-border bg-background-secondary-default px-4 py-2">
                        <button
                            type="button"
                            onClick={() => {
                                const match = error.match(/Row (\d+)/);
                                if (match) {
                                    const rowNum = parseInt(match[1], 10);
                                    if (rowNum >= 1 && rowNum <= items.length) {
                                        const rowIdx = rowNum - 1;
                                        let f = 'channel';
                                        if (error.includes('Customer Name')) f = 'customerName';
                                        else if (error.includes('Category')) f = 'category';
                                        else if (error.includes('Product')) f = 'product';
                                        else if (error.includes('Staff Name')) f = 'staffName';
                                        else if (error.includes('Bank Name') || error.includes('Channel')) f = 'channel';
                                        else if (error.includes('File Status')) f = 'fileStatus';
                                        else if (error.includes('EMI Date')) f = 'emiDate';
                                        else if (error.includes('Repayment Bank')) f = 'repaymentBank';
                                        scrollToRowAndField(rowIdx, f);
                                    }
                                }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-2lg border border-border-error-default bg-background-tertiary-error px-3 py-1 text-caption-1-medium text-text-error-primary transition-colors cursor-pointer"
                            title="Click to jump directly to this row and field"
                        >
                            <AlertCircle className="size-3.5 shrink-0" />
                            <span className="max-w-xs md:max-w-lg truncate">{error}</span>
                            {error.includes('Row ') && (
                                <span className="shrink-0 text-caption-2-semibold underline ms-1">
                                    Jump ↗
                                </span>
                            )}
                        </button>
                    </div>
                )}

                {/* BoardUI Table Toolbar (Total Results + Status Filter + Pill Search) */}
                <div className="flex w-full shrink-0 flex-col items-start justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex flex-col justify-center gap-0.5">
                            <p className="text-caption-1-regular whitespace-nowrap text-text-tertiary">
                                Total Results
                            </p>
                            <p className="text-body-medium whitespace-nowrap text-text-primary tabular-nums">
                                {filteredItemsWithIndex.length.toLocaleString('en-IN')}{' '}
                                {filteredItemsWithIndex.length === 1 ? 'record' : 'records'}
                                {filteredItemsWithIndex.length !== items.length && (
                                    <span className="text-text-tertiary"> of {items.length}</span>
                                )}
                            </p>
                        </div>

                        {hasExistingEntry && hasPendingDisbursedDateCorrection && (
                            <Chip
                                variant="caption"
                                color="yellow"
                                title="Loan Disbursement Dates from September 2026 onward are open for correction for 24 hours (Dec 18, 2026 10:15 AM IST -> Dec 19, 2026 10:15 AM IST). All other fields on saved loans remain locked."
                                className="gap-1 py-1"
                            >
                                <RiTimeLine className="size-3.5 shrink-0" aria-hidden />
                                <span>Disb. Date Correction ({disbursedDateUnlockCountdown})</span>
                            </Chip>
                        )}

                        {hasExistingEntry && hasPendingEmiDateCorrection && (
                            <Chip
                                variant="caption"
                                color="yellow"
                                title="All Loan EMI Dates from October 2026 onward are open for correction for 48 hours starting Dec 16, 2026 12:00 PM IST. EMI Date must be later than Disbursement Date."
                                className="gap-1 py-1"
                            >
                                <RiTimeLine className="size-3.5 shrink-0" aria-hidden />
                                <span>EMI Date Correction ({emiDateUnlockCountdown})</span>
                            </Chip>
                        )}

                        {hasExistingEntry && hasPendingRepaymentBank && (
                            <Chip
                                variant="caption"
                                color="yellow"
                                title="Legacy disbursed loan entries are open strictly for Repayment Bank updates for 72 hours starting Dec 14, 2026 12:00 PM IST."
                                className="gap-1 py-1"
                            >
                                <RiBankLine className="size-3.5 shrink-0" aria-hidden />
                                <span>Repayment Bank Backfill ({repaymentBankUnlockCountdown})</span>
                            </Chip>
                        )}

                        {hasExistingEntry && hasPendingConsultant && (
                            <Chip
                                variant="caption"
                                color="yellow"
                                title="Entries since Aug 1, 2026 without Consultant details are unlocked for 120 hours starting Nov 5, 2026 06:00 AM"
                                className="gap-1 py-1"
                            >
                                <RiTimeLine className="size-3.5 shrink-0" aria-hidden />
                                <span>Connector Unlocked ({consultantUnlockCountdown})</span>
                            </Chip>
                        )}
                    </div>

                    {/* Right Toolbar Controls: Status Filter + BoardUI Pill Search */}
                    <div className="flex w-full flex-wrap items-center justify-end gap-2.5 sm:w-auto">
                        {(() => {
                            const statusTabs = [
                                { id: 'ALL', label: 'All' },
                                { id: 'Login', label: 'Login' },
                                { id: 'Sold', label: 'Sold' },
                                { id: 'Sanctioned', label: 'Sanctioned' },
                                { id: 'Disbursed', label: 'Disbursed' },
                                { id: 'Issued', label: 'Issued' },
                                { id: 'Customer Reject', label: 'Cust Reject' },
                                { id: 'Rejected', label: 'Bank Rejected' },
                            ]
                                .map((tab) => {
                                    const count =
                                        tab.id === 'ALL'
                                            ? categoryScopedItems.length
                                            : categoryScopedItems.filter((i) => matchesStatusFilter(i, tab.id)).length;
                                    return { ...tab, count };
                                })
                                .filter((tab) => tab.id === 'ALL' || tab.count > 0 || statusFilter === tab.id);

                            return (
                                <>
                                    <SegmentedControl
                                        aria-label="Filter by status"
                                        selectedKeys={new Set([statusFilter])}
                                        onSelectionChange={(keys) => {
                                            const next = Array.from(keys)[0] as string | undefined;
                                            if (next) setStatusFilter(next);
                                        }}
                                        className="hidden sm:inline-flex"
                                    >
                                        {statusTabs.map((tab) => (
                                            <SegmentedControlItem
                                                key={tab.id}
                                                id={tab.id}
                                                className="gap-1.5 px-2.5 py-1 text-caption-1-medium"
                                            >
                                                <span>{tab.label}</span>
                                                <span className="text-caption-2-medium tabular-nums text-text-tertiary">
                                                    {tab.count}
                                                </span>
                                            </SegmentedControlItem>
                                        ))}
                                    </SegmentedControl>

                                    <div className="sm:hidden">
                                        <BuiSelect
                                            aria-label="Filter by status"
                                            size="sm"
                                            selectedKey={statusFilter}
                                            onSelectionChange={(k) => setStatusFilter(String(k))}
                                            className="w-[132px]"
                                        >
                                            {statusTabs.map((tab) => (
                                                <BuiSelectItem key={tab.id} id={tab.id} textValue={tab.label}>
                                                    {tab.label} ({tab.count})
                                                </BuiSelectItem>
                                            ))}
                                        </BuiSelect>
                                    </div>
                                </>
                            );
                        })()}

                        {/* 3 BoardUI Table View & Confidential Export Controls */}
                        <div className="inline-flex items-center gap-1.5">
                            <BuiIconButton
                                size="small"
                                icon={isTableWide ? RiContractLeftRightLine : RiExpandLeftRightLine}
                                aria-label={isTableWide ? 'Restore standard table width' : 'Expand table width'}
                                title={isTableWide ? 'Restore standard table width' : 'Expand table width'}
                                onClick={() => {
                                    if (isTableFullscreen) {
                                        setIsTableFullscreen(false);
                                        setIsTableWide(true);
                                    } else {
                                        setIsTableWide((prev) => !prev);
                                    }
                                }}
                                className={cx(
                                    isTableWide && !isTableFullscreen && 'border-accent-500 bg-status-blue-background text-status-blue-text hover:bg-status-blue-background',
                                )}
                            />
                            <BuiIconButton
                                size="small"
                                icon={RiDownload2Line}
                                aria-label="Export confidential table"
                                title="Export table (Confidential · Audited)"
                                disabled={filteredItemsWithIndex.length === 0}
                                onClick={() => setIsExportModalOpen(true)}
                            />
                            <BuiIconButton
                                size="small"
                                icon={isTableFullscreen ? RiFullscreenExitLine : RiFullscreenLine}
                                aria-label={isTableFullscreen ? 'Exit full screen' : 'Full screen table'}
                                title={isTableFullscreen ? 'Exit full screen (Esc)' : 'Full screen table'}
                                onClick={() => setIsTableFullscreen((prev) => !prev)}
                                className={cx(
                                    isTableFullscreen && 'border-accent-500 bg-status-blue-background text-status-blue-text hover:bg-status-blue-background',
                                )}
                            />
                        </div>

                        <BuiSearchField
                            aria-label="Search records"
                            size="small"
                            shape="pill"
                            value={searchQuery}
                            onChange={setSearchQuery}
                            placeholder="Search customer, tracking #, RM..."
                            className="flex-1 sm:w-[248px] sm:flex-none"
                            fieldClassName="bg-background-secondary-default"
                        />
                    </div>
                </div>

                {/* BoardUI Table Container */}
                <div className="flex-1 min-h-0 relative flex flex-col overflow-hidden">
                    {isLoadingExisting ? (
                        <div className="flex h-full min-h-[200px] items-center justify-center">
                            <SpinnerGlyph size="lg" className="text-accent-500" />
                        </div>
                    ) : (
                        <Table className="bui-table bui-table-sm min-w-max border-collapse data-grid-table" containerClassName="flex-1 h-full overflow-auto">
                            <TableHeader className="sticky top-0 z-20 bg-background-secondary-default">
                                <TableRow className="bg-background-secondary-default hover:bg-background-secondary-default">
                                    <TableHead className="sticky top-0 z-20 min-w-[276px] border-y border-separator-border bg-background-secondary-default px-3.5 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Customer</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[180px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Category</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[220px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Product</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[170px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Login Amt (₹)</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[215px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Staff Name</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[180px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Login Date</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[220px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">RM Name</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[210px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Tracking #</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[220px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Channel Partner</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[190px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Branch</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[185px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Customer DOB</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[185px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Phone No.</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[220px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Email ID</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[250px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Address</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[210px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Firm Name</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[195px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">File Status</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[180px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Sanctioned (₹)</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[180px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Disbursed (₹)</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[185px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Disbursed Dt</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[185px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">EMI Date</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[235px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Repayment Bank</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[205px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Manager</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[200px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Consultant</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[235px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Consultant Email</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[220px] border-y border-separator-border bg-background-secondary-default px-3 py-2.5 text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Rejection Remark</TableHead>
                                    <TableHead className="sticky top-0 z-20 min-w-[160px] border-y border-separator-border bg-background-secondary-default px-3.5 py-2.5 text-end text-body-2-medium font-medium normal-case tracking-normal text-text-tertiary">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredItemsWithIndex.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={26} className="p-0 border-0 h-0">
                                            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center gap-1.5 p-12 text-center" style={{ top: '44px' }}>
                                                {items.length === 0 ? (
                                                    <span className="text-body-medium text-text-tertiary">
                                                        No records found for{' '}
                                                        {entryMode === 'monthly'
                                                            ? new Date(`${monthStart}T00:00:00`).toLocaleDateString('en-GB', {
                                                                  month: 'long',
                                                                  year: 'numeric',
                                                              })
                                                            : dateSelectionType === 'range'
                                                              ? `${startDateStr} to ${endDateStr}`
                                                              : dateStr}
                                                    </span>
                                                ) : (
                                                    <>
                                                        <span className="text-body-medium text-text-primary">No matching records found</span>
                                                        <span className="text-caption-1-medium text-text-tertiary">
                                                            Clear your search or status filter to view all {items.length} records
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    paginatedItemsWithIndex.map(({ item, originalIndex }, pageRowIndex) => {
                                        const isLoan = item.category === 'Loan' || (!item.category && item.product);
                                        const isInsurance = item.category === 'Insurance';
                                        const isForex = item.category === 'Forex';
                                        const hasDisbursedAmount = Number(item.disbursedAmount) > 0 || (isForex && Number(item.amount) > 0);
                                        const hasDisbursedDate = Boolean(item.disbursedDate && item.disbursedDate.trim() !== '') || (isForex && Boolean(item.date));
                                        const hasEmiDate = Boolean(item.emiDate && item.emiDate.trim() !== '' && item.emiDate !== '-');
                                        const hasRepaymentBank = Boolean(item.repaymentBank && item.repaymentBank.trim() !== '' && item.repaymentBank !== '-');

                                        const rowCreatedAt = (item as any)._entryCreatedAt || entryCreatedAt;
                                        const rowDaysSinceCreation = rowCreatedAt
                                            ? Math.floor((nowTimestamp - new Date(rowCreatedAt).getTime()) / (1000 * 60 * 60 * 24))
                                            : 0;
                                        const isRowPast60Days = Boolean((item as any)._entryId) && rowDaysSinceCreation > 60 && !isExecutiveOverride;

                                        const isLegacyMissingRepaymentBankRow = Boolean((item as any)._loadedMissingRepaymentBank);
                                        const isLockedPostBackfillWindow =
                                            nowTimestamp >= REPAYMENT_BANK_UNLOCK_END_MS &&
                                            isLegacyMissingRepaymentBankRow;
                                        const isRepaymentBankBackfillRow =
                                            isRepaymentBankUnlockWindowActive &&
                                            (isLegacyMissingRepaymentBankRow || Boolean((item as any)._isRepaymentBankBackfillEditing));
                                        const isEmiDateCorrectionRow =
                                            isEmiDateUnlockWindowActive &&
                                            (isItemEligibleForEmiDateCorrectionSinceOct2026(item) ||
                                                Boolean((item as any)._isEmiDateCorrectionEditing));
                                        const isDisbursedDateCorrectionRow =
                                            isDisbursedDateUnlockWindowActive &&
                                            (isItemEligibleForDisbursedDateCorrectionSinceSep2026(item) ||
                                                Boolean((item as any)._isDisbursedDateCorrectionEditing));

                                        const isFullyCompletedDisbursement = isLoan
                                            ? (item.fileStatus === 'Disbursed' &&
                                                  (isLockedPostBackfillWindow ||
                                                      (hasDisbursedAmount &&
                                                          hasDisbursedDate &&
                                                          hasEmiDate &&
                                                          hasRepaymentBank)))
                                            : isInsurance
                                                ? ((item.fileStatus === 'Issued' || item.fileStatus === 'POLICY ISSUED') && hasDisbursedDate)
                                                : isForex
                                                    ? ((item.fileStatus === 'Sold' || item.fileStatus === 'Disbursed' || item.fileStatus === 'Login') && (Number(item.amount) > 0 || hasDisbursedAmount))
                                                    : (item.fileStatus === 'Disbursed' && hasDisbursedAmount && hasDisbursedDate);

                                        const isUnlockedForMissingConsultant = isConsultantUnlockWindowActive && isItemMissingConsultantSinceAug2026(item);
                                        const isRowFrozen =
                                            isLockedPostBackfillWindow ||
                                            (isFullyCompletedDisbursement && !item._isSessionEditing && !isUnlockedForMissingConsultant);
                                        const isRepaymentBankOnlyRow =
                                            isRepaymentBankOnlyBackfill ||
                                            isRowPast60Days ||
                                            (isLegacyMissingRepaymentBankRow && isRepaymentBankUnlockWindowActive);
                                        const isFieldDisabled =
                                            isLockedPostBackfillWindow ||
                                            isRepaymentBankOnlyRow ||
                                            isEmiDateOnlyBackfill ||
                                            isDisbursedDateOnlyBackfill ||
                                            (!canModify && !item.isManual) ||
                                            isRowFrozen;
                                        // Repayment Bank is strictly LOCKED on saved/legacy/frozen loan rows (72h backfill closed)
                                        const isRepaymentBankFieldDisabled = isForex || isLockedPostBackfillWindow
                                            ? true
                                            : isRepaymentBankOnlyRow
                                                ? !isRepaymentBankBackfillRow
                                                : isFieldDisabled;
                                        // Loan Disbursement Date is open for correction on ALL Loan entries from Sep 2026 onward during the 24h window
                                        const isDisbursedDateFieldDisabled = isForex
                                            ? true
                                            : isDisbursedDateCorrectionRow
                                                ? false
                                                : isFieldDisabled;
                                        // EMI Date is open for correction on ALL Loan entries from Oct 2026 onward during the 48h window
                                        const isEmiDateFieldDisabled = isForex
                                            ? true
                                            : isEmiDateCorrectionRow
                                                ? false
                                                : isFieldDisabled;

                                        return (
                                            <TableRow
                                                key={originalIndex}
                                                className={cx(
                                                    'border-b border-separator-border transition-colors duration-150',
                                                    isRowFrozen
                                                        ? 'bg-background-secondary-default/40'
                                                        : 'hover:bg-background-primary-hover'
                                                )}
                                            >
                                                {/* 1. Customer Name with BoardUI Avatar Portrait */}
                                                <TableCell className="py-2.5 px-3 align-middle">
                                                    <div className="flex items-center gap-2.5">
                                                        <CustomerAvatar name={item.customerName} colorIndex={pageRowIndex} />
                                                        <div className="min-w-0 flex-1">
                                                            {(() => {
                                                                const effectiveRowDate = (item as any)._entryDate || item.date || defaultRowDate;
                                                                const isCustomerDropdownActive = entryMode === 'daily'
                                                                    ? effectiveRowDate >= '2026-11-16'
                                                                    : dateStr >= '2026-11';

                                                                if (isCustomerDropdownActive) {
                                                                    const customerOpts = getScopedCustomerOptions(item.branchLocation);
                                                                    return (
                                                                        <CustomerSearchSelect
                                                                            id={`cell-row-${originalIndex}-customerName`}
                                                                            disabled={isFieldDisabled}
                                                                            value={item.customerName || ''}
                                                                            onChange={(val) => handleUpdateItem(originalIndex, 'customerName', val)}
                                                                            options={customerOpts}
                                                                            isInvalid={isFieldMissing(item, 'customerName')}
                                                                            placeholder="Select customer"
                                                                            searchPlaceholder="Search customer..."
                                                                            size="sm"
                                                                            ariaLabel="Customer Name"
                                                                        />
                                                                    );
                                                                }

                                                                return (
                                                                    <Input
                                                                        disabled={isFieldDisabled}
                                                                        type="text"
                                                                        className={cx(
                                                                            'h-[34px] rounded-2lg text-body-2-medium bg-background-primary-default text-text-primary disabled:bg-input-disabled-background disabled:text-text-secondary',
                                                                            isFieldMissing(item, 'customerName')
                                                                                ? 'border border-border-error-default focus:ring-border-error-default'
                                                                                : 'border border-border-button-default'
                                                                        )}
                                                                        value={item.customerName || ''}
                                                                        onChange={(e) => handleUpdateItem(originalIndex, 'customerName', e.target.value)}
                                                                    />
                                                                );
                                                            })()}
                                                        </div>
                                                    </div>
                                                </TableCell>

                                                {/* 2. Category — BoardUI Select with Dashboard Chart Halo Dots */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    {(() => {
                                                        const activeCat = getCategoryOption(item.category || 'Loan');
                                                        return (
                                                            <BuiSelect
                                                                aria-label="Category"
                                                                size="sm"
                                                                isDisabled={isFieldDisabled}
                                                                selectedKey={item.category || 'Loan'}
                                                                onSelectionChange={(k) => handleUpdateItem(originalIndex, 'category', String(k))}
                                                                className="w-full"
                                                                triggerClassName={cx(
                                                                    TABLE_SELECT_TRIGGER,
                                                                    isFieldMissing(item, 'category') && 'border-border-error-default focus-visible:ring-border-error-default'
                                                                )}
                                                                renderValue={() => (
                                                                    <span className="inline-flex items-center gap-2 min-w-0">
                                                                        <HaloDot haloClass={activeCat.haloClass} dotClass={activeCat.dotClass} />
                                                                        <span className="truncate">{activeCat.label}</span>
                                                                    </span>
                                                                )}
                                                            >
                                                                {CATEGORY_OPTIONS.map((cat) => (
                                                                    <BuiSelectItem key={cat.id} id={cat.id} textValue={cat.label}>
                                                                        <span className="inline-flex items-center gap-2">
                                                                            <HaloDot haloClass={cat.haloClass} dotClass={cat.dotClass} />
                                                                            <span>{cat.label}</span>
                                                                        </span>
                                                                    </BuiSelectItem>
                                                                ))}
                                                            </BuiSelect>
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 3. Product — BoardUI Select */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    {(() => {
                                                        const prodList = allowedProducts(item.category || 'Loan');
                                                        const currentProd = item.product || '';
                                                        const hasCurrent = currentProd && prodList.some((p: any) => p.name === currentProd);
                                                        return (
                                                            <BuiSelect
                                                                aria-label="Product"
                                                                size="sm"
                                                                placeholder="Select product..."
                                                                isDisabled={isFieldDisabled}
                                                                selectedKey={currentProd || null}
                                                                onSelectionChange={(k) => handleUpdateItem(originalIndex, 'product', String(k))}
                                                                className="w-full"
                                                                triggerClassName={cx(
                                                                    TABLE_SELECT_TRIGGER,
                                                                    isFieldMissing(item, 'product') && 'border-border-error-default focus-visible:ring-border-error-default'
                                                                )}
                                                            >
                                                                {currentProd && !hasCurrent && (
                                                                    <BuiSelectItem id={currentProd} textValue={currentProd}>
                                                                        {currentProd}
                                                                    </BuiSelectItem>
                                                                )}
                                                                {prodList.map((p: any) => (
                                                                    <BuiSelectItem key={p.id} id={p.name} textValue={p.name}>
                                                                        {p.name}
                                                                    </BuiSelectItem>
                                                                ))}
                                                            </BuiSelect>
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 4. Login Amount (₹) */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    <NumericFormat
                                                        customInput={Input}
                                                        disabled={isFieldDisabled}
                                                        className={cx(
                                                            'h-[34px] rounded-2lg text-body-2-medium tabular-nums bg-background-primary-default text-text-primary disabled:bg-input-disabled-background disabled:text-text-secondary',
                                                            isFieldMissing(item, 'amount')
                                                                ? 'border border-border-error-default focus:ring-border-error-default'
                                                                : 'border border-border-button-default'
                                                        )}
                                                        value={item.amount === 0 ? '' : item.amount}
                                                        onValueChange={(values) => handleUpdateItem(originalIndex, 'amount', values.floatValue || 0)}
                                                        thousandSeparator=","
                                                        thousandsGroupStyle="lakh"
                                                    />
                                                </TableCell>

                                                {/* 5. Staff Name — BoardUI Select with Unique Chart-Color Dots & Saved Tag Pill */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    {branchStaff.length > 0 ? (() => {
                                                        const normalizedStaff = normalizeEmployeeName(item.staffName);
                                                        const hasStaff = normalizedStaff && branchStaff.some((m) => m.name === normalizedStaff);
                                                        const selectedPalette = normalizedStaff ? getStaffColorToken(normalizedStaff) : null;
                                                        return (
                                                            <BuiSelect
                                                                aria-label="Staff Name"
                                                                size="sm"
                                                                placeholder="Select staff..."
                                                                isDisabled={isFieldDisabled}
                                                                selectedKey={normalizedStaff || null}
                                                                onSelectionChange={(k) => handleUpdateItem(originalIndex, 'staffName', String(k))}
                                                                className="w-full"
                                                                triggerClassName={cx(
                                                                    'h-[34px] w-full bg-background-primary-default disabled:bg-transparent disabled:border-transparent disabled:shadow-none',
                                                                    isFieldMissing(item, 'staffName') && 'border-border-error-default focus-visible:ring-border-error-default'
                                                                )}
                                                                renderValue={
                                                                    normalizedStaff && selectedPalette
                                                                        ? () => (
                                                                              <span
                                                                                  className={cx(
                                                                                      'inline-flex max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-caption-1-semibold whitespace-nowrap',
                                                                                      selectedPalette.tagClass,
                                                                                  )}
                                                                              >
                                                                                  <span className={cx('size-1.5 shrink-0 rounded-full', selectedPalette.dotClass)} aria-hidden />
                                                                                  <span className="truncate">{normalizedStaff}</span>
                                                                              </span>
                                                                          )
                                                                        : undefined
                                                                }
                                                            >
                                                                {normalizedStaff && !hasStaff && (() => {
                                                                    const pal = getStaffColorToken(normalizedStaff);
                                                                    return (
                                                                        <BuiSelectItem id={normalizedStaff} textValue={normalizedStaff}>
                                                                            <span className="inline-flex items-center gap-2">
                                                                                <HaloDot haloClass={pal.haloClass} dotClass={pal.dotClass} />
                                                                                <span>{normalizedStaff}</span>
                                                                            </span>
                                                                        </BuiSelectItem>
                                                                    );
                                                                })()}
                                                                {branchStaff.map((m) => {
                                                                    const pal = getStaffColorToken(m.name);
                                                                    return (
                                                                        <BuiSelectItem key={m.id} id={m.name} textValue={m.name}>
                                                                            <span className="inline-flex items-center gap-2">
                                                                                <HaloDot haloClass={pal.haloClass} dotClass={pal.dotClass} />
                                                                                <span>{m.name}</span>
                                                                            </span>
                                                                        </BuiSelectItem>
                                                                    );
                                                                })}
                                                            </BuiSelect>
                                                        );
                                                    })() : (
                                                        <Input
                                                            disabled={isFieldDisabled}
                                                            type="text"
                                                            className={cx(
                                                                'h-[34px] rounded-2lg text-body-2-medium bg-background-primary-default text-text-primary disabled:bg-input-disabled-background disabled:text-text-secondary',
                                                                isFieldMissing(item, 'staffName')
                                                                    ? 'border border-border-error-default focus:ring-border-error-default'
                                                                    : 'border border-border-button-default'
                                                            )}
                                                            value={item.staffName || ''}
                                                            onChange={(e) => handleUpdateItem(originalIndex, 'staffName', e.target.value)}
                                                        />
                                                    )}
                                                </TableCell>

                                                {/* 6. Login Date — BoardUI Strict Calendar-Only */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    <InlineDatePicker
                                                        disabled={isFieldDisabled}
                                                        allowClear={false}
                                                        placeholder="Login date"
                                                        value={item.date || defaultRowDate}
                                                        onChange={(val: string) => handleUpdateItem(originalIndex, 'date', val)}
                                                    />
                                                </TableCell>

                                                {/* 7. Relationship Manager Name */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    <Input
                                                        disabled={isFieldDisabled}
                                                        type="text"
                                                        className="h-[34px] rounded-2lg border border-border-button-default bg-background-primary-default text-body-2-medium text-text-primary disabled:bg-input-disabled-background disabled:text-text-secondary"
                                                        value={item.relationshipManagerName || ''}
                                                        onChange={(e) => handleUpdateItem(originalIndex, 'relationshipManagerName', e.target.value)}
                                                    />
                                                </TableCell>

                                                {/* 9. Tracking Number */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    <Input
                                                        disabled={isFieldDisabled || (item.category !== 'Loan' && item.category !== 'Insurance')}
                                                        type="text"
                                                        className="h-[34px] rounded-2lg border border-border-button-default bg-background-primary-default text-body-2-medium text-text-primary disabled:bg-input-disabled-background disabled:text-text-secondary"
                                                        value={item.trackingNumber || ''}
                                                        onChange={(e) => handleUpdateItem(originalIndex, 'trackingNumber', e.target.value)}
                                                        placeholder={item.category !== 'Loan' && item.category !== 'Insurance' ? 'N/A' : 'Tracking #'}
                                                    />
                                                </TableCell>

                                                {/* 10. Channel Partner — BoardUI Select with Bank / NBFC Logos */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    {(() => {
                                                        const channelOptions: string[] =
                                                            item.category === 'Insurance'
                                                                ? INSURANCE_CHANNELS
                                                                : item.category === 'Forex'
                                                                    ? ['SIROI']
                                                                    : (item.category === 'Loan' && (item.product === 'Housing Loan/LAP' || item.product === 'Mortgage' || item.product === 'Home Loan'))
                                                                        ? HOUSING_LOAN_CHANNELS
                                                                        : channels.map((c: any) => String(c.name)).filter(Boolean);

                                                        const uniqueChannels: string[] = [];
                                                        const seenCh = new Set<string>();
                                                        const currentChannel = (item.channel || '').trim();
                                                        if (currentChannel && !channelOptions.includes(currentChannel)) {
                                                            seenCh.add(currentChannel);
                                                            uniqueChannels.push(currentChannel);
                                                        }
                                                        channelOptions.forEach((ch) => {
                                                            if (!seenCh.has(ch)) {
                                                                seenCh.add(ch);
                                                                uniqueChannels.push(ch);
                                                            }
                                                        });

                                                        const isInvalidChannel =
                                                            (invalidCell?.rowIndex === originalIndex && invalidCell?.field === 'channel') ||
                                                            isFieldMissing(item, 'channel');

                                                        return (
                                                            <div id={`cell-row-${originalIndex}-channel`}>
                                                                <BuiSelect
                                                                    aria-label="Channel Partner"
                                                                    size="sm"
                                                                    placeholder={isLoan ? 'Select channel...' : 'N/A (Optional)'}
                                                                    isDisabled={isFieldDisabled}
                                                                    selectedKey={currentChannel || null}
                                                                    onSelectionChange={(k) => {
                                                                        handleUpdateItem(originalIndex, 'channel', String(k));
                                                                        if (invalidCell?.rowIndex === originalIndex && invalidCell?.field === 'channel') {
                                                                            setInvalidCell(null);
                                                                        }
                                                                    }}
                                                                    className="w-full"
                                                                    popoverClassName="max-h-72 min-w-[230px]"
                                                                    triggerClassName={cx(
                                                                        TABLE_SELECT_TRIGGER,
                                                                        isInvalidChannel && 'border-border-error-default ring-1 ring-border-error-default/40'
                                                                    )}
                                                                    renderValue={
                                                                        currentChannel
                                                                            ? () => (
                                                                                  <span className="flex min-w-0 items-center gap-2 truncate">
                                                                                      <BankLogoBadge name={currentChannel} />
                                                                                      <span className="truncate">{currentChannel}</span>
                                                                                  </span>
                                                                              )
                                                                            : undefined
                                                                    }
                                                                >
                                                                    {uniqueChannels.map((ch) => (
                                                                        <BuiSelectItem key={ch} id={ch} textValue={ch}>
                                                                            <BankLogoBadge name={ch} />
                                                                            <span className="truncate">{ch}</span>
                                                                        </BuiSelectItem>
                                                                    ))}
                                                                </BuiSelect>
                                                            </div>
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 11. Branch Location */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    <div className="flex h-[34px] items-center truncate px-2 text-body-2-medium text-text-secondary">
                                                        {branchDetails?.name || ''}
                                                    </div>
                                                </TableCell>

                                                {/* 12. Customer DOB — BoardUI Strict Calendar-Only with Year/Month Jump */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    <InlineDatePicker
                                                        disabled={isFieldDisabled}
                                                        allowClear
                                                        placeholder="DOB"
                                                        yearRange={[1940, new Date().getFullYear()]}
                                                        value={item.customerDOB || ''}
                                                        onChange={(val: string) => handleUpdateItem(originalIndex, 'customerDOB', val)}
                                                    />
                                                </TableCell>

                                                {/* 13. Phone Number */}
                                                <TableCell className="py-2 px-2 align-top">
                                                    <Input
                                                        disabled={isFieldDisabled}
                                                        type="text"
                                                        className="h-[34px] text-xs bg-white dark:bg-slate-900/50 dark:border-white/10 dark:text-slate-100 disabled:opacity-50"
                                                        value={item.phoneNumber || ''}
                                                        onChange={(e) => handleUpdateItem(originalIndex, 'phoneNumber', e.target.value.replace(/\D/g, ''))}
                                                    />
                                                </TableCell>

                                                {/* 14. Email ID */}
                                                <TableCell className="py-2 px-2 align-top">
                                                    <Input
                                                        disabled={isFieldDisabled}
                                                        type="email"
                                                        className="h-[34px] text-xs bg-white dark:bg-slate-900/50 dark:border-white/10 dark:text-slate-100 disabled:opacity-50"
                                                        value={item.emailId || ''}
                                                        onChange={(e) => handleUpdateItem(originalIndex, 'emailId', e.target.value)}
                                                    />
                                                </TableCell>

                                                {/* 15. Customer Address */}
                                                <TableCell className="py-2 px-2 align-top">
                                                    <Input
                                                        disabled={isFieldDisabled}
                                                        type="text"
                                                        className="h-[34px] text-xs bg-white dark:bg-slate-900/50 dark:border-white/10 dark:text-slate-100 disabled:opacity-50"
                                                        value={item.customerAddress || ''}
                                                        onChange={(e) => handleUpdateItem(originalIndex, 'customerAddress', e.target.value)}
                                                    />
                                                </TableCell>

                                                {/* 16. Firm Name */}
                                                <TableCell className="py-2 px-2 align-top">
                                                    <Input
                                                        disabled={isFieldDisabled}
                                                        type="text"
                                                        className="h-[34px] text-xs bg-white dark:bg-slate-900/50 dark:border-white/10 dark:text-slate-100 disabled:opacity-50"
                                                        value={item.firmName || ''}
                                                        onChange={(e) => handleUpdateItem(originalIndex, 'firmName', e.target.value)}
                                                    />
                                                </TableCell>

                                                {/* 17. File Status — BoardUI Status Chip Select */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    {(() => {
                                                        const currentStatus = item.fileStatus || (item.category === 'Forex' ? 'Sold' : '');
                                                        const statusOptions: string[] =
                                                            item.category === 'Forex'
                                                                ? ['Sold', 'Login', 'Customer Reject', 'Rejected']
                                                                : item.category === 'Insurance'
                                                                    ? ['Issued', 'POLICY ISSUED', 'Not Issued']
                                                                    : item.category === 'Loan'
                                                                        ? ['Login', 'Underwriting', 'Sanctioned', 'Disbursed', 'Customer Reject', 'Rejected']
                                                                        : ['Login', 'Processing', 'Sanctioned', 'Disbursed', 'Customer Reject', 'Rejected'];

                                                        const allStatusOpts =
                                                            currentStatus && !statusOptions.includes(currentStatus)
                                                                ? [currentStatus, ...statusOptions]
                                                                : statusOptions;

                                                        return (
                                                            <BuiSelect
                                                                aria-label="File Status"
                                                                size="sm"
                                                                placeholder="Select status..."
                                                                isDisabled={isFieldDisabled}
                                                                selectedKey={currentStatus || null}
                                                                onSelectionChange={(k) => handleUpdateItem(originalIndex, 'fileStatus', String(k))}
                                                                className="w-full"
                                                                triggerClassName={cx(
                                                                    'h-[34px] w-full bg-background-primary-default disabled:bg-transparent disabled:border-transparent disabled:shadow-none',
                                                                    isFieldMissing(item, 'fileStatus') && 'border-border-error-default focus-visible:ring-border-error-default'
                                                                )}
                                                                renderValue={
                                                                    currentStatus
                                                                        ? () => (
                                                                              <Chip
                                                                                  variant="bold"
                                                                                  color={getStatusChipColor(currentStatus)}
                                                                                  className="py-0.5 text-caption-1-semibold"
                                                                              >
                                                                                  {currentStatus}
                                                                              </Chip>
                                                                          )
                                                                        : undefined
                                                                }
                                                            >
                                                                {allStatusOpts.map((st) => (
                                                                    <BuiSelectItem key={st} id={st} textValue={st}>
                                                                        <Chip
                                                                            variant="bold"
                                                                            color={getStatusChipColor(st)}
                                                                            className="py-0.5 text-caption-1-semibold"
                                                                        >
                                                                            {st}
                                                                        </Chip>
                                                                    </BuiSelectItem>
                                                                ))}
                                                            </BuiSelect>
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 18. Sanctioned Amount */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    <NumericFormat
                                                        customInput={Input}
                                                        disabled={isFieldDisabled || isForex}
                                                        placeholder={isForex ? "N/A" : "₹"}
                                                        className="h-[34px] rounded-2lg border border-border-button-default bg-background-primary-default text-body-2-medium tabular-nums text-text-primary disabled:bg-input-disabled-background disabled:text-text-secondary"
                                                        value={isForex ? '' : (item.sanctionedAmount === 0 ? '' : item.sanctionedAmount)}
                                                        onValueChange={(values) => handleUpdateItem(originalIndex, 'sanctionedAmount', values.floatValue || 0)}
                                                        thousandSeparator=","
                                                        thousandsGroupStyle="lakh"
                                                    />
                                                </TableCell>

                                                {/* 19. Disbursed Amount */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    <NumericFormat
                                                        customInput={Input}
                                                        disabled={isFieldDisabled || isForex}
                                                        placeholder={isForex ? "Auto (Login Amt)" : "₹"}
                                                        className="h-[34px] rounded-2lg border border-border-button-default bg-background-primary-default text-body-2-medium tabular-nums text-text-primary disabled:bg-input-disabled-background disabled:text-text-secondary"
                                                        value={isForex ? (item.amount || '') : (item.disbursedAmount === 0 ? '' : item.disbursedAmount)}
                                                        onValueChange={(values) => handleUpdateItem(originalIndex, 'disbursedAmount', values.floatValue || 0)}
                                                        thousandSeparator=","
                                                        thousandsGroupStyle="lakh"
                                                    />
                                                </TableCell>

                                                {/* 20. Disbursed Date — BoardUI Strict Calendar-Only */}
                                                <TableCell id={`cell-row-${originalIndex}-disbursedDate`} className="py-2 px-2 align-middle">
                                                    <InlineDatePicker
                                                        disabled={isDisbursedDateFieldDisabled}
                                                        allowClear
                                                        placeholder="Disbursed dt"
                                                        className={cx(
                                                            !isForex && isFieldMissing(item, 'disbursedDate') && 'border-border-error-default ring-1 ring-border-error-default/50',
                                                            !isForex && isDisbursedDateCorrectionRow && isFieldDisabled && !isFieldMissing(item, 'disbursedDate') && 'border-accent-500/60'
                                                        )}
                                                        value={isForex ? (item.date || defaultRowDate) : (item.disbursedDate || '')}
                                                        onChange={(val: string) => handleUpdateItem(originalIndex, 'disbursedDate', val)}
                                                    />
                                                </TableCell>

                                                {/* 21. EMI Date — BoardUI Strict Calendar-Only (Must be strictly later than Disbursed Date) */}
                                                <TableCell id={`cell-row-${originalIndex}-emiDate`} className="py-2 px-2 align-middle">
                                                    <InlineDatePicker
                                                        disabled={isEmiDateFieldDisabled}
                                                        allowClear
                                                        placeholder="EMI date"
                                                        min={!isForex ? addOneDayIso(item.disbursedDate) : undefined}
                                                        className={cx(
                                                            !isForex && isFieldMissing(item, 'emiDate') && 'border-border-error-default ring-1 ring-border-error-default/50',
                                                            !isForex && isEmiDateCorrectionRow && isFieldDisabled && !isFieldMissing(item, 'emiDate') && 'border-accent-500/60'
                                                        )}
                                                        value={isForex ? '' : (item.emiDate || '')}
                                                        onChange={(val: string) => handleUpdateItem(originalIndex, 'emiDate', val)}
                                                    />
                                                </TableCell>

                                                {/* 22. Repayment Bank — BoardUI Select with Bank Logos (Mandatory for Disbursed Loans) */}
                                                <TableCell id={`cell-row-${originalIndex}-repaymentBank`} className="py-2 px-2 align-middle">
                                                    {(() => {
                                                        const currentBank = isForex ? '' : (item.repaymentBank || '').trim();
                                                        const allBanks = currentBank && !REPAYMENT_BANKS.includes(currentBank)
                                                            ? [currentBank, ...REPAYMENT_BANKS]
                                                            : REPAYMENT_BANKS;
                                                        return (
                                                            <BuiSelect
                                                                aria-label="Repayment Bank"
                                                                size="sm"
                                                                placeholder={isForex ? 'N/A' : 'Select bank...'}
                                                                isDisabled={isRepaymentBankFieldDisabled}
                                                                selectedKey={currentBank || null}
                                                                onSelectionChange={(k) => handleUpdateItem(originalIndex, 'repaymentBank', String(k))}
                                                                className="w-full"
                                                                popoverClassName="min-w-[260px]"
                                                                triggerClassName={cx(
                                                                    TABLE_SELECT_TRIGGER,
                                                                    !isForex && isFieldMissing(item, 'repaymentBank') && 'border-border-error-default ring-1 ring-border-error-default/50 focus-visible:ring-border-error-default'
                                                                )}
                                                                renderValue={
                                                                    currentBank
                                                                        ? () => (
                                                                              <span className="inline-flex items-center gap-2 min-w-0">
                                                                                  <BankLogoBadge name={currentBank} />
                                                                                  <span className="truncate">{currentBank}</span>
                                                                              </span>
                                                                          )
                                                                        : undefined
                                                                }
                                                            >
                                                                {allBanks.map((bank) => (
                                                                    <BuiSelectItem key={bank} id={bank} textValue={bank}>
                                                                        <span className="inline-flex items-center gap-2">
                                                                            <BankLogoBadge name={bank} />
                                                                            <span>{bank}</span>
                                                                        </span>
                                                                    </BuiSelectItem>
                                                                ))}
                                                            </BuiSelect>
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 23. Manager Name — BoardUI Select (Deduplicated Ramesh Singh across Nagaland & Mizoram + Guwahati) */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    {(() => {
                                                        const managers = getLocationEmployees(item.branchLocation);
                                                        const normalizedMgr = normalizeEmployeeName(item.managerName);
                                                        const hasCurrent = normalizedMgr && managers.includes(normalizedMgr);
                                                        return managers.length > 0 ? (
                                                            <BuiSelect
                                                                aria-label="Manager"
                                                                size="sm"
                                                                placeholder="Select manager..."
                                                                isDisabled={isFieldDisabled}
                                                                selectedKey={normalizedMgr || null}
                                                                onSelectionChange={(k) => handleUpdateItem(originalIndex, 'managerName', String(k))}
                                                                className="w-full"
                                                                triggerClassName={cx(
                                                                    TABLE_SELECT_TRIGGER,
                                                                    isFieldMissing(item, 'managerName') && 'border-border-error-default focus-visible:ring-border-error-default'
                                                                )}
                                                            >
                                                                {normalizedMgr && !hasCurrent && (
                                                                    <BuiSelectItem id={normalizedMgr} textValue={normalizedMgr}>
                                                                        {normalizedMgr}
                                                                    </BuiSelectItem>
                                                                )}
                                                                {managers.map((name) => (
                                                                    <BuiSelectItem key={name} id={name} textValue={name}>
                                                                        {name}
                                                                    </BuiSelectItem>
                                                                ))}
                                                            </BuiSelect>
                                                        ) : (
                                                            <Input
                                                                disabled={isFieldDisabled}
                                                                type="text"
                                                                className="h-[34px] rounded-2lg border border-border-button-default bg-background-primary-default text-body-2-medium text-text-primary disabled:bg-input-disabled-background disabled:text-text-secondary"
                                                                value={item.managerName || ''}
                                                                onChange={(e) => handleUpdateItem(originalIndex, 'managerName', e.target.value)}
                                                            />
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 24. Consultant Name — BoardUI Select */}
                                                <TableCell className="py-2 px-2 align-middle">
                                                    {(() => {
                                                        const currentCons = isLoan ? (item.consultantName || '') : '';
                                                        const hasCurrentCons =
                                                            currentCons && branchConsultants.some((c) => c.name === currentCons);
                                                        return (
                                                            <BuiSelect
                                                                aria-label="Consultant"
                                                                size="sm"
                                                                placeholder={isLoan ? 'Select consultant...' : 'N/A'}
                                                                isDisabled={isFieldDisabled || !isLoan}
                                                                selectedKey={currentCons || null}
                                                                onSelectionChange={(k) => {
                                                                    const val = String(k);
                                                                    handleUpdateItem(originalIndex, 'consultantName', val);
                                                                    const consultant = consultants.find((c) => c.name === val);
                                                                    handleUpdateItem(originalIndex, 'consultantEmail', consultant ? consultant.email : '');
                                                                }}
                                                                className="w-full"
                                                                popoverClassName="max-h-72 min-w-[210px]"
                                                                triggerClassName={cx(
                                                                    TABLE_SELECT_TRIGGER,
                                                                    isLoan && isUnlockedForMissingConsultant && item.fileStatus === 'Disbursed' && 'border-status-yellow-text ring-1 ring-status-yellow-text/30'
                                                                )}
                                                            >
                                                                {currentCons && !hasCurrentCons && (
                                                                    <BuiSelectItem id={currentCons} textValue={currentCons}>
                                                                        {currentCons}
                                                                    </BuiSelectItem>
                                                                )}
                                                                {isLoan && branchConsultants.map((c) => (
                                                                    <BuiSelectItem key={c.id} id={c.name} textValue={c.name}>
                                                                        {c.name}{isSharju && c.hidden_from_statehead ? ' (Hidden)' : ''}
                                                                    </BuiSelectItem>
                                                                ))}
                                                            </BuiSelect>
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 25. Consultant Email ID */}
                                                <TableCell className="py-2 px-2 align-top">
                                                    <Input
                                                        disabled={isFieldDisabled || !isLoan}
                                                        type="email"
                                                        placeholder={isLoan ? '' : 'N/A'}
                                                        className="h-[34px] text-xs bg-white dark:bg-slate-900/50 dark:border-white/10 dark:text-slate-100 disabled:opacity-50"
                                                        value={isLoan ? (item.consultantEmail || '') : ''}
                                                        onChange={(e) => handleUpdateItem(originalIndex, 'consultantEmail', e.target.value)}
                                                    />
                                                </TableCell>

                                                {/* 26. Rejection Remark */}
                                                <TableCell className="py-2 px-2 align-top">
                                                    <Input
                                                        disabled={isFieldDisabled}
                                                        type="text"
                                                        placeholder="Rejection remark..."
                                                        className="h-[34px] text-xs bg-white dark:bg-slate-900/50 dark:border-white/10 dark:text-slate-100 disabled:opacity-50 min-w-[200px]"
                                                        value={item.rejectionRemark || ''}
                                                        onChange={(e) => handleUpdateItem(originalIndex, 'rejectionRemark', e.target.value)}
                                                    />
                                                </TableCell>

                                                {/* Actions & Quick Shortcuts */}
                                                <TableCell className="py-2 px-3 align-middle text-end">
                                                    {isRowFrozen ? (
                                                        isForex ? (
                                                            <Chip variant="caption" color="cyan" className="gap-1 py-1 select-none">
                                                                <RiLockLine className="size-3 shrink-0" aria-hidden />
                                                                <span>Sold</span>
                                                            </Chip>
                                                        ) : (
                                                            <div className="flex items-center justify-end gap-1.5">
                                                                {isEmiDateCorrectionRow && (
                                                                    <Chip
                                                                        variant="caption"
                                                                        color="yellow"
                                                                        className="gap-1 py-1"
                                                                        title="EMI Date is open for correction for 48 hours from Dec 16, 2026 12:00 PM IST. EMI Date must be later than Disbursement Date."
                                                                    >
                                                                        <RiTimeLine className="size-3 shrink-0" aria-hidden />
                                                                        <span>EMI Open</span>
                                                                    </Chip>
                                                                )}
                                                                <Chip variant="caption" color="lime" className="gap-1 py-1 select-none">
                                                                    <RiLockLine className="size-3 shrink-0" aria-hidden />
                                                                    <span>Disbursed</span>
                                                                </Chip>
                                                            </div>
                                                        )
                                                    ) : (
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            {isLoan && item.fileStatus === 'Disbursed' && !hasEmiDate && (
                                                                <Chip
                                                                    variant="caption"
                                                                    color="yellow"
                                                                    className="gap-1 py-1"
                                                                    title="EMI Date is pending. Select EMI Date to complete disbursement."
                                                                >
                                                                    <RiTimeLine className="size-3 shrink-0" aria-hidden />
                                                                    <span>EMI Pending</span>
                                                                </Chip>
                                                            )}

                                                            {isFullyCompletedDisbursement && isUnlockedForMissingConsultant && (
                                                                <Chip
                                                                    variant="caption"
                                                                    color="yellow"
                                                                    className="gap-1 py-1"
                                                                    title="Unlocked to enter Consultant details. Auto-locks after 120 hours starting Nov 5, 2026 06:00 AM."
                                                                >
                                                                    <RiTimeLine className="size-3 shrink-0" aria-hidden />
                                                                    <span>Connector ({consultantUnlockCountdown})</span>
                                                                </Chip>
                                                            )}

                                                            {isDisbursedDateCorrectionRow && isFieldDisabled && (
                                                                <Chip
                                                                    variant="caption"
                                                                    color="yellow"
                                                                    className="gap-1 py-1"
                                                                    title="Loan Disbursement Date is open for correction for 24 hours from Dec 18, 2026 10:15 AM IST (September 2026 onward)."
                                                                >
                                                                    <RiTimeLine className="size-3 shrink-0" aria-hidden />
                                                                    <span>Disb. Open ({disbursedDateUnlockCountdown})</span>
                                                                </Chip>
                                                            )}

                                                            {isEmiDateCorrectionRow && isFieldDisabled && (
                                                                <Chip
                                                                    variant="caption"
                                                                    color="yellow"
                                                                    className="gap-1 py-1"
                                                                    title="EMI Date is open for correction for 48 hours from Dec 16, 2026 12:00 PM IST. EMI Date must be later than Disbursement Date."
                                                                >
                                                                    <RiTimeLine className="size-3 shrink-0" aria-hidden />
                                                                    <span>EMI Open ({emiDateUnlockCountdown})</span>
                                                                </Chip>
                                                            )}

                                                            {isRepaymentBankBackfillRow && (
                                                                <Chip
                                                                    variant="caption"
                                                                    color="yellow"
                                                                    className="gap-1 py-1"
                                                                    title="Only Repayment Bank is unlocked for 72 hours starting Dec 14, 2026 12:00 PM IST. Select the bank and click Save Record."
                                                                >
                                                                    <RiBankLine className="size-3 shrink-0" aria-hidden />
                                                                    <span>Repayment Bank ({repaymentBankUnlockCountdown})</span>
                                                                </Chip>
                                                            )}

                                                            {canModify && !isRepaymentBankOnlyRow && isForex && item.fileStatus !== 'Sold' && item.fileStatus !== 'Disbursed' && !isFullyCompletedDisbursement && (
                                                                <BuiButton
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="xs"
                                                                    title="Quick Sold: Mark as Sold and record"
                                                                    onClick={() => {
                                                                        handleUpdateItem(originalIndex, 'fileStatus', 'Sold');
                                                                        handleUpdateItem(originalIndex, 'disbursedAmount', Number(item.amount) || 0);
                                                                        handleUpdateItem(originalIndex, 'disbursedDate', item.date || defaultRowDate);
                                                                        handleUpdateItem(originalIndex, '_isSessionEditing', true);
                                                                    }}
                                                                    className="h-6 rounded-md px-2"
                                                                >
                                                                    Sold
                                                                </BuiButton>
                                                            )}

                                                            {canModify && !isRepaymentBankOnlyRow && !isForex && item.category !== 'Insurance' && item.fileStatus !== 'Disbursed' && !isFullyCompletedDisbursement && (
                                                                <BuiButton
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="xs"
                                                                    title="Quick Disburse: Mark as Disbursed and fill date"
                                                                    onClick={() => {
                                                                        handleUpdateItem(originalIndex, 'fileStatus', 'Disbursed');
                                                                        if (!item.disbursedAmount && item.amount) {
                                                                            handleUpdateItem(originalIndex, 'disbursedAmount', item.amount);
                                                                        }
                                                                        if (!item.disbursedDate) {
                                                                            handleUpdateItem(originalIndex, 'disbursedDate', item.date || defaultRowDate);
                                                                        }
                                                                        handleUpdateItem(originalIndex, '_isSessionEditing', true);
                                                                    }}
                                                                    className="h-6 rounded-md px-2"
                                                                >
                                                                    Disburse
                                                                </BuiButton>
                                                            )}

                                                            {canModify && !isRepaymentBankOnlyRow && item.category !== 'Insurance' && item.fileStatus !== 'Customer Reject' && item.fileStatus !== 'Disbursed' && item.fileStatus !== 'Sold' && !isFullyCompletedDisbursement && (
                                                                <BuiButton
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="xs"
                                                                    title="Mark as Customer Reject"
                                                                    onClick={() => {
                                                                        handleUpdateItem(originalIndex, 'fileStatus', 'Customer Reject');
                                                                    }}
                                                                    className="h-6 rounded-md px-2"
                                                                >
                                                                    Reject
                                                                </BuiButton>
                                                            )}

                                                            {canModify && !isRepaymentBankOnlyRow && (
                                                                <BuiButton
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="xs"
                                                                    iconOnly
                                                                    leadingIcon={RiCloseLine}
                                                                    onClick={() => handleRemoveItem(originalIndex)}
                                                                    aria-label="Delete entry"
                                                                    title="Delete entry"
                                                                />
                                                            )}
                                                        </div>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    )}
                </div>

                {/* BoardUI Pagination & Totals Footer */}
                {items.length > 0 && (
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-separator-border bg-background-primary-default px-4 py-2.5">
                        {/* Left: Showing range + BoardUI Rows-per-page Select */}
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="text-caption-1-medium tabular-nums text-text-secondary">
                                Showing{' '}
                                <span className="text-caption-1-semibold text-text-primary">
                                    {filteredItemsWithIndex.length === 0
                                        ? 0
                                        : (safeCurrentPage - 1) * (pageSize === -1 ? filteredItemsWithIndex.length : pageSize) + 1}
                                    –
                                    {pageSize === -1
                                        ? filteredItemsWithIndex.length
                                        : Math.min(safeCurrentPage * pageSize, filteredItemsWithIndex.length)}
                                </span>{' '}
                                of{' '}
                                <span className="text-caption-1-semibold text-text-primary">
                                    {filteredItemsWithIndex.length}
                                </span>
                            </span>

                            <div aria-hidden className="h-4 w-px bg-separator-border" />

                            <div className="flex items-center gap-2">
                                <span className="text-caption-1-medium text-text-tertiary">Rows</span>
                                <BuiSelect
                                    aria-label="Rows per page"
                                    size="sm"
                                    selectedKey={String(pageSize)}
                                    onSelectionChange={(k) => {
                                        setPageSize(Number(k));
                                        setCurrentPage(1);
                                    }}
                                    className="w-[82px]"
                                    triggerClassName="h-7 bg-background-primary-default"
                                >
                                    <BuiSelectItem id="10" textValue="10">10</BuiSelectItem>
                                    <BuiSelectItem id="25" textValue="25">25</BuiSelectItem>
                                    <BuiSelectItem id="50" textValue="50">50</BuiSelectItem>
                                    <BuiSelectItem id="100" textValue="100">100</BuiSelectItem>
                                    <BuiSelectItem id="200" textValue="200">200</BuiSelectItem>
                                    <BuiSelectItem id="-1" textValue={`All (${filteredItemsWithIndex.length})`}>
                                        All ({filteredItemsWithIndex.length})
                                    </BuiSelectItem>
                                </BuiSelect>
                            </div>
                        </div>

                        {/* Center: Official BoardUI Pagination */}
                        <div className="flex items-center justify-center">
                            {totalPages > 1 ? (
                                <BuiPagination
                                    page={safeCurrentPage}
                                    totalPages={totalPages}
                                    onChange={setCurrentPage}
                                    className="w-auto gap-3"
                                />
                            ) : (
                                <nav aria-label="Pagination" className="flex items-center gap-2">
                                    <BuiButton
                                        variant="secondary"
                                        size="small"
                                        leadingIcon={RiArrowLeftLine}
                                        disabled
                                    >
                                        Previous
                                    </BuiButton>
                                    <span
                                        aria-current="page"
                                        className="flex size-8 items-center justify-center rounded-lg border border-border-button-default bg-background-primary-default text-body-medium tabular-nums text-text-primary shadow-xs"
                                    >
                                        1
                                    </span>
                                    <BuiButton
                                        variant="secondary"
                                        size="small"
                                        trailingIcon={RiArrowRightLine}
                                        disabled
                                    >
                                        Next
                                    </BuiButton>
                                </nav>
                            )}
                        </div>

                        {/* Right: Filtered Login & Disbursed Totals */}
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex items-center gap-1.5">
                                <span className="text-caption-1-medium text-text-tertiary">Login</span>
                                <span className="text-body-2-semibold tabular-nums text-text-primary">
                                    ₹{filteredItemsWithIndex.reduce((s, { item }) => s + (Number(item.amount) || 0), 0).toLocaleString('en-IN')}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="text-caption-1-medium text-text-tertiary">Disbursed</span>
                                <span className="text-body-2-semibold tabular-nums text-status-lime-text">
                                    ₹{filteredItemsWithIndex.reduce((s, { item }) => s + (Number(item.disbursedAmount) || 0), 0).toLocaleString('en-IN')}
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </section>
            </div>

            {/* Transfer to Daily Modal */}
            {isTransferModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto" onClick={() => setIsTransferModalOpen(false)}>
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                    <div className="relative bg-white dark:bg-slate-900 rounded-xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Transfer to Daily</h2>
                            <p className="text-sm text-slate-500 mt-1">Select a specific date to transfer these monthly entries into Daily mode.</p>
                        </div>
                        <div className="p-6 flex flex-col gap-5">
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                                    Daily Date
                                </label>
                                <InlineDatePicker
                                    value={transferDate}
                                    onChange={(val) => setTransferDate(val)}
                                    allowClear={false}
                                    placeholder="Select daily date"
                                    className="h-9"
                                />
                            </div>
                        </div>
                        <div className="p-5 flex gap-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                            <Button variant="secondary" onClick={() => setIsTransferModalOpen(false)} className="flex-1">Cancel</Button>
                            <Button onClick={handleTransferToDaily} disabled={!transferDate || isTransferring} className="flex-1 bg-accent-600 hover:bg-accent-700 text-white">
                                {isTransferring ? 'Transferring...' : 'Confirm Transfer'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteModal && (() => {
                const selectedTotal = items.reduce((s, item, idx) => s + (selectedDeleteIndices.has(idx) ? (Number(item.amount) || 0) : 0), 0);
                const selectedCount = selectedDeleteIndices.size;
                const allSelected = selectedCount === items.length;
                const noneSelected = selectedCount === 0;

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto" onClick={() => setShowDeleteModal(false)}>
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                        <div
                            className="relative bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-white/10 shadow-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-white/10 bg-red-50 dark:bg-red-950/30">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-red-100 dark:bg-red-900/50 rounded-lg">
                                        <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-red-900 dark:text-red-100 uppercase tracking-wider">Select Items to Delete</h3>
                                    </div>
                                </div>
                                <button onClick={() => setShowDeleteModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-lg">
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="px-5 pt-3 flex items-center justify-between">
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                    {selectedCount} selected
                                </p>
                                <button
                                    onClick={() => {
                                        if (allSelected) setSelectedDeleteIndices(new Set());
                                        else setSelectedDeleteIndices(new Set(items.map((_, i) => i)));
                                    }}
                                    className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider"
                                >
                                    {allSelected ? 'Deselect All' : 'Select All'}
                                </button>
                            </div>

                            <div className="px-5 pt-3 pb-2 flex-1 overflow-auto">
                                <div className="space-y-2">
                                    {items.map((item, idx) => {
                                        const isSelected = selectedDeleteIndices.has(idx);
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => {
                                                    const next = new Set(selectedDeleteIndices);
                                                    if (isSelected) next.delete(idx); else next.add(idx);
                                                    setSelectedDeleteIndices(next);
                                                }}
                                                className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left ${isSelected ? 'bg-red-50 dark:bg-red-950/20 border-red-300' : 'bg-slate-50 border-slate-200'}`}
                                            >
                                                <span className="text-sm ml-3">₹{Number(item.amount).toLocaleString('en-IN')}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="p-5 border-t border-slate-200 flex gap-3">
                                <Button variant="secondary" onClick={() => setShowDeleteModal(false)} className="flex-1">Cancel</Button>
                                <Button variant="danger" onClick={handleDelete} disabled={isDeleting || noneSelected} className="flex-1">Delete</Button>
                            </div>
                        </div>
                    </div>
                );
            })()}


            {/* Staff Name Resolution Dialog (Bulk Upload) */}

            <ColumnMappingDialog
                open={isMappingDialogOpen}
                headers={rawHeaders}
                onConfirm={handleMappingConfirm}
                onCancel={() => { setIsMappingDialogOpen(false); setIsParsing(false); setUploadProgress(0); }}
            />

            {/* Staff Name Resolution Dialog (Bulk Upload) */}
            {isResolutionDialogOpen && (
                <StaffNameResolutionDialog
                    rawItems={pendingParsed}
                    orgMembers={orgMembers}
                    branches={branches}
                    activeBranchName={activeBranchName}
                    onConfirm={(_mappings, resolvedItems) => {
                        setIsResolutionDialogOpen(false);
                        setStagedItems(resolvedItems.map(normalizeItem));
                        setIsStagingModalOpen(true);
                    }}
                    onCancel={() => {
                        setIsResolutionDialogOpen(false);
                        setPendingParsed([]);
                        setStagedFile(null);
                    }}
                />
            )}

            {/* Staging Modal */}
            {isStagingModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 pointer-events-auto bg-black/80 backdrop-blur-sm">
                    <div className="relative bg-white dark:bg-slate-900 rounded-xl w-full max-w-[95vw] h-[90vh] flex flex-col shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-200 dark:border-white/10 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                    <Layers className="text-indigo-500" /> Data Staging & Review
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                    Review and correct the extracted data. Rows will be saved to their specific Login Date.
                                </p>
                            </div>
                            <button onClick={() => { setIsStagingModalOpen(false); setStagedItems([]); setStagedFile(null); }} className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-auto p-0">
                            <Table>
                                <TableHeader className="bg-slate-50 dark:bg-slate-900/50 sticky top-0 z-10 shadow-sm backdrop-blur-md">
                                    <TableRow className="border-b border-slate-200 dark:border-white/10 hover:bg-transparent">
                                        <TableHead className="min-w-[260px] font-bold text-[10px] uppercase tracking-wider text-slate-500">1. Customer Name *</TableHead>
                                        <TableHead className="min-w-[210px] font-bold text-[10px] uppercase tracking-wider text-slate-500">2. Category *</TableHead>
                                        <TableHead className="min-w-[230px] font-bold text-[10px] uppercase tracking-wider text-slate-500">3. Product *</TableHead>
                                        <TableHead className="min-w-[230px] font-bold text-[10px] uppercase tracking-wider text-slate-500">4. Login Amount (₹) *</TableHead>
                                        <TableHead className="min-w-[260px] font-bold text-[10px] uppercase tracking-wider text-slate-500">5. Staff Name *</TableHead>
                                        <TableHead className="min-w-[200px] font-bold text-[10px] uppercase tracking-wider text-slate-500">6. Login Date</TableHead>
                                        <TableHead className="min-w-[250px] font-bold text-[10px] uppercase tracking-wider text-slate-500">7. Relationship Manager Name</TableHead>
                                        <TableHead className="min-w-[240px] font-bold text-[10px] uppercase tracking-wider text-slate-500">8. Tracking Number</TableHead>
                                        <TableHead className="min-w-[230px] font-bold text-[10px] uppercase tracking-wider text-slate-500">9. Channel Partner *</TableHead>
                                        <TableHead className="min-w-[200px] font-bold text-[10px] uppercase tracking-wider text-slate-500">10. Branch Location</TableHead>
                                        <TableHead className="min-w-[210px] font-bold text-[10px] uppercase tracking-wider text-slate-500">11. Customer DOB</TableHead>
                                        <TableHead className="min-w-[210px] font-bold text-[10px] uppercase tracking-wider text-slate-500">12. Customer Phone No.</TableHead>
                                        <TableHead className="min-w-[240px] font-bold text-[10px] uppercase tracking-wider text-slate-500">13. Customer Email ID</TableHead>
                                        <TableHead className="min-w-[280px] font-bold text-[10px] uppercase tracking-wider text-slate-500">14. Customer Address</TableHead>
                                        <TableHead className="min-w-[240px] font-bold text-[10px] uppercase tracking-wider text-slate-500">15. Firm Name</TableHead>
                                        <TableHead className="min-w-[210px] font-bold text-[10px] uppercase tracking-wider text-slate-500">16. File Status *</TableHead>
                                        <TableHead className="min-w-[220px] font-bold text-[10px] uppercase tracking-wider text-slate-500">17. Sanctioned (₹)</TableHead>
                                        <TableHead className="min-w-[220px] font-bold text-[10px] uppercase tracking-wider text-slate-500">18. Disbursed (₹)</TableHead>
                                        <TableHead className="min-w-[210px] font-bold text-[10px] uppercase tracking-wider text-slate-500">19. Disbursed Dt</TableHead>
                                        <TableHead className="min-w-[210px] font-bold text-[10px] uppercase tracking-wider text-slate-500">20. EMI Date</TableHead>
                                        <TableHead className="min-w-[240px] font-bold text-[10px] uppercase tracking-wider text-slate-500">21. Repayment Bank</TableHead>
                                        <TableHead className="min-w-[230px] font-bold text-[10px] uppercase tracking-wider text-slate-500">22. Manager Name</TableHead>
                                        <TableHead className="min-w-[230px] font-bold text-[10px] uppercase tracking-wider text-slate-500">23. Consultant</TableHead>
                                        <TableHead className="min-w-[240px] font-bold text-[10px] uppercase tracking-wider text-slate-500">24. Consultant Email ID</TableHead>
                                        <TableHead className="min-w-[240px] font-bold text-[10px] uppercase tracking-wider text-slate-500">25. Rejection Remark</TableHead>
                                        <TableHead className="w-[50px]"></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {stagedItems.map((item, index) => {
                                        const handleUpdate = (key: string, val: any) => {
                                            const arr = [...stagedItems];
                                            const nextVal = key === 'customerName' ? formatCustomerName(String(val || '')) : val;
                                            arr[index] = { ...arr[index], [key]: nextVal };
                                            if (key === 'customerName') {
                                                const scopedList = getScopedCustomers(arr[index].branchLocation);
                                                const matchedCustomer =
                                                    scopedList.find(c => formatCustomerName(String(c.customer_name || ''), true) === String(nextVal || '').trim()) ||
                                                    customerRecords.find(c => formatCustomerName(String(c.customer_name || ''), true) === String(nextVal || '').trim());
                                                if (matchedCustomer) {
                                                    const cleanPhone = String(matchedCustomer.phone_number || '').replace(/\D/g, '');
                                                    const cleanEmail = matchedCustomer.email_id && matchedCustomer.email_id !== 'N/A'
                                                        ? String(matchedCustomer.email_id).trim()
                                                        : '';
                                                    const cleanCity = matchedCustomer.city && matchedCustomer.city !== 'N/A'
                                                        ? String(matchedCustomer.city).trim()
                                                        : '';
                                                    if (cleanPhone) arr[index].phoneNumber = cleanPhone;
                                                    arr[index].emailId = cleanEmail;

                                                    // Compile detailed full address from address, landmark, city, district, state, and pincode
                                                    const addressTokens = [
                                                        matchedCustomer.address && matchedCustomer.address !== 'N/A' ? String(matchedCustomer.address).trim() : '',
                                                        matchedCustomer.current_address_landmark && matchedCustomer.current_address_landmark !== 'N/A' ? `Near ${String(matchedCustomer.current_address_landmark).trim()}` : '',
                                                        matchedCustomer.city && matchedCustomer.city !== 'N/A' && matchedCustomer.city !== matchedCustomer.address ? String(matchedCustomer.city).trim() : '',
                                                        matchedCustomer.district && matchedCustomer.district !== 'N/A' && matchedCustomer.district !== matchedCustomer.city ? String(matchedCustomer.district).trim() : '',
                                                        matchedCustomer.state && matchedCustomer.state !== 'N/A' ? String(matchedCustomer.state).trim() : '',
                                                        matchedCustomer.pincode && matchedCustomer.pincode !== 'N/A' ? `PIN: ${String(matchedCustomer.pincode).trim()}` : ''
                                                    ].filter(Boolean);

                                                    const detailedCustomerAddress = addressTokens.length > 0
                                                        ? addressTokens.join(', ')
                                                        : (matchedCustomer.address && matchedCustomer.address !== 'N/A' ? String(matchedCustomer.address).trim() : cleanCity);

                                                    if (detailedCustomerAddress) arr[index].customerAddress = detailedCustomerAddress;
                                                    if (matchedCustomer.company_name && matchedCustomer.company_name !== 'N/A') {
                                                        arr[index].firmName = String(matchedCustomer.company_name).trim();
                                                    }

                                                    // Auto-populate Category, Product, Amount
                                                    const targetCat = matchedCustomer.category || mapCustomerTypeToCategory(matchedCustomer.customer_type);
                                                    if (targetCat) {
                                                        arr[index].category = targetCat;
                                                        if (targetCat !== 'Loan') {
                                                            arr[index].consultantName = '';
                                                            arr[index].consultantEmail = '';
                                                        }
                                                        if (targetCat === 'Insurance') {
                                                            arr[index].fileStatus = arr[index].fileStatus || '';
                                                        } else if (targetCat === 'Forex') {
                                                            arr[index].fileStatus = arr[index].fileStatus || 'Sold';
                                                            arr[index].fileLogin = arr[index].fileLogin || 'Online';
                                                        } else {
                                                            arr[index].fileStatus = arr[index].fileStatus || 'Login';
                                                        }
                                                    }
                                                    if (matchedCustomer.product) {
                                                        arr[index].product = matchedCustomer.product;
                                                    }
                                                    if (matchedCustomer.amount != null && matchedCustomer.amount !== '') {
                                                        arr[index].amount = Number(matchedCustomer.amount) || 0;
                                                    }
                                                }
                                            }
                                            if (key === 'category') {
                                                arr[index].product = '';
                                                if (val !== 'Loan') {
                                                    arr[index].consultantName = '';
                                                    arr[index].consultantEmail = '';
                                                }
                                                if (val === 'Insurance') {
                                                    arr[index].fileStatus = '';
                                                } else if (val === 'Forex') {
                                                    arr[index].fileStatus = 'Sold';
                                                    arr[index].fileLogin = 'Online';
                                                    arr[index].channel = 'SIROI';
                                                    arr[index].disbursedAmount = Number(arr[index].amount) || 0;
                                                    arr[index].disbursedDate = arr[index].date || dateStr;
                                                    arr[index].emiDate = '';
                                                    arr[index].sanctionedAmount = 0;
                                                    arr[index].repaymentBank = '';
                                                } else {
                                                    if (['Issued', 'POLICY ISSUED', 'Not Issued', 'Sold'].includes(arr[index].fileStatus || '')) {
                                                        arr[index].fileStatus = '';
                                                    }
                                                }
                                            }

                                            if (key === 'product') {
                                                if (arr[index].category === 'Loan' && (val === 'Housing Loan/LAP' || val === 'Mortgage' || val === 'Home Loan')) {
                                                    arr[index].fileLogin = 'lead force';
                                                    if (arr[index].channel !== 'Bank of Baroda' && arr[index].channel !== 'Punjab & Sind Bank' && arr[index].channel !== 'BANK OF INDIA') {
                                                        arr[index].channel = '';
                                                    }
                                                }
                                            }

                                            if (arr[index].category === 'Insurance') {
                                                if (key === 'fileStatus') {
                                                    if (val === 'Issued') {
                                                        arr[index].disbursedAmount = arr[index].amount;
                                                    } else if (val === 'Not Issued') {
                                                        arr[index].disbursedAmount = 0;
                                                    }
                                                }
                                                if (key === 'amount' && arr[index].fileStatus === 'Issued') {
                                                    arr[index].disbursedAmount = Number(val) || 0;
                                                }
                                            }

                                            if (arr[index].category === 'Forex') {
                                                if (key === 'amount') {
                                                    arr[index].disbursedAmount = Number(val) || 0;
                                                }
                                                if (key === 'date') {
                                                    arr[index].disbursedDate = val;
                                                }
                                                if (key === 'fileStatus' && (val === 'Sold' || val === 'Disbursed')) {
                                                    arr[index].disbursedAmount = Number(arr[index].amount) || 0;
                                                    arr[index].disbursedDate = arr[index].date || dateStr;
                                                }
                                            }

                                            setStagedItems(arr);
                                        };
                                        const handleRemove = () => setStagedItems(stagedItems.filter((_, i) => i !== index));

                                        return (
                                            <TableRow key={index} className="group border-b border-slate-100 dark:border-white/5 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                                                {/* 1. Customer Name */}
                                                <TableCell className="p-2">
                                                    {(() => {
                                                        const stagedEffectiveDate = item.date || dateStr;
                                                        const isCustomerDropdownActive = entryMode === 'daily'
                                                            ? stagedEffectiveDate >= '2026-11-16'
                                                            : dateStr >= '2026-11';
                                                        if (isCustomerDropdownActive) {
                                                            const customerOpts = getScopedCustomerOptions(item.branchLocation);
                                                            return (
                                                                <CustomerSearchSelect
                                                                    value={item.customerName || ''}
                                                                    onChange={(val) => handleUpdate('customerName', val)}
                                                                    options={customerOpts}
                                                                    isInvalid={!item.customerName}
                                                                    placeholder="Select customer"
                                                                    searchPlaceholder="Search customer..."
                                                                    size="sm"
                                                                    triggerClassName="h-8"
                                                                    ariaLabel="Customer Name"
                                                                />
                                                            );
                                                        }
                                                        return (
                                                            <Input value={item.customerName || ''} onChange={e => handleUpdate('customerName', e.target.value)} placeholder="Customer..." className={`h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700 ${!item.customerName ? 'border-red-500 border' : ''}`} />
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 2. Category */}
                                                <TableCell className="p-2">
                                                    <AppSelect
                                                        value={item.category || ''}
                                                        onChange={val => handleUpdate('category', val)}
                                                        options={['Loan', 'Insurance', 'Forex', 'Consultancy', 'Investments'].map(c => ({ id: c, name: c === 'Consultancy' ? 'Consulting' : c }))}
                                                        placeholder="Category"
                                                        buttonClassName={`w-full flex items-center justify-between h-8 px-2 text-xs rounded-md bg-transparent border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white ${!item.category ? 'border border-red-500' : 'border'}`}
                                                    />
                                                </TableCell>

                                                {/* 3. Product */}
                                                <TableCell className="p-2">
                                                    <AppSelect
                                                        value={item.product || ''}
                                                        onChange={val => handleUpdate('product', val)}
                                                        options={allowedProducts(item.category).map((p: any) => ({ id: p.name, name: p.name }))}
                                                        placeholder="Product"
                                                        buttonClassName={`w-[100px] flex items-center justify-between h-8 px-2 text-xs rounded-md bg-transparent border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white ${!item.product ? 'border border-red-500' : 'border'}`}
                                                    />
                                                </TableCell>

                                                {/* 4. Login Amount */}
                                                <TableCell className="p-2">
                                                    <NumericFormat
                                                        value={item.amount === 0 ? '' : item.amount}
                                                        thousandSeparator=","
                                                        thousandsGroupStyle="lakh"
                                                        onValueChange={(vals) => handleUpdate('amount', vals.floatValue || 0)}
                                                        customInput={Input}
                                                        placeholder="₹"
                                                        className={`h-8 text-xs font-medium text-right bg-transparent border-slate-200 dark:border-slate-700 ${!item.amount ? 'border-red-500 border' : ''}`}
                                                    />
                                                </TableCell>

                                                {/* 5. Staff Name */}
                                                <TableCell className="p-2">
                                                    {(() => {
                                                        const rowBranchName = item.branchLocation || activeBranchName;
                                                        const rowStaff = orgMembers.filter(m => {
                                                            if (!m.branch) return false;
                                                            const mB = m.branch.toLowerCase();
                                                            const rB = rowBranchName.toLowerCase();
                                                            return mB.includes(rB) || rB.includes(mB);
                                                        });
                                                        return rowStaff.length > 0 ? (
                                                            <select
                                                                value={item.staffName || ''}
                                                                onChange={e => handleUpdate('staffName', e.target.value)}
                                                                className={`w-full h-8 text-xs rounded-md px-2 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white border outline-none focus:ring-1 focus:ring-indigo-500 ${!item.staffName ? 'border-red-500' : 'border-slate-200 dark:border-slate-700'
                                                                    }`}
                                                            >
                                                                <option value="">— Select Staff —</option>
                                                                {rowStaff.map(m => (
                                                                    <option key={m.id} value={m.name}>{m.name}</option>
                                                                ))}
                                                            </select>
                                                        ) : (
                                                            <Input
                                                                value={item.staffName || ''}
                                                                onChange={e => handleUpdate('staffName', e.target.value)}
                                                                placeholder="Staff Name..."
                                                                className={`h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700 ${!item.staffName ? 'border-red-500 border' : ''}`}
                                                            />
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 6. Login Date */}
                                                <TableCell className="p-2"><InlineDatePicker value={item.date || ''} onChange={(val: string) => handleUpdate('date', val)} className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" /></TableCell>

                                                {/* 7. RM Name */}
                                                <TableCell className="p-2"><Input value={item.relationshipManagerName || ''} onChange={e => handleUpdate('relationshipManagerName', e.target.value)} placeholder="RM Name..." className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" /></TableCell>



                                                {/* 10. Tracking Number */}
                                                <TableCell className="p-2"><Input value={item.trackingNumber || ''} onChange={e => handleUpdate('trackingNumber', e.target.value)} placeholder="Track No..." className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" /></TableCell>

                                                {/* 11. Channel Partner */}
                                                <TableCell className="p-2">
                                                    <AppSelect
                                                        value={item.channel || ''}
                                                        onChange={val => handleUpdate('channel', val)}
                                                        options={item.category === 'Insurance'
                                                            ? ['Bajaj Allianz', 'Aditya Birla', 'LIC', 'ICICI Lombard', 'Niva Bupa', 'Tata AIG', 'Manipal Cigna', 'Star Health', 'Care Health', 'SBI', 'Magma', 'Galaxy Health', 'SIROI', 'Bank of Baroda', 'Punjab & Sind Bank', 'BANK OF INDIA'].map(c => ({ id: c, name: c }))
                                                            : item.category === 'Forex' ? [{ id: 'SIROI', name: 'SIROI' }]
                                                                : (item.category === 'Loan' && (item.product === 'Housing Loan/LAP' || item.product === 'Mortgage' || item.product === 'Home Loan')) ? ['Bank of Baroda', 'Punjab & Sind Bank', 'BANK OF INDIA'].map(c => ({ id: c, name: c }))
                                                                    : channels.map((c: any) => ({ id: c.name, name: c.name }))
                                                        }
                                                        placeholder="Channel"
                                                        buttonClassName={`w-[100px] flex items-center justify-between h-8 px-2 text-xs rounded-md bg-transparent border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white ${!item.channel && (item.category === 'Loan' || (!item.category && item.product)) ? 'border border-red-500' : 'border'}`}
                                                    />
                                                </TableCell>

                                                {/* 12. Branch Location */}
                                                <TableCell className="p-2">
                                                    <BranchSelect
                                                        value={item.branchLocation || ''}
                                                        onChange={val => handleUpdate('branchLocation', val)}
                                                        branches={branches}
                                                        valueField="name"
                                                        className="w-[120px]"
                                                    />
                                                </TableCell>

                                                {/* 13. DOB */}
                                                <TableCell className="p-2"><InlineDatePicker value={item.customerDOB || ''} onChange={(val: string) => handleUpdate('customerDOB', val)} className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" /></TableCell>

                                                {/* 14. Phone No. */}
                                                <TableCell className="p-2"><Input value={item.phoneNumber || ''} onChange={e => handleUpdate('phoneNumber', e.target.value.replace(/\D/g, ''))} placeholder="Phone..." className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" /></TableCell>

                                                {/* 15. Email ID */}
                                                <TableCell className="p-2"><Input type="email" value={item.emailId || ''} onChange={e => handleUpdate('emailId', e.target.value)} placeholder="Email..." className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" /></TableCell>

                                                {/* 16. Address */}
                                                <TableCell className="p-2"><Input value={item.customerAddress || ''} onChange={e => handleUpdate('customerAddress', e.target.value)} placeholder="Address..." className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" /></TableCell>

                                                {/* 17. Firm Name */}
                                                <TableCell className="p-2"><Input value={item.firmName || ''} onChange={e => handleUpdate('firmName', e.target.value)} placeholder="Firm Name..." className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" /></TableCell>

                                                {/* 18. File Status */}
                                                <TableCell className="p-2">
                                                    <AppSelect
                                                        value={item.fileStatus || (item.category === 'Forex' ? 'Sold' : '')}
                                                        onChange={val => handleUpdate('fileStatus', val)}
                                                        options={item.category === 'Insurance'
                                                            ? ['Issued', 'Not Issued'].map(c => ({ id: c, name: c }))
                                                            : item.category === 'Forex'
                                                                ? ['Sold', 'Login', 'Customer Reject', 'Rejected'].map(c => ({ id: c, name: c }))
                                                                : item.category === 'Loan'
                                                                    ? ['Login', 'Underwriting', 'Sanctioned', 'Disbursed', 'Customer Reject', 'Rejected'].map(c => ({ id: c, name: c }))
                                                                    : ['Login', 'Processing', 'Sanctioned', 'Disbursed', 'Customer Reject', 'Rejected'].map(c => ({ id: c, name: c }))
                                                        }
                                                        placeholder="Status"
                                                        buttonClassName={`w-[90px] flex items-center justify-between h-8 px-2 text-xs rounded-md bg-transparent border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white ${!item.fileStatus ? 'border border-red-500' : 'border'}`}
                                                    />
                                                </TableCell>

                                                {/* 19. Sanctioned (₹) */}
                                                <TableCell className="p-2">
                                                    <NumericFormat
                                                        disabled={item.category === 'Forex'}
                                                        value={item.category === 'Forex' ? '' : (item.sanctionedAmount === 0 ? '' : item.sanctionedAmount)}
                                                        thousandSeparator=","
                                                        thousandsGroupStyle="lakh"
                                                        onValueChange={(vals) => handleUpdate('sanctionedAmount', vals.floatValue || 0)}
                                                        customInput={Input}
                                                        placeholder={item.category === 'Forex' ? "N/A" : "₹"}
                                                        className="h-8 text-xs font-medium text-right bg-transparent border-slate-200 dark:border-slate-700 disabled:opacity-50"
                                                    />
                                                </TableCell>

                                                {/* 20. Disbursed (₹) */}
                                                <TableCell className="p-2">
                                                    <NumericFormat
                                                        disabled={item.category === 'Forex'}
                                                        value={item.category === 'Forex' ? (item.amount || '') : (item.disbursedAmount === 0 ? '' : item.disbursedAmount)}
                                                        thousandSeparator=","
                                                        thousandsGroupStyle="lakh"
                                                        onValueChange={(vals) => handleUpdate('disbursedAmount', vals.floatValue || 0)}
                                                        customInput={Input}
                                                        placeholder={item.category === 'Forex' ? "Auto (Login Amt)" : "₹"}
                                                        className="h-8 text-xs font-medium text-right bg-transparent border-slate-200 dark:border-slate-700 disabled:opacity-50"
                                                    />
                                                </TableCell>

                                                {/* 21. Disbursed Dt */}
                                                <TableCell className="p-2"><InlineDatePicker disabled={item.category === 'Forex'} value={item.category === 'Forex' ? (item.date || dateStr) : (item.disbursedDate || '')} onChange={(val: string) => handleUpdate('disbursedDate', val)} className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700 disabled:opacity-50" /></TableCell>

                                                {/* 22. EMI Date */}
                                                <TableCell className="p-2"><InlineDatePicker disabled={item.category === 'Forex'} value={item.category === 'Forex' ? '' : (item.emiDate || '')} onChange={(val: string) => handleUpdate('emiDate', val)} className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700 disabled:opacity-50" /></TableCell>

                                                {/* 23. Repayment Bank — BoardUI Select with Bank Logos */}
                                                <TableCell className="p-2">
                                                    {(() => {
                                                        const stagedBank = item.category === 'Forex' ? '' : (item.repaymentBank || '').trim();
                                                        const bankList = stagedBank && !REPAYMENT_BANKS.includes(stagedBank)
                                                            ? [stagedBank, ...REPAYMENT_BANKS]
                                                            : REPAYMENT_BANKS;
                                                        return (
                                                            <BuiSelect
                                                                aria-label="Repayment Bank"
                                                                size="sm"
                                                                placeholder={item.category === 'Forex' ? 'N/A' : 'Select bank...'}
                                                                isDisabled={item.category === 'Forex'}
                                                                selectedKey={stagedBank || null}
                                                                onSelectionChange={(k) => handleUpdate('repaymentBank', String(k))}
                                                                className="w-full min-w-[200px]"
                                                                popoverClassName="min-w-[250px]"
                                                                triggerClassName={TABLE_SELECT_TRIGGER}
                                                                renderValue={
                                                                    stagedBank
                                                                        ? () => (
                                                                              <span className="inline-flex items-center gap-2 min-w-0">
                                                                                  <BankLogoBadge name={stagedBank} />
                                                                                  <span className="truncate">{stagedBank}</span>
                                                                              </span>
                                                                          )
                                                                        : undefined
                                                                }
                                                            >
                                                                {bankList.map((bank) => (
                                                                    <BuiSelectItem key={bank} id={bank} textValue={bank}>
                                                                        <span className="inline-flex items-center gap-2">
                                                                            <BankLogoBadge name={bank} />
                                                                            <span>{bank}</span>
                                                                        </span>
                                                                    </BuiSelectItem>
                                                                ))}
                                                            </BuiSelect>
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 24. Manager Name */}
                                                <TableCell className="p-2">
                                                    {(() => {
                                                        const managers = getLocationEmployees(item.branchLocation);
                                                        return managers.length > 0 ? (
                                                            <select
                                                                value={item.managerName || ''}
                                                                onChange={e => handleUpdate('managerName', e.target.value)}
                                                                className="w-full h-8 text-xs rounded-md px-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-white border outline-none focus:ring-1 focus:ring-indigo-500 border-slate-200 dark:border-slate-700"
                                                            >
                                                                <option value="">— Manager —</option>
                                                                {item.managerName && !managers.includes(item.managerName) && (
                                                                    <option value={item.managerName}>{item.managerName}</option>
                                                                )}
                                                                {managers.map(name => (
                                                                    <option key={name} value={name}>{name}</option>
                                                                ))}
                                                            </select>
                                                        ) : (
                                                            <Input value={item.managerName || ''} onChange={e => handleUpdate('managerName', e.target.value)} placeholder="Manager..." className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700" />
                                                        );
                                                    })()}
                                                </TableCell>

                                                {/* 25. Consultant Name */}
                                                <TableCell className="p-2">
                                                    <select
                                                        disabled={item.category !== 'Loan'}
                                                        value={item.category === 'Loan' ? (item.consultantName || '') : ''}
                                                        onChange={e => {
                                                            handleUpdate('consultantName', e.target.value);
                                                            const consultant = consultants.find(c => c.name === e.target.value);
                                                            if (consultant) {
                                                                handleUpdate('consultantEmail', consultant.email);
                                                            } else {
                                                                handleUpdate('consultantEmail', '');
                                                            }
                                                        }}
                                                        className="w-full h-8 text-xs rounded-md px-2 bg-transparent text-slate-900 dark:text-white border outline-none focus:ring-1 focus:ring-indigo-500 border-slate-200 dark:border-slate-700 disabled:opacity-50"
                                                    >
                                                        <option value="">{item.category === 'Loan' ? '— Select —' : 'N/A'}</option>
                                                        {item.category === 'Loan' && consultants
                                                            .filter(c => isSharju || !c.hidden_from_statehead)
                                                            .map(c => (
                                                                <option key={c.id} value={c.name} className="bg-slate-800 text-white">
                                                                    {c.name}{isSharju && c.hidden_from_statehead ? ' (Hidden)' : ''}
                                                                </option>
                                                            ))}
                                                    </select>
                                                </TableCell>

                                                {/* 25. Consultant Email ID */}
                                                <TableCell className="p-2"><Input type="email" disabled={item.category !== 'Loan'} value={item.category === 'Loan' ? (item.consultantEmail || '') : ''} onChange={e => handleUpdate('consultantEmail', e.target.value)} placeholder={item.category === 'Loan' ? "Consultant Email..." : "N/A"} className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700 disabled:opacity-50" /></TableCell>

                                                {/* 26. Rejection Remark */}
                                                <TableCell className="p-2"><Input type="text" value={item.rejectionRemark || ''} onChange={e => handleUpdate('rejectionRemark', e.target.value)} placeholder="Rejection remark..." className="h-8 text-xs bg-transparent border-slate-200 dark:border-slate-700 min-w-[200px]" /></TableCell>

                                                <TableCell className="p-2 text-right">
                                                    <button onClick={handleRemove} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-md transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={14} /></button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="p-6 border-t border-slate-200 dark:border-white/10 flex flex-col md:flex-row justify-between items-center gap-4 bg-slate-50 dark:bg-slate-800/50">
                            <div className="flex items-center gap-3 w-full md:w-auto">
                                <Input
                                    placeholder="Your Name *"
                                    value={lodgeName}
                                    onChange={e => setLodgeName(e.target.value)}
                                    className="bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-xs w-full md:w-48"
                                />
                                <Input
                                    placeholder="Your @siroiforex.com Email *"
                                    value={lodgeEmail}
                                    onChange={e => setLodgeEmail(e.target.value)}
                                    className="bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-xs w-full md:w-56"
                                />
                            </div>
                            <div className="flex gap-3 w-full md:w-auto">
                                {error && <div className="text-xs text-red-500 font-bold bg-white dark:bg-slate-900 border border-red-500/20 px-4 py-2 rounded shadow-sm w-full mb-3">{error}</div>}
                                <Button variant="secondary" onClick={() => { setIsStagingModalOpen(false); setStagedItems([]); setStagedFile(null); }}>Discard</Button>
                                <Button onClick={handleBulkSubmit} disabled={isBulkSubmitting || stagedItems.length === 0 || !lodgeName || !lodgeEmail.endsWith('@siroiforex.com')} className="bg-indigo-600 hover:bg-indigo-700 text-white min-w-[160px]">
                                    {isBulkSubmitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Lodging...</> : <><Save className="w-4 h-4 mr-2" /> Approve & Lodge</>}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Context Modal */}
            {showContextModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-auto" onClick={() => setShowContextModal(false)}>
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                    <div className="relative bg-white dark:bg-slate-900 rounded-xl w-full max-w-md overflow-hidden flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                            <h2 className="text-xl font-bold text-slate-800 dark:text-white">Start New Entry</h2>
                            <p className="text-sm text-slate-500 mt-1">Please confirm your session parameters before logging data.</p>
                        </div>
                        <div className="p-6 flex flex-col gap-5 bg-slate-50 dark:bg-slate-900/50">
                            {/* Branch Selector (Admin Only) */}
                            {user?.role === 'admin' && (
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                                        Branch Name
                                    </label>
                                    <select
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 text-sm rounded-md text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                        value={adminSelectedBranch}
                                        onChange={(e) => setAdminSelectedBranch(e.target.value)}
                                    >
                                        {branches.filter(b => b.name !== 'HO' && b.name !== 'Test Branch').map(b => (
                                            <option key={b.id} value={b.id}>{b.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Tracking Mode */}
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                                    Tracking Mode
                                </label>
                                <div className="flex bg-slate-200 dark:bg-slate-800 p-1 rounded-md">
                                    <button
                                        className={`flex-1 text-xs font-bold py-2 rounded-md uppercase tracking-widest transition-colors ${entryMode === 'monthly' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                        onClick={() => {
                                            setEntryMode('monthly');
                                            setDateStr('2026-04-01');
                                        }}
                                    >
                                        Monthly
                                    </button>
                                    <button
                                        className={`flex-1 text-xs font-bold py-2 rounded-md uppercase tracking-widest transition-colors ${entryMode === 'daily' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                        onClick={() => {
                                            setEntryMode('daily');
                                            const today = new Date().toISOString().split('T')[0];
                                            setDateStr(today >= '2026-01-01' ? today : '2026-01-01');
                                        }}
                                    >
                                        Daily
                                    </button>
                                </div>
                            </div>

                            {/* Date Context */}
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">
                                    Date
                                </label>
                                {entryMode === 'monthly' ? (
                                    <MonthPicker
                                        value={dateStr.substring(0, 7)}
                                        onChange={(val) => setDateStr(val + '-01')}
                                        buttonClassName="w-full h-10 px-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                                    />
                                ) : (
                                    <InlineDatePicker
                                        min="2026-01-01"
                                        value={dateStr}
                                        onChange={setDateStr}
                                        className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 w-full"
                                    />
                                )}
                            </div>

                        </div>
                        <div className="p-5 flex gap-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                            <Button variant="secondary" onClick={() => setShowContextModal(false)} className="flex-1">Cancel</Button>
                            <Button onClick={() => { setShowContextModal(false); if (items.length === 0) handleAddItem(); }} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg">Start Entry</Button>
                        </div>
                    </div>
                </div>
            )}

            {/* BoardUI Daily Projection Modal */}
            <DailyProjectionModal
                isOpen={isProjectionModalOpen}
                onOpenChange={setIsProjectionModalOpen}
                dateStr={dateStr}
                branchName={resolvedBranchDisplay}
                projectionInputs={projectionInputs}
                onChangeInput={(cat, amt) =>
                    setProjectionInputs((prev) => ({ ...prev, [cat]: amt }))
                }
                onResetAll={() =>
                    setProjectionInputs((prev) => {
                        const cleared: Record<string, number> = {};
                        Object.keys(prev).forEach((k) => {
                            cleared[k] = 0;
                        });
                        return cleared;
                    })
                }
                projectionReason={projectionReason}
                onChangeReason={setProjectionReason}
                isProjectionLodged={isProjectionLodged}
                lodgedProjectionAmount={lodgedProjectionAmount}
                isLodging={isLodgingProjection}
                isBackdoor={isBackdoor}
                onSubmit={handleLodgeProjection}
            />

            {/* BoardUI 48-Hour EMI Date Correction Notice Popup (Branch Users) */}
            <BuiModal
                isOpen={showRepaymentBankWindowModal}
                onOpenChange={setShowRepaymentBankWindowModal}
                size="md"
            >
                {({ close }) => (
                    <>
                        <BuiModalHeader
                            icon={RiTimeLine}
                            tone="primary"
                            title="Loan Disbursement Date Open (24 Hours)"
                            description="Correct Loan Disbursement Dates from September 2026 onward before the window auto-locks."
                        />
                        <BuiModalBody className="flex flex-col gap-4 px-6">
                            <p className="text-body-2-regular text-text-secondary">
                                Only Loan <strong className="text-body-2-medium text-text-primary">Disbursement Dates from September 2026 onward</strong> are temporarily unlocked for correction for{' '}
                                <strong className="text-body-2-medium text-text-primary">24 hours</strong> starting from{' '}
                                <strong className="text-body-2-medium text-text-primary">10:15 AM on 18 December 2026</strong>.
                            </p>

                            <div className="flex flex-col gap-2.5 rounded-2xl border border-separator-border bg-background-secondary-default p-4">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-caption-1-medium text-text-tertiary">Window opens</span>
                                    <span className="text-body-2-medium tabular-nums text-text-primary">
                                        18 Dec 2026, 10:15 AM IST
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-caption-1-medium text-text-tertiary">Auto-locks on</span>
                                    <span className="text-body-2-medium tabular-nums text-text-primary">
                                        19 Dec 2026, 10:15 AM IST
                                    </span>
                                </div>
                                {disbursedDateUnlockCountdown && (
                                    <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                                        <span className="text-caption-1-medium text-text-tertiary">Time remaining</span>
                                        <Chip variant="caption" color="yellow" className="gap-1">
                                            <RiTimeLine className="size-3 shrink-0" aria-hidden />
                                            <span className="tabular-nums">{disbursedDateUnlockCountdown}</span>
                                        </Chip>
                                    </div>
                                )}
                            </div>

                            <p className="text-caption-1-regular text-text-tertiary">
                                <strong className="text-caption-1-semibold text-text-secondary">Important:</strong> Only the <strong className="text-caption-1-semibold text-text-secondary">Disbursement Date</strong> field on Loan rows from September 2026 onward is unlocked (all other locked fields stay locked). Every <strong className="text-caption-1-semibold text-text-secondary">EMI Date</strong> must still be strictly later than the Disbursement Date. Remember to click <strong className="text-caption-1-semibold text-text-secondary">Save Record</strong> after updating.
                            </p>
                        </BuiModalBody>
                        <BuiModalFooter>
                            <BuiButton variant="primary" size="small" onClick={close} className="w-full sm:w-auto">
                                Got it, Proceed
                            </BuiButton>
                        </BuiModalFooter>
                    </>
                )}
            </BuiModal>

            {/* Success Modal */}
            {showSuccessModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200 dark:border-slate-800">
                        <div className="p-6 text-center">
                            <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                <Save className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                                Record Lodged Successfully
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
                                Your entries have been successfully saved to the database.
                            </p>
                            <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30 rounded-xl p-4 mb-6 text-left">
                                <h4 className="text-sm font-bold text-amber-800 dark:text-amber-500 mb-1 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4" />
                                    Important Rule
                                </h4>
                                <p className="text-xs text-amber-700 dark:text-amber-400/80 leading-relaxed">
                                    Please remember that these entries will remain fully <strong>editable for up to 60 days</strong> from their creation date. You can always come back to modify details, add missing manual rows, or update the file status.
                                </p>
                            </div>
                            <Button
                                onClick={() => setShowSuccessModal(false)}
                                className="w-full bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-bold py-3"
                            >
                                Acknowledge
                            </Button>
                        </div>
                    </div>
                </div>
            )}
            {isAuditModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pointer-events-auto" onClick={() => setIsAuditModalOpen(false)}>
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                    <div
                        className="relative bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-white/10 shadow-2xl w-full max-w-5xl max-h-[85vh] overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-6 border-b border-slate-200 dark:border-white/10 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                            <div>
                                <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                    Upload Audit Logs
                                </h2>
                                <p className="text-xs text-slate-500 mt-1">Your recent bulk upload history and source files.</p>
                            </div>
                            <button onClick={() => setIsAuditModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                                <X size={20} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-0">
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="border-b border-slate-200 dark:border-white/10 hover:bg-transparent">
                                            <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-500 w-[220px] pl-4">Upload Date & Time</TableHead>
                                            <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-500 w-[180px] text-center">Uploaded By</TableHead>
                                            <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-500 w-[250px] text-center">Email ID</TableHead>
                                            <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-500 text-center">Original Filename</TableHead>
                                            <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-500 text-center w-[150px]">Action</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {loadingAuditLogs ? (
                                            <TableRow>
                                                <TableCell colSpan={5} className="text-center py-8 text-slate-500 text-sm">
                                                    Loading logs...
                                                </TableCell>
                                            </TableRow>
                                        ) : executiveAuditLogs.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={5} className="text-center py-8 text-slate-500 text-sm">
                                                    No audit logs found.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            executiveAuditLogs.map((log) => (
                                                <TableRow key={log.id} className="border-b border-slate-100 dark:border-white/5 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                                                    <TableCell className="p-4 text-sm text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                                        {format(new Date(log.uploaded_at), "dd MMM yyyy, hh:mm a")}
                                                    </TableCell>
                                                    <TableCell className="p-4 text-sm font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap text-center">
                                                        {log.uploaded_by}
                                                    </TableCell>
                                                    <TableCell className="p-4 text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap text-center">
                                                        {log.email_id}
                                                    </TableCell>
                                                    <TableCell className="p-4 text-sm text-slate-800 dark:text-slate-200 whitespace-nowrap text-center">
                                                        {log.filename}
                                                    </TableCell>
                                                    <TableCell className="p-4 text-center whitespace-nowrap">
                                                        {log.file_url === 'TABLE_EXPORT' ? (
                                                            <Chip variant="caption" color="cyan">
                                                                Confidential Export
                                                            </Chip>
                                                        ) : log.file_url === 'SUPPORT_TICKET' ? (
                                                            <Chip variant="caption" color="yellow">
                                                                Support Ticket
                                                            </Chip>
                                                        ) : log.file_url === 'N/A' ? (
                                                            <Chip variant="caption" color="neutral">
                                                                Logged Event
                                                            </Chip>
                                                        ) : (
                                                            <Button
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={async () => {
                                                                    try {
                                                                        const { data, error } = await supabase.storage.from("bulk_uploads").download(log.file_url);
                                                                        if (error) throw error;
                                                                        const url = URL.createObjectURL(data);
                                                                        const a = document.createElement("a");
                                                                        a.href = url;
                                                                        a.download = log.filename;
                                                                        a.click();
                                                                        URL.revokeObjectURL(url);
                                                                    } catch (err) {
                                                                        alert("Failed to download file.");
                                                                    }
                                                                }}
                                                                className="gap-2 text-xs h-8 border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                            >
                                                                <Download size={14} />
                                                                Download File
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* BoardUI Data Entry Support Assistant Drawer */}
            <DataEntryHelpChat
                isOpen={isHelpChatOpen}
                onOpenChange={setIsHelpChatOpen}
                liveContext={assistantLiveContext}
                staffOptions={exportStaffOptions}
            />

            {/* BoardUI Confidential Table Export Modal */}
            <ConfidentialExportModal
                isOpen={isExportModalOpen}
                onOpenChange={setIsExportModalOpen}
                branchName={resolvedBranchDisplay}
                periodLabel={exportPeriodLabel}
                recordCount={filteredItemsWithIndex.length}
                staffOptions={exportStaffOptions}
                isExporting={isExportingTable}
                onConfirmExport={handleConfidentialExport}
            />

            {showDatePicker && (
                <CustomDatePicker
                    selectedDate={dateStr}
                    onChange={(date) => {
                        if (isDirty && !window.confirm("You have unsaved rows. Changing date will discard them. Continue?")) return;
                        setDateStr(date);
                    }}
                    onClose={() => setShowDatePicker(false)}
                />
            )}

            {showStartDatePicker && (
                <CustomDatePicker
                    selectedDate={startDateStr}
                    onChange={(date) => {
                        if (isDirty && !window.confirm("You have unsaved rows. Changing date will discard them. Continue?")) return;
                        setStartDateStr(date);
                    }}
                    onClose={() => setShowStartDatePicker(false)}
                />
            )}

            {showEndDatePicker && (
                <CustomDatePicker
                    selectedDate={endDateStr}
                    onChange={(date) => {
                        if (isDirty && !window.confirm("You have unsaved rows. Changing date will discard them. Continue?")) return;
                        setEndDateStr(date);
                    }}
                    onClose={() => setShowEndDatePicker(false)}
                />
            )}
        </div>
    );
}





