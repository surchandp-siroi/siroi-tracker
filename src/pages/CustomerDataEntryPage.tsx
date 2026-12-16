import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useDataStore, normalizeEntryCategory } from '@/store/useDataStore';
import { useAuthStore, BRANCH_ACCOUNTS, isSharjuAccount } from '@/store/useAuthStore';
import { Button } from '@/components/base/buttons/button';
import { IconButton } from '@/components/base/buttons/icon-button';
import { Chip } from '@/components/base/badges/chip';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@/components/base/modal/modal';
import { ProgressBar } from '@/components/base/progress/progress';
import { SpinnerGlyph } from '@/components/base/spinner/spinner';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { DatePicker } from '@/components/ui/date-picker';
import { cx } from '@/utils/cx';
import {
    BankSelect,
    BoardSelect,
    Field,
    FormInput,
    FormTextarea,
    SectionHeading,
} from '@/components/customer-entry/CustomerEntryPrimitives';
import type { BoardSelectOption } from '@/components/customer-entry/CustomerEntryPrimitives';
import {
    BusinessDetailsSection,
    EMPTY_BUSINESS_DETAILS,
    computeBusinessVintage,
    type BusinessAccountType,
    type BusinessDetailsData,
} from '@/components/customer-entry/BusinessDetailsSection';
import {
    BusinessStatementUploadTray,
    type UploadedBusinessStatement,
    type UploadedGstReturn,
} from '@/components/customer-entry/BusinessStatementUploadTray';
import { BusinessLoanEligibilitySection } from '@/components/customer-entry/BusinessLoanEligibilitySection';
import {
    DEFAULT_BUSINESS_ELIGIBILITY_STATE,
    computeBusinessLoanEligibility,
    defaultSectorMarginFor,
    parseBsaExcelReport,
    type BusinessLoanEligibilityState,
} from '@/utils/businessLoanEligibility';
import {
    RiAddLine,
    RiAlertLine,
    RiArrowLeftLine,
    RiArrowLeftSLine,
    RiArrowRightLine,
    RiArrowRightSLine,
    RiBankCardLine,
    RiBankLine,
    RiBriefcaseLine,
    RiBuilding2Line,
    RiCalculatorLine,
    RiCheckLine,
    RiCheckboxCircleLine,
    RiDeleteBin6Line,
    RiErrorWarningLine,
    RiEyeLine,
    RiFileList3Line,
    RiFileTextLine,
    RiFingerprintLine,
    RiGroupLine,
    RiHome4Line,
    RiMapPin2Fill,
    RiPrinterLine,
    RiShieldCheckFill,
    RiShieldCheckLine,
    RiUpload2Line,
    RiUser3Line,
    RiUserFollowLine,
    RiWallet3Line,
} from '@remixicon/react';
import { exportCustomerDocx, exportCustomerPdf, CustomerExportData } from '@/utils/exportCustomerDoc';
import { NumericFormat } from 'react-number-format';
import { formatCustomerName, mapCustomerTypeToCategory } from '@/utils/formatCustomerName';
import {
    scanIdentityDocument,
    ScannedIdData,
    DeviationItem,
    compareNames,
    compareDates,
    formatDisplayDate,
    scanSalarySlip,
    ScannedSalaryData
} from '@/utils/ocrScanner';
import { lookupPincode } from '@/utils/pincodeLookup';
import { KycDeviationDialog } from '@/components/KycDeviationDialog';

export const BANK_OPTIONS = [
    'State Bank of India (SBI)',
    'HDFC Bank',
    'ICICI Bank',
    'Axis Bank',
    'Kotak Bank',
    'Godrej Capital',
    'Punjab National Bank (PNB)',
    'Bank of Baroda (BOB)',
    'IndusInd Bank',
    'Canara Bank',
    'Union Bank of India',
    'IDFC First Bank',
    'Federal Bank',
    'Bandhan Bank',
    'Yes Bank',
    'Central Bank of India',
    'Indian Bank',
    'Bank of India',
    'RBL Bank',
    'South Indian Bank',
    'Manipur Rural Bank',
    'Other Bank / NBFC'
];

export const CHANNEL_PARTNER_OPTIONS = [
    'State Bank of India (SBI)',
    'HDFC Bank',
    'ICICI Bank',
    'Axis Bank',
    'Kotak Bank',
    'IndusInd Bank',
    'Punjab National Bank (PNB)',
    'Bank of Baroda (BOB)',
    'IDFC First Bank',
    'Godrej Capital',
    'Bandhan Bank',
    'Federal Bank',
    'Yes Bank',
    'Canara Bank',
    'Union Bank of India',
    'Central Bank of India',
    'Indian Bank',
    'Bank of India',
    'Punjab & Sind Bank',
    'RBL Bank',
    'South Indian Bank',
    'Manipur Rural Bank',
    'Axis Finance',
    'SMFG India',
    'Cholamandalam',
    'Finnable',
    'L&T Finance',
    'Piramal Capital',
    'Poonawalla Fincorp',
    'Tata Capital',
    'Bajaj Finserv',
    'Bajaj Market',
    'Aditya Birla Finance',
    'Credit Saison',
    'InCred',
    'Indifi',
    'Slice',
    'SIROI',
    'Other Bank / NBFC'
];

export const OBLIGATION_TYPES = [
    'Personal Loan (BT Possible)',
    'Home Loan',
    'Credit Card',
    '2 Wheeler Loan',
    '4 Wheeler Loan',
    'Gold Loan',
    'Other Obligation'
];

// IndusInd Bank / Retail FOIR Matrix (DBR Ratio based on Employer Cat, Owned House, Mortgage TradeLine, Income Band)
const FOIR_MATRIX: Record<string, number> = {
    // Co Cat: A/B/G, Owned Resi: Y, LAP/HL TradeLine: Y
    'A/B/GYY0': 0.00,
    'A/B/GYY1': 0.55,
    'A/B/GYY2': 0.60,
    'A/B/GYY3': 0.70,
    'A/B/GYY4': 0.75,
    // Co Cat: C1000/C, Owned Resi: Y, LAP/HL TradeLine: Y
    'C1000/CYY0': 0.00,
    'C1000/CYY1': 0.50,
    'C1000/CYY2': 0.50,
    'C1000/CYY3': 0.70,
    'C1000/CYY4': 0.70,

    // Co Cat: A/B/G, Owned Resi: N, LAP/HL TradeLine: Y
    'A/B/GNY0': 0.00,
    'A/B/GNY1': 0.50,
    'A/B/GNY2': 0.60,
    'A/B/GNY3': 0.65,
    'A/B/GNY4': 0.65,
    // Co Cat: C1000/C, Owned Resi: N, LAP/HL TradeLine: Y
    'C1000/CNY0': 0.00,
    'C1000/CNY1': 0.50,
    'C1000/CNY2': 0.50,
    'C1000/CNY3': 0.60,
    'C1000/CNY4': 0.60,

    // Co Cat: A/B/G, Owned Resi: Y, LAP/HL TradeLine: N
    'A/B/GYN0': 0.00,
    'A/B/GYN1': 0.50,
    'A/B/GYN2': 0.60,
    'A/B/GYN3': 0.70,
    'A/B/GYN4': 0.70,
    // Co Cat: C1000/C, Owned Resi: Y, LAP/HL TradeLine: N
    'C1000/CYN0': 0.00,
    'C1000/CYN1': 0.50,
    'C1000/CYN2': 0.50,
    'C1000/CYN3': 0.65,
    'C1000/CYN4': 0.65,

    // Co Cat: A/B/G, Owned Resi: N, LAP/HL TradeLine: N
    'A/B/GNN0': 0.00,
    'A/B/GNN1': 0.50,
    'A/B/GNN2': 0.60,
    'A/B/GNN3': 0.60,
    'A/B/GNN4': 0.65,
    // Co Cat: C1000/C, Owned Resi: N, LAP/HL TradeLine: N
    'C1000/CNN0': 0.00,
    'C1000/CNN1': 0.50,
    'C1000/CNN2': 0.50,
    'C1000/CNN3': 0.60,
    'C1000/CNN4': 0.60,
};

export default function CustomerDataEntryPage() {
    const navigate = useNavigate();
    const branches = useDataStore(state => state.branches);
    const products = useDataStore(state => state.products);
    const channels = useDataStore(state => state.channels);
    const consultants = useDataStore(state => state.consultants);
    const currentUser = useAuthStore(state => state.user);
    const isAuthInitialized = useAuthStore(state => state.isInitialized);
    const isAdmin = currentUser?.role === 'admin';
    const isLocalhostPreview =
        import.meta.env.DEV &&
        typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    // Resolve user's designated branch based on login profile / accounts.
    // Never inherit the legacy 'HO' placeholder for Admin/Executive accounts — they must explicitly select a branch.
    const isHoPlaceholder = (loc?: string | null) => {
        const clean = (loc || '').toLowerCase().trim();
        return clean === 'ho' || clean === 'head office';
    };
    const userBranchAccount = currentUser?.email ? BRANCH_ACCOUNTS[currentUser.email.toLowerCase().trim()] : null;
    const userBranchId = currentUser?.branchId || userBranchAccount?.branchId;
    const rawLatestLocation = currentUser?.latestLocation;
    const userBranchName =
        userBranchAccount?.branchName ||
        (userBranchId ? (branches.find(b => b.id === userBranchId)?.name) : null) ||
        (!isAdmin && rawLatestLocation && !isHoPlaceholder(rawLatestLocation) ? rawLatestLocation : null);

    const initialLocationSetRef = useRef(false);

    const [step, setStep] = useState<1 | 2>(1);
    const [activeSectionIndex, setActiveSectionIndex] = useState(0);
    const [isLocationDropdownOpen, setIsLocationDropdownOpen] = useState(false);

    // Core Form State
    const [panNumber, setPanNumber] = useState('');
    const [customerName, setCustomerName] = useState('');
    const [customerType, setCustomerType] = useState('');
    const [product, setProduct] = useState('');
    const [amount, setAmount] = useState('');
    const [aadharNumber, setAadharNumber] = useState('');
    const [associationDate, setAssociationDate] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [emailId, setEmailId] = useState('');
    const [channelPartner, setChannelPartner] = useState('');
    const [trackingNumber, setTrackingNumber] = useState('');
    const [address, setAddress] = useState('');
    const [pincode, setPincode] = useState('');
    const [city, setCity] = useState('');
    const [district, setDistrict] = useState('');
    const [incomeType, setIncomeType] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [yearlyIncomeRange, setYearlyIncomeRange] = useState('');
    const [birthday, setBirthday] = useState('');
    const [anniversary, setAnniversary] = useState('');
    const [entryPersonName, setEntryPersonName] = useState('');
    const [consultantName, setConsultantName] = useState<string>('');
    const [managerName, setManagerName] = useState<string>('');
    const [consultantOptions, setConsultantOptions] = useState<Array<{ name: string; branch?: string }>>([]);
    const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);
    const [entryLocation, setEntryLocation] = useState(userBranchName || '');
    const [employees, setEmployees] = useState<string[]>(['Surchand Singh', 'Sharju Thoudam', 'Tomas', 'Branch Manager', 'Branch Executive']);
    const [dropdownPosition, setDropdownPosition] = useState<'bottom' | 'top'>('bottom');
    const employeeDropdownRef = useRef<HTMLDivElement>(null);
    const employeeFetchSeqRef = useRef<number>(0);

    // Consolidated Channel Partner banks & lenders (case-insensitive deduplicated)
    const availableChannelPartners = useMemo(() => {
        const map = new Map<string, string>();
        const addClean = (raw?: string | null) => {
            const clean = (raw || '').trim();
            if (!clean) return;
            const key = clean.toLowerCase();
            const existing = map.get(key);
            if (!existing || (existing === existing.toUpperCase() && clean !== clean.toUpperCase())) {
                map.set(key, clean);
            }
        };
        CHANNEL_PARTNER_OPTIONS.forEach(addClean);
        channels.forEach(c => addClean(c.name));
        return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
    }, [channels]);

    // Normalizes branch name strings for strict branch-specific filtering
    const normalizeBranchName = (name?: string): string => {
        if (!name) return '';
        const clean = name.toLowerCase().replace(/\s+/g, ' ').trim();
        if (clean.includes('guwahati') || clean === 'ho' || clean.includes('ghy')) {
            return 'guwahati';
        }
        if (clean.includes('manipur') || clean.includes('imphal')) {
            return 'manipur';
        }
        if (clean.includes('itanagar') || clean.includes('arunachal')) {
            return 'itanagar';
        }
        if (clean.includes('nagaland') || clean.includes('mizoram') || clean.includes('dimapur') || clean.includes('aizawl') || clean.includes('mizo')) {
            return 'nagaland & mizoram';
        }
        return clean;
    };

    // Initialize or lock branch location for branch-scoped accounts only.
    // Multi-branch Admins must explicitly select a branch (never auto-filled with 'HO').
    useEffect(() => {
        if (!initialLocationSetRef.current) {
            if (userBranchName) {
                setEntryLocation(userBranchName);
                initialLocationSetRef.current = true;
            } else if (isAuthInitialized) {
                if (isHoPlaceholder(entryLocation)) {
                    setEntryLocation('');
                }
                initialLocationSetRef.current = true;
            }
        }
    }, [userBranchName, isAuthInitialized, entryLocation]);

    const hasValidBranch = useMemo(() => {
        const clean = entryLocation.trim();
        if (!clean || isHoPlaceholder(clean)) return false;
        if (branches.length === 0) return true;
        return branches.some(b => b.name.toLowerCase().trim() === clean.toLowerCase());
    }, [entryLocation, branches]);

    // For non-admin users with an assigned branch, enforce their branch
    useEffect(() => {
        if (userBranchName && !isAdmin && entryLocation !== userBranchName) {
            setEntryLocation(userBranchName);
        }
    }, [userBranchName, isAdmin, entryLocation]);

    // Fetch approved consultants directly from Supabase for guaranteed real-time availability
    const [hiddenConsultantNames, setHiddenConsultantNames] = useState<Set<string>>(new Set());
    const isSharjuPortalUser = isSharjuAccount(currentUser?.email);

    useEffect(() => {
        const fetchApprovedConsultants = async () => {
            try {
                const { data } = await supabase
                    .from('consultants')
                    .select('name, associated_branch, hidden_from_statehead')
                    .eq('status', 'approved')
                    .order('name');
                if (data && data.length > 0) {
                    const hiddenSet = new Set<string>();
                    data.forEach((c: any) => {
                        if (c.hidden_from_statehead && c.name) {
                            hiddenSet.add(c.name.replace(/\s+/g, ' ').trim().toLowerCase());
                        }
                    });
                    setHiddenConsultantNames(hiddenSet);

                    const list = data
                        .filter((c: any) => isSharjuPortalUser || !c.hidden_from_statehead)
                        .map((c: any) => ({
                            name: c.name?.replace(/\s+/g, ' ').trim() || '',
                            branch: c.associated_branch?.trim() || ''
                        }))
                        .filter(c => Boolean(c.name));
                    setConsultantOptions(list);
                }
            } catch (err) {
                console.warn('Could not fetch consultants directly:', err);
            }
        };
        fetchApprovedConsultants();
    }, [isSharjuPortalUser]);

    // Consolidated consultant options (merging Supabase query + dataStore)
    const allConsultants = useMemo(() => {
        const map = new Map<string, { name: string; branch?: string }>();
        consultantOptions.forEach(c => {
            if (c.name) map.set(c.name, c);
        });
        consultants.forEach(c => {
            if (!isSharjuPortalUser && (c.hidden_from_statehead || hiddenConsultantNames.has((c.name || '').replace(/\s+/g, ' ').trim().toLowerCase()))) {
                return;
            }
            if (c.name) {
                const clean = c.name.replace(/\s+/g, ' ').trim();
                if (!map.has(clean)) {
                    map.set(clean, { name: clean, branch: c.associated_branch?.trim() });
                }
            }
        });
        return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
    }, [consultantOptions, consultants, isSharjuPortalUser, hiddenConsultantNames]);

    // Filter consultants strictly by the active branch (entryLocation or user's branch)
    const branchConsultants = useMemo(() => {
        const activeNorm = normalizeBranchName(entryLocation || userBranchName || '');
        if (!activeNorm) return allConsultants;

        const filtered = allConsultants.filter(c => {
            const cNorm = normalizeBranchName(c.branch);
            return cNorm === activeNorm;
        });

        // Ensure previously assigned consultant is retained on edit / viewing
        if (consultantName && !filtered.some(c => c.name.toLowerCase() === consultantName.toLowerCase())) {
            const existing = allConsultants.find(c => c.name.toLowerCase() === consultantName.toLowerCase());
            if (existing) {
                return [existing, ...filtered];
            }
        }

        return filtered;
    }, [allConsultants, entryLocation, userBranchName, consultantName]);

    // Consolidated branch managers list
    const managerOptions = useMemo(() => {
        const set = new Set<string>();
        ['Aroop Sharma', 'Ajay Waikhom', 'Nobin Nani', 'Ramesh Singh'].forEach(m => set.add(m));
        branches.forEach(b => {
            if (b.managerName) set.add(b.managerName.trim());
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [branches]);

    // Auto-update branch manager when entryLocation changes
    const defaultManagers = ['Aroop Sharma', 'Ajay Waikhom', 'Nobin Nani', 'Ramesh Singh'];
    useEffect(() => {
        const loc = normalizeBranchName(entryLocation || userBranchName || '');
        let defaultManager = '';
        if (loc === 'guwahati') defaultManager = 'Aroop Sharma';
        else if (loc === 'manipur') defaultManager = 'Ajay Waikhom';
        else if (loc === 'itanagar') defaultManager = 'Nobin Nani';
        else if (loc === 'nagaland & mizoram') defaultManager = 'Ramesh Singh';

        if (defaultManager && (!managerName || defaultManagers.includes(managerName))) {
            setManagerName(defaultManager);
        }
    }, [entryLocation, userBranchName]);

    // Reset selected consultant if active branch changes and current consultant is not in new branch
    useEffect(() => {
        if (consultantName) {
            const activeNorm = normalizeBranchName(entryLocation || userBranchName || '');
            const currentCons = allConsultants.find(c => c.name.toLowerCase() === consultantName.toLowerCase());
            if (currentCons && normalizeBranchName(currentCons.branch) !== activeNorm) {
                setConsultantName('');
            }
        }
    }, [entryLocation]);

    // Loan-Specific Extended Form State
    const [fatherName, setFatherName] = useState('');
    const [motherName, setMotherName] = useState('');
    const [maritalStatus, setMaritalStatus] = useState('');
    const [spouseName, setSpouseName] = useState('');
    const [educationQualification, setEducationQualification] = useState('');
    const [designation, setDesignation] = useState('');
    const [officialEmail, setOfficialEmail] = useState('');
    const [officePhone, setOfficePhone] = useState('');
    const [officeAddress, setOfficeAddress] = useState('');
    const [officeLandmark, setOfficeLandmark] = useState('');
    const [residenceType, setResidenceType] = useState('');
    const [currentAddressLandmark, setCurrentAddressLandmark] = useState('');
    const [yearsInCurrentResidence, setYearsInCurrentResidence] = useState('');
    const [yearsInCurrentCity, setYearsInCurrentCity] = useState('');
    const [state, setState] = useState('');
    const [hasCurrentAddressProof, setHasCurrentAddressProof] = useState<boolean>(false);
    const [currentAddressProofFile, setCurrentAddressProofFile] = useState<File | null>(null);
    const [currentAddressProofUrl, setCurrentAddressProofUrl] = useState<string>('');
    const [isUploadingAddressProof, setIsUploadingAddressProof] = useState<boolean>(false);

    // Permanent Address Structured Fields
    const [isSameAsCurrentAddress, setIsSameAsCurrentAddress] = useState(false);
    const [permanentStreet, setPermanentStreet] = useState('');
    const [permanentPincode, setPermanentPincode] = useState('');
    const [permanentCity, setPermanentCity] = useState('');
    const [permanentDistrict, setPermanentDistrict] = useState('');
    const [permanentState, setPermanentState] = useState('');
    const [permanentAddress, setPermanentAddress] = useState('');
    const [permanentAddressLandmark, setPermanentAddressLandmark] = useState('');
    const [permanentPhone, setPermanentPhone] = useState('');

    const [salaryBankName, setSalaryBankName] = useState('');
    const [customBankName, setCustomBankName] = useState('');
    const [salaryAccountNumber, setSalaryAccountNumber] = useState('');
    const [salarySlipMode, setSalarySlipMode] = useState<'individual' | 'combined'>('individual');
    const [salarySlips, setSalarySlips] = useState<Array<{
        id: string;
        monthYear: string;
        file: File | null;
        fileUrl: string;
        isScanning?: boolean;
        detectedSalary?: number | null;
    }>>([
        { id: '1', monthYear: 'Last Month', file: null, fileUrl: '' },
        { id: '2', monthYear: '2 Months Ago', file: null, fileUrl: '' },
        { id: '3', monthYear: '3 Months Ago', file: null, fileUrl: '' },
    ]);
    const [combinedSlip, setCombinedSlip] = useState<{
        monthYear: string;
        file: File | null;
        fileUrl: string;
        isScanning?: boolean;
        detectedSalary?: number | null;
    }>({
        monthYear: 'Last 3 Months Combined',
        file: null,
        fileUrl: ''
    });

    const [tenure, setTenure] = useState('');
    const [ref1Name, setRef1Name] = useState('');
    const [ref1Phone, setRef1Phone] = useState('');
    const [ref1Address, setRef1Address] = useState('');
    const [ref1Relation, setRef1Relation] = useState('');
    const [ref2Name, setRef2Name] = useState('');
    const [ref2Phone, setRef2Phone] = useState('');
    const [ref2Address, setRef2Address] = useState('');
    const [ref2Relation, setRef2Relation] = useState('');

    const isLoan = customerType === 'Loans' || customerType === 'Loan';
    const isForex = customerType === 'Forex';

    // Loan-Specific KYC Document Upload & Scanning State
    const [aadharFile, setAadharFile] = useState<File | null>(null);
    const [aadharFileUrl, setAadharFileUrl] = useState<string>('');
    const [aadharBackFile, setAadharBackFile] = useState<File | null>(null);
    const [aadharBackFileUrl, setAadharBackFileUrl] = useState<string>('');
    const [panFile, setPanFile] = useState<File | null>(null);
    const [panFileUrl, setPanFileUrl] = useState<string>('');

    const [isScanningAadhaar, setIsScanningAadhaar] = useState<boolean>(false);
    const [isScanningAadhaarBack, setIsScanningAadhaarBack] = useState<boolean>(false);
    const [isScanningPan, setIsScanningPan] = useState<boolean>(false);
    const [scanProgressAadhaar, setScanProgressAadhaar] = useState<{ progress: number; status: string }>({ progress: 0, status: '' });
    const [scanProgressAadhaarBack, setScanProgressAadhaarBack] = useState<{ progress: number; status: string }>({ progress: 0, status: '' });
    const [scanProgressPan, setScanProgressPan] = useState<{ progress: number; status: string }>({ progress: 0, status: '' });

    const [scannedAadhaar, setScannedAadhaar] = useState<ScannedIdData | null>(null);
    const [scannedPan, setScannedPan] = useState<ScannedIdData | null>(null);

    const [deviations, setDeviations] = useState<DeviationItem[]>([]);
    const [isDeviationDialogOpen, setIsDeviationDialogOpen] = useState<boolean>(false);
    const [isEarlySaveModalOpen, setIsEarlySaveModalOpen] = useState<boolean>(false);
    const [eligibilitySkipReason, setEligibilitySkipReason] = useState<string>('');
    const [incomeCategory, setIncomeCategory] = useState<'salaried' | 'business'>('salaried');

    const handleIncomeCategoryChange = (category: 'salaried' | 'business') => {
        setIncomeCategory(category);
        if (category === 'business') {
            if (!incomeType || incomeType.toLowerCase().startsWith('salary')) {
                setIncomeType('Business');
            }
            if (!eligibilitySkipReason.trim()) {
                setEligibilitySkipReason('Business Income profile - Eligibility calculation logic yet to be received from team.');
            }
        } else {
            if (incomeType === 'Business' || incomeType === 'SEP - Business') {
                setIncomeType('Salary - Private');
            }
            if (eligibilitySkipReason.includes('Business Income')) {
                setEligibilitySkipReason('');
            }
        }
    };

    // Business Loan / MSME Statutory & Entity Details State
    const [businessDetails, setBusinessDetails] = useState<BusinessDetailsData>(EMPTY_BUSINESS_DETAILS);
    const [businessStatements, setBusinessStatements] = useState<UploadedBusinessStatement[]>([]);
    const [businessGstReturns, setBusinessGstReturns] = useState<UploadedGstReturn[]>([]);
    const [businessEligibility, setBusinessEligibility] = useState<BusinessLoanEligibilityState>(
        DEFAULT_BUSINESS_ELIGIBILITY_STATE
    );
    const [isAnalyzingStatement, setIsAnalyzingStatement] = useState(false);
    const [analysisBanner, setAnalysisBanner] = useState('');
    const updateBusinessDetails = (patch: Partial<BusinessDetailsData>) => {
        setBusinessDetails((prev) => ({ ...prev, ...patch }));
        if (patch.businessAccountType) {
            setBusinessEligibility((prev) => ({
                ...prev,
                program: prev.program === 'gst' ? 'gst' : patch.businessAccountType!,
            }));
        }
        if (patch.businessSector !== undefined) {
            setBusinessEligibility((prev) => ({
                ...prev,
                sectorMarginPct: defaultSectorMarginFor(patch.businessSector),
            }));
        }
        if (patch.ccSanctionedLimit !== undefined) {
            setBusinessEligibility((prev) => ({
                ...prev,
                ccSanctionedLimit: Number(patch.ccSanctionedLimit) || 0,
            }));
        }
        if (patch.ccDrawingPower !== undefined) {
            setBusinessEligibility((prev) => ({
                ...prev,
                ccDrawingPower: Number(patch.ccDrawingPower) || 0,
            }));
        }
    };
    const updateBusinessEligibility = (patch: Partial<BusinessLoanEligibilityState>) => {
        setBusinessEligibility((prev) => ({ ...prev, ...patch }));
    };

    const handleAnalyzeBusinessStatement = async () => {
        const excelStmt = businessStatements.find(
            (s) => s.file && /\.(xlsx|xls)$/i.test(s.fileName)
        );
        const anyLocalStmt = excelStmt || businessStatements.find((s) => Boolean(s.file));
        if (!anyLocalStmt || !anyLocalStmt.file) {
            setError('Please upload a bank statement file (Excel BSA report or PDF) first.');
            return;
        }

        if (!/\.(xlsx|xls)$/i.test(anyLocalStmt.fileName)) {
            setError('');
            setAnalysisBanner(
                `Attached ${anyLocalStmt.fileName} (${businessDetails.businessAccountType === 'cc_od' ? 'CC / OD' : 'Current A/c'}). Raw PDF Gemini statement extraction will be connected next — you can also upload an Excel BSA report (.xlsx) for instant auto-fill, or adjust metrics below manually.`
            );
            return;
        }

        setIsAnalyzingStatement(true);
        setError('');
        setAnalysisBanner('');
        try {
            const parsed = await parseBsaExcelReport(anyLocalStmt.file);
            setBusinessEligibility((prev) => ({
                ...prev,
                ...parsed.patch,
            }));
            setAnalysisBanner(parsed.summaryMessage);
        } catch (err: any) {
            setError(err.message || 'Failed to analyze bank statement.');
        } finally {
            setIsAnalyzingStatement(false);
        }
    };

    const isBusinessLoanProduct = (prod: string) => {
        const p = (prod || '').toLowerCase().trim();
        return p.includes('business loan') || p.includes('msme');
    };
    const isBusinessLoan = isLoan && (isBusinessLoanProduct(product) || incomeCategory === 'business');

    // Keep Entity PAN synced with Applicant PAN when "Same as applicant PAN" is checked
    useEffect(() => {
        if (businessDetails.sameAsApplicantPan) {
            const clean = panNumber.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
            if (clean !== businessDetails.businessPan) {
                setBusinessDetails((prev) => ({ ...prev, businessPan: clean }));
            }
        }
    }, [panNumber, businessDetails.sameAsApplicantPan, businessDetails.businessPan]);
    const aadhaarInputRef = useRef<HTMLInputElement>(null);
    const aadhaarBackInputRef = useRef<HTMLInputElement>(null);
    const panInputRef = useRef<HTMLInputElement>(null);

    // Loan-Specific Eligibility Calculator State (Step 6)
    const [monthlySalary, setMonthlySalary] = useState('');
    const [employerCategory, setEmployerCategory] = useState<'A/B/G' | 'C1000/C'>('A/B/G');
    const [customOwnsHome, setCustomOwnsHome] = useState<boolean | null>(null);
    const [hasBureauHlLap, setHasBureauHlLap] = useState<boolean>(false);
    const [interestRateAnnual, setInterestRateAnnual] = useState<number>(11.0);
    const [calcTenureMonths, setCalcTenureMonths] = useState<number>(36);
    const [bankMultiplier, setBankMultiplier] = useState<number>(24);
    const [manualFoirPercent, setManualFoirPercent] = useState<string>('');
    const [absoluteMaxCap, setAbsoluteMaxCap] = useState<number>(2500000);
    const [existingLoans, setExistingLoans] = useState<Array<{
        id: string;
        loan_type: string;
        name: string;
        emi_amount: string;
        outstanding_principal: string;
        is_balance_transfer: boolean;
    }>>([]);

    // Auto-sync calculator tenure from Step 1 tenure input
    useEffect(() => {
        if (tenure) {
            const num = parseInt(tenure.replace(/\D/g, ''), 10);
            if (!isNaN(num) && num > 0) {
                if (num <= 10 && tenure.toLowerCase().includes('year')) {
                    setCalcTenureMonths(num * 12);
                } else if (num >= 6 && num <= 120) {
                    setCalcTenureMonths(num);
                }
            }
        }
    }, [tenure]);

    // Auto-suggest monthly salary based on yearly income bracket if blank
    useEffect(() => {
        if (!monthlySalary && yearlyIncomeRange) {
            if (yearlyIncomeRange === 'Above 20L') setMonthlySalary('150000');
            else if (yearlyIncomeRange === '10L - 20L') setMonthlySalary('100000');
            else if (yearlyIncomeRange === '5L - 10L') setMonthlySalary('60000');
            else if (yearlyIncomeRange === '2.5L - 5L') setMonthlySalary('35000');
            else if (yearlyIncomeRange === 'Below 2.5L') setMonthlySalary('18000');
        }
    }, [yearlyIncomeRange, monthlySalary]);

    // Comprehensive Retail Loan Eligibility Calculation Engine
    const eligibilityResults = useMemo(() => {
        const salary = Number(monthlySalary) || 0;

        let incomeBand = 0;
        if (salary >= 80000) incomeBand = 4;
        else if (salary >= 50000) incomeBand = 3;
        else if (salary >= 35000) incomeBand = 2;
        else if (salary >= 20000) incomeBand = 1;
        else incomeBand = 0;

        const effectiveOwnsHome = customOwnsHome !== null
            ? customOwnsHome
            : (residenceType === 'Owned' || residenceType === 'Parental');

        const ownsChar = effectiveOwnsHome ? 'Y' : 'N';
        const mortChar = hasBureauHlLap ? 'Y' : 'N';
        const profileKey = `${employerCategory}${ownsChar}${mortChar}${incomeBand}`;
        const matrixFoir = FOIR_MATRIX[profileKey] ?? 0.60;
        const foirPercent = manualFoirPercent !== ''
            ? Math.max(0.01, Math.min(1.0, (parseFloat(manualFoirPercent) || 0) / 100))
            : matrixFoir;

        // Obligations breakdown (The BT Rule)
        const continuingEmis = existingLoans
            .filter(l => !l.is_balance_transfer)
            .reduce((sum, l) => sum + (Number(l.emi_amount) || 0), 0);

        const totalBtPayoff = existingLoans
            .filter(l => l.is_balance_transfer)
            .reduce((sum, l) => sum + (Number(l.outstanding_principal) || 0), 0);

        // FOIR Capacity (Gross Monthly Capacity minus continuing obligations)
        const totalGrossFoirEmi = Math.round(salary * foirPercent);
        const maxAllowedEmi = Math.max(0, totalGrossFoirEmi - continuingEmis);

        // Present Value (PV) Loan Formula based on interest rate and tenure
        const annualRate = (interestRateAnnual || 11.0) / 100;
        const monthlyRate = annualRate / 12;
        const nMonths = calcTenureMonths > 0 ? calcTenureMonths : 36;

        let maxLoanFoir = 0;
        if (monthlyRate > 0 && maxAllowedEmi > 0 && nMonths > 0) {
            maxLoanFoir = Math.round(maxAllowedEmi * (1 - Math.pow(1 + monthlyRate, -nMonths)) / monthlyRate);
        }

        // Multiplier Eligibility
        const multiplierLoan = salary * (bankMultiplier || 24);
        const maxLoanMultiplier = Math.min(multiplierLoan, absoluteMaxCap || 2500000);

        // Final Approvals
        const grossEligibleLoan = Math.min(maxLoanMultiplier, maxLoanFoir);
        const netCashTopUp = grossEligibleLoan - totalBtPayoff;

        // Estimated Monthly EMI on gross eligible loan
        let estimatedEmi = 0;
        if (grossEligibleLoan > 0 && monthlyRate > 0 && nMonths > 0) {
            const factor = Math.pow(1 + monthlyRate, nMonths);
            estimatedEmi = Math.round((grossEligibleLoan * monthlyRate * factor) / (factor - 1));
        }

        return {
            salary,
            incomeBand,
            profileKey,
            matrixFoir,
            foirPercent,
            effectiveOwnsHome,
            continuingEmis,
            totalBtPayoff,
            totalGrossFoirEmi,
            maxAllowedEmi,
            maxLoanFoir,
            maxLoanMultiplier,
            grossEligibleLoan,
            netCashTopUp,
            estimatedEmi,
            isBtDeficit: netCashTopUp < 0 && totalBtPayoff > 0
        };
    }, [
        monthlySalary,
        employerCategory,
        customOwnsHome,
        residenceType,
        hasBureauHlLap,
        interestRateAnnual,
        calcTenureMonths,
        bankMultiplier,
        manualFoirPercent,
        absoluteMaxCap,
        existingLoans
    ]);

    // Dynamic Sections based on whether Customer Type is Loan vs Forex vs Standard
    const sections = useMemo(() => {
        if (isLoan) {
            return [
                { id: 'loan_req', title: 'Loan & Requirements', shortTitle: 'Loan', icon: RiBankLine },
                { id: 'family', title: 'Personal & Family', shortTitle: 'Personal', icon: RiGroupLine },
                isBusinessLoan
                    ? { id: 'employment', title: 'Business Details', shortTitle: 'Business', icon: RiBuilding2Line }
                    : { id: 'employment', title: 'Work & Office', shortTitle: 'Work', icon: RiBriefcaseLine },
                { id: 'residential', title: 'Addresses', shortTitle: 'Address', icon: RiHome4Line },
                { id: 'banking_refs', title: 'Banking & References', shortTitle: 'Banking', icon: RiShieldCheckLine },
                { id: 'eligibility', title: 'Eligibility', shortTitle: 'Eligibility', icon: RiCalculatorLine },
            ];
        }
        if (isForex) {
            return [
                { id: 'forex_primary', title: 'Profile & Requirements', shortTitle: 'Profile', icon: RiUser3Line },
                { id: 'forex_address_staff', title: 'Address & Staff', shortTitle: 'Address', icon: RiHome4Line },
            ];
        }
        return [
            { id: 'std_primary', title: 'Profile & Requirements', shortTitle: 'Profile', icon: RiUser3Line },
            { id: 'std_address', title: 'Residential Address', shortTitle: 'Address', icon: RiHome4Line },
            { id: 'std_income', title: 'Income & Author', shortTitle: 'Income', icon: RiBriefcaseLine },
        ];
    }, [isLoan, isForex, isBusinessLoan]);

    // Safety guard to prevent out-of-bounds section index when switching types
    useEffect(() => {
        if (activeSectionIndex >= sections.length) {
            setActiveSectionIndex(0);
        }
    }, [sections, activeSectionIndex]);

    const availableProducts = useMemo(() => {
        const cat = mapCustomerTypeToCategory(customerType);
        if (!cat) return [];
        return products.filter((p: any) => p.category === cat);
    }, [products, customerType]);



    useEffect(() => {
        if (!entryLocation) return;
        if (!isAuthInitialized && !userBranchName) return;
        if (userBranchName && !isAdmin && entryLocation !== userBranchName) return;

        let isCancelled = false;
        const reqId = ++employeeFetchSeqRef.current;

        const fetchEmployees = async () => {
            let searchBranches = [entryLocation];
            if (entryLocation === 'HO' || entryLocation === 'Guwahati') {
                searchBranches = ['Guwahati', 'Guwahati (HO)'];
            }

            const { data, error } = await supabase
                .from('org_nodes')
                .select('name')
                .in('branch', searchBranches);

            // Ignore stale responses if entryLocation changed before this query completed
            if (isCancelled || reqId !== employeeFetchSeqRef.current) return;

            if (!error && data && data.length > 0) {
                setEmployees(data.map(d => d.name));
            } else {
                setEmployees(['Surchand Singh', 'Sharju Thoudam', 'Tomas', 'Branch Manager', 'Branch Executive']);
            }
        };
        fetchEmployees();

        return () => {
            isCancelled = true;
        };
    }, [entryLocation, isAuthInitialized, userBranchName, isAdmin]);

    // Auto-fill District, City & State based on Pincode
    const handlePincodeChange = async (val: string) => {
        setPincode(val);
        const clean = val.replace(/\D/g, '');
        if (clean.length === 6) {
            const details = await lookupPincode(clean);
            if (details) {
                setDistrict(details.district || '');
                setState(details.state || '');
                setCity(details.city || details.district || '');
                if (isSameAsCurrentAddress) {
                    setPermanentDistrict(details.district || '');
                    setPermanentState(details.state || '');
                    setPermanentCity(details.city || details.district || '');
                }
            }
        } else {
            // If 1 digit of pincode is removed (< 6 digits), clear dynamically populated fields immediately
            setDistrict('');
            setCity('');
            setState('');
            if (isSameAsCurrentAddress) {
                setPermanentDistrict('');
                setPermanentCity('');
                setPermanentState('');
            }
        }
    };

    // Auto-fill Permanent District, City & State based on Pincode
    const handlePermanentPincodeChange = async (val: string) => {
        setPermanentPincode(val);
        const clean = val.replace(/\D/g, '');
        if (clean.length === 6) {
            const details = await lookupPincode(clean);
            if (details) {
                setPermanentDistrict(details.district || '');
                setPermanentState(details.state || '');
                setPermanentCity(details.city || details.district || '');
            }
        } else {
            // If 1 digit of pincode is removed (< 6 digits), clear dynamically populated fields immediately
            setPermanentDistrict('');
            setPermanentCity('');
            setPermanentState('');
        }
    };

    // Pull Current Address from Scanned Aadhaar Card
    const handlePullCurrentAddressFromAadhaar = async () => {
        if (!scannedAadhaar?.address && !scannedAadhaar?.pincode) {
            setError('Please upload and scan the Aadhaar Card document in Step 1 first.');
            return;
        }
        if (scannedAadhaar.address) {
            setAddress(scannedAadhaar.address);
        }
        if (scannedAadhaar.pincode) {
            setPincode(scannedAadhaar.pincode);
            const details = await lookupPincode(scannedAadhaar.pincode);
            if (details) {
                if (details.district) setDistrict(details.district);
                if (details.state) setState(details.state);
                if (details.city) setCity(details.city);
            } else {
                if (scannedAadhaar.district) setDistrict(scannedAadhaar.district);
                if (scannedAadhaar.state) setState(scannedAadhaar.state);
            }
        } else {
            if (scannedAadhaar.district) setDistrict(scannedAadhaar.district);
            if (scannedAadhaar.state) setState(scannedAadhaar.state);
        }
    };

    // Pull Permanent Address from Scanned Aadhaar Card
    const handlePullPermanentAddressFromAadhaar = async () => {
        if (!scannedAadhaar?.address && !scannedAadhaar?.pincode) {
            setError('Please upload and scan the Aadhaar Card document in Step 1 first.');
            return;
        }
        if (scannedAadhaar.address) {
            setPermanentStreet(scannedAadhaar.address);
            setPermanentAddress(scannedAadhaar.address);
        }
        if (scannedAadhaar.pincode) {
            setPermanentPincode(scannedAadhaar.pincode);
            const details = await lookupPincode(scannedAadhaar.pincode);
            if (details) {
                if (details.district) setPermanentDistrict(details.district);
                if (details.state) setPermanentState(details.state);
                if (details.city) setPermanentCity(details.city);
            } else {
                if (scannedAadhaar.district) setPermanentDistrict(scannedAadhaar.district);
                if (scannedAadhaar.state) setPermanentState(scannedAadhaar.state);
            }
        } else {
            if (scannedAadhaar.district) setPermanentDistrict(scannedAadhaar.district);
            if (scannedAadhaar.state) setPermanentState(scannedAadhaar.state);
        }
    };

    // Handle "Same as Current Address" toggle for Loans
    const handleSameAddressToggle = (checked: boolean) => {
        setIsSameAsCurrentAddress(checked);
        if (checked) {
            setPermanentStreet(address);
            setPermanentPincode(pincode);
            setPermanentCity(city);
            setPermanentDistrict(district);
            setPermanentState(state);
            setPermanentAddressLandmark(currentAddressLandmark);
            const combined = [address, city, district, state, pincode ? `PIN: ${pincode}` : ''].filter(Boolean).join(', ');
            setPermanentAddress(combined || address);
        } else {
            setPermanentStreet('');
            setPermanentPincode('');
            setPermanentCity('');
            setPermanentDistrict('');
            setPermanentState('');
            setPermanentAddressLandmark('');
            setPermanentAddress('');
        }
    };

    // Handle Current Address Proof Upload
    const handleAddressProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setCurrentAddressProofFile(file);
        setIsUploadingAddressProof(true);
        setError('');
        try {
            const fileExt = file.name.split('.').pop() || 'jpg';
            const cleanPan = panNumber || 'UNKNOWN_PAN';
            const fileName = `${cleanPan}_address_proof_${Date.now()}.${fileExt}`;
            const filePath = `address_proofs/${fileName}`;

            const { error: uploadError, data } = await supabase.storage
                .from('customer_kyc')
                .upload(filePath, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage
                .from('customer_kyc')
                .getPublicUrl(data.path);

            setCurrentAddressProofUrl(urlData.publicUrl);
            setHasCurrentAddressProof(true);
        } catch (err: any) {
            setError(`Address Proof upload error: ${err.message || 'Failed to upload'}`);
        } finally {
            setIsUploadingAddressProof(false);
        }
    };

    // Handle Business 1-Year Bank Statement Upload (PDF / Excel / CSV)
    const handleBusinessStatementUpload = async (
        file: File,
        meta: { accountSlot: 'primary' | 'secondary'; periodLabel: string }
    ) => {
        const tempId = `stmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const resolvedBank =
            salaryBankName === 'Other Bank / NBFC'
                ? customBankName.trim() || 'Other Bank / NBFC'
                : salaryBankName.trim() || undefined;

        const newItem: UploadedBusinessStatement = {
            id: tempId,
            fileName: file.name,
            fileSize: file.size,
            fileUrl: '',
            periodLabel: meta.periodLabel,
            accountSlot: meta.accountSlot,
            accountType: businessDetails.businessAccountType,
            bankName: resolvedBank,
            file,
            isUploading: true,
        };
        setBusinessStatements((prev) => [...prev, newItem]);

        try {
            const fileExt = file.name.split('.').pop() || 'pdf';
            const cleanPan = (panNumber || 'UNKNOWN_PAN').toUpperCase();
            const filePath = `business_statements/${cleanPan}_${meta.accountSlot}_${Date.now()}.${fileExt}`;

            const { error: uploadError, data } = await supabase.storage
                .from('customer_kyc')
                .upload(filePath, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage
                .from('customer_kyc')
                .getPublicUrl(data.path);

            setBusinessStatements((prev) =>
                prev.map((s) =>
                    s.id === tempId ? { ...s, fileUrl: urlData.publicUrl, isUploading: false } : s
                )
            );
        } catch (err: any) {
            console.error('Business bank statement upload error:', err);
            setError(`Bank statement upload failed: ${err.message || 'Storage error'}`);
            setBusinessStatements((prev) =>
                prev.map((s) => (s.id === tempId ? { ...s, isUploading: false } : s))
            );
        }
    };

    const handleBusinessGstUpload = async (file: File) => {
        const tempId = `gst_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const newItem: UploadedGstReturn = {
            id: tempId,
            fileName: file.name,
            fileSize: file.size,
            fileUrl: '',
            periodLabel: 'Last 12 Months',
            file,
            isUploading: true,
        };
        setBusinessGstReturns((prev) => [...prev, newItem]);

        try {
            const fileExt = file.name.split('.').pop() || 'pdf';
            const cleanPan = (panNumber || 'UNKNOWN_PAN').toUpperCase();
            const filePath = `business_gst/${cleanPan}_gst_${Date.now()}.${fileExt}`;

            const { error: uploadError, data } = await supabase.storage
                .from('customer_kyc')
                .upload(filePath, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage
                .from('customer_kyc')
                .getPublicUrl(data.path);

            setBusinessGstReturns((prev) =>
                prev.map((g) =>
                    g.id === tempId ? { ...g, fileUrl: urlData.publicUrl, isUploading: false } : g
                )
            );
        } catch (err: any) {
            console.error('GST return upload error:', err);
            setError(`GST return upload failed: ${err.message || 'Storage error'}`);
            setBusinessGstReturns((prev) =>
                prev.map((g) => (g.id === tempId ? { ...g, isUploading: false } : g))
            );
        }
    };

    // Handle Individual Salary Slip Upload
    const handleSalarySlipUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            const fileExt = file.name.split('.').pop() || 'pdf';
            const cleanPan = panNumber || 'UNKNOWN_PAN';
            const fileName = `${cleanPan}_slip_${index + 1}_${Date.now()}.${fileExt}`;
            const filePath = `salary_slips/${fileName}`;

            const { error: uploadError, data } = await supabase.storage
                .from('customer_kyc')
                .upload(filePath, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage
                .from('customer_kyc')
                .getPublicUrl(data.path);

            setSalarySlips(prev => prev.map((s, idx) => idx === index ? { ...s, file, fileUrl: urlData.publicUrl } : s));
        } catch (err: any) {
            setError(`Salary slip upload failed: ${err.message}`);
        }
    };

    // Handle OCR Scan of an Individual Salary Slip
    const handleScanSalarySlip = async (index: number) => {
        const slip = salarySlips[index];
        if (!slip?.file) return;

        setSalarySlips(prev => prev.map((s, idx) => idx === index ? { ...s, isScanning: true } : s));
        try {
            const scanned = await scanSalarySlip(slip.file);
            setSalarySlips(prev => prev.map((s, idx) => idx === index ? {
                ...s,
                isScanning: false,
                detectedSalary: scanned.detectedSalary,
                monthYear: scanned.monthYear || s.monthYear
            } : s));

            if (scanned.detectedSalary) {
                setMonthlySalary(String(scanned.detectedSalary));
            }
        } catch (err: any) {
            setError(`Salary slip scan failed: ${err.message}`);
            setSalarySlips(prev => prev.map((s, idx) => idx === index ? { ...s, isScanning: false } : s));
        }
    };

    // Handle Combined 3-Month Salary Statement Upload
    const handleCombinedSlipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            const fileExt = file.name.split('.').pop() || 'pdf';
            const cleanPan = panNumber || 'UNKNOWN_PAN';
            const fileName = `${cleanPan}_combined_slip_${Date.now()}.${fileExt}`;
            const filePath = `salary_slips/${fileName}`;

            const { error: uploadError, data } = await supabase.storage
                .from('customer_kyc')
                .upload(filePath, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage
                .from('customer_kyc')
                .getPublicUrl(data.path);

            setCombinedSlip(prev => ({ ...prev, file, fileUrl: urlData.publicUrl }));
        } catch (err: any) {
            setError(`Combined slip upload failed: ${err.message}`);
        }
    };

    // Handle OCR Scan on Combined Statement
    const handleScanCombinedSlip = async () => {
        if (!combinedSlip.file) return;
        setCombinedSlip(prev => ({ ...prev, isScanning: true }));
        try {
            const scanned = await scanSalarySlip(combinedSlip.file);
            setCombinedSlip(prev => ({
                ...prev,
                isScanning: false,
                detectedSalary: scanned.detectedSalary,
                monthYear: scanned.monthYear || prev.monthYear
            }));
            if (scanned.detectedSalary) {
                setMonthlySalary(String(scanned.detectedSalary));
            }
        } catch (err: any) {
            setError(`Combined statement scan failed: ${err.message}`);
            setCombinedSlip(prev => ({ ...prev, isScanning: false }));
        }
    };

    // Step 6: Loan Eligibility Obligations Handlers
    const handleAddLoan = () => {
        setExistingLoans(prev => [
            ...prev,
            {
                id: Date.now().toString(),
                loan_type: 'Personal Loan (BT Possible)',
                name: '',
                emi_amount: '',
                outstanding_principal: '',
                is_balance_transfer: false,
            }
        ]);
    };

    const handleUpdateLoan = (id: string, field: string, value: any) => {
        setExistingLoans(prev => prev.map(loan => {
            if (loan.id === id) {
                return { ...loan, [field]: value };
            }
            return loan;
        }));
    };

    const handleRemoveLoan = (id: string) => {
        setExistingLoans(prev => prev.filter(loan => loan.id !== id));
    };

    const formatInr = (val: number) => '₹' + Math.round(val || 0).toLocaleString('en-IN');

    // Format Aadhaar Input with ergonomic spaces (1234 5678 9012)
    const formatAadhaarInput = (val: string) => {
        const raw = val.replace(/\D/g, '').slice(0, 12);
        const parts = [];
        for (let i = 0; i < raw.length; i += 4) {
            parts.push(raw.slice(i, i + 4));
        }
        return parts.join(' ');
    };

    // KYC Document Storage Helper
    const uploadDocToSupabase = async (file: File, type: 'aadhar' | 'aadhar_back' | 'pan'): Promise<string> => {
        const fileExt = file.name.split('.').pop() || 'jpg';
        const cleanPan = panNumber || 'UNKNOWN_PAN';
        const fileName = `${cleanPan}_${type}_${Date.now()}.${fileExt}`;
        const filePath = `loans/${fileName}`;

        const { error: uploadError, data } = await supabase.storage
            .from('customer_kyc')
            .upload(filePath, file, { upsert: true });

        if (uploadError) {
            console.error('Storage upload error:', uploadError);
            const docLabel = type === 'aadhar' ? 'Aadhaar Front' : type === 'aadhar_back' ? 'Aadhaar Back' : 'PAN';
            throw new Error(`Failed to upload ${docLabel} card: ${uploadError.message}`);
        }

        const { data: urlData } = supabase.storage
            .from('customer_kyc')
            .getPublicUrl(data.path);

        return urlData.publicUrl;
    };

    // 3-Way Reconciliation Engine between Form, Aadhaar Scan, and PAN Scan
    const evaluateDeviations = (
        currentAadhaar = scannedAadhaar,
        currentPan = scannedPan,
        currentName = customerName,
        currentDob = birthday,
        currentAadhaarNum = aadharNumber,
        currentPanNum = panNumber
    ): DeviationItem[] => {
        const items: DeviationItem[] = [];

        // 1. Name Check
        if (currentAadhaar?.fullName || currentPan?.fullName || currentName) {
            const aadhaarName = currentAadhaar?.fullName || '';
            const panName = currentPan?.fullName || '';

            let status: 'MATCH' | 'WARNING' | 'MISMATCH' = 'MATCH';
            let msg = 'Name matches across verified records.';

            if (currentName && aadhaarName) {
                const cmp = compareNames(currentName, aadhaarName);
                if (!cmp.isMatch) {
                    status = 'MISMATCH';
                    msg = `Spelling mismatch between entered name and Aadhaar (${cmp.reason}).`;
                } else if (cmp.isWarning) {
                    status = 'WARNING';
                    msg = `Aadhaar name variation: ${cmp.reason}.`;
                }
            }

            if (currentName && panName) {
                const cmp = compareNames(currentName, panName);
                if (!cmp.isMatch) {
                    status = 'MISMATCH';
                    msg = `Spelling mismatch between entered name and PAN (${cmp.reason}).`;
                } else if (cmp.isWarning && status !== 'MISMATCH') {
                    status = 'WARNING';
                    msg = `PAN name variation: ${cmp.reason}.`;
                }
            }

            if (aadhaarName && panName) {
                const cmp = compareNames(aadhaarName, panName);
                if (!cmp.isMatch) {
                    status = 'MISMATCH';
                    msg = `Aadhaar and PAN names differ (${cmp.reason}).`;
                } else if (cmp.isWarning && status !== 'MISMATCH') {
                    status = 'WARNING';
                    msg = `Aadhaar and PAN name variance: ${cmp.reason}.`;
                }
            }

            items.push({
                field: 'Customer Name',
                formValue: currentName,
                aadhaarValue: aadhaarName,
                panValue: panName,
                status,
                message: msg
            });
        }

        // 2. Date of Birth (DOB) Check
        if (currentAadhaar?.dob || currentPan?.dob || currentDob) {
            const aadhaarDob = currentAadhaar?.dob || '';
            const panDob = currentPan?.dob || '';

            let status: 'MATCH' | 'WARNING' | 'MISMATCH' = 'MATCH';
            let msg = 'DOB matches across verified records.';

            if (currentDob && aadhaarDob) {
                const cmp = compareDates(currentDob, aadhaarDob);
                if (!cmp.isMatch) {
                    status = 'MISMATCH';
                    msg = `Date of Birth on Aadhaar differs from form DOB (${cmp.reason}).`;
                } else if (cmp.isWarning) {
                    status = 'WARNING';
                    msg = `Aadhaar DOB: ${cmp.reason}.`;
                }
            }

            if (currentDob && panDob) {
                const cmp = compareDates(currentDob, panDob);
                if (!cmp.isMatch) {
                    status = 'MISMATCH';
                    msg = `Date of Birth on PAN differs from form DOB (${cmp.reason}).`;
                } else if (cmp.isWarning && status !== 'MISMATCH') {
                    status = 'WARNING';
                    msg = `PAN DOB: ${cmp.reason}.`;
                }
            }

            if (aadhaarDob && panDob) {
                const cmp = compareDates(aadhaarDob, panDob);
                if (!cmp.isMatch) {
                    status = 'MISMATCH';
                    msg = `Discrepancy between Aadhaar DOB and PAN DOB (${cmp.reason}).`;
                } else if (cmp.isWarning && status !== 'MISMATCH') {
                    status = 'WARNING';
                    msg = `Aadhaar & PAN DOB note: ${cmp.reason}.`;
                }
            }

            items.push({
                field: 'Date of Birth (DOB)',
                formValue: currentDob,
                aadhaarValue: aadhaarDob,
                panValue: panDob,
                status,
                message: msg
            });
        }

        // 3. Aadhaar Number Check
        if (currentAadhaar?.idNumber || currentAadhaarNum) {
            const cleanForm = (currentAadhaarNum || '').replace(/\s+/g, '');
            const cleanScanned = (currentAadhaar?.idNumber || '').replace(/\s+/g, '');

            let status: 'MATCH' | 'WARNING' | 'MISMATCH' = 'MATCH';
            let msg = 'Aadhaar number verified.';

            if (cleanForm && cleanScanned) {
                if (cleanForm !== cleanScanned) {
                    status = 'MISMATCH';
                    msg = `Entered Aadhaar (${currentAadhaarNum}) does not match scanned card (${currentAadhaar?.idNumber}).`;
                }
            } else if (!cleanScanned) {
                status = 'WARNING';
                msg = 'Aadhaar number could not be read clearly from image.';
            }

            items.push({
                field: 'Aadhaar Number',
                formValue: currentAadhaarNum,
                aadhaarValue: currentAadhaar?.idNumber || '',
                panValue: 'N/A',
                status,
                message: msg
            });
        }

        // 4. PAN Number Check
        if (currentPan?.idNumber || currentPanNum) {
            const cleanForm = (currentPanNum || '').toUpperCase().trim();
            const cleanScanned = (currentPan?.idNumber || '').toUpperCase().trim();

            let status: 'MATCH' | 'WARNING' | 'MISMATCH' = 'MATCH';
            let msg = 'PAN number verified.';

            if (cleanForm && cleanScanned) {
                if (cleanForm !== cleanScanned) {
                    status = 'MISMATCH';
                    msg = `Scanned PAN (${cleanScanned}) does not match entered PAN (${cleanForm}).`;
                }
            } else if (!cleanScanned) {
                status = 'WARNING';
                msg = 'PAN number could not be read clearly from image.';
            }

            items.push({
                field: 'PAN Number',
                formValue: cleanForm,
                aadhaarValue: 'N/A',
                panValue: cleanScanned,
                status,
                message: msg
            });
        }

        return items;
    };

    // Upload & Scan Aadhaar Card (Front)
    const handleAadhaarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setAadharFile(file);
        setError('');
        setIsScanningAadhaar(true);
        setScanProgressAadhaar({ progress: 10, status: 'Uploading Aadhaar Front to vault...' });

        try {
            const publicUrl = await uploadDocToSupabase(file, 'aadhar');
            setAadharFileUrl(publicUrl);

            const scanned = await scanIdentityDocument(file, 'AADHAAR', (p, s) => {
                setScanProgressAadhaar({ progress: p, status: s });
            });

            // Merge with existing Aadhaar data (e.g. from Back if already uploaded)
            setScannedAadhaar(prev => ({
                documentType: 'AADHAAR',
                rawText: (scanned.rawText || '') + (prev?.rawText ? '\n--- BACK ---\n' + prev.rawText : ''),
                idNumber: scanned.idNumber || prev?.idNumber || null,
                fullName: scanned.fullName || prev?.fullName || null,
                dob: scanned.dob || prev?.dob || null,
                rawDob: scanned.rawDob || prev?.rawDob || null,
                gender: scanned.gender || prev?.gender || null,
                fatherName: prev?.fatherName || scanned.fatherName || null,
                address: prev?.address || scanned.address || null,
                pincode: prev?.pincode || scanned.pincode || null,
                district: prev?.district || scanned.district || null,
                state: prev?.state || scanned.state || null,
                confidence: Math.round(((scanned.confidence || 0) + (prev?.confidence || 0)) / (prev ? 2 : 1))
            }));

            // Auto-fill form fields if empty
            if (scanned.idNumber && !aadharNumber) {
                setAadharNumber(scanned.idNumber);
            }
            if (scanned.fullName && !customerName) {
                setCustomerName(formatCustomerName(scanned.fullName, true));
            }
            if (scanned.dob && !birthday) {
                setBirthday(scanned.dob);
            }
            if (scanned.address && !address) {
                setAddress(scanned.address);
            }
            if (scanned.pincode && !pincode) {
                setPincode(scanned.pincode);
                if (scanned.district && !district) setDistrict(scanned.district);
                if (scanned.state && !state) setState(scanned.state);
            }

            // Run cross-check
            const devList = evaluateDeviations(
                scanned,
                scannedPan,
                customerName || scanned.fullName || '',
                birthday || scanned.dob || '',
                aadharNumber || scanned.idNumber || '',
                panNumber
            );

            setDeviations(devList);
            const hasIssue = devList.some(d => d.status === 'MISMATCH' || d.status === 'WARNING');
            if (hasIssue) {
                setIsDeviationDialogOpen(true);
            }
        } catch (err: any) {
            setError(`Aadhaar Scan Error: ${err.message || 'Failed to scan document'}`);
        } finally {
            setIsScanningAadhaar(false);
        }
    };

    // Upload & Scan Aadhaar Card (Back / Address side)
    const handleAadhaarBackFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setAadharBackFile(file);
        setError('');
        setIsScanningAadhaarBack(true);
        setScanProgressAadhaarBack({ progress: 10, status: 'Uploading Aadhaar Back to vault...' });

        try {
            const publicUrl = await uploadDocToSupabase(file, 'aadhar_back');
            setAadharBackFileUrl(publicUrl);

            const scanned = await scanIdentityDocument(file, 'AADHAAR', (p, s) => {
                setScanProgressAadhaarBack({ progress: p, status: s });
            });

            // Merge with existing Aadhaar data (e.g. from Front if already uploaded)
            setScannedAadhaar(prev => ({
                documentType: 'AADHAAR',
                rawText: (prev?.rawText ? prev.rawText + '\n--- BACK ---\n' : '') + (scanned.rawText || ''),
                idNumber: prev?.idNumber || scanned.idNumber || null,
                fullName: prev?.fullName || scanned.fullName || null,
                dob: prev?.dob || scanned.dob || null,
                rawDob: prev?.rawDob || scanned.rawDob || null,
                gender: prev?.gender || scanned.gender || null,
                fatherName: scanned.fatherName || prev?.fatherName || null,
                address: scanned.address || prev?.address || null,
                pincode: scanned.pincode || prev?.pincode || null,
                district: scanned.district || prev?.district || null,
                state: scanned.state || prev?.state || null,
                confidence: Math.round(((prev?.confidence || 0) + (scanned.confidence || 0)) / (prev ? 2 : 1))
            }));

            // Auto-fill form fields
            if (scanned.idNumber && !aadharNumber) {
                setAadharNumber(scanned.idNumber);
            }
            if (scanned.address && !address) {
                setAddress(scanned.address);
                if (!permanentAddress) {
                    setPermanentAddress(scanned.address);
                    setPermanentStreet(scanned.address);
                }
            }
            if (scanned.pincode && !pincode) {
                setPincode(scanned.pincode);
                if (!permanentPincode) setPermanentPincode(scanned.pincode);
                if (scanned.district && !district) {
                    setDistrict(scanned.district);
                    if (!permanentDistrict) setPermanentDistrict(scanned.district);
                }
                if (scanned.state && !state) {
                    setState(scanned.state);
                    if (!permanentState) setPermanentState(scanned.state);
                }
            }
            if (scanned.fatherName && !fatherName) {
                setFatherName(scanned.fatherName);
            }

            // Run cross-check
            const devList = evaluateDeviations(
                scanned,
                scannedPan,
                customerName || scanned.fullName || '',
                birthday || scanned.dob || '',
                aadharNumber || scanned.idNumber || '',
                panNumber
            );

            setDeviations(devList);
            const hasIssue = devList.some(d => d.status === 'MISMATCH' || d.status === 'WARNING');
            if (hasIssue) {
                setIsDeviationDialogOpen(true);
            }
        } catch (err: any) {
            setError(`Aadhaar Back Scan Error: ${err.message || 'Failed to scan document'}`);
        } finally {
            setIsScanningAadhaarBack(false);
        }
    };

    // Upload & Scan PAN Card
    const handlePanFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setPanFile(file);
        setError('');
        setIsScanningPan(true);
        setScanProgressPan({ progress: 10, status: 'Uploading PAN to vault...' });

        try {
            const publicUrl = await uploadDocToSupabase(file, 'pan');
            setPanFileUrl(publicUrl);

            const scanned = await scanIdentityDocument(file, 'PAN', (p, s) => {
                setScanProgressPan({ progress: p, status: s });
            });

            setScannedPan(scanned);

            // Auto-fill form fields if empty
            if (scanned.fullName && !customerName) {
                setCustomerName(formatCustomerName(scanned.fullName, true));
            }
            if (scanned.dob && !birthday) {
                setBirthday(scanned.dob);
            }

            // Run 3-way cross-check
            const devList = evaluateDeviations(
                scannedAadhaar,
                scanned,
                customerName || scanned.fullName || '',
                birthday || scanned.dob || '',
                aadharNumber,
                panNumber
            );

            setDeviations(devList);
            const hasIssue = devList.some(d => d.status === 'MISMATCH' || d.status === 'WARNING');
            if (hasIssue) {
                setIsDeviationDialogOpen(true);
            }
        } catch (err: any) {
            setError(`PAN Scan Error: ${err.message || 'Failed to scan document'}`);
        } finally {
            setIsScanningPan(false);
        }
    };

    const handleApplyCorrection = (field: string, value: string) => {
        if (field === 'Customer Name') setCustomerName(formatCustomerName(value, true));
        else if (field.includes('DOB') || field.includes('Birth')) setBirthday(value);
        else if (field === 'Aadhaar Number') setAadharNumber(value);
        else if (field === 'PAN Number') setPanNumber(value.toUpperCase());
    };

    const handleApplyAllAadhaar = () => {
        if (scannedAadhaar?.fullName) setCustomerName(formatCustomerName(scannedAadhaar.fullName, true));
        if (scannedAadhaar?.dob) setBirthday(scannedAadhaar.dob);
        if (scannedAadhaar?.idNumber) setAadharNumber(scannedAadhaar.idNumber);
        setIsDeviationDialogOpen(false);
    };

    const handleApplyAllPan = () => {
        if (scannedPan?.fullName) setCustomerName(formatCustomerName(scannedPan.fullName, true));
        if (scannedPan?.dob) setBirthday(scannedPan.dob);
        if (scannedPan?.idNumber) setPanNumber(scannedPan.idNumber.toUpperCase());
        setIsDeviationDialogOpen(false);
    };

    // UI State
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [existingRecord, setExistingRecord] = useState<any>(null);

    const handlePanLookup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!hasValidBranch) {
            setError('Please select a branch before proceeding.');
            return;
        }
        if (!panNumber || panNumber.length < 10) {
            if (isLocalhostPreview) {
                setError('');
                if (!panNumber.trim()) setPanNumber('ABCDE1234F');
                setExistingRecord(null);
                setStep(2);
                setActiveSectionIndex(0);
                return;
            }
            setError('Please enter a valid 10-character PAN number.');
            return;
        }
        setError('');
        setIsLoading(true);

        try {
            const { data, error: fetchError } = await supabase
                .from('customer_data')
                .select('*')
                .eq('pan_number', panNumber.toUpperCase())
                .order('created_at', { ascending: false })
                .limit(1)
                .single();

            if (fetchError && fetchError.code !== 'PGRST116') {
                throw fetchError;
            }

            if (data) {
                // Existing record found: auto-populate all known customer details
                setCustomerName(data.customer_name || '');
                const rawType = data.customer_type || (data.category === 'Loan' ? 'Loans' : data.category) || '';
                if (rawType) setCustomerType(rawType === 'Loan' ? 'Loans' : rawType);
                if (data.product) setProduct(data.product);
                if (data.amount) setAmount(String(data.amount));
                setPhoneNumber(data.phone_number || '');
                setEmailId(data.email_id || '');
                setAadharNumber(data.aadhar_number || '');
                setAssociationDate(data.association_date || '');
                setAddress(data.address || '');
                setPincode(data.pincode || '');
                setCity(data.city || '');
                setDistrict(data.district || '');
                setIncomeType(data.income_type || '');
                setCompanyName(data.company_name || '');
                setYearlyIncomeRange(data.yearly_income_range || '');
                setBirthday(data.birthday || '');
                setAnniversary(data.anniversary || '');
                if (data.entry_person_name) setEntryPersonName(data.entry_person_name);
                const existingConsNorm = (data.consultant_name || '').replace(/\s+/g, ' ').trim().toLowerCase();
                if (isSharjuPortalUser || !hiddenConsultantNames.has(existingConsNorm)) {
                    setConsultantName(data.consultant_name || '');
                } else {
                    setConsultantName('');
                }
                setManagerName(data.manager_name || '');
                setChannelPartner(data.channel_partner || '');
                setTrackingNumber(data.tracking_number || '');

                // Loan-specific KYC attributes
                setFatherName(data.father_name || '');
                setMotherName(data.mother_name || '');
                setMaritalStatus(data.marital_status || '');
                setSpouseName(data.spouse_name || '');
                setEducationQualification(data.education_qualification || '');
                setDesignation(data.designation || '');
                setOfficialEmail(data.official_email || '');
                setOfficePhone(data.office_phone || '');
                setOfficeAddress(data.office_address || '');
                setOfficeLandmark(data.office_landmark || '');
                setResidenceType(data.residence_type || '');
                setCurrentAddressLandmark(data.current_address_landmark || '');
                setYearsInCurrentResidence(data.years_in_current_residence || '');
                setYearsInCurrentCity(data.years_in_current_city || '');
                setState(data.state || '');
                setHasCurrentAddressProof(Boolean(data.has_current_address_proof));
                setCurrentAddressProofUrl(data.current_address_proof_url || '');
                setPermanentStreet(data.permanent_street || '');
                setPermanentPincode(data.permanent_pincode || '');
                setPermanentCity(data.permanent_city || '');
                setPermanentDistrict(data.permanent_district || '');
                setPermanentState(data.permanent_state || '');
                setPermanentAddress(data.permanent_address || '');
                setPermanentAddressLandmark(data.permanent_address_landmark || '');
                setPermanentPhone(data.permanent_phone || '');

                if (data.salary_bank_name) {
                    if (BANK_OPTIONS.includes(data.salary_bank_name)) {
                        setSalaryBankName(data.salary_bank_name);
                        setCustomBankName('');
                    } else {
                        setSalaryBankName('Other Bank / NBFC');
                        setCustomBankName(data.salary_bank_name);
                    }
                } else {
                    setSalaryBankName('');
                    setCustomBankName('');
                }

                if (data.salary_slip_urls && Array.isArray(data.salary_slip_urls) && data.salary_slip_urls.length > 0) {
                    if (data.salary_slip_urls.length === 1 && (data.salary_slip_urls[0].monthYear?.toLowerCase().includes('combined') || data.salary_slip_urls[0].url)) {
                        setSalarySlipMode('combined');
                        setCombinedSlip({
                            monthYear: data.salary_slip_urls[0].monthYear || 'Last 3 Months Combined',
                            file: null,
                            fileUrl: data.salary_slip_urls[0].url || '',
                            detectedSalary: data.salary_slip_urls[0].detectedSalary || null
                        });
                    } else {
                        setSalarySlipMode('individual');
                        setSalarySlips(data.salary_slip_urls.map((s: any, idx: number) => ({
                            id: String(idx + 1),
                            monthYear: s.monthYear || `Month ${idx + 1}`,
                            file: null,
                            fileUrl: s.url || '',
                            detectedSalary: s.detectedSalary || null
                        })));
                    }
                }
                setSalaryAccountNumber(data.salary_account_number || '');
                setTenure(data.tenure || '');
                setRef1Name(data.ref1_name || '');
                setRef1Phone(data.ref1_phone || '');
                setRef1Address(data.ref1_address || '');
                setRef1Relation(data.ref1_relation || '');
                setRef2Name(data.ref2_name || '');
                setRef2Phone(data.ref2_phone || '');
                setRef2Address(data.ref2_address || '');
                setRef2Relation(data.ref2_relation || '');

                // Restore Step 6 Loan Eligibility snapshot if present
                if (data.loan_eligibility) {
                    const le = data.loan_eligibility;
                    if (le.income_category === 'business' || le.income_category === 'salaried') {
                        setIncomeCategory(le.income_category);
                    }
                    if (le.monthly_salary) setMonthlySalary(String(le.monthly_salary));
                    if (le.employer_category) setEmployerCategory(le.employer_category);
                    if (typeof le.owns_home === 'boolean') setCustomOwnsHome(le.owns_home);
                    if (typeof le.has_bureau_hl_lap === 'boolean') setHasBureauHlLap(le.has_bureau_hl_lap);
                    if (le.interest_rate_annual) setInterestRateAnnual(le.interest_rate_annual);
                    if (le.tenure_months) setCalcTenureMonths(le.tenure_months);
                    if (le.bank_multiplier) setBankMultiplier(le.bank_multiplier);
                    if (le.absolute_max_cap) setAbsoluteMaxCap(le.absolute_max_cap);
                    if (Array.isArray(le.existing_loans)) setExistingLoans(le.existing_loans);
                    if (le.business_eligibility) {
                        setBusinessEligibility({
                            ...DEFAULT_BUSINESS_ELIGIBILITY_STATE,
                            ...le.business_eligibility,
                        });
                    }
                } else if (isBusinessLoanProduct(data.product || '')) {
                    setIncomeCategory('business');
                }

                // Restore Business Loan statutory & entity details if present
                const bd = data.business_details || {};
                setBusinessDetails({
                    entityType: bd.entity_type || '',
                    businessPan: data.business_pan || bd.business_pan || '',
                    sameAsApplicantPan: Boolean(bd.same_as_applicant_pan),
                    gstNumber: data.gst_number || bd.gst_number || '',
                    notGstRegistered: Boolean(bd.not_gst_registered),
                    cinNumber: data.cin_number || bd.cin_number || '',
                    udyamNumber: data.udyam_number || bd.udyam_number || '',
                    tradeLicenseNumber: bd.trade_license_number || '',
                    incorporationDate: bd.incorporation_date || '',
                    businessSector: bd.business_sector || '',
                    industryCategory: bd.industry_category || '',
                    premisesOwnership: bd.premises_ownership || '',
                    annualTurnover: bd.annual_turnover != null ? String(bd.annual_turnover) : '',
                    partnersDirectorsCount: bd.partners_directors_count != null ? String(bd.partners_directors_count) : '',
                    businessAccountType: bd.business_account_type === 'cc_od' ? 'cc_od' : 'current',
                    ccSanctionedLimit: bd.cc_sanctioned_limit != null ? String(bd.cc_sanctioned_limit) : '',
                    ccDrawingPower: bd.cc_drawing_power != null ? String(bd.cc_drawing_power) : '',
                });
                setBusinessStatements(
                    Array.isArray(bd.bank_statements)
                        ? bd.bank_statements.map((s: any, idx: number) => ({
                            id: s.id || `restored_stmt_${idx}`,
                            fileName: s.file_name || `Statement ${idx + 1}`,
                            fileSize: s.file_size,
                            fileUrl: s.file_url || '',
                            periodLabel: s.period_label || 'Last 12 Months',
                            accountSlot: s.account_slot === 'secondary' ? 'secondary' : 'primary',
                            accountType: s.account_type === 'cc_od' ? 'cc_od' : 'current',
                            bankName: s.bank_name,
                            isPasswordProtected: Boolean(s.is_password_protected),
                        }))
                        : []
                );
                setBusinessGstReturns(
                    Array.isArray(bd.gst_returns)
                        ? bd.gst_returns.map((g: any, idx: number) => ({
                            id: g.id || `restored_gst_${idx}`,
                            fileName: g.file_name || `GST Return ${idx + 1}`,
                            fileSize: g.file_size,
                            fileUrl: g.file_url || '',
                            periodLabel: g.period_label || 'Last 12 Months',
                        }))
                        : []
                );

                // Restore KYC Document details if present
                if (data.aadhar_file_url) setAadharFileUrl(data.aadhar_file_url);
                if (data.aadhar_back_file_url) setAadharBackFileUrl(data.aadhar_back_file_url);
                if (data.pan_file_url) setPanFileUrl(data.pan_file_url);
                if (data.kyc_verification_status) {
                    if (Array.isArray(data.kyc_verification_status.deviations)) {
                        setDeviations(data.kyc_verification_status.deviations);
                    }
                    if (data.kyc_verification_status.scanned_aadhaar) {
                        setScannedAadhaar(data.kyc_verification_status.scanned_aadhaar);
                    }
                    if (data.kyc_verification_status.scanned_pan) {
                        setScannedPan(data.kyc_verification_status.scanned_pan);
                    }
                }

                setExistingRecord(data);
            } else {
                // New customer: reset existing record
                setExistingRecord(null);
            }

            setStep(2);
            setActiveSectionIndex(0);
        } catch (err: any) {
            setError(err.message || 'Failed to lookup PAN.');
        } finally {
            setIsLoading(false);
        }
    };

    // Section validation before moving forward
    const validateCurrentSection = (index: number): boolean => {
        setError('');
        if (isLocalhostPreview) return true;
        if (isLoan) {
            if (index === 0) {
                if (!customerName.trim()) { setError('Please enter Customer Name.'); return false; }
                if (!customerType) { setError('Please select Customer Type.'); return false; }
                if (!product) { setError('Please select a Product.'); return false; }
                if (!amount || Number(amount) <= 0) { setError('Please enter a valid positive Loan Amount.'); return false; }
                if (!phoneNumber.trim()) { setError('Please enter Phone Number.'); return false; }

                // Aadhaar Number & Mandatory Document Uploads for Loans
                const cleanAadhaar = aadharNumber.replace(/\s+/g, '');
                if (!cleanAadhaar || cleanAadhaar.length !== 12) {
                    setError('Aadhaar Number is mandatory for Loan customers (Must be 12 digits).');
                    return false;
                }
                if (!aadharFile && !aadharFileUrl) {
                    setError('Please upload the Aadhaar Card document for identity verification.');
                    return false;
                }
                if (!panFile && !panFileUrl) {
                    setError('Please upload the PAN Card document for identity verification.');
                    return false;
                }
            }
            if (index === 2 && isBusinessLoan) {
                if (!companyName.trim()) {
                    setError('Please enter Legal Firm / Business Name.');
                    return false;
                }
                if (!businessDetails.entityType) {
                    setError('Please select Constitution / Entity Type.');
                    return false;
                }
            }
            if (index === 3) {
                if (!address.trim()) { setError('Please enter Current Street Address.'); return false; }
                if (!pincode.trim()) { setError('Please enter Pincode.'); return false; }
                if (!city.trim()) { setError('Please enter City.'); return false; }
                if (!district.trim()) { setError('Please enter District.'); return false; }
            }
            if (index === 4) {
                if (!entryPersonName) { setError('Please select Your Name (Data Enterer).'); return false; }
            }
            if (index === 5 && !isBusinessLoan) {
                if (!monthlySalary || Number(monthlySalary) <= 0) {
                    setError('Please enter a valid positive Net Monthly Salary (₹).');
                    return false;
                }
            }
        } else if (isForex) {
            if (index === 0) {
                if (!customerName.trim()) { setError('Please enter Customer Name.'); return false; }
                if (!customerType) { setError('Please select Customer Type.'); return false; }
                if (!product) { setError('Please select a Product.'); return false; }
                if (!amount || Number(amount) <= 0) { setError('Please enter a valid positive Amount.'); return false; }
                if (!phoneNumber.trim()) { setError('Please enter Phone Number.'); return false; }
            }
            if (index === 1) {
                if (!address.trim()) { setError('Please enter Street Address.'); return false; }
                if (!pincode.trim()) { setError('Please enter Pincode.'); return false; }
                if (!city.trim()) { setError('Please enter City.'); return false; }
                if (!district.trim()) { setError('Please enter District.'); return false; }
                if (!entryPersonName) { setError('Please select Your Name (Data Enterer).'); return false; }
            }
        } else {
            if (index === 0) {
                if (!customerName.trim()) { setError('Please enter Customer Name.'); return false; }
                if (!customerType) { setError('Please select Customer Type.'); return false; }
                if (!product) { setError('Please select a Product.'); return false; }
                if (!amount || Number(amount) <= 0) { setError('Please enter a valid positive Amount.'); return false; }
                if (!phoneNumber.trim()) { setError('Please enter Phone Number.'); return false; }
            }
            if (index === 1) {
                if (!address.trim()) { setError('Please enter Street Address.'); return false; }
                if (!pincode.trim()) { setError('Please enter Pincode.'); return false; }
                if (!city.trim()) { setError('Please enter City.'); return false; }
                if (!district.trim()) { setError('Please enter District.'); return false; }
            }
            if (index === 2) {
                if (!entryPersonName) { setError('Please select Your Name (Data Enterer).'); return false; }
            }
        }
        return true;
    };

    const handleNextSection = (e?: React.MouseEvent) => {
        e?.preventDefault();
        e?.stopPropagation();
        if (validateCurrentSection(activeSectionIndex)) {
            if (activeSectionIndex < sections.length - 1) {
                setActiveSectionIndex(prev => prev + 1);
            }
        }
    };

    const handlePrevSection = () => {
        setError('');
        if (activeSectionIndex > 0) {
            setActiveSectionIndex(prev => prev - 1);
        } else {
            setStep(1);
        }
    };

    const buildCustomerPayload = (selectedAuthor?: string, skipReason?: string) => {
        const author = selectedAuthor || entryPersonName;
        const bizComputed = isBusinessLoan ? computeBusinessLoanEligibility(businessEligibility) : null;
        const hasBusinessCalc = Boolean(bizComputed && bizComputed.heroEligibleLoan > 0);
        const isSkippingEligibility = isLoan && (Boolean(skipReason && skipReason.trim()) || (incomeCategory === 'business' && !hasBusinessCalc));
        const finalSkipReason = (skipReason || (incomeCategory === 'business' && !hasBusinessCalc ? 'Business Loan eligibility not yet calculated.' : '')).trim();
        return {
            pan_number: panNumber.toUpperCase(),
            customer_name: formatCustomerName(customerName, true),
            customer_type: customerType,
            category: mapCustomerTypeToCategory(customerType),
            product: product,
            amount: Number(amount) || 0,
            aadhar_number: isLoan ? (aadharNumber.trim() || null) : null,
            association_date: associationDate || null,
            address: address.trim() || null,
            pincode: pincode.trim() || null,
            city: city.trim() || null,
            district: district.trim() || null,
            state: state.trim() || null,
            phone_number: phoneNumber.trim(),
            email_id: emailId.trim() || null,
            income_type: isForex ? null : (incomeType || null),
            company_name: isForex ? null : (companyName.trim() || null),
            yearly_income_range: isForex ? null : (yearlyIncomeRange || null),
            birthday: isForex ? null : (birthday || null),
            anniversary: isForex ? null : (anniversary || null),
            entry_person_name: author,
            entry_location: isHoPlaceholder(entryLocation) ? 'Guwahati' : entryLocation.trim(),
            consultant_name: consultantName.trim() || null,
            manager_name: managerName.trim() || null,
            channel_partner: channelPartner.trim() || null,
            tracking_number: trackingNumber.trim() || null,

            // KYC Document Uploads & Verification Status
            aadhar_file_url: isLoan ? (aadharFileUrl || null) : null,
            aadhar_back_file_url: isLoan ? (aadharBackFileUrl || null) : null,
            pan_file_url: isLoan ? (panFileUrl || null) : null,
            kyc_verification_status: isLoan ? {
                is_verified: deviations.length > 0 && !deviations.some(d => d.status === 'MISMATCH'),
                has_deviations: deviations.some(d => d.status === 'MISMATCH' || d.status === 'WARNING'),
                deviations: deviations,
                scanned_aadhaar: scannedAadhaar,
                scanned_pan: scannedPan,
            } : null,

            // Loan-specific KYC attributes
            father_name: isLoan ? (fatherName.trim() || null) : null,
            mother_name: isLoan ? (motherName.trim() || null) : null,
            marital_status: isLoan ? (maritalStatus || null) : null,
            spouse_name: isLoan ? (spouseName.trim() || null) : null,
            education_qualification: isLoan ? (educationQualification || null) : null,
            designation: isLoan ? (designation.trim() || null) : null,
            official_email: isLoan ? (officialEmail.trim() || null) : null,
            office_phone: isLoan ? (officePhone.trim() || null) : null,
            office_address: isLoan ? (officeAddress.trim() || null) : null,
            office_landmark: isLoan ? (officeLandmark.trim() || null) : null,
            residence_type: isLoan ? (residenceType || null) : null,
            current_address_landmark: isLoan ? (currentAddressLandmark.trim() || null) : null,
            years_in_current_residence: isLoan ? (yearsInCurrentResidence.trim() || null) : null,
            years_in_current_city: isLoan ? (yearsInCurrentCity.trim() || null) : null,
            has_current_address_proof: isLoan ? Boolean(hasCurrentAddressProof) : false,
            current_address_proof_url: isLoan ? (currentAddressProofUrl || null) : null,
            permanent_street: isLoan ? (permanentStreet.trim() || null) : null,
            permanent_pincode: isLoan ? (permanentPincode.trim() || null) : null,
            permanent_city: isLoan ? (permanentCity.trim() || null) : null,
            permanent_district: isLoan ? (permanentDistrict.trim() || null) : null,
            permanent_state: isLoan ? (permanentState.trim() || null) : null,
            permanent_address: isLoan ? (
                permanentAddress.trim() ||
                [permanentStreet, permanentCity, permanentDistrict, permanentState, permanentPincode ? `PIN: ${permanentPincode}` : ''].filter(Boolean).join(', ') ||
                null
            ) : null,
            permanent_address_landmark: isLoan ? (permanentAddressLandmark.trim() || null) : null,
            permanent_phone: isLoan ? (permanentPhone.trim() || null) : null,
            salary_bank_name: isLoan ? (
                salaryBankName === 'Other Bank / NBFC'
                    ? (customBankName.trim() || 'Other Bank / NBFC')
                    : (salaryBankName.trim() || null)
            ) : null,
            salary_account_number: isLoan ? (salaryAccountNumber.trim() || null) : null,
            salary_slip_urls: isLoan ? (
                salarySlipMode === 'individual'
                    ? salarySlips.filter(s => !!s.fileUrl).map(s => ({
                        monthYear: s.monthYear,
                        url: s.fileUrl,
                        detectedSalary: s.detectedSalary || null
                    }))
                    : (combinedSlip.fileUrl ? [{
                        monthYear: combinedSlip.monthYear,
                        url: combinedSlip.fileUrl,
                        detectedSalary: combinedSlip.detectedSalary || null
                    }] : null)
            ) : null,
            tenure: isLoan ? (tenure.trim() || null) : null,
            ref1_name: isLoan ? (ref1Name.trim() || null) : null,
            ref1_phone: isLoan ? (ref1Phone.trim() || null) : null,
            ref1_address: isLoan ? (ref1Address.trim() || null) : null,
            ref1_relation: isLoan ? (ref1Relation.trim() || null) : null,
            ref2_name: isLoan ? (ref2Name.trim() || null) : null,
            ref2_phone: isLoan ? (ref2Phone.trim() || null) : null,
            ref2_address: isLoan ? (ref2Address.trim() || null) : null,
            ref2_relation: isLoan ? (ref2Relation.trim() || null) : null,

            // Business Loan / MSME Statutory & Entity Details
            business_pan: isBusinessLoan ? (businessDetails.businessPan.trim().toUpperCase() || null) : null,
            gst_number: isBusinessLoan && !businessDetails.notGstRegistered ? (businessDetails.gstNumber.trim().toUpperCase() || null) : null,
            cin_number: isBusinessLoan ? (businessDetails.cinNumber.trim().toUpperCase() || null) : null,
            udyam_number: isBusinessLoan ? (businessDetails.udyamNumber.trim().toUpperCase() || null) : null,
            business_details: isBusinessLoan ? {
                entity_type: businessDetails.entityType || null,
                business_pan: businessDetails.businessPan.trim().toUpperCase() || null,
                same_as_applicant_pan: Boolean(businessDetails.sameAsApplicantPan),
                gst_number: businessDetails.notGstRegistered ? null : (businessDetails.gstNumber.trim().toUpperCase() || null),
                not_gst_registered: Boolean(businessDetails.notGstRegistered),
                cin_number: businessDetails.cinNumber.trim().toUpperCase() || null,
                udyam_number: businessDetails.udyamNumber.trim().toUpperCase() || null,
                trade_license_number: businessDetails.tradeLicenseNumber.trim().toUpperCase() || null,
                incorporation_date: businessDetails.incorporationDate || null,
                vintage_label: computeBusinessVintage(businessDetails.incorporationDate) || null,
                business_sector: businessDetails.businessSector || null,
                industry_category: businessDetails.industryCategory.trim() || null,
                premises_ownership: businessDetails.premisesOwnership || null,
                annual_turnover: businessDetails.annualTurnover ? Number(businessDetails.annualTurnover) : null,
                partners_directors_count: businessDetails.partnersDirectorsCount ? Number(businessDetails.partnersDirectorsCount) : null,
                business_account_type: businessDetails.businessAccountType || 'current',
                cc_sanctioned_limit: businessDetails.businessAccountType === 'cc_od' && businessDetails.ccSanctionedLimit
                    ? Number(businessDetails.ccSanctionedLimit)
                    : null,
                cc_drawing_power: businessDetails.businessAccountType === 'cc_od' && businessDetails.ccDrawingPower
                    ? Number(businessDetails.ccDrawingPower)
                    : null,
                bank_statements: businessStatements
                    .filter((s) => Boolean(s.fileUrl || s.fileName))
                    .map((s) => ({
                        id: s.id,
                        file_name: s.fileName,
                        file_size: s.fileSize || null,
                        file_url: s.fileUrl || null,
                        period_label: s.periodLabel || 'Last 12 Months',
                        account_slot: s.accountSlot,
                        account_type: s.accountType,
                        bank_name: s.bankName || null,
                        is_password_protected: Boolean(s.isPasswordProtected),
                    })),
                gst_returns: businessGstReturns
                    .filter((g) => Boolean(g.fileUrl || g.fileName))
                    .map((g) => ({
                        id: g.id,
                        file_name: g.fileName,
                        file_size: g.fileSize || null,
                        file_url: g.fileUrl || null,
                        period_label: g.periodLabel || 'Last 12 Months',
                    })),
            } : null,

            // Record eligibility skip reason explicitly
            eligibility_skip_reason: isSkippingEligibility ? finalSkipReason : null,

            // Loan Eligibility Engine Calculation Snapshot or Skip Record
            loan_eligibility: isLoan ? (
                isSkippingEligibility ? {
                    skipped: true,
                    skip_reason: finalSkipReason,
                    skipped_at: new Date().toISOString(),
                    skipped_by: author,
                    skipped_at_step: activeSectionIndex + 1,
                    income_category: incomeCategory,
                    ...(isBusinessLoan ? { business_eligibility: businessEligibility } : {}),
                } : isBusinessLoan && bizComputed ? {
                    income_category: 'business',
                    program: businessEligibility.program,
                    business_eligibility: businessEligibility,
                    results: {
                        grossEligibleLoan: bizComputed.heroEligibleLoan,
                        estimatedEmi: bizComputed.heroEstimatedEmi,
                        estEmi: bizComputed.heroEstimatedEmi,
                        netLoan: bizComputed.heroNetCashInHand,
                        netCashTopUp: bizComputed.heroNetCashInHand,
                        totalBtPayoff: bizComputed.totalBtPayoff,
                        appliedFoir: businessEligibility.program === 'current'
                            ? businessEligibility.selectedScenarioPct
                            : businessEligibility.foirPct,
                        cibilTier: bizComputed.cibilTier,
                        btoRatioPct: bizComputed.heroBtoRatioPct,
                    },
                } : {
                    income_category: incomeCategory,
                    monthly_salary: Number(monthlySalary) || 0,
                    employer_category: employerCategory,
                    owns_home: eligibilityResults.effectiveOwnsHome,
                    has_bureau_hl_lap: hasBureauHlLap,
                    interest_rate_annual: interestRateAnnual,
                    tenure_months: calcTenureMonths,
                    bank_multiplier: bankMultiplier,
                    absolute_max_cap: absoluteMaxCap,
                    existing_loans: existingLoans,
                    results: eligibilityResults
                }
            ) : null,
        };
    };

    const resetFormFields = () => {
        setSuccess(false);
        setStep(1);
        setActiveSectionIndex(0);
        setPanNumber('');
        setCustomerName('');
        setCustomerType('');
        setProduct('');
        setAmount('');
        setAadharNumber('');
        setAssociationDate('');
        setAddress('');
        setPincode('');
        setCity('');
        setDistrict('');
        setState('');
        setPhoneNumber('');
        setEmailId('');
        setIncomeType('');
        setCompanyName('');
        setYearlyIncomeRange('');
        setBirthday('');
        setAnniversary('');
        setEntryPersonName('');
        setConsultantName('');
        setManagerName('');
        setChannelPartner('');
        setTrackingNumber('');
        setFatherName('');
        setMotherName('');
        setMaritalStatus('');
        setSpouseName('');
        setEducationQualification('');
        setDesignation('');
        setOfficialEmail('');
        setOfficePhone('');
        setOfficeAddress('');
        setOfficeLandmark('');
        setResidenceType('');
        setCurrentAddressLandmark('');
        setYearsInCurrentResidence('');
        setYearsInCurrentCity('');
        setHasCurrentAddressProof(false);
        setCurrentAddressProofFile(null);
        setCurrentAddressProofUrl('');
        setIsSameAsCurrentAddress(false);
        setPermanentStreet('');
        setPermanentPincode('');
        setPermanentCity('');
        setPermanentDistrict('');
        setPermanentState('');
        setPermanentAddress('');
        setPermanentAddressLandmark('');
        setPermanentPhone('');
        setSalaryBankName('');
        setCustomBankName('');
        setSalaryAccountNumber('');
        setSalarySlipMode('individual');
        setSalarySlips([
            { id: '1', monthYear: 'Last Month', file: null, fileUrl: '' },
            { id: '2', monthYear: '2 Months Ago', file: null, fileUrl: '' },
            { id: '3', monthYear: '3 Months Ago', file: null, fileUrl: '' },
        ]);
        setCombinedSlip({
            monthYear: 'Last 3 Months Combined',
            file: null,
            fileUrl: ''
        });
        setTenure('');
        setRef1Name('');
        setRef1Phone('');
        setRef1Address('');
        setRef1Relation('');
        setRef2Name('');
        setRef2Phone('');
        setRef2Address('');
        setRef2Relation('');
        setBusinessDetails(EMPTY_BUSINESS_DETAILS);
        setBusinessStatements([]);
        setBusinessGstReturns([]);
        setBusinessEligibility(DEFAULT_BUSINESS_ELIGIBILITY_STATE);
        setAnalysisBanner('');
        setMonthlySalary('');
        setEmployerCategory('A/B/G');
        setCustomOwnsHome(null);
        setHasBureauHlLap(false);
        setInterestRateAnnual(11.0);
        setCalcTenureMonths(36);
        setBankMultiplier(24);
        setManualFoirPercent('');
        setAbsoluteMaxCap(2500000);
        setExistingLoans([]);
        setAadharFile(null);
        setAadharFileUrl('');
        setAadharBackFile(null);
        setAadharBackFileUrl('');
        setPanFile(null);
        setPanFileUrl('');
        setScannedAadhaar(null);
        setScannedPan(null);
        setDeviations([]);
        setEligibilitySkipReason('');
        setIncomeCategory('salaried');
        setExistingRecord(null);
    };

    // Auto-populate customer record as an active line item in the daily entries ledger
    const syncCustomerToEntryPage = async (customerPayload: any, authorName: string) => {
        try {
            // 1. Resolve branch ID from entry location
            const loc = (customerPayload.entry_location || entryLocation || '').toLowerCase().trim();
            let targetBranchId = 'b1'; // default to Guwahati / HO
            const matchedBranch = branches.find(b =>
                b.name.toLowerCase().trim() === loc ||
                (loc === 'ho' && b.id === 'b1')
            );
            if (matchedBranch) {
                targetBranchId = matchedBranch.id;
            } else if (loc.includes('manipur')) {
                targetBranchId = 'b2';
            } else if (loc.includes('itanagar')) {
                targetBranchId = 'b3';
            } else if (loc.includes('nagaland') || loc.includes('mizoram')) {
                targetBranchId = 'b4';
            }

            // 2. Resolve Target Date (association_date or today's date in YYYY-MM-DD)
            const today = new Date();
            const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            const targetDate = customerPayload.association_date || todayStr;

            // 3. Format fields
            const cleanPan = (customerPayload.pan_number || panNumber || '').toUpperCase().trim();
            const cleanPhone = (customerPayload.phone_number || phoneNumber || '').trim();
            const cleanCustomerName = customerPayload.customer_name || formatCustomerName(customerName, true);
            const cleanProduct = customerPayload.product || product || (isLoan ? 'Personal Loan' : '');
            const cleanCategory = normalizeEntryCategory(
                customerPayload.category || (isLoan ? 'Loan' : isForex ? 'Forex' : 'Insurance'),
                cleanProduct
            );
            const isForexEntry = cleanCategory === 'Forex';
            const isImmediateAchievement =
                isForexEntry || cleanCategory === 'Investments' || cleanCategory === 'Consultancy';
            const cleanChannel = isForexEntry
                ? (customerPayload.channel_partner || channelPartner || 'SIROI')
                : (customerPayload.channel_partner || channelPartner || customerPayload.salary_bank_name || salaryBankName || '');
            const cleanTrackingNumber = customerPayload.tracking_number || trackingNumber || '';
            const loginAmount = Number(customerPayload.amount) || Number(amount) || 0;

            const fullDetailedAddress = [
                customerPayload.address || address,
                (customerPayload.current_address_landmark || currentAddressLandmark) ? `Near ${customerPayload.current_address_landmark || currentAddressLandmark}` : '',
                customerPayload.city || city,
                customerPayload.district || district,
                customerPayload.state || state,
                (customerPayload.pincode || pincode) ? `PIN: ${customerPayload.pincode || pincode}` : ''
            ].filter(Boolean).join(', ');

            const defaultFileStatus = isForexEntry ? 'Sold' : 'Login';
            const entryLineItem: any = {
                date: targetDate,
                customerName: cleanCustomerName,
                phoneNumber: cleanPhone,
                emailId: customerPayload.email_id || emailId || '',
                customerDOB: customerPayload.birthday || birthday || '',
                customerAddress: fullDetailedAddress || customerPayload.address || address || '',
                category: cleanCategory,
                product: cleanProduct,
                channel: cleanChannel, // Bank Name / Channel Partner (defaults to SIROI for Forex)
                trackingNumber: cleanTrackingNumber,
                amount: loginAmount, // Login Amount
                status: defaultFileStatus,
                fileStatus: defaultFileStatus,
                staffName: authorName,
                managerName: customerPayload.manager_name || managerName || '',
                consultantName: customerPayload.consultant_name || consultantName || '',
                repaymentBank: isForexEntry ? '' : (customerPayload.salary_bank_name || salaryBankName || ''),
                branchLocation: customerPayload.entry_location || entryLocation,
                firmName: isForexEntry ? 'FOREX' : '',
                fileLogin: isForexEntry ? 'Online' : 'Branch walkin',
                sanctionedAmount: 0,
                disbursedAmount: isImmediateAchievement ? loginAmount : 0,
                disbursedDate: isImmediateAchievement ? targetDate : '',
                emiDate: '', // Updated by staff on Entry Page
                rejectionRemark: '',
                panNumber: cleanPan,
                isManual: true
            };

            // 4. Check if an achievement entry already exists for targetBranchId + targetDate + mode: 'daily'
            const { data: existingRows, error: fetchErr } = await supabase
                .from('entries')
                .select('*')
                .eq('branchId', targetBranchId)
                .eq('entryDate', targetDate)
                .eq('mode', 'daily');

            if (fetchErr) {
                console.warn('Could not fetch existing entries for sync:', fetchErr);
                return;
            }

            const achievementRow = existingRows?.find(r => !r.recordType || r.recordType === 'achievement');

            if (achievementRow) {
                const currentItems: any[] = Array.isArray(achievementRow.items) ? [...achievementRow.items] : [];

                // Match existing item by PAN number or Customer Name + Phone Number
                const existingIdx = currentItems.findIndex((it: any) =>
                    (cleanPan && it.panNumber === cleanPan) ||
                    (it.customerName?.toLowerCase().trim() === cleanCustomerName.toLowerCase().trim() && it.phoneNumber === cleanPhone)
                );

                if (existingIdx >= 0) {
                    const existingItem = currentItems[existingIdx];
                    const existingDisb = Number(existingItem.disbursedAmount) || 0;
                    const preserveExistingStatus =
                        existingItem.fileStatus &&
                        !(isForexEntry && existingItem.fileStatus === 'Login' && existingDisb === 0);
                    currentItems[existingIdx] = {
                        ...entryLineItem,
                        // Preserve any updates the staff already made on the Entry page
                        fileStatus: preserveExistingStatus ? existingItem.fileStatus : entryLineItem.fileStatus,
                        status: preserveExistingStatus ? (existingItem.status || existingItem.fileStatus) : entryLineItem.status,
                        disbursedAmount: existingDisb > 0
                            ? existingDisb
                            : (isImmediateAchievement ? loginAmount : (existingItem.disbursedAmount !== undefined ? existingItem.disbursedAmount : entryLineItem.disbursedAmount)),
                        disbursedDate: existingItem.disbursedDate || entryLineItem.disbursedDate,
                        emiDate: existingItem.emiDate || entryLineItem.emiDate,
                        sanctionedAmount: existingItem.sanctionedAmount !== undefined ? existingItem.sanctionedAmount : entryLineItem.sanctionedAmount,
                        rejectionRemark: existingItem.rejectionRemark || entryLineItem.rejectionRemark,
                        channel: existingItem.channel || entryLineItem.channel,
                        repaymentBank: existingItem.repaymentBank || entryLineItem.repaymentBank
                    };
                } else {
                    currentItems.push(entryLineItem);
                }

                const newTotal = currentItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);

                const { error: updateErr } = await supabase
                    .from('entries')
                    .update({
                        items: currentItems,
                        totalAmount: newTotal,
                        location: customerPayload.entry_location || entryLocation,
                        recordType: 'achievement'
                    })
                    .eq('id', achievementRow.id);

                if (updateErr) {
                    console.warn('Failed to update entries table with new line item:', updateErr);
                } else {
                    console.log('Successfully synced customer line item to entries table.');
                }
            } else {
                // Create a new daily achievement entry row
                const newEntryRecord = {
                    branchId: targetBranchId,
                    entryDate: targetDate,
                    mode: 'daily',
                    recordType: 'achievement',
                    items: [entryLineItem],
                    totalAmount: loginAmount,
                    authorEmail: currentUser?.email || 'portal@siroiforex.com',
                    authorId: currentUser?.id || null,
                    location: customerPayload.entry_location || entryLocation,
                    createdAt: new Date().toISOString()
                };

                const { error: insertErr } = await supabase
                    .from('entries')
                    .insert([newEntryRecord]);

                if (insertErr) {
                    console.warn('Failed to create new daily entry with line item:', insertErr);
                } else {
                    console.log('Successfully created daily entry row with customer line item.');
                }
            }
        } catch (syncErr) {
            console.warn('Error in syncCustomerToEntryPage:', syncErr);
        }
    };

    const executeCustomerSave = async (authorName?: string, skipReason?: string) => {
        const finalAuthor = authorName || entryPersonName;
        if (!finalAuthor) {
            setIsEarlySaveModalOpen(true);
            return;
        }

        setError('');
        setIsLoading(true);

        try {
            const customerPayload = buildCustomerPayload(finalAuthor, skipReason);

            if (existingRecord?.id) {
                const { error: updateError } = await supabase
                    .from('customer_data')
                    .update(customerPayload)
                    .eq('id', existingRecord.id);

                if (updateError) throw updateError;
            } else {
                const { error: insertError } = await supabase
                    .from('customer_data')
                    .insert([customerPayload]);

                if (insertError) throw insertError;
            }

            // Auto-populate customer record as an active line item in the daily entries ledger
            await syncCustomerToEntryPage(customerPayload, finalAuthor);

            setIsEarlySaveModalOpen(false);
            setEligibilitySkipReason('');
            setSuccess(true);
            setTimeout(() => {
                resetFormFields();
            }, 2500);
        } catch (err: any) {
            setError(err.message || 'Failed to save customer data.');
        } finally {
            setIsLoading(false);
        }
    };

    const [isExportingDocx, setIsExportingDocx] = useState(false);
    const [isExportingPdf, setIsExportingPdf] = useState(false);

    const getFormDataForExport = (): CustomerExportData => {
        const finalAuthor = entryPersonName.trim() || currentUser?.email?.split('@')[0] || 'Admin';
        const isSkippingEligibility = isLoan && (Boolean(eligibilitySkipReason && eligibilitySkipReason.trim()) || incomeCategory === 'business');
        const finalSkipReason = (eligibilitySkipReason || (incomeCategory === 'business' ? 'Business Income profile - Eligibility calculation logic yet to be received from team.' : '')).trim();

        return {
            customerName: formatCustomerName(customerName, true),
            panNumber: (panNumber || '').toUpperCase(),
            aadharNumber: isLoan ? aadharNumber.trim() : undefined,
            customerType: customerType,
            category: mapCustomerTypeToCategory(customerType),
            product: product,
            amount: Number(amount) || 0,
            associationDate: associationDate || undefined,
            entryLocation: entryLocation,
            staffName: finalAuthor,
            consultantName: consultantName.trim() || undefined,
            managerName: managerName.trim() || undefined,
            channelPartner: channelPartner.trim() || undefined,
            trackingNumber: trackingNumber.trim() || undefined,

            phoneNumber: phoneNumber.trim(),
            emailId: emailId.trim() || undefined,

            birthday: isForex ? undefined : (birthday || undefined),
            anniversary: isForex ? undefined : (anniversary || undefined),
            gender: scannedAadhaar?.gender || scannedPan?.gender || undefined,
            fatherName: isLoan ? fatherName.trim() || undefined : undefined,
            motherName: isLoan ? motherName.trim() || undefined : undefined,
            maritalStatus: isLoan ? maritalStatus || undefined : undefined,
            spouseName: isLoan ? spouseName.trim() || undefined : undefined,
            educationQualification: isLoan ? educationQualification || undefined : undefined,

            address: address.trim(),
            city: city.trim(),
            district: district.trim(),
            state: state.trim(),
            pincode: pincode.trim(),
            currentAddressLandmark: isLoan ? currentAddressLandmark.trim() || undefined : undefined,
            residenceType: isLoan ? residenceType || undefined : undefined,
            yearsInCurrentResidence: isLoan ? yearsInCurrentResidence.trim() || undefined : undefined,
            yearsInCurrentCity: isLoan ? yearsInCurrentCity.trim() || undefined : undefined,

            isSameAsCurrentAddress: isLoan ? isSameAsCurrentAddress : undefined,
            permanentStreet: isLoan ? permanentStreet.trim() || undefined : undefined,
            permanentCity: isLoan ? permanentCity.trim() || undefined : undefined,
            permanentDistrict: isLoan ? permanentDistrict.trim() || undefined : undefined,
            permanentState: isLoan ? permanentState.trim() || undefined : undefined,
            permanentPincode: isLoan ? permanentPincode.trim() || undefined : undefined,
            permanentAddress: isLoan ? permanentAddress.trim() || undefined : undefined,
            permanentAddressLandmark: isLoan ? permanentAddressLandmark.trim() || undefined : undefined,
            permanentPhone: isLoan ? permanentPhone.trim() || undefined : undefined,

            incomeType: isForex ? undefined : incomeType || undefined,
            incomeCategory: isLoan ? incomeCategory : undefined,
            companyName: isForex ? undefined : companyName.trim() || undefined,
            designation: isLoan ? designation.trim() || undefined : undefined,
            officialEmail: isLoan ? officialEmail.trim() || undefined : undefined,
            officePhone: isLoan ? officePhone.trim() || undefined : undefined,
            officeAddress: isLoan ? officeAddress.trim() || undefined : undefined,
            officeLandmark: isLoan ? officeLandmark.trim() || undefined : undefined,
            yearlyIncomeRange: isForex ? undefined : yearlyIncomeRange || undefined,
            monthlySalary: isLoan ? (Number(monthlySalary) || 0) : undefined,

            salaryBankName: isLoan ? (salaryBankName === 'Other Bank / NBFC' ? (customBankName.trim() || 'Other Bank / NBFC') : salaryBankName.trim() || undefined) : undefined,
            salaryAccountNumber: isLoan ? salaryAccountNumber.trim() || undefined : undefined,

            tenure: isLoan ? tenure.trim() || undefined : undefined,
            ref1Name: isLoan ? ref1Name.trim() || undefined : undefined,
            ref1Phone: isLoan ? ref1Phone.trim() || undefined : undefined,
            ref1Address: isLoan ? ref1Address.trim() || undefined : undefined,
            ref1Relation: isLoan ? ref1Relation.trim() || undefined : undefined,
            ref2Name: isLoan ? ref2Name.trim() || undefined : undefined,
            ref2Phone: isLoan ? ref2Phone.trim() || undefined : undefined,
            ref2Address: isLoan ? ref2Address.trim() || undefined : undefined,
            ref2Relation: isLoan ? ref2Relation.trim() || undefined : undefined,

            eligibilitySummary: isLoan ? {
                isSkipped: isSkippingEligibility,
                skipReason: finalSkipReason,
                monthlySalary: Number(monthlySalary) || 0,
                maxLoanAmount: eligibilityResults.grossEligibleLoan,
                foirPercent: (eligibilityResults.foirPercent || 0) * 100,
                netDisposableIncome: eligibilityResults.maxAllowedEmi,
                interestRateAnnual: interestRateAnnual,
                tenureMonths: calcTenureMonths,
                existingEmiTotal: eligibilityResults.continuingEmis
            } : undefined
        };
    };

    const handleDownloadDocx = async () => {
        try {
            setIsExportingDocx(true);
            const data = getFormDataForExport();
            await exportCustomerDocx(data);
        } catch (err: any) {
            console.error('Word export error:', err);
            setError(err.message || 'Failed to download Word document.');
        } finally {
            setIsExportingDocx(false);
        }
    };

    const handleDownloadPdf = () => {
        try {
            setIsExportingPdf(true);
            const data = getFormDataForExport();
            exportCustomerPdf(data);
        } catch (err: any) {
            console.error('PDF export error:', err);
            setError(err.message || 'Failed to initialize PDF print dialog.');
        } finally {
            setTimeout(() => setIsExportingPdf(false), 800);
        }
    };

    const handleDirectSaveCustomer = async () => {
        if (!isLocalhostPreview) {
            // Validate Step 1 basics
            if (!customerName.trim()) { setError('Please enter Customer Name.'); setActiveSectionIndex(0); return; }
            if (!customerType) { setError('Please select a Customer Type.'); setActiveSectionIndex(0); return; }
            if (!product) { setError('Please select a Product.'); setActiveSectionIndex(0); return; }
            if (!amount || Number(amount) <= 0) { setError('Please enter a valid positive Amount.'); setActiveSectionIndex(0); return; }
            if (!phoneNumber.trim()) { setError('Please enter Phone Number.'); setActiveSectionIndex(0); return; }

            if (isLoan) {
                const cleanAadhaar = aadharNumber.replace(/\s+/g, '');
                if (!cleanAadhaar || cleanAadhaar.length !== 12) {
                    setError('Aadhaar Number is mandatory for Loan customers (Must be 12 digits).');
                    setActiveSectionIndex(0);
                    return;
                }
                if (!aadharFile && !aadharFileUrl) {
                    setError('Please upload the Aadhaar Card document for identity verification.');
                    setActiveSectionIndex(0);
                    return;
                }
                if (!panFile && !panFileUrl) {
                    setError('Please upload the PAN Card document for identity verification.');
                    setActiveSectionIndex(0);
                    return;
                }
            }

            // Validate Address
            if (!address.trim() || !pincode.trim() || !city.trim() || !district.trim()) {
                setError('Please fill in complete Address details.');
                setActiveSectionIndex(isLoan ? 3 : 1);
                return;
            }
        }

        // If Business Income, pre-suggest the reason if empty
        if (incomeCategory === 'business' && !eligibilitySkipReason.trim()) {
            setEligibilitySkipReason('Business Income profile - Eligibility calculation logic yet to be received from team.');
        }

        // Always show the Skip Loan Eligibility Confirmation & Remarks modal!
        setError('');
        setIsEarlySaveModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Prevent premature submission (e.g. Enter key or click propagation) before the final step
        if (activeSectionIndex < sections.length - 1) {
            handleNextSection();
            return;
        }

        if (!hasValidBranch) {
            setError('Please select a valid operating branch before submitting.');
            setStep(1);
            return;
        }

        if (!isLocalhostPreview) {
            // Final validation
            if (!customerName.trim()) { setError('Please enter Customer Name.'); setActiveSectionIndex(0); return; }
            if (!customerType) { setError('Please select a Customer Type.'); setActiveSectionIndex(0); return; }
            if (!product) { setError('Please select a Product.'); setActiveSectionIndex(0); return; }
            if (!amount || Number(amount) <= 0) { setError('Please enter a valid positive Amount.'); setActiveSectionIndex(0); return; }
            if (!phoneNumber.trim()) { setError('Please enter Phone Number.'); setActiveSectionIndex(0); return; }
            if (!address.trim() || !pincode.trim() || !city.trim() || !district.trim()) {
                setError('Please fill in complete Address details.');
                setActiveSectionIndex(isLoan ? 3 : 1);
                return;
            }
            if (!entryPersonName) {
                setError('Please select Your Name (Data Enterer).');
                setActiveSectionIndex(sections.length - 1);
                return;
            }

            if (isLoan) {
                const cleanAadhaar = aadharNumber.replace(/\s+/g, '');
                if (!cleanAadhaar || cleanAadhaar.length !== 12) {
                    setError('Aadhaar Number is mandatory for Loan customers (Must be 12 digits).');
                    setActiveSectionIndex(0);
                    return;
                }
                if (!aadharFile && !aadharFileUrl) {
                    setError('Please upload the Aadhaar Card document for identity verification.');
                    setActiveSectionIndex(0);
                    return;
                }
                if (!panFile && !panFileUrl) {
                    setError('Please upload the PAN Card document for identity verification.');
                    setActiveSectionIndex(0);
                    return;
                }
            }
        }

        await executeCustomerSave(entryPersonName || (isLocalhostPreview ? (currentUser?.email || 'Localhost Preview') : ''));
    };

    const customerTypeOptions: BoardSelectOption[] = useMemo(() => [
        { value: 'Loans', label: 'Loans', haloClass: 'bg-chart-1/25', dotClass: 'bg-chart-1-active' },
        { value: 'Insurance', label: 'Insurance', haloClass: 'bg-chart-2/25', dotClass: 'bg-chart-2-active' },
        { value: 'Forex', label: 'Forex', haloClass: 'bg-chart-3/25', dotClass: 'bg-chart-3-active' },
        { value: 'Consulting', label: 'Consulting', haloClass: 'bg-chart-4/25', dotClass: 'bg-chart-4-active' },
        { value: 'Investments', label: 'Investments', haloClass: 'bg-chart-8/25', dotClass: 'bg-chart-8-active' },
    ], []);

    const productOptions: BoardSelectOption[] = useMemo(
        () => availableProducts.map((p: any) => ({ value: p.name, label: p.name })),
        [availableProducts],
    );

    const maritalStatusOptions: BoardSelectOption[] = useMemo(() => [
        { value: 'Single', label: 'Single' },
        { value: 'Married', label: 'Married' },
        { value: 'Divorced', label: 'Divorced' },
        { value: 'Widowed', label: 'Widowed' },
    ], []);

    const educationOptions: BoardSelectOption[] = useMemo(() => [
        { value: 'Undergraduate', label: 'Undergraduate / 10+2' },
        { value: 'Graduate', label: 'Graduate' },
        { value: 'Post Graduate', label: 'Post Graduate' },
        { value: 'Professional', label: 'Professional (CA, CS, MBBS, LLB, etc.)' },
        { value: 'Doctorate', label: 'Doctorate / PhD' },
        { value: 'Others', label: 'Others' },
    ], []);

    const incomeTypeOptions: BoardSelectOption[] = useMemo(() => [
        { value: 'Salary - Government', label: 'Salary - Government' },
        { value: 'Salary - Private', label: 'Salary - Private' },
        { value: 'Business', label: 'Business' },
        { value: 'SEP - Business', label: 'SEP - Business' },
        { value: 'SEP - Government Salary', label: 'SEP - Government Salary' },
        { value: 'SEP - Private Salary', label: 'SEP - Private Salary' },
        { value: 'Others', label: 'Others' },
    ], []);

    const yearlyIncomeOptions: BoardSelectOption[] = useMemo(() => [
        { value: 'Below 2.5L', label: 'Below 2.5L' },
        { value: '2.5L - 5L', label: '2.5L - 5L' },
        { value: '5L - 10L', label: '5L - 10L' },
        { value: '10L - 20L', label: '10L - 20L' },
        { value: 'Above 20L', label: 'Above 20L' },
    ], []);

    const residenceOwnershipOptions: BoardSelectOption[] = useMemo(() => [
        { value: 'Owned', label: 'Owned' },
        { value: 'Rented', label: 'Rented' },
        { value: 'CO-PROVIDED', label: 'Company Provided' },
        { value: 'Parental', label: 'Parental / Family' },
        { value: 'Others', label: 'Others' },
    ], []);

    const employeeOptions: BoardSelectOption[] = useMemo(
        () => employees.map(name => ({ value: name, label: name })),
        [employees],
    );

    const consultantSelectOptions: BoardSelectOption[] = useMemo(
        () => branchConsultants.map(c => ({ value: c.name, label: c.name })),
        [branchConsultants],
    );

    const managerSelectOptions: BoardSelectOption[] = useMemo(
        () => managerOptions.map(m => ({ value: m, label: m })),
        [managerOptions],
    );

    const obligationTypeOptions: BoardSelectOption[] = useMemo(
        () => OBLIGATION_TYPES.map(t => ({ value: t, label: t })),
        [],
    );

    const branchSelectOptions: BoardSelectOption[] = useMemo(
        () => branches.map(b => ({ value: b.name, label: b.name })),
        [branches],
    );

    const ActiveSectionIcon = sections[activeSectionIndex]?.icon || RiBankLine;
    const progressPct = Math.round(((activeSectionIndex + 1) / Math.max(1, sections.length)) * 100);

    return (
        <div className={cx(
            "min-h-screen bg-background-secondary-default text-text-primary px-4 py-6 sm:px-6 sm:py-8",
            step === 1 && "flex flex-col justify-center"
        )}>
            <div
                className={cx(
                    "mx-auto w-full flex flex-col gap-4",
                    step === 1 ? "max-w-[460px]" : "max-w-5xl"
                )}
            >
                {/* Top Navigation Bar */}
                <header className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                        <IconButton
                            icon={RiArrowLeftLine}
                            aria-label="Go back"
                            title="Go back"
                            onClick={() => {
                                setError('');
                                if (step === 2) {
                                    handlePrevSection();
                                } else {
                                    navigate('/');
                                }
                            }}
                        />
                        {step === 2 && (
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-accent-400 to-accent-600 text-text-white shadow-xs">
                                <ActiveSectionIcon className="size-4.5" aria-hidden />
                            </span>
                        )}
                        <div className="min-w-0">
                            <h1 className="text-title-2-semibold text-text-primary truncate">
                                {step === 1
                                    ? 'Customer Verification'
                                    : isForex
                                        ? 'Forex Data Entry'
                                        : 'Customer Data Entry'}
                            </h1>
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                        {step === 2 && (
                            <div className="hidden sm:flex items-center gap-1.5">
                                <Chip variant="caption" color="cyan">
                                    {entryLocation}
                                </Chip>
                                {panNumber && (
                                    <Chip variant="caption" color="gray" className="font-mono">
                                        {panNumber}
                                    </Chip>
                                )}
                            </div>
                        )}
                        <ThemeToggle appearance="segmented" size="small" />
                    </div>
                </header>

                {error && (
                    <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-2xl border border-border-error-default bg-notification-error-background px-4 py-3 text-notification-error-foreground shadow-2xs"
                    >
                        <RiErrorWarningLine className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <p className="text-body-2-medium">{error}</p>
                    </div>
                )}

                {success ? (
                    <div className="rounded-3xl border border-separator-border bg-background-primary-default p-12 shadow-card flex flex-col items-center justify-center text-center gap-3">
                        <div className="flex size-16 items-center justify-center rounded-2xl bg-notification-success-background text-notification-success-foreground shadow-xs">
                            <RiCheckboxCircleLine className="size-8" aria-hidden />
                        </div>
                        <h2 className="text-title-2-semibold text-text-primary">Profile Saved</h2>
                        <p className="text-body-regular text-text-secondary">
                            Linked to {entryLocation} terminal.
                        </p>
                    </div>
                ) : (
                    <form
                        noValidate={isLocalhostPreview}
                        onSubmit={step === 1 ? handlePanLookup : handleSubmit}
                        className="space-y-4"
                    >

                        {/* STEP 1: Elevated Petrol-Teal Branded Verification Card */}
                        {step === 1 && (
                            <div className="rounded-[28px] border border-separator-border bg-background-tertiary-default/70 p-2 shadow-sm">
                                <div className="overflow-hidden rounded-2xl border border-separator-border bg-background-primary-default shadow-card">
                                    {/* Brand Accent Header Band */}
                                    <div className="flex items-center justify-between gap-3 bg-gradient-to-br from-accent-600 via-accent-700 to-accent-800 px-6 py-5 text-text-white">
                                        <div className="flex items-center gap-3">
                                            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                                                <RiShieldCheckFill className="size-5" aria-hidden />
                                            </span>
                                            <div>
                                                <div className="text-headline-semibold leading-tight">PAN Verification</div>
                                                <div className="text-caption-1-medium opacity-80">Siroi Financial Consultancy</div>
                                            </div>
                                        </div>
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-caption-1-semibold ring-1 ring-white/20">
                                            <span className={cx("size-1.5 rounded-full", hasValidBranch ? "bg-brand-gold" : "bg-white/50")} />
                                            <span>{hasValidBranch ? entryLocation : 'Select branch'}</span>
                                        </span>
                                    </div>

                                    {/* Card Form Body */}
                                    <div className="p-6 space-y-5">
                                        <Field
                                            label="Branch"
                                            required
                                            trailing={
                                                !isAdmin && Boolean(userBranchName) ? (
                                                    <Chip variant="caption" color="lime">Assigned</Chip>
                                                ) : !hasValidBranch ? (
                                                    <Chip variant="caption" color="yellow">Required</Chip>
                                                ) : null
                                            }
                                        >
                                            {!isAdmin && Boolean(userBranchName) ? (
                                                <div className="flex h-10 w-full items-center gap-2 rounded-xl border border-separator-border bg-background-secondary-default px-3 text-body-medium text-text-primary">
                                                    <RiMapPin2Fill className="size-4 text-accent-600 shrink-0" aria-hidden />
                                                    <span>{entryLocation}</span>
                                                </div>
                                            ) : (
                                                <BoardSelect
                                                    ariaLabel="Operating branch"
                                                    value={entryLocation}
                                                    onChange={(val) => {
                                                        if (val && val !== entryLocation) {
                                                            setEntryLocation(val);
                                                            setEntryPersonName('');
                                                        }
                                                    }}
                                                    options={branchSelectOptions}
                                                    placeholder="Select branch"
                                                    triggerClassName="h-11"
                                                />
                                            )}
                                        </Field>

                                        <Field
                                            label="PAN Number"
                                            required
                                            trailing={
                                                panNumber.length === 10 ? (
                                                    <Chip variant="caption" color="lime">10/10</Chip>
                                                ) : (
                                                    <span className="font-mono text-caption-1-semibold text-text-tertiary tabular-nums">
                                                        {panNumber.length}/10
                                                    </span>
                                                )
                                            }
                                        >
                                            <FormInput
                                                type="text"
                                                value={panNumber}
                                                onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                                                placeholder="ABCDE1234F"
                                                maxLength={10}
                                                required
                                                dir="ltr"
                                                mono
                                                className="h-12 bg-background-secondary-default/50 text-center text-title-3-semibold tracking-[0.24em] uppercase"
                                            />
                                            {/* Subtle 10-slot character progress rail */}
                                            <div className="grid grid-cols-10 gap-1 pt-1" aria-hidden="true">
                                                {Array.from({ length: 10 }).map((_, idx) => (
                                                    <span
                                                        key={idx}
                                                        className={cx(
                                                            "h-1 rounded-full transition-colors duration-150",
                                                            idx < panNumber.length
                                                                ? panNumber.length === 10
                                                                    ? "bg-state-success-base"
                                                                    : "bg-accent-500"
                                                                : "bg-background-tertiary-default"
                                                        )}
                                                    />
                                                ))}
                                            </div>
                                        </Field>

                                        <Button
                                            type="submit"
                                            variant="primary"
                                            size="large"
                                            disabled={isLoading || !hasValidBranch || (!isLocalhostPreview && panNumber.length < 10)}
                                            trailingIcon={isLoading ? undefined : RiArrowRightLine}
                                            className="w-full"
                                        >
                                            {isLoading
                                                ? <SpinnerGlyph size="sm" className="text-current" />
                                                : !hasValidBranch
                                                    ? 'Select Branch to Continue'
                                                    : isLocalhostPreview && panNumber.length < 10
                                                        ? 'Continue (Localhost Preview)'
                                                        : 'Verify PAN'}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* STEP 2: Multi-Section Form with Elevated Tray + Stepper Rail */}
                        {step === 2 && (
                            <div className="space-y-4">

                                {isLocalhostPreview && (
                                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-separator-border bg-status-yellow-background px-4 py-2 text-status-yellow-text">
                                        <span className="text-caption-1-medium">
                                            Localhost preview mode — mandatory field & document checks are temporarily relaxed.
                                        </span>
                                        <Chip variant="caption" color="yellow">Dev Only</Chip>
                                    </div>
                                )}

                                {existingRecord && (
                                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-separator-border bg-background-primary-default px-4 py-3 shadow-card">
                                        <div className="flex min-w-0 items-center gap-2.5">
                                            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-status-lime-background text-status-lime-text">
                                                <RiCheckboxCircleLine className="size-4" aria-hidden />
                                            </span>
                                            <span className="text-body-2-medium text-text-primary truncate">
                                                Existing profile · <span className="font-mono font-semibold">{panNumber}</span> ({existingRecord.entry_location || 'Branch'})
                                            </span>
                                        </div>
                                        <Chip variant="caption" color="lime">Auto-filled</Chip>
                                    </div>
                                )}

                                {/* Elevated Stepper Rail + Progress Bar */}
                                <nav
                                    aria-label="Form progress"
                                    className="rounded-2xl border border-separator-border bg-background-primary-default p-3 shadow-card space-y-3"
                                >
                                    <ol className="flex items-center justify-between gap-1 sm:gap-2 overflow-x-auto">
                                        {sections.map((sec, idx) => {
                                            const isActive = idx === activeSectionIndex;
                                            const isDone = idx < activeSectionIndex;
                                            const StepIcon = sec.icon;

                                            return (
                                                <React.Fragment key={sec.id}>
                                                    <li className="flex shrink-0 items-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                if (idx <= activeSectionIndex) {
                                                                    setError('');
                                                                    setActiveSectionIndex(idx);
                                                                } else if (validateCurrentSection(activeSectionIndex)) {
                                                                    setActiveSectionIndex(idx);
                                                                }
                                                            }}
                                                            aria-current={isActive ? 'step' : undefined}
                                                            className={cx(
                                                                "group flex items-center gap-2 rounded-xl px-2.5 py-1.5 transition-all duration-150 cursor-pointer",
                                                                "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                                                                isActive
                                                                    ? "bg-accent-600 text-text-white shadow-xs"
                                                                    : isDone
                                                                        ? "bg-background-secondary-default text-text-primary hover:bg-background-tertiary-default"
                                                                        : "text-text-tertiary hover:bg-background-secondary-default hover:text-text-secondary"
                                                            )}
                                                        >
                                                            <span
                                                                className={cx(
                                                                    "flex size-5 shrink-0 items-center justify-center rounded-md text-caption-2-semibold tabular-nums",
                                                                    isActive
                                                                        ? "bg-white/20 text-text-white"
                                                                        : isDone
                                                                            ? "bg-status-lime-background text-status-lime-text"
                                                                            : "bg-background-tertiary-default text-text-tertiary"
                                                                )}
                                                            >
                                                                {isDone ? (
                                                                    <RiCheckLine className="size-3.5" aria-hidden />
                                                                ) : (
                                                                    <StepIcon className="size-3.5" aria-hidden />
                                                                )}
                                                            </span>
                                                            <span className="hidden sm:inline text-body-2-medium whitespace-nowrap">
                                                                {sec.shortTitle}
                                                            </span>
                                                        </button>
                                                    </li>
                                                    {idx < sections.length - 1 && (
                                                        <li aria-hidden="true" className="h-px min-w-2 flex-1 bg-separator-border">
                                                            <div
                                                                className={cx(
                                                                    "h-full bg-accent-500 transition-[width] duration-300 ease-out",
                                                                    idx < activeSectionIndex ? "w-full" : "w-0"
                                                                )}
                                                            />
                                                        </li>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                    </ol>
                                    <ProgressBar
                                        aria-label="Form completion progress"
                                        value={progressPct}
                                        size="sm"
                                    />
                                </nav>

                                {/* Main Elevated Form Card */}
                                <div className="rounded-3xl border border-separator-border bg-background-primary-default p-6 sm:p-7 shadow-card space-y-6">

                                    {/* SECTION CONTENTS */}

                                    {/* === LOAN FORM SECTIONS === */}
                                    {isLoan && (
                                        <div className="space-y-5">

                                            {/* SECTION 1: Loan & Requirements */}
                                            {activeSectionIndex === 0 && (
                                                <div className="space-y-6">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <Field label="Customer Name" required>
                                                            <FormInput
                                                                type="text"
                                                                value={customerName}
                                                                onChange={(e) => setCustomerName(formatCustomerName(e.target.value))}
                                                                placeholder="Full name as on PAN"
                                                                required
                                                            />
                                                        </Field>

                                                        <Field label="Customer Type" required>
                                                            <BoardSelect
                                                                ariaLabel="Customer Type"
                                                                value={customerType}
                                                                onChange={(val) => {
                                                                    setCustomerType(val);
                                                                    setProduct('');
                                                                    setActiveSectionIndex(0);
                                                                }}
                                                                options={customerTypeOptions}
                                                                placeholder="Select type"
                                                            />
                                                        </Field>

                                                        <Field label="Loan Product" required>
                                                            <BoardSelect
                                                                ariaLabel="Loan Product"
                                                                value={product}
                                                                onChange={(val) => {
                                                                    const prevWasBiz = isBusinessLoanProduct(product);
                                                                    const nextIsBiz = isBusinessLoanProduct(val);
                                                                    setProduct(val);
                                                                    if (nextIsBiz && incomeCategory !== 'business') {
                                                                        handleIncomeCategoryChange('business');
                                                                    } else if (!nextIsBiz && prevWasBiz && val === 'Personal Loan') {
                                                                        handleIncomeCategoryChange('salaried');
                                                                    }
                                                                }}
                                                                options={productOptions}
                                                                placeholder="Select product"
                                                            />
                                                        </Field>

                                                        <Field label="Loan Amount" required>
                                                            <NumericFormat
                                                                customInput={FormInput}
                                                                prefix="₹"
                                                                mono
                                                                value={amount}
                                                                onValueChange={(values) => setAmount(values.value || '')}
                                                                thousandSeparator=","
                                                                thousandsGroupStyle="lakh"
                                                                placeholder="5,00,000"
                                                                required
                                                            />
                                                        </Field>

                                                        <Field label="Tenure">
                                                            <FormInput
                                                                type="text"
                                                                value={tenure}
                                                                onChange={(e) => setTenure(e.target.value)}
                                                                placeholder="e.g. 60 Months"
                                                            />
                                                        </Field>

                                                        <Field label="Phone Number" required>
                                                            <FormInput
                                                                type="tel"
                                                                value={phoneNumber}
                                                                onChange={(e) => setPhoneNumber(e.target.value)}
                                                                placeholder="+91 9876543210"
                                                                required
                                                                dir="ltr"
                                                            />
                                                        </Field>

                                                        <Field label="Personal Email">
                                                            <FormInput
                                                                type="email"
                                                                value={emailId}
                                                                onChange={(e) => setEmailId(e.target.value)}
                                                                placeholder="name@email.com"
                                                                dir="ltr"
                                                            />
                                                        </Field>

                                                        <Field label="Association Date">
                                                            <DatePicker
                                                                value={associationDate}
                                                                onChange={(_, dateStr) => setAssociationDate(dateStr)}
                                                                captionLayout="dropdown"
                                                            />
                                                        </Field>

                                                        <Field label="Aadhaar Number" required>
                                                            <FormInput
                                                                type="text"
                                                                value={aadharNumber}
                                                                onChange={(e) => setAadharNumber(formatAadhaarInput(e.target.value))}
                                                                placeholder="1234 5678 9012"
                                                                maxLength={14}
                                                                required
                                                                dir="ltr"
                                                                mono
                                                                className="tracking-wider"
                                                            />
                                                        </Field>

                                                        <Field label="Channel Partner">
                                                            <BankSelect
                                                                ariaLabel="Channel Partner"
                                                                value={channelPartner}
                                                                onChange={setChannelPartner}
                                                                banks={availableChannelPartners}
                                                                placeholder="Select bank / NBFC"
                                                                emptyLabel="None"
                                                            />
                                                        </Field>

                                                        <Field label="Tracking / File Number" className="md:col-span-2">
                                                            <FormInput
                                                                type="text"
                                                                value={trackingNumber}
                                                                onChange={(e) => setTrackingNumber(e.target.value)}
                                                                placeholder="LAN / Lead ID"
                                                                dir="ltr"
                                                                mono
                                                            />
                                                        </Field>
                                                    </div>

                                                    {/* KYC Documents (Minimal, Tactile BoardUI Tray) */}
                                                    <div className="space-y-3 border-t border-separator-border pt-5">
                                                        <SectionHeading
                                                            title="KYC Documents"
                                                            icon={RiShieldCheckLine}
                                                            accent="teal"
                                                            trailing={
                                                                deviations.length > 0 ? (
                                                                    <Button
                                                                        type="button"
                                                                        variant="secondary"
                                                                        size="small"
                                                                        leadingIcon={RiEyeLine}
                                                                        onClick={() => setIsDeviationDialogOpen(true)}
                                                                    >
                                                                        {deviations.some(d => d.status === 'MISMATCH')
                                                                            ? 'Mismatch'
                                                                            : deviations.some(d => d.status === 'WARNING')
                                                                                ? 'Review'
                                                                                : 'Verified'}
                                                                    </Button>
                                                                ) : null
                                                            }
                                                        />

                                                        <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-2 grid grid-cols-1 gap-2">
                                                            {/* 1. Aadhaar Front */}
                                                            <div
                                                                className={cx(
                                                                    "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 bg-background-inner-default shadow-card transition-[border-color] duration-150",
                                                                    (aadharFile || aadharFileUrl || scannedAadhaar?.fullName)
                                                                        ? "border-accent-500/50"
                                                                        : "border-separator-border"
                                                                )}
                                                            >
                                                                <div className="flex min-w-0 items-center gap-3">
                                                                    <div className={cx(
                                                                        "flex size-9 shrink-0 items-center justify-center rounded-lg",
                                                                        (aadharFile || aadharFileUrl)
                                                                            ? "bg-status-lime-background text-status-lime-text"
                                                                            : "bg-accent-500/12 text-accent-600"
                                                                    )}>
                                                                        {isScanningAadhaar ? (
                                                                            <SpinnerGlyph size="sm" />
                                                                        ) : (aadharFile || aadharFileUrl) ? (
                                                                            <RiCheckLine className="size-4" aria-hidden />
                                                                        ) : (
                                                                            <RiFileTextLine className="size-4" aria-hidden />
                                                                        )}
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-body-2-semibold text-text-primary">Aadhaar Front</span>
                                                                            <span className="text-text-error-primary text-body-2-medium">*</span>
                                                                            {(aadharFile || aadharFileUrl) && !isScanningAadhaar && (
                                                                                <Chip variant="caption" color="lime">Uploaded</Chip>
                                                                            )}
                                                                        </div>
                                                                        {(isScanningAadhaar || aadharFile) && (
                                                                            <p className="text-caption-1-regular text-text-tertiary truncate">
                                                                                {isScanningAadhaar
                                                                                    ? (scanProgressAadhaar.status || 'Scanning...')
                                                                                    : aadharFile?.name}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <div className="shrink-0">
                                                                    <input
                                                                        type="file"
                                                                        ref={aadhaarInputRef}
                                                                        accept="image/*,application/pdf"
                                                                        onChange={handleAadhaarFileChange}
                                                                        className="hidden"
                                                                    />
                                                                    <Button
                                                                        type="button"
                                                                        variant="secondary"
                                                                        size="small"
                                                                        leadingIcon={isScanningAadhaar ? undefined : RiUpload2Line}
                                                                        disabled={isScanningAadhaar}
                                                                        onClick={() => aadhaarInputRef.current?.click()}
                                                                    >
                                                                        {isScanningAadhaar ? 'Scanning' : (aadharFileUrl || aadharFile) ? 'Replace' : 'Upload'}
                                                                    </Button>
                                                                </div>
                                                            </div>

                                                            {/* 2. Aadhaar Back */}
                                                            <div
                                                                className={cx(
                                                                    "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 bg-background-inner-default shadow-card transition-[border-color] duration-150",
                                                                    (aadharBackFile || aadharBackFileUrl || scannedAadhaar?.address)
                                                                        ? "border-accent-500/50"
                                                                        : "border-separator-border"
                                                                )}
                                                            >
                                                                <div className="flex min-w-0 items-center gap-3">
                                                                    <div className={cx(
                                                                        "flex size-9 shrink-0 items-center justify-center rounded-lg",
                                                                        (aadharBackFile || aadharBackFileUrl)
                                                                            ? "bg-status-lime-background text-status-lime-text"
                                                                            : "bg-status-cyan-background text-status-cyan-text"
                                                                    )}>
                                                                        {isScanningAadhaarBack ? (
                                                                            <SpinnerGlyph size="sm" />
                                                                        ) : (aadharBackFile || aadharBackFileUrl) ? (
                                                                            <RiCheckLine className="size-4" aria-hidden />
                                                                        ) : (
                                                                            <RiHome4Line className="size-4" aria-hidden />
                                                                        )}
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-body-2-semibold text-text-primary">Aadhaar Back</span>
                                                                            {(aadharBackFile || aadharBackFileUrl) && !isScanningAadhaarBack && (
                                                                                <Chip variant="caption" color="lime">Uploaded</Chip>
                                                                            )}
                                                                        </div>
                                                                        {(isScanningAadhaarBack || aadharBackFile) && (
                                                                            <p className="text-caption-1-regular text-text-tertiary truncate">
                                                                                {isScanningAadhaarBack
                                                                                    ? (scanProgressAadhaarBack.status || 'Scanning...')
                                                                                    : aadharBackFile?.name}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <div className="shrink-0">
                                                                    <input
                                                                        type="file"
                                                                        ref={aadhaarBackInputRef}
                                                                        accept="image/*,application/pdf"
                                                                        onChange={handleAadhaarBackFileChange}
                                                                        className="hidden"
                                                                    />
                                                                    <Button
                                                                        type="button"
                                                                        variant="secondary"
                                                                        size="small"
                                                                        leadingIcon={isScanningAadhaarBack ? undefined : RiUpload2Line}
                                                                        disabled={isScanningAadhaarBack}
                                                                        onClick={() => aadhaarBackInputRef.current?.click()}
                                                                    >
                                                                        {isScanningAadhaarBack ? 'Scanning' : (aadharBackFileUrl || aadharBackFile) ? 'Replace' : 'Upload'}
                                                                    </Button>
                                                                </div>
                                                            </div>

                                                            {/* Scanned Aadhaar Summary */}
                                                            {scannedAadhaar && (
                                                                <div className="rounded-xl border border-separator-border bg-background-inner-default p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                                                    <div className="min-w-0">
                                                                        <span className="text-caption-2-medium text-text-tertiary block">Name</span>
                                                                        <span className="text-caption-1-semibold text-text-primary font-mono truncate block">
                                                                            {scannedAadhaar.fullName || '—'}
                                                                        </span>
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <span className="text-caption-2-medium text-text-tertiary block">DOB</span>
                                                                        <span className="text-caption-1-semibold text-text-primary font-mono truncate block">
                                                                            {formatDisplayDate(scannedAadhaar.dob)}
                                                                        </span>
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <span className="text-caption-2-medium text-text-tertiary block">Aadhaar No.</span>
                                                                        <span className="text-caption-1-semibold text-text-primary font-mono truncate block">
                                                                            {scannedAadhaar.idNumber || '—'}
                                                                        </span>
                                                                    </div>
                                                                    {scannedAadhaar.fatherName && (
                                                                        <div className="sm:col-span-3 border-t border-separator-border pt-2 flex items-center justify-between gap-2">
                                                                            <span className="text-caption-2-medium text-text-tertiary">S/O · Father</span>
                                                                            <span className="text-caption-1-semibold text-text-primary font-mono">
                                                                                {scannedAadhaar.fatherName}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                    {scannedAadhaar.address && (
                                                                        <div className="sm:col-span-3 border-t border-separator-border pt-2">
                                                                            <div className="flex items-center justify-between gap-2">
                                                                                <span className="text-caption-2-medium text-text-tertiary">Address</span>
                                                                                {scannedAadhaar.pincode && (
                                                                                    <span className="text-caption-1-semibold text-accent-600 font-mono">
                                                                                        {scannedAadhaar.pincode}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                            <p className="text-caption-1-regular text-text-secondary mt-0.5">
                                                                                {scannedAadhaar.address}
                                                                            </p>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}

                                                            {/* 3. PAN Card */}
                                                            <div
                                                                className={cx(
                                                                    "rounded-xl border px-3.5 py-2.5 bg-background-inner-default shadow-card transition-[border-color] duration-150 space-y-2.5",
                                                                    (panFile || panFileUrl || scannedPan)
                                                                        ? "border-accent-500/50"
                                                                        : "border-separator-border"
                                                                )}
                                                            >
                                                                <div className="flex items-center justify-between gap-3">
                                                                    <div className="flex min-w-0 items-center gap-3">
                                                                        <div className={cx(
                                                                            "flex size-9 shrink-0 items-center justify-center rounded-lg",
                                                                            (panFile || panFileUrl)
                                                                                ? "bg-status-lime-background text-status-lime-text"
                                                                                : "bg-status-yellow-background text-status-yellow-text"
                                                                        )}>
                                                                            {isScanningPan ? (
                                                                                <SpinnerGlyph size="sm" />
                                                                            ) : (panFile || panFileUrl) ? (
                                                                                <RiCheckLine className="size-4" aria-hidden />
                                                                            ) : (
                                                                                <RiBankCardLine className="size-4" aria-hidden />
                                                                            )}
                                                                        </div>
                                                                        <div className="min-w-0">
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="text-body-2-semibold text-text-primary">PAN Card</span>
                                                                                <span className="text-text-error-primary text-body-2-medium">*</span>
                                                                                {(panFile || panFileUrl) && !isScanningPan && (
                                                                                    <Chip variant="caption" color="lime">Uploaded</Chip>
                                                                                )}
                                                                            </div>
                                                                            {(isScanningPan || panFile) && (
                                                                                <p className="text-caption-1-regular text-text-tertiary truncate">
                                                                                    {isScanningPan
                                                                                        ? (scanProgressPan.status || 'Scanning...')
                                                                                        : panFile?.name}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    <div className="shrink-0">
                                                                        <input
                                                                            type="file"
                                                                            ref={panInputRef}
                                                                            accept="image/*,application/pdf"
                                                                            onChange={handlePanFileChange}
                                                                            className="hidden"
                                                                        />
                                                                        <Button
                                                                            type="button"
                                                                            variant="secondary"
                                                                            size="small"
                                                                            leadingIcon={isScanningPan ? undefined : RiUpload2Line}
                                                                            disabled={isScanningPan}
                                                                            onClick={() => panInputRef.current?.click()}
                                                                        >
                                                                            {isScanningPan ? 'Scanning' : (panFileUrl || panFile) ? 'Replace' : 'Upload'}
                                                                        </Button>
                                                                    </div>
                                                                </div>

                                                                {scannedPan && (
                                                                    <div className="border-t border-separator-border pt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                                                        <div className="min-w-0">
                                                                            <span className="text-caption-2-medium text-text-tertiary block">Name</span>
                                                                            <span className="text-caption-1-semibold text-text-primary font-mono truncate block">
                                                                                {scannedPan.fullName || '—'}
                                                                            </span>
                                                                        </div>
                                                                        <div className="min-w-0">
                                                                            <span className="text-caption-2-medium text-text-tertiary block">DOB</span>
                                                                            <span className="text-caption-1-semibold text-text-primary font-mono truncate block">
                                                                                {formatDisplayDate(scannedPan.dob)}
                                                                            </span>
                                                                        </div>
                                                                        <div className="min-w-0">
                                                                            <span className="text-caption-2-medium text-text-tertiary block">PAN No.</span>
                                                                            <span className="text-caption-1-semibold text-text-primary font-mono truncate block">
                                                                                {scannedPan.idNumber || '—'}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* SECTION 2: Personal & Family Details */}
                                            {activeSectionIndex === 1 && (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <Field label="Father's Name">
                                                        <FormInput
                                                            type="text"
                                                            value={fatherName}
                                                            onChange={(e) => setFatherName(formatCustomerName(e.target.value))}
                                                            placeholder="Full name"
                                                        />
                                                    </Field>

                                                    <Field label="Mother's Name">
                                                        <FormInput
                                                            type="text"
                                                            value={motherName}
                                                            onChange={(e) => setMotherName(formatCustomerName(e.target.value))}
                                                            placeholder="Full name"
                                                        />
                                                    </Field>

                                                    <Field label="Date of Birth">
                                                        <DatePicker
                                                            value={birthday}
                                                            onChange={(_, dateStr) => setBirthday(dateStr)}
                                                            captionLayout="dropdown"
                                                        />
                                                    </Field>

                                                    <Field label="Marital Status">
                                                        <BoardSelect
                                                            ariaLabel="Marital Status"
                                                            value={maritalStatus}
                                                            onChange={setMaritalStatus}
                                                            options={maritalStatusOptions}
                                                            placeholder="Select status"
                                                        />
                                                    </Field>

                                                    {maritalStatus === 'Married' && (
                                                        <>
                                                            <Field label="Spouse Name">
                                                                <FormInput
                                                                    type="text"
                                                                    value={spouseName}
                                                                    onChange={(e) => setSpouseName(formatCustomerName(e.target.value))}
                                                                    placeholder="Full name"
                                                                />
                                                            </Field>
                                                            <Field label="Anniversary Date">
                                                                <DatePicker
                                                                    value={anniversary}
                                                                    onChange={(_, dateStr) => setAnniversary(dateStr)}
                                                                    captionLayout="dropdown"
                                                                />
                                                            </Field>
                                                        </>
                                                    )}

                                                    <Field label="Education Qualification" className="md:col-span-2">
                                                        <BoardSelect
                                                            ariaLabel="Education Qualification"
                                                            value={educationQualification}
                                                            onChange={setEducationQualification}
                                                            options={educationOptions}
                                                            placeholder="Select qualification"
                                                        />
                                                    </Field>
                                                </div>
                                            )}

                                            {/* SECTION 3: Business Details (for Business Loan / MSME) or Work & Office Details */}
                                            {activeSectionIndex === 2 && (
                                                isBusinessLoan ? (
                                                    <BusinessDetailsSection
                                                        applicantPan={panNumber}
                                                        companyName={companyName}
                                                        onCompanyNameChange={setCompanyName}
                                                        incomeType={incomeType}
                                                        onIncomeTypeChange={setIncomeType}
                                                        incomeTypeOptions={incomeTypeOptions}
                                                        designation={designation}
                                                        onDesignationChange={setDesignation}
                                                        yearlyIncomeRange={yearlyIncomeRange}
                                                        onYearlyIncomeRangeChange={setYearlyIncomeRange}
                                                        yearlyIncomeOptions={yearlyIncomeOptions}
                                                        officialEmail={officialEmail}
                                                        onOfficialEmailChange={setOfficialEmail}
                                                        officePhone={officePhone}
                                                        onOfficePhoneChange={setOfficePhone}
                                                        officeAddress={officeAddress}
                                                        onOfficeAddressChange={setOfficeAddress}
                                                        officeLandmark={officeLandmark}
                                                        onOfficeLandmarkChange={setOfficeLandmark}
                                                        businessDetails={businessDetails}
                                                        onChangeBusinessDetails={updateBusinessDetails}
                                                    />
                                                ) : (
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <Field label="Income Type">
                                                            <BoardSelect
                                                                ariaLabel="Income Type"
                                                                value={incomeType}
                                                                onChange={setIncomeType}
                                                                options={incomeTypeOptions}
                                                                placeholder="Select income type"
                                                            />
                                                        </Field>

                                                        <Field label="Company / Firm">
                                                            <FormInput
                                                                type="text"
                                                                value={companyName}
                                                                onChange={(e) => setCompanyName(e.target.value)}
                                                                placeholder="Employer or business name"
                                                            />
                                                        </Field>

                                                        <Field label="Designation">
                                                            <FormInput
                                                                type="text"
                                                                value={designation}
                                                                onChange={(e) => setDesignation(e.target.value)}
                                                                placeholder="Role / title"
                                                            />
                                                        </Field>

                                                        <Field label="Yearly Income Range">
                                                            <BoardSelect
                                                                ariaLabel="Yearly Income Range"
                                                                value={yearlyIncomeRange}
                                                                onChange={setYearlyIncomeRange}
                                                                options={yearlyIncomeOptions}
                                                                placeholder="Select range"
                                                            />
                                                        </Field>

                                                        <Field label="Work Email">
                                                            <FormInput
                                                                type="email"
                                                                value={officialEmail}
                                                                onChange={(e) => setOfficialEmail(e.target.value)}
                                                                placeholder="name@company.com"
                                                                dir="ltr"
                                                            />
                                                        </Field>

                                                        <Field label="Office Phone">
                                                            <FormInput
                                                                type="tel"
                                                                value={officePhone}
                                                                onChange={(e) => setOfficePhone(e.target.value)}
                                                                placeholder="0361-XXXXXXX"
                                                                dir="ltr"
                                                            />
                                                        </Field>

                                                        <Field label="Office Address & PIN" className="md:col-span-2">
                                                            <FormInput
                                                                type="text"
                                                                value={officeAddress}
                                                                onChange={(e) => setOfficeAddress(e.target.value)}
                                                                placeholder="Full workplace address with PIN"
                                                            />
                                                        </Field>

                                                        <Field label="Office Landmark" className="md:col-span-2">
                                                            <FormInput
                                                                type="text"
                                                                value={officeLandmark}
                                                                onChange={(e) => setOfficeLandmark(e.target.value)}
                                                                placeholder="Nearby landmark"
                                                            />
                                                        </Field>
                                                    </div>
                                                )
                                            )}

                                            {/* SECTION 4: Addresses */}
                                            {activeSectionIndex === 3 && (
                                                <div className="space-y-6">
                                                    {/* Income Stream Switch */}
                                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-separator-border bg-background-secondary-default p-4">
                                                        <span className="text-body-medium text-text-primary">Income Stream</span>
                                                        <SegmentedControl
                                                            aria-label="Income stream"
                                                            selectedKeys={new Set([incomeCategory])}
                                                            onSelectionChange={(keys) => {
                                                                const val = Array.from(keys)[0] as 'salaried' | 'business' | undefined;
                                                                if (val) handleIncomeCategoryChange(val);
                                                            }}
                                                        >
                                                            <SegmentedControlItem id="salaried">Salaried</SegmentedControlItem>
                                                            <SegmentedControlItem id="business">Business</SegmentedControlItem>
                                                        </SegmentedControl>
                                                    </div>

                                                    {/* Current Residence */}
                                                    <div className="space-y-4">
                                                        <SectionHeading
                                                            title="Current Address"
                                                            icon={RiHome4Line}
                                                            accent="teal"
                                                            trailing={
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="small"
                                                                    leadingIcon={RiFingerprintLine}
                                                                    onClick={handlePullCurrentAddressFromAadhaar}
                                                                >
                                                                    Pull from Aadhaar
                                                                </Button>
                                                            }
                                                        />

                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <Field label="Ownership">
                                                                <BoardSelect
                                                                    ariaLabel="Residence Ownership"
                                                                    value={residenceType}
                                                                    onChange={setResidenceType}
                                                                    options={residenceOwnershipOptions}
                                                                    placeholder="Select ownership"
                                                                />
                                                            </Field>

                                                            <Field label="Landmark">
                                                                <FormInput
                                                                    type="text"
                                                                    value={currentAddressLandmark}
                                                                    onChange={(e) => setCurrentAddressLandmark(e.target.value)}
                                                                    placeholder="Nearby landmark"
                                                                />
                                                            </Field>

                                                            <Field label="Street / House No." required className="md:col-span-2">
                                                                <FormInput
                                                                    type="text"
                                                                    value={address}
                                                                    onChange={(e) => setAddress(e.target.value)}
                                                                    placeholder="House no., road, locality"
                                                                    required
                                                                />
                                                            </Field>

                                                            <Field label="Pincode" required>
                                                                <FormInput
                                                                    type="text"
                                                                    value={pincode}
                                                                    onChange={(e) => handlePincodeChange(e.target.value)}
                                                                    placeholder="781001"
                                                                    maxLength={6}
                                                                    required
                                                                    dir="ltr"
                                                                    mono
                                                                />
                                                            </Field>

                                                            <Field label="City / Town" required>
                                                                <FormInput
                                                                    type="text"
                                                                    value={city}
                                                                    onChange={(e) => setCity(e.target.value)}
                                                                    placeholder="City / town"
                                                                    required
                                                                />
                                                            </Field>

                                                            <Field label="District" required>
                                                                <FormInput
                                                                    type="text"
                                                                    value={district}
                                                                    onChange={(e) => setDistrict(e.target.value)}
                                                                    placeholder="District"
                                                                    required
                                                                />
                                                            </Field>

                                                            <Field label="State" required>
                                                                <FormInput
                                                                    type="text"
                                                                    value={state}
                                                                    onChange={(e) => setState(e.target.value)}
                                                                    placeholder="State"
                                                                    required
                                                                />
                                                            </Field>

                                                            <Field label="Years at Residence">
                                                                <FormInput
                                                                    type="text"
                                                                    value={yearsInCurrentResidence}
                                                                    onChange={(e) => setYearsInCurrentResidence(e.target.value)}
                                                                    placeholder="e.g. 5 Years"
                                                                />
                                                            </Field>

                                                            <Field label="Years in City">
                                                                <FormInput
                                                                    type="text"
                                                                    value={yearsInCurrentCity}
                                                                    onChange={(e) => setYearsInCurrentCity(e.target.value)}
                                                                    placeholder="e.g. 10 Years"
                                                                />
                                                            </Field>
                                                        </div>

                                                        {/* Address Proof */}
                                                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
                                                            <Checkbox
                                                                size="sm"
                                                                isSelected={hasCurrentAddressProof}
                                                                onChange={(selected) => setHasCurrentAddressProof(selected)}
                                                            >
                                                                Current address proof available
                                                            </Checkbox>

                                                            {hasCurrentAddressProof && (
                                                                <div className="flex items-center gap-2">
                                                                    <input
                                                                        type="file"
                                                                        accept="image/*,.pdf"
                                                                        id="current-address-proof-file"
                                                                        className="hidden"
                                                                        onChange={handleAddressProofUpload}
                                                                    />
                                                                    {currentAddressProofUrl && (
                                                                        <a
                                                                            href={currentAddressProofUrl}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            className="text-caption-1-semibold text-accent-600 hover:underline"
                                                                        >
                                                                            View file
                                                                        </a>
                                                                    )}
                                                                    <Button
                                                                        type="button"
                                                                        variant="secondary"
                                                                        size="small"
                                                                        leadingIcon={isUploadingAddressProof ? undefined : RiUpload2Line}
                                                                        disabled={isUploadingAddressProof}
                                                                        onClick={() => document.getElementById('current-address-proof-file')?.click()}
                                                                    >
                                                                        {isUploadingAddressProof ? 'Uploading...' : currentAddressProofUrl ? 'Replace' : 'Upload Proof'}
                                                                    </Button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Permanent Address */}
                                                    <div className="space-y-4 border-t border-separator-border pt-5">
                                                        <SectionHeading
                                                            title="Permanent Address"
                                                            icon={RiHome4Line}
                                                            accent="amber"
                                                            trailing={
                                                                <>
                                                                    <Checkbox
                                                                        size="sm"
                                                                        isSelected={isSameAsCurrentAddress}
                                                                        onChange={(selected) => handleSameAddressToggle(selected)}
                                                                    >
                                                                        Same as current
                                                                    </Checkbox>
                                                                    <Button
                                                                        type="button"
                                                                        variant="secondary"
                                                                        size="small"
                                                                        leadingIcon={RiFingerprintLine}
                                                                        disabled={isSameAsCurrentAddress}
                                                                        onClick={handlePullPermanentAddressFromAadhaar}
                                                                    >
                                                                        Pull from Aadhaar
                                                                    </Button>
                                                                </>
                                                            }
                                                        />

                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <Field label="Street / House No." className="md:col-span-2">
                                                                <FormInput
                                                                    type="text"
                                                                    value={permanentStreet}
                                                                    disabled={isSameAsCurrentAddress}
                                                                    onChange={(e) => {
                                                                        setPermanentStreet(e.target.value);
                                                                        setPermanentAddress(e.target.value);
                                                                    }}
                                                                    placeholder="Street, village, locality"
                                                                />
                                                            </Field>

                                                            <Field label="Pincode">
                                                                <FormInput
                                                                    type="text"
                                                                    value={permanentPincode}
                                                                    disabled={isSameAsCurrentAddress}
                                                                    onChange={(e) => handlePermanentPincodeChange(e.target.value)}
                                                                    placeholder="781001"
                                                                    maxLength={6}
                                                                    dir="ltr"
                                                                    mono
                                                                />
                                                            </Field>

                                                            <Field label="City / Town">
                                                                <FormInput
                                                                    type="text"
                                                                    value={permanentCity}
                                                                    disabled={isSameAsCurrentAddress}
                                                                    onChange={(e) => setPermanentCity(e.target.value)}
                                                                    placeholder="City / town"
                                                                />
                                                            </Field>

                                                            <Field label="District">
                                                                <FormInput
                                                                    type="text"
                                                                    value={permanentDistrict}
                                                                    disabled={isSameAsCurrentAddress}
                                                                    onChange={(e) => setPermanentDistrict(e.target.value)}
                                                                    placeholder="District"
                                                                />
                                                            </Field>

                                                            <Field label="State">
                                                                <FormInput
                                                                    type="text"
                                                                    value={permanentState}
                                                                    disabled={isSameAsCurrentAddress}
                                                                    onChange={(e) => setPermanentState(e.target.value)}
                                                                    placeholder="State"
                                                                />
                                                            </Field>

                                                            <Field label="Landmark">
                                                                <FormInput
                                                                    type="text"
                                                                    value={permanentAddressLandmark}
                                                                    disabled={isSameAsCurrentAddress}
                                                                    onChange={(e) => setPermanentAddressLandmark(e.target.value)}
                                                                    placeholder="Nearby landmark"
                                                                />
                                                            </Field>

                                                            <Field label="Alternate Phone">
                                                                <FormInput
                                                                    type="tel"
                                                                    value={permanentPhone}
                                                                    onChange={(e) => setPermanentPhone(e.target.value)}
                                                                    placeholder="Alternate mobile"
                                                                    dir="ltr"
                                                                />
                                                            </Field>
                                                        </div>
                                                    </div>

                                                    {/* Compact Form Export Strip */}
                                                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-separator-border bg-background-secondary-default px-4 py-3">
                                                        <span className="text-body-2-medium text-text-secondary">Application Copy</span>
                                                        <div className="flex items-center gap-2">
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="small"
                                                                leadingIcon={isExportingDocx ? undefined : RiFileTextLine}
                                                                disabled={isExportingDocx}
                                                                onClick={handleDownloadDocx}
                                                            >
                                                                {isExportingDocx ? 'Exporting...' : 'Word (.docx)'}
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="small"
                                                                leadingIcon={isExportingPdf ? undefined : RiPrinterLine}
                                                                disabled={isExportingPdf}
                                                                onClick={handleDownloadPdf}
                                                            >
                                                                {isExportingPdf ? 'Exporting...' : 'PDF'}
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* SECTION 5: Banking & References */}
                                            {activeSectionIndex === 4 && (
                                                <div className="space-y-6">
                                                    {/* Primary Bank Account (Business Current/CC or Salary Account) */}
                                                    <div className="space-y-4">
                                                        <SectionHeading
                                                            title={isBusinessLoan ? 'Primary Business Bank Account' : 'Salary Account'}
                                                            icon={RiBankLine}
                                                            accent="teal"
                                                            trailing={
                                                                isBusinessLoan ? (
                                                                    <SegmentedControl
                                                                        aria-label="Business account type"
                                                                        selectedKeys={new Set([businessDetails.businessAccountType])}
                                                                        onSelectionChange={(keys) => {
                                                                            const val = Array.from(keys)[0] as BusinessAccountType | undefined;
                                                                            if (val) updateBusinessDetails({ businessAccountType: val });
                                                                        }}
                                                                    >
                                                                        <SegmentedControlItem id="current">Current A/c</SegmentedControlItem>
                                                                        <SegmentedControlItem id="cc_od">CC / OD</SegmentedControlItem>
                                                                    </SegmentedControl>
                                                                ) : null
                                                            }
                                                        />
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <Field label="Bank Name">
                                                                <BankSelect
                                                                    ariaLabel={isBusinessLoan ? 'Primary Business Bank Name' : 'Salary Bank Name'}
                                                                    value={salaryBankName}
                                                                    onChange={setSalaryBankName}
                                                                    banks={BANK_OPTIONS}
                                                                    placeholder="Select bank / NBFC"
                                                                    emptyLabel="None"
                                                                />
                                                                {salaryBankName === 'Other Bank / NBFC' && (
                                                                    <FormInput
                                                                        type="text"
                                                                        value={customBankName}
                                                                        onChange={(e) => setCustomBankName(e.target.value)}
                                                                        placeholder="Bank or NBFC name"
                                                                        className="mt-2"
                                                                    />
                                                                )}
                                                            </Field>

                                                            <Field label="Account Number">
                                                                <FormInput
                                                                    type="text"
                                                                    value={salaryAccountNumber}
                                                                    onChange={(e) => setSalaryAccountNumber(e.target.value)}
                                                                    placeholder={isBusinessLoan ? 'Current / CC account no.' : 'Account no.'}
                                                                    dir="ltr"
                                                                    mono
                                                                />
                                                            </Field>

                                                            {isBusinessLoan && businessDetails.businessAccountType === 'cc_od' && (
                                                                <>
                                                                    <Field label="Sanctioned CC / OD Limit (₹)">
                                                                        <NumericFormat
                                                                            customInput={FormInput}
                                                                            prefix="₹"
                                                                            mono
                                                                            value={businessDetails.ccSanctionedLimit}
                                                                            onValueChange={(values) =>
                                                                                updateBusinessDetails({ ccSanctionedLimit: values.value || '' })
                                                                            }
                                                                            thousandSeparator=","
                                                                            thousandsGroupStyle="lakh"
                                                                            placeholder="e.g. 50,00,000"
                                                                        />
                                                                    </Field>

                                                                    <Field label="Drawing Power (DP) (₹)">
                                                                        <NumericFormat
                                                                            customInput={FormInput}
                                                                            prefix="₹"
                                                                            mono
                                                                            value={businessDetails.ccDrawingPower}
                                                                            onValueChange={(values) =>
                                                                                updateBusinessDetails({ ccDrawingPower: values.value || '' })
                                                                            }
                                                                            thousandSeparator=","
                                                                            thousandsGroupStyle="lakh"
                                                                            placeholder="e.g. 45,00,000"
                                                                        />
                                                                    </Field>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* 1-Year Business Bank Statement & GST Upload Tray (Business Loan / MSME) */}
                                                    {isBusinessLoan && (
                                                        <BusinessStatementUploadTray
                                                            primaryAccountType={businessDetails.businessAccountType}
                                                            primaryBankName={
                                                                salaryBankName === 'Other Bank / NBFC'
                                                                    ? customBankName
                                                                    : salaryBankName
                                                            }
                                                            notGstRegistered={businessDetails.notGstRegistered}
                                                            statements={businessStatements}
                                                            onUploadStatement={handleBusinessStatementUpload}
                                                            onUpdateStatement={(id, patch) =>
                                                                setBusinessStatements((prev) =>
                                                                    prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
                                                                )
                                                            }
                                                            onRemoveStatement={(id) =>
                                                                setBusinessStatements((prev) => prev.filter((s) => s.id !== id))
                                                            }
                                                            gstReturns={businessGstReturns}
                                                            onUploadGstReturn={handleBusinessGstUpload}
                                                            onRemoveGstReturn={(id) =>
                                                                setBusinessGstReturns((prev) => prev.filter((g) => g.id !== id))
                                                            }
                                                        />
                                                    )}

                                                    {/* Salary Slips (Salaried Loan Profiles only) */}
                                                    {!isBusinessLoan && (
                                                    <div className="space-y-4 border-t border-separator-border pt-5">
                                                        <SectionHeading
                                                            title="Salary Slips"
                                                            icon={RiFileList3Line}
                                                            accent="amber"
                                                            trailing={
                                                                <SegmentedControl
                                                                    aria-label="Salary slip mode"
                                                                    selectedKeys={new Set([salarySlipMode])}
                                                                    onSelectionChange={(keys) => {
                                                                        const val = Array.from(keys)[0] as 'individual' | 'combined' | undefined;
                                                                        if (val) setSalarySlipMode(val);
                                                                    }}
                                                                >
                                                                    <SegmentedControlItem id="individual">3 Slips</SegmentedControlItem>
                                                                    <SegmentedControlItem id="combined">Combined</SegmentedControlItem>
                                                                </SegmentedControl>
                                                            }
                                                        />

                                                        {salarySlipMode === 'individual' ? (
                                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                                {salarySlips.map((slip, idx) => (
                                                                    <div
                                                                        key={slip.id}
                                                                        className="rounded-2xl border border-separator-border bg-background-secondary-default p-3.5 space-y-2.5"
                                                                    >
                                                                        <div className="flex items-center justify-between gap-2">
                                                                            <span className="text-caption-1-semibold text-text-secondary">
                                                                                Slip {idx + 1}
                                                                            </span>
                                                                            {slip.detectedSalary && (
                                                                                <Chip variant="caption" color="lime" className="font-mono">
                                                                                    ₹{slip.detectedSalary.toLocaleString('en-IN')}
                                                                                </Chip>
                                                                            )}
                                                                        </div>

                                                                        <FormInput
                                                                            type="text"
                                                                            value={slip.monthYear}
                                                                            onChange={(e) => {
                                                                                const val = e.target.value;
                                                                                setSalarySlips(prev => prev.map((s, i) => i === idx ? { ...s, monthYear: val } : s));
                                                                            }}
                                                                            placeholder={`Month ${idx + 1}`}
                                                                            className="h-9 text-body-2-regular"
                                                                        />

                                                                        <input
                                                                            type="file"
                                                                            accept="image/*,.pdf"
                                                                            id={`salary-slip-${idx}`}
                                                                            className="hidden"
                                                                            onChange={(e) => handleSalarySlipUpload(idx, e)}
                                                                        />

                                                                        <div className="flex flex-col gap-1.5">
                                                                            <Button
                                                                                type="button"
                                                                                variant="secondary"
                                                                                size="small"
                                                                                leadingIcon={RiUpload2Line}
                                                                                onClick={() => document.getElementById(`salary-slip-${idx}`)?.click()}
                                                                                className="w-full"
                                                                            >
                                                                                <span className="truncate">
                                                                                    {slip.file ? slip.file.name : (slip.fileUrl ? 'Replace' : 'Upload')}
                                                                                </span>
                                                                            </Button>

                                                                            {(slip.file || slip.fileUrl) && (
                                                                                <Button
                                                                                    type="button"
                                                                                    variant="primary"
                                                                                    size="small"
                                                                                    disabled={slip.isScanning || !slip.file}
                                                                                    onClick={() => handleScanSalarySlip(idx)}
                                                                                    className="w-full"
                                                                                >
                                                                                    {slip.isScanning ? 'Scanning...' : 'Scan Salary'}
                                                                                </Button>
                                                                            )}

                                                                            {slip.detectedSalary && (
                                                                                <Button
                                                                                    type="button"
                                                                                    variant="ghost"
                                                                                    size="xs"
                                                                                    onClick={() => setMonthlySalary(String(slip.detectedSalary))}
                                                                                    className="w-full"
                                                                                >
                                                                                    Apply to Eligibility
                                                                                </Button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3">
                                                                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                                                                    <Field label="Statement Label" className="flex-1">
                                                                        <FormInput
                                                                            type="text"
                                                                            value={combinedSlip.monthYear}
                                                                            onChange={(e) => setCombinedSlip(prev => ({ ...prev, monthYear: e.target.value }))}
                                                                            placeholder="Last 3 months statement"
                                                                        />
                                                                    </Field>
                                                                    <div className="flex items-center gap-2 shrink-0">
                                                                        <input
                                                                            type="file"
                                                                            accept="image/*,.pdf"
                                                                            id="combined-salary-statement"
                                                                            className="hidden"
                                                                            onChange={handleCombinedSlipUpload}
                                                                        />
                                                                        <Button
                                                                            type="button"
                                                                            variant="secondary"
                                                                            size="medium"
                                                                            leadingIcon={RiUpload2Line}
                                                                            onClick={() => document.getElementById('combined-salary-statement')?.click()}
                                                                        >
                                                                            <span className="max-w-[160px] truncate">
                                                                                {combinedSlip.file ? combinedSlip.file.name : (combinedSlip.fileUrl ? 'Replace' : 'Upload')}
                                                                            </span>
                                                                        </Button>
                                                                        {combinedSlip.file && (
                                                                            <Button
                                                                                type="button"
                                                                                variant="primary"
                                                                                size="medium"
                                                                                disabled={combinedSlip.isScanning}
                                                                                onClick={handleScanCombinedSlip}
                                                                            >
                                                                                {combinedSlip.isScanning ? 'Scanning...' : 'Scan'}
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                {combinedSlip.detectedSalary && (
                                                                    <div className="flex items-center justify-between gap-3 rounded-xl border border-separator-border bg-background-primary-default px-3.5 py-2.5">
                                                                        <div className="flex items-center gap-2">
                                                                            <Chip variant="caption" color="lime">Detected</Chip>
                                                                            <span className="font-mono text-body-medium text-text-primary tabular-nums">
                                                                                ₹{combinedSlip.detectedSalary.toLocaleString('en-IN')}
                                                                            </span>
                                                                        </div>
                                                                        <Button
                                                                            type="button"
                                                                            variant="secondary"
                                                                            size="small"
                                                                            onClick={() => setMonthlySalary(String(combinedSlip.detectedSalary))}
                                                                        >
                                                                            Apply to Eligibility
                                                                        </Button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                    )}

                                                    {/* References */}
                                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 border-t border-separator-border pt-5">
                                                        <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3">
                                                            <h4 className="text-body-semibold text-text-primary">Reference 1</h4>
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                                <Field label="Name">
                                                                    <FormInput
                                                                        type="text"
                                                                        value={ref1Name}
                                                                        onChange={(e) => setRef1Name(formatCustomerName(e.target.value))}
                                                                        placeholder="Full name"
                                                                    />
                                                                </Field>
                                                                <Field label="Phone">
                                                                    <FormInput
                                                                        type="tel"
                                                                        value={ref1Phone}
                                                                        onChange={(e) => setRef1Phone(e.target.value)}
                                                                        placeholder="Mobile number"
                                                                        dir="ltr"
                                                                    />
                                                                </Field>
                                                                <Field label="Relation">
                                                                    <FormInput
                                                                        type="text"
                                                                        value={ref1Relation}
                                                                        onChange={(e) => setRef1Relation(e.target.value)}
                                                                        placeholder="Friend / Colleague"
                                                                    />
                                                                </Field>
                                                                <Field label="Address & PIN">
                                                                    <FormInput
                                                                        type="text"
                                                                        value={ref1Address}
                                                                        onChange={(e) => setRef1Address(e.target.value)}
                                                                        placeholder="Address"
                                                                    />
                                                                </Field>
                                                            </div>
                                                        </div>

                                                        <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3">
                                                            <h4 className="text-body-semibold text-text-primary">Reference 2</h4>
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                                <Field label="Name">
                                                                    <FormInput
                                                                        type="text"
                                                                        value={ref2Name}
                                                                        onChange={(e) => setRef2Name(formatCustomerName(e.target.value))}
                                                                        placeholder="Full name"
                                                                    />
                                                                </Field>
                                                                <Field label="Phone">
                                                                    <FormInput
                                                                        type="tel"
                                                                        value={ref2Phone}
                                                                        onChange={(e) => setRef2Phone(e.target.value)}
                                                                        placeholder="Mobile number"
                                                                        dir="ltr"
                                                                    />
                                                                </Field>
                                                                <Field label="Relation">
                                                                    <FormInput
                                                                        type="text"
                                                                        value={ref2Relation}
                                                                        onChange={(e) => setRef2Relation(e.target.value)}
                                                                        placeholder="Spouse / Relative"
                                                                    />
                                                                </Field>
                                                                <Field label="Address & PIN">
                                                                    <FormInput
                                                                        type="text"
                                                                        value={ref2Address}
                                                                        onChange={(e) => setRef2Address(e.target.value)}
                                                                        placeholder="Address"
                                                                    />
                                                                </Field>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Staff & Governance */}
                                                    <div className="space-y-4 border-t border-separator-border pt-5">
                                                        <SectionHeading title="Assignment" icon={RiUserFollowLine} accent="cyan" />
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <Field label="Data Enterer" required>
                                                                <BoardSelect
                                                                    ariaLabel="Data Enterer"
                                                                    value={entryPersonName}
                                                                    onChange={setEntryPersonName}
                                                                    options={employeeOptions}
                                                                    placeholder="Select your name"
                                                                />
                                                            </Field>

                                                            <Field
                                                                label="Consultant"
                                                                trailing={
                                                                    <span className="text-caption-2-medium text-text-tertiary tabular-nums">
                                                                        {branchConsultants.length} in {entryLocation}
                                                                    </span>
                                                                }
                                                            >
                                                                <BoardSelect
                                                                    ariaLabel="Consultant"
                                                                    value={consultantName}
                                                                    onChange={setConsultantName}
                                                                    options={consultantSelectOptions}
                                                                    placeholder="Direct / Walk-in"
                                                                    emptyLabel="Direct / Walk-in"
                                                                />
                                                            </Field>

                                                            <Field label="Reporting Manager">
                                                                <BoardSelect
                                                                    ariaLabel="Reporting Manager"
                                                                    value={managerName}
                                                                    onChange={setManagerName}
                                                                    options={managerSelectOptions}
                                                                    placeholder="Select manager"
                                                                    emptyLabel="None"
                                                                />
                                                            </Field>

                                                            <Field label="Channel Partner">
                                                                <BankSelect
                                                                    ariaLabel="Channel Partner"
                                                                    value={channelPartner}
                                                                    onChange={setChannelPartner}
                                                                    banks={availableChannelPartners}
                                                                    placeholder="Select bank / NBFC"
                                                                    emptyLabel="None"
                                                                />
                                                            </Field>

                                                            <Field label="Tracking / File Number" className="md:col-span-2">
                                                                <FormInput
                                                                    type="text"
                                                                    value={trackingNumber}
                                                                    onChange={(e) => setTrackingNumber(e.target.value)}
                                                                    placeholder="LAN / Lead ID"
                                                                    dir="ltr"
                                                                    mono
                                                                />
                                                            </Field>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* SECTION 6: Loan Eligibility Calculator */}
                                            {activeSectionIndex === 5 && (
                                                <div className="space-y-5">
                                                    {isBusinessLoan ? (
                                                        <>
                                                            <BusinessStatementUploadTray
                                                                compact
                                                                primaryAccountType={businessDetails.businessAccountType}
                                                                primaryBankName={
                                                                    salaryBankName === 'Other Bank / NBFC'
                                                                        ? customBankName
                                                                        : salaryBankName
                                                                }
                                                                notGstRegistered={businessDetails.notGstRegistered}
                                                                statements={businessStatements}
                                                                onUploadStatement={handleBusinessStatementUpload}
                                                                onUpdateStatement={(id, patch) =>
                                                                    setBusinessStatements((prev) =>
                                                                        prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
                                                                    )
                                                                }
                                                                onRemoveStatement={(id) =>
                                                                    setBusinessStatements((prev) => prev.filter((s) => s.id !== id))
                                                                }
                                                                gstReturns={businessGstReturns}
                                                                onUploadGstReturn={handleBusinessGstUpload}
                                                                onRemoveGstReturn={(id) =>
                                                                    setBusinessGstReturns((prev) => prev.filter((g) => g.id !== id))
                                                                }
                                                                onAnalyzeClick={handleAnalyzeBusinessStatement}
                                                                isAnalyzing={isAnalyzingStatement}
                                                            />

                                                            {analysisBanner && (
                                                                <div className="flex items-start gap-2.5 rounded-xl border border-separator-border bg-status-lime-background px-3.5 py-2.5 text-status-lime-text">
                                                                    <RiCheckboxCircleLine className="mt-0.5 size-4 shrink-0" aria-hidden />
                                                                    <span className="text-body-2-medium">{analysisBanner}</span>
                                                                </div>
                                                            )}

                                                            <BusinessLoanEligibilitySection
                                                                state={businessEligibility}
                                                                onChange={updateBusinessEligibility}
                                                                businessSector={businessDetails.businessSector}
                                                            />
                                                        </>
                                                    ) : (
                                                        <>
                                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                                                        {/* LEFT: Inputs & Terms (7 cols) */}
                                                        <div className="lg:col-span-7 space-y-4">
                                                            {/* Monthly Salary */}
                                                            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3">
                                                                <Field label="Net Monthly Salary" required>
                                                                    <NumericFormat
                                                                        customInput={FormInput}
                                                                        prefix="₹"
                                                                        mono
                                                                        value={monthlySalary}
                                                                        onValueChange={(values) => setMonthlySalary(values.value || '')}
                                                                        thousandSeparator=","
                                                                        thousandsGroupStyle="lakh"
                                                                        placeholder="1,00,000"
                                                                        required
                                                                        className="h-11 text-headline-semibold"
                                                                    />
                                                                </Field>

                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    {[35000, 50000, 75000, 100000, 150000].map(amt => {
                                                                        const active = Number(monthlySalary) === amt;
                                                                        return (
                                                                            <button
                                                                                key={amt}
                                                                                type="button"
                                                                                onClick={() => setMonthlySalary(String(amt))}
                                                                                className={cx(
                                                                                    "rounded-lg border px-2.5 py-1 text-caption-1-semibold font-mono tabular-nums transition-colors cursor-pointer",
                                                                                    "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                                                                                    active
                                                                                        ? "border-accent-600 bg-accent-600 text-text-white"
                                                                                        : "border-border-button-default bg-background-primary-default text-text-secondary hover:border-border-button-hover hover:text-text-primary"
                                                                                )}
                                                                            >
                                                                                {amt >= 100000 ? `${amt / 100000}L` : `${amt / 1000}k`}
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>

                                                            {/* Profile Drivers */}
                                                            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3.5">
                                                                <h3 className="text-body-semibold text-text-primary">Profile</h3>
                                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                                                    <Field label="Employer Tier">
                                                                        <SegmentedControl
                                                                            aria-label="Employer category"
                                                                            className="w-full"
                                                                            selectedKeys={new Set([employerCategory])}
                                                                            onSelectionChange={(keys) => {
                                                                                const val = Array.from(keys)[0] as 'A/B/G' | 'C1000/C' | undefined;
                                                                                if (val) setEmployerCategory(val);
                                                                            }}
                                                                        >
                                                                            <SegmentedControlItem id="A/B/G" className="flex-1 justify-center">A / B / Govt</SegmentedControlItem>
                                                                            <SegmentedControlItem id="C1000/C" className="flex-1 justify-center">Tier C / 1000</SegmentedControlItem>
                                                                        </SegmentedControl>
                                                                    </Field>

                                                                    <Field label="Residence">
                                                                        <SegmentedControl
                                                                            aria-label="Residence ownership"
                                                                            className="w-full"
                                                                            selectedKeys={new Set([eligibilityResults.effectiveOwnsHome ? 'owned' : 'rented'])}
                                                                            onSelectionChange={(keys) => {
                                                                                const val = Array.from(keys)[0];
                                                                                if (val) setCustomOwnsHome(val === 'owned');
                                                                            }}
                                                                        >
                                                                            <SegmentedControlItem id="owned" className="flex-1 justify-center">Owned</SegmentedControlItem>
                                                                            <SegmentedControlItem id="rented" className="flex-1 justify-center">Rented</SegmentedControlItem>
                                                                        </SegmentedControl>
                                                                    </Field>

                                                                    <Field label="Bureau HL / LAP" className="sm:col-span-2">
                                                                        <SegmentedControl
                                                                            aria-label="Active home loan or LAP on bureau"
                                                                            className="w-full"
                                                                            selectedKeys={new Set([hasBureauHlLap ? 'yes' : 'no'])}
                                                                            onSelectionChange={(keys) => {
                                                                                const val = Array.from(keys)[0];
                                                                                if (val) setHasBureauHlLap(val === 'yes');
                                                                            }}
                                                                        >
                                                                            <SegmentedControlItem id="no" className="flex-1 justify-center">No HL / LAP</SegmentedControlItem>
                                                                            <SegmentedControlItem id="yes" className="flex-1 justify-center">Active HL / LAP</SegmentedControlItem>
                                                                        </SegmentedControl>
                                                                    </Field>
                                                                </div>
                                                            </div>

                                                            {/* Bank Terms */}
                                                            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-3.5">
                                                                <h3 className="text-body-semibold text-text-primary">Bank Terms</h3>
                                                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                                                                    <Field
                                                                        label="FOIR"
                                                                        trailing={
                                                                            manualFoirPercent === '' ? (
                                                                                <span className="text-caption-2-medium text-accent-600">Auto</span>
                                                                            ) : null
                                                                        }
                                                                    >
                                                                        <FormInput
                                                                            type="number"
                                                                            min="1"
                                                                            max="100"
                                                                            step="1"
                                                                            suffix="%"
                                                                            mono
                                                                            value={manualFoirPercent !== '' ? manualFoirPercent : Math.round(eligibilityResults.matrixFoir * 100)}
                                                                            onChange={(e) => setManualFoirPercent(e.target.value)}
                                                                            placeholder="65"
                                                                        />
                                                                    </Field>

                                                                    <Field label="Multiplier">
                                                                        <FormInput
                                                                            type="number"
                                                                            min="1"
                                                                            max="100"
                                                                            step="1"
                                                                            suffix="x"
                                                                            mono
                                                                            value={bankMultiplier}
                                                                            onChange={(e) => setBankMultiplier(parseInt(e.target.value, 10) || 0)}
                                                                            placeholder="24"
                                                                        />
                                                                    </Field>

                                                                    <Field label="Rate">
                                                                        <FormInput
                                                                            type="number"
                                                                            step="0.1"
                                                                            suffix="%"
                                                                            mono
                                                                            value={interestRateAnnual}
                                                                            onChange={(e) => setInterestRateAnnual(parseFloat(e.target.value) || 0)}
                                                                        />
                                                                    </Field>

                                                                    <Field label="Tenure">
                                                                        <FormInput
                                                                            type="number"
                                                                            suffix="mo"
                                                                            mono
                                                                            value={calcTenureMonths}
                                                                            onChange={(e) => setCalcTenureMonths(parseInt(e.target.value, 10) || 0)}
                                                                        />
                                                                    </Field>

                                                                    <Field label="Max Cap" className="col-span-2 sm:col-span-1">
                                                                        <NumericFormat
                                                                            customInput={FormInput}
                                                                            mono
                                                                            value={absoluteMaxCap}
                                                                            onValueChange={(v) => setAbsoluteMaxCap(Number(v.value) || 0)}
                                                                            thousandSeparator=","
                                                                            thousandsGroupStyle="lakh"
                                                                        />
                                                                    </Field>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* RIGHT: Live Sanction Summary (5 cols) */}
                                                        <div className="lg:col-span-5 space-y-4">
                                                            {/* Hero Sanction Card (Brand Petrol Teal) */}
                                                            <div className="rounded-2xl border border-accent-600/30 bg-accent-700 p-5 text-text-white space-y-4 shadow-xs">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <span className="text-caption-1-semibold uppercase tracking-wider opacity-80">
                                                                        Max Sanction
                                                                    </span>
                                                                    <span className="rounded-md bg-white/15 px-2 py-0.5 text-caption-2-semibold">
                                                                        MIN(FOIR, Mult.)
                                                                    </span>
                                                                </div>

                                                                <div className="space-y-1.5">
                                                                    <div className="font-mono text-display-4-bold tabular-nums tracking-tight">
                                                                        {formatInr(eligibilityResults.grossEligibleLoan)}
                                                                    </div>
                                                                    <div className="flex items-center justify-between text-body-2-regular opacity-90">
                                                                        <span>Est. EMI</span>
                                                                        <span className="font-mono text-body-semibold tabular-nums">
                                                                            {formatInr(eligibilityResults.estimatedEmi)} / mo
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                <div className="border-t border-white/15 pt-3 space-y-1">
                                                                    <div className="flex items-center justify-between text-body-2-medium">
                                                                        <span className="opacity-85">Net Cash-in-Hand</span>
                                                                        <span className="font-mono text-body-semibold tabular-nums">
                                                                            {formatInr(Math.max(0, eligibilityResults.netCashTopUp))}
                                                                        </span>
                                                                    </div>
                                                                    {eligibilityResults.totalBtPayoff > 0 && (
                                                                        <p className="font-mono text-caption-2-regular opacity-75 tabular-nums">
                                                                            {formatInr(eligibilityResults.grossEligibleLoan)} − {formatInr(eligibilityResults.totalBtPayoff)} BT
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {eligibilityResults.isBtDeficit && (
                                                                <div className="flex items-start gap-2.5 rounded-xl border border-border-error-default bg-notification-error-background px-3.5 py-3 text-notification-error-foreground">
                                                                    <RiAlertLine className="mt-0.5 size-4 shrink-0" aria-hidden />
                                                                    <div className="min-w-0">
                                                                        <p className="text-body-2-semibold">BT Payoff Exceeds Eligibility</p>
                                                                        <p className="text-caption-1-regular mt-0.5 tabular-nums">
                                                                            {formatInr(eligibilityResults.totalBtPayoff)} &gt; {formatInr(eligibilityResults.grossEligibleLoan)}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            )}

                                                            {/* Dual-Engine Comparison */}
                                                            <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 space-y-2.5">
                                                                <div className="flex items-center justify-between">
                                                                    <h3 className="text-body-semibold text-text-primary">Evaluation</h3>
                                                                    <span className="text-caption-2-medium text-text-tertiary">Lower governs</span>
                                                                </div>

                                                                <div
                                                                    className={cx(
                                                                        "rounded-xl border p-3 space-y-1.5",
                                                                        eligibilityResults.grossEligibleLoan === eligibilityResults.maxLoanFoir
                                                                            ? "border-accent-500/50 bg-background-primary-default"
                                                                            : "border-separator-border bg-background-primary-default/60"
                                                                    )}
                                                                >
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="text-body-2-medium text-text-secondary">FOIR Capacity</span>
                                                                        {eligibilityResults.grossEligibleLoan === eligibilityResults.maxLoanFoir && (
                                                                            <Chip variant="caption" color="cyan">Governing</Chip>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex items-baseline justify-between gap-2">
                                                                        <span className="font-mono text-headline-semibold text-text-primary tabular-nums">
                                                                            {formatInr(eligibilityResults.maxLoanFoir)}
                                                                        </span>
                                                                        <span className="font-mono text-caption-1-regular text-text-tertiary tabular-nums">
                                                                            {formatInr(eligibilityResults.maxAllowedEmi)}/mo
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center justify-between border-t border-separator-border pt-1.5 font-mono text-caption-2-regular text-text-tertiary tabular-nums">
                                                                        <span>{(eligibilityResults.foirPercent * 100).toFixed(0)}%{manualFoirPercent !== '' ? ' manual' : ` · ${eligibilityResults.profileKey}`}</span>
                                                                        <span>{interestRateAnnual}% · {calcTenureMonths}m</span>
                                                                    </div>
                                                                </div>

                                                                <div
                                                                    className={cx(
                                                                        "rounded-xl border p-3 space-y-1.5",
                                                                        eligibilityResults.grossEligibleLoan === eligibilityResults.maxLoanMultiplier && eligibilityResults.maxLoanMultiplier < eligibilityResults.maxLoanFoir
                                                                            ? "border-accent-500/50 bg-background-primary-default"
                                                                            : "border-separator-border bg-background-primary-default/60"
                                                                    )}
                                                                >
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="text-body-2-medium text-text-secondary">Bank Multiplier</span>
                                                                        {eligibilityResults.grossEligibleLoan === eligibilityResults.maxLoanMultiplier && eligibilityResults.maxLoanMultiplier < eligibilityResults.maxLoanFoir && (
                                                                            <Chip variant="caption" color="cyan">Governing</Chip>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex items-baseline justify-between gap-2">
                                                                        <span className="font-mono text-headline-semibold text-text-primary tabular-nums">
                                                                            {formatInr(eligibilityResults.maxLoanMultiplier)}
                                                                        </span>
                                                                        <span className="font-mono text-caption-1-regular text-text-tertiary tabular-nums">
                                                                            Cap {formatInr(absoluteMaxCap)}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center justify-between border-t border-separator-border pt-1.5 font-mono text-caption-2-regular text-text-tertiary tabular-nums">
                                                                        <span>{bankMultiplier}x × {formatInr(eligibilityResults.salary)}</span>
                                                                        <span>Max {formatInr(absoluteMaxCap)}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Existing Obligations & BT */}
                                                    <div className="rounded-2xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 space-y-4">
                                                        <SectionHeading
                                                            title="Existing Obligations & BT"
                                                            icon={RiWallet3Line}
                                                            accent="amber"
                                                            trailing={
                                                                <Button
                                                                    type="button"
                                                                    variant="primary"
                                                                    size="small"
                                                                    leadingIcon={RiAddLine}
                                                                    onClick={handleAddLoan}
                                                                >
                                                                    Add Obligation
                                                                </Button>
                                                            }
                                                        />

                                                        {existingLoans.length === 0 ? (
                                                            <div className="rounded-xl border border-dashed border-separator-border bg-background-primary-default/50 py-5 text-center">
                                                                <p className="text-body-2-regular text-text-tertiary">No existing obligations</p>
                                                            </div>
                                                        ) : (
                                                            <div className="space-y-3">
                                                                {existingLoans.map((loan) => (
                                                                    <div
                                                                        key={loan.id}
                                                                        className={cx(
                                                                            "rounded-xl border p-3.5 space-y-3",
                                                                            loan.is_balance_transfer
                                                                                ? "border-accent-500/40 bg-background-primary-default"
                                                                                : "border-separator-border bg-background-primary-default"
                                                                        )}
                                                                    >
                                                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                                                                            <Field label="Type" className="md:col-span-3">
                                                                                <BoardSelect
                                                                                    ariaLabel="Obligation Type"
                                                                                    value={loan.loan_type || 'Personal Loan (BT Possible)'}
                                                                                    onChange={(val) => handleUpdateLoan(loan.id, 'loan_type', val)}
                                                                                    options={obligationTypeOptions}
                                                                                    placeholder="Select type"
                                                                                />
                                                                            </Field>

                                                                            <Field label="Financer" className="md:col-span-3">
                                                                                <FormInput
                                                                                    type="text"
                                                                                    value={loan.name}
                                                                                    onChange={(e) => handleUpdateLoan(loan.id, 'name', e.target.value)}
                                                                                    placeholder="e.g. HDFC"
                                                                                />
                                                                            </Field>

                                                                            <Field label="EMI / mo" className="md:col-span-3">
                                                                                <NumericFormat
                                                                                    customInput={FormInput}
                                                                                    prefix="₹"
                                                                                    mono
                                                                                    value={loan.emi_amount}
                                                                                    onValueChange={(v) => handleUpdateLoan(loan.id, 'emi_amount', v.value || '')}
                                                                                    thousandSeparator=","
                                                                                    thousandsGroupStyle="lakh"
                                                                                    placeholder="0"
                                                                                />
                                                                            </Field>

                                                                            <Field label="Principal O/S" className="md:col-span-2">
                                                                                <NumericFormat
                                                                                    customInput={FormInput}
                                                                                    prefix="₹"
                                                                                    mono
                                                                                    value={loan.outstanding_principal}
                                                                                    onValueChange={(v) => handleUpdateLoan(loan.id, 'outstanding_principal', v.value || '')}
                                                                                    thousandSeparator=","
                                                                                    thousandsGroupStyle="lakh"
                                                                                    placeholder="0"
                                                                                />
                                                                            </Field>

                                                                            <div className="md:col-span-1 flex justify-end">
                                                                                <IconButton
                                                                                    size="small"
                                                                                    icon={RiDeleteBin6Line}
                                                                                    aria-label="Delete obligation"
                                                                                    title="Delete obligation"
                                                                                    onClick={() => handleRemoveLoan(loan.id)}
                                                                                />
                                                                            </div>
                                                                        </div>

                                                                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                                                                            <div className="flex items-center gap-2">
                                                                                <Checkbox
                                                                                    size="sm"
                                                                                    isSelected={loan.is_balance_transfer}
                                                                                    onChange={(selected) => handleUpdateLoan(loan.id, 'is_balance_transfer', selected)}
                                                                                >
                                                                                    Balance Transfer (BT)
                                                                                </Checkbox>
                                                                                {loan.loan_type?.includes('Personal Loan') && (
                                                                                    <Chip variant="caption" color="cyan">BT Eligible</Chip>
                                                                                )}
                                                                            </div>
                                                                            <span className="font-mono text-caption-2-medium text-text-tertiary">
                                                                                {loan.is_balance_transfer ? 'EMI waived from FOIR' : 'Counted in FOIR'}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}

                                                        {existingLoans.length > 0 && (
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                                                <div className="flex items-center justify-between rounded-xl border border-separator-border bg-background-primary-default px-3.5 py-2.5">
                                                                    <span className="text-caption-1-medium text-text-secondary">Continuing EMIs</span>
                                                                    <span className="font-mono text-body-semibold text-text-primary tabular-nums">
                                                                        {formatInr(eligibilityResults.continuingEmis)} / mo
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center justify-between rounded-xl border border-separator-border bg-background-primary-default px-3.5 py-2.5">
                                                                    <span className="text-caption-1-medium text-text-secondary">Total BT Payoff</span>
                                                                    <span className="font-mono text-body-semibold text-text-primary tabular-nums">
                                                                        {formatInr(eligibilityResults.totalBtPayoff)}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Formula Breakdown Strip */}
                                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                                        <div className="rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
                                                            <span className="text-caption-2-medium text-text-tertiary block">
                                                                Gross Capacity ({((eligibilityResults.foirPercent || 0) * 100).toFixed(0)}%)
                                                            </span>
                                                            <span className="mt-0.5 block font-mono text-body-semibold text-text-primary tabular-nums">
                                                                {formatInr(eligibilityResults.totalGrossFoirEmi)}
                                                            </span>
                                                        </div>
                                                        <div className="rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
                                                            <span className="text-caption-2-medium text-text-tertiary block">Less Continuing EMIs</span>
                                                            <span className="mt-0.5 block font-mono text-body-semibold text-text-error-primary tabular-nums">
                                                                −{formatInr(eligibilityResults.continuingEmis)}
                                                            </span>
                                                        </div>
                                                        <div className="rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
                                                            <span className="text-caption-2-medium text-text-tertiary block">Max Allowed EMI</span>
                                                            <span className="mt-0.5 block font-mono text-body-semibold text-accent-600 tabular-nums">
                                                                {formatInr(eligibilityResults.maxAllowedEmi)}
                                                            </span>
                                                        </div>
                                                        <div className="rounded-xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
                                                            <span className="text-caption-2-medium text-text-tertiary block">BT Deducted</span>
                                                            <span className="mt-0.5 block font-mono text-body-semibold text-text-primary tabular-nums">
                                                                {formatInr(eligibilityResults.totalBtPayoff)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                        </>
                                                    )}

                                                    {/* Compact Application Export Strip */}
                                                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-separator-border bg-background-secondary-default px-4 py-3">
                                                        <span className="text-body-2-medium text-text-secondary">Application Copy</span>
                                                        <div className="flex items-center gap-2">
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="small"
                                                                leadingIcon={isExportingDocx ? undefined : RiFileTextLine}
                                                                disabled={isExportingDocx}
                                                                onClick={handleDownloadDocx}
                                                            >
                                                                {isExportingDocx ? 'Exporting...' : 'Word (.docx)'}
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="small"
                                                                leadingIcon={isExportingPdf ? undefined : RiPrinterLine}
                                                                disabled={isExportingPdf}
                                                                onClick={handleDownloadPdf}
                                                            >
                                                                {isExportingPdf ? 'Exporting...' : 'PDF'}
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                        </div>
                                    )}

                                    {/* === STANDARD TEMPLATE SECTIONS (Forex, Insurance, Investments, Consulting) === */}
                                    {!isLoan && (
                                        <div className="space-y-6">
                                            {/* STANDARD SECTION 1: Profile & Requirements */}
                                            {activeSectionIndex === 0 && (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <Field label="Customer Name" required>
                                                        <FormInput
                                                            type="text"
                                                            value={customerName}
                                                            onChange={(e) => setCustomerName(formatCustomerName(e.target.value))}
                                                            placeholder="Full name"
                                                            required
                                                        />
                                                    </Field>

                                                    <Field label="Customer Type" required>
                                                        <BoardSelect
                                                            ariaLabel="Customer Type"
                                                            value={customerType}
                                                            onChange={(val) => {
                                                                setCustomerType(val);
                                                                setProduct('');
                                                                setActiveSectionIndex(0);
                                                            }}
                                                            options={customerTypeOptions}
                                                            placeholder="Select type"
                                                        />
                                                    </Field>

                                                    <Field label="Product" required>
                                                        <BoardSelect
                                                            ariaLabel="Product"
                                                            value={product}
                                                            onChange={setProduct}
                                                            options={productOptions}
                                                            placeholder={customerType ? 'Select product' : 'Select type first'}
                                                            disabled={!customerType}
                                                        />
                                                    </Field>

                                                    <Field label="Amount" required>
                                                        <NumericFormat
                                                            customInput={FormInput}
                                                            prefix="₹"
                                                            mono
                                                            value={amount}
                                                            onValueChange={(values) => setAmount(values.value || '')}
                                                            thousandSeparator=","
                                                            thousandsGroupStyle="lakh"
                                                            placeholder="5,00,000"
                                                            required
                                                        />
                                                    </Field>

                                                    <Field label="Phone Number" required>
                                                        <FormInput
                                                            type="tel"
                                                            value={phoneNumber}
                                                            onChange={(e) => setPhoneNumber(e.target.value)}
                                                            placeholder="+91 9876543210"
                                                            required
                                                            dir="ltr"
                                                        />
                                                    </Field>

                                                    <Field label="Email">
                                                        <FormInput
                                                            type="email"
                                                            value={emailId}
                                                            onChange={(e) => setEmailId(e.target.value)}
                                                            placeholder="name@email.com"
                                                            dir="ltr"
                                                        />
                                                    </Field>

                                                    <Field label="Association Date">
                                                        <DatePicker
                                                            value={associationDate}
                                                            onChange={(_, dateStr) => setAssociationDate(dateStr)}
                                                            captionLayout="dropdown"
                                                        />
                                                    </Field>

                                                    <Field label="Channel Partner">
                                                        <BankSelect
                                                            ariaLabel="Channel Partner"
                                                            value={channelPartner}
                                                            onChange={setChannelPartner}
                                                            banks={availableChannelPartners}
                                                            placeholder="Select bank / NBFC"
                                                            emptyLabel="None"
                                                        />
                                                    </Field>

                                                    <Field label="Tracking Number" className="md:col-span-2">
                                                        <FormInput
                                                            type="text"
                                                            value={trackingNumber}
                                                            onChange={(e) => setTrackingNumber(e.target.value)}
                                                            placeholder="Lead / file number"
                                                            dir="ltr"
                                                            mono
                                                        />
                                                    </Field>
                                                </div>
                                            )}

                                            {/* STANDARD / FOREX SECTION 2: Address */}
                                            {activeSectionIndex === 1 && (
                                                <div className="space-y-6">
                                                    <div className="space-y-4">
                                                        <Field label="Street / House No." required>
                                                            <FormInput
                                                                type="text"
                                                                value={address}
                                                                onChange={(e) => setAddress(e.target.value)}
                                                                placeholder="House no., road, locality"
                                                                required
                                                            />
                                                        </Field>

                                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                                            <Field label="Pincode" required>
                                                                <FormInput
                                                                    type="text"
                                                                    value={pincode}
                                                                    onChange={(e) => handlePincodeChange(e.target.value)}
                                                                    placeholder="795001"
                                                                    maxLength={6}
                                                                    required
                                                                    dir="ltr"
                                                                    mono
                                                                />
                                                            </Field>
                                                            <Field label="City" required>
                                                                <FormInput
                                                                    type="text"
                                                                    value={city}
                                                                    onChange={(e) => setCity(e.target.value)}
                                                                    placeholder="City / town"
                                                                    required
                                                                />
                                                            </Field>
                                                            <Field label="District" required>
                                                                <FormInput
                                                                    type="text"
                                                                    value={district}
                                                                    onChange={(e) => setDistrict(e.target.value)}
                                                                    placeholder="District"
                                                                    required
                                                                />
                                                            </Field>
                                                            <Field label="State" required>
                                                                <FormInput
                                                                    type="text"
                                                                    value={state}
                                                                    onChange={(e) => setState(e.target.value)}
                                                                    placeholder="State"
                                                                    required
                                                                />
                                                            </Field>
                                                        </div>
                                                    </div>

                                                    {isForex && (
                                                        <div className="space-y-4 border-t border-separator-border pt-5">
                                                            <SectionHeading title="Assignment" icon={RiUserFollowLine} accent="cyan" />
                                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                                <Field label="Data Enterer" required>
                                                                    <BoardSelect
                                                                        ariaLabel="Data Enterer"
                                                                        value={entryPersonName}
                                                                        onChange={setEntryPersonName}
                                                                        options={employeeOptions}
                                                                        placeholder="Select your name"
                                                                    />
                                                                </Field>

                                                                <Field
                                                                    label="Consultant"
                                                                    trailing={
                                                                        <span className="text-caption-2-medium text-text-tertiary tabular-nums">
                                                                            {branchConsultants.length} in {entryLocation}
                                                                        </span>
                                                                    }
                                                                >
                                                                    <BoardSelect
                                                                        ariaLabel="Consultant"
                                                                        value={consultantName}
                                                                        onChange={setConsultantName}
                                                                        options={consultantSelectOptions}
                                                                        placeholder="Direct / Walk-in"
                                                                        emptyLabel="Direct / Walk-in"
                                                                    />
                                                                </Field>

                                                                <Field label="Reporting Manager" className="md:col-span-2">
                                                                    <BoardSelect
                                                                        ariaLabel="Reporting Manager"
                                                                        value={managerName}
                                                                        onChange={setManagerName}
                                                                        options={managerSelectOptions}
                                                                        placeholder="Select manager"
                                                                        emptyLabel="None"
                                                                    />
                                                                </Field>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {/* STANDARD SECTION 3: Income & Author (Excluded for Forex) */}
                                            {!isForex && activeSectionIndex === 2 && (
                                                <div className="space-y-6">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <Field label="Income Type">
                                                            <BoardSelect
                                                                ariaLabel="Income Type"
                                                                value={incomeType}
                                                                onChange={setIncomeType}
                                                                options={incomeTypeOptions}
                                                                placeholder="Select type"
                                                            />
                                                        </Field>

                                                        <Field label="Company / Firm">
                                                            <FormInput
                                                                type="text"
                                                                value={companyName}
                                                                onChange={(e) => setCompanyName(e.target.value)}
                                                                placeholder="Company or firm name"
                                                            />
                                                        </Field>

                                                        <Field label="Yearly Income Range" className="md:col-span-2">
                                                            <BoardSelect
                                                                ariaLabel="Yearly Income Range"
                                                                value={yearlyIncomeRange}
                                                                onChange={setYearlyIncomeRange}
                                                                options={yearlyIncomeOptions}
                                                                placeholder="Select range"
                                                            />
                                                        </Field>

                                                        <Field label="Birthday">
                                                            <DatePicker
                                                                value={birthday}
                                                                onChange={(_, dateStr) => setBirthday(dateStr)}
                                                                captionLayout="dropdown"
                                                            />
                                                        </Field>

                                                        <Field label="Anniversary">
                                                            <DatePicker
                                                                value={anniversary}
                                                                onChange={(_, dateStr) => setAnniversary(dateStr)}
                                                                captionLayout="dropdown"
                                                            />
                                                        </Field>
                                                    </div>

                                                    <div className="space-y-4 border-t border-separator-border pt-5">
                                                        <SectionHeading title="Assignment" icon={RiUserFollowLine} accent="cyan" />
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            <Field label="Data Enterer" required>
                                                                <BoardSelect
                                                                    ariaLabel="Data Enterer"
                                                                    value={entryPersonName}
                                                                    onChange={setEntryPersonName}
                                                                    options={employeeOptions}
                                                                    placeholder="Select your name"
                                                                />
                                                            </Field>

                                                            <Field
                                                                label="Consultant"
                                                                trailing={
                                                                    <span className="text-caption-2-medium text-text-tertiary tabular-nums">
                                                                        {branchConsultants.length} in {entryLocation}
                                                                    </span>
                                                                }
                                                            >
                                                                <BoardSelect
                                                                    ariaLabel="Consultant"
                                                                    value={consultantName}
                                                                    onChange={setConsultantName}
                                                                    options={consultantSelectOptions}
                                                                    placeholder="Direct / Walk-in"
                                                                    emptyLabel="Direct / Walk-in"
                                                                />
                                                            </Field>

                                                            <Field label="Reporting Manager" className="md:col-span-2">
                                                                <BoardSelect
                                                                    ariaLabel="Reporting Manager"
                                                                    value={managerName}
                                                                    onChange={setManagerName}
                                                                    options={managerSelectOptions}
                                                                    placeholder="Select manager"
                                                                    emptyLabel="None"
                                                                />
                                                            </Field>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Bottom Stepper Navigation Controls */}
                                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-separator-border pt-5">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="medium"
                                            leadingIcon={RiArrowLeftSLine}
                                            onClick={handlePrevSection}
                                        >
                                            {activeSectionIndex === 0 ? 'Back to PAN' : 'Previous'}
                                        </Button>

                                        <div className="flex flex-wrap items-center gap-2">
                                            {(activeSectionIndex >= 3 || activeSectionIndex === sections.length - 1) && (
                                                <div className="flex items-center gap-1.5 me-1">
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        size="medium"
                                                        leadingIcon={isExportingDocx ? undefined : RiFileTextLine}
                                                        disabled={isExportingDocx}
                                                        onClick={handleDownloadDocx}
                                                        title="Download Word (.docx)"
                                                    >
                                                        {isExportingDocx ? 'Exporting' : 'Word'}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        size="medium"
                                                        leadingIcon={isExportingPdf ? undefined : RiPrinterLine}
                                                        disabled={isExportingPdf}
                                                        onClick={handleDownloadPdf}
                                                        title="Download PDF"
                                                    >
                                                        {isExportingPdf ? 'Exporting' : 'PDF'}
                                                    </Button>
                                                </div>
                                            )}

                                            {isLoan && (activeSectionIndex === 3 || activeSectionIndex === 4) && (
                                                <Button
                                                    type="button"
                                                    variant="amber"
                                                    size="medium"
                                                    leadingIcon={RiUserFollowLine}
                                                    disabled={isLoading}
                                                    onClick={handleDirectSaveCustomer}
                                                >
                                                    Save Profile Now
                                                </Button>
                                            )}

                                            {activeSectionIndex < sections.length - 1 ? (
                                                <Button
                                                    key="btn-next-section"
                                                    type="button"
                                                    variant="primary"
                                                    size="medium"
                                                    trailingIcon={RiArrowRightSLine}
                                                    onClick={handleNextSection}
                                                >
                                                    Continue to {sections[activeSectionIndex + 1]?.shortTitle}
                                                </Button>
                                            ) : (
                                                <Button
                                                    key="btn-submit-profile"
                                                    type="submit"
                                                    variant="primary"
                                                    size="medium"
                                                    trailingIcon={isLoading ? undefined : RiCheckLine}
                                                    disabled={isLoading}
                                                >
                                                    {isLoading ? <SpinnerGlyph size="sm" className="text-current" /> : 'Submit Profile'}
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                            </div>
                        )}

                    </form>
                )}

                {/* KYC Discrepancy & Deviation Modal */}
                <KycDeviationDialog
                    isOpen={isDeviationDialogOpen}
                    onClose={() => setIsDeviationDialogOpen(false)}
                    deviations={deviations}
                    onApplyCorrection={handleApplyCorrection}
                    onApplyAllAadhaar={handleApplyAllAadhaar}
                    onApplyAllPan={handleApplyAllPan}
                    onConfirmAndProceed={() => {
                        setIsDeviationDialogOpen(false);
                    }}
                    hasAadhaarData={Boolean(scannedAadhaar?.fullName || scannedAadhaar?.dob || scannedAadhaar?.idNumber)}
                    hasPanData={Boolean(scannedPan?.fullName || scannedPan?.dob || scannedPan?.idNumber)}
                />

                {/* Skip Loan Eligibility Modal (BoardUI Modal) */}
                <Modal
                    isOpen={isEarlySaveModalOpen}
                    onOpenChange={setIsEarlySaveModalOpen}
                    size="md"
                >
                    {({ close }) => (
                        <>
                            <ModalHeader
                                title={incomeCategory === 'business' ? 'Save Business Profile' : 'Skip Eligibility Calculation'}
                                description={
                                    incomeCategory === 'business'
                                        ? 'Record remarks and your name to save.'
                                        : 'Record a reason for skipping Steps 5 & 6.'
                                }
                                icon={RiErrorWarningLine}
                                tone="default"
                            />
                            <ModalBody className="space-y-4">
                                <Field label="Reason" required>
                                    <FormTextarea
                                        value={eligibilitySkipReason}
                                        onChange={(e) => setEligibilitySkipReason(e.target.value)}
                                        placeholder="Reason for saving without eligibility..."
                                        rows={3}
                                        required
                                    />
                                </Field>
                                <Field label="Data Enterer" required>
                                    <BoardSelect
                                        ariaLabel="Data Enterer"
                                        value={entryPersonName}
                                        onChange={setEntryPersonName}
                                        options={employeeOptions}
                                        placeholder="Select your name"
                                    />
                                </Field>
                            </ModalBody>
                            <ModalFooter>
                                <Button type="button" variant="secondary" onClick={close}>
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    variant="amber"
                                    trailingIcon={isLoading ? undefined : RiCheckLine}
                                    disabled={!entryPersonName || !eligibilitySkipReason.trim() || isLoading}
                                    onClick={() => executeCustomerSave(entryPersonName, eligibilitySkipReason.trim())}
                                >
                                    {isLoading ? <SpinnerGlyph size="sm" className="text-current" /> : 'Confirm & Save'}
                                </Button>
                            </ModalFooter>
                        </>
                    )}
                </Modal>
            </div>
        </div>
    );
}
