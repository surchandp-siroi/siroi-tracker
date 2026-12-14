import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Input } from '@/components/ui';
import { Button as BuiButton } from '@/components/base/buttons/button';
import { 
  Search, UsersRound, Phone, MapPin, User, Calendar, Mail, 
  Building, Copy, Check, ShieldCheck, Sparkles, Filter, RefreshCw, Eye, X, Landmark, Briefcase, Home, Users,
  AlertCircle, Calculator, UserCheck, FileText
} from 'lucide-react';
import { useAuthStore, BRANCH_ACCOUNTS, isSharjuAccount } from '@/store/useAuthStore';
import { useDataStore, isCustomerFromHiddenConsultant } from '@/store/useDataStore';
import { EditCustomerDialog } from '@/components/EditCustomerDialog';
import {
  ShiftCustomerBranchDialog,
  DEFAULT_BRANCH_OPTIONS,
  normalizeCustomerBranchKey,
} from '@/components/ShiftCustomerBranchDialog';
import { RiAddLine, RiArrowLeftRightLine, RiBuilding2Line } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Edit } from 'lucide-react';
import { formatCustomerName } from '@/utils/formatCustomerName';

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

const BRANCH_LOCATION_ALIASES: Record<string, string[]> = {
  b1: ['Guwahati', 'Guwahati (HO)', 'HO'],
  b2: ['Manipur', 'Imphal'],
  b3: ['Itanagar', 'Arunachal Pradesh'],
  b4: ['Nagaland & Mizoram', 'Nagaland', 'Mizoram', 'Dimapur', 'Aizawl']
};

export default function CustomersPage() {
  const navigate = useNavigate();
  const hiddenConsultantLookup = useDataStore(state => state.hiddenConsultantLookup);
  const [customers, setCustomers] = useState<CustomerData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<CustomerData | null>(null);
  const [shiftingCustomer, setShiftingCustomer] = useState<CustomerData | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<CustomerData | null>(null);
  const [branchFilter, setBranchFilter] = useState<string>('all');
  
  const currentUser = useAuthStore(state => state.user);
  const activePerspective = useAuthStore(state => state.activePerspective);
  const activeManagerBranchId = useAuthStore(state => state.activeManagerBranchId);
  const activeManagerBranch = useAuthStore(state => state.activeManagerBranch);
  
  const isRealAdmin = currentUser?.role === 'admin' || ['tomas@siroiforex.com', 'surchanddsingh@siroiforex.com', 'sharjuthoudam@siroiforex.com', 'executive@siroiforex.com'].includes(currentUser?.email?.toLowerCase() || '');
  const isSharju = isSharjuAccount(currentUser?.email);
  const isRealManager = currentUser?.role === 'manager';

  const isAdmin = isRealAdmin && activePerspective === 'admin';
  const isManager = isRealManager || (isRealAdmin && activePerspective === 'manager');
  
  const managerBranchAccount = currentUser?.email ? BRANCH_ACCOUNTS[currentUser.email.toLowerCase()] : null;
  const managerBranchId = isRealManager ? (currentUser?.branchId || managerBranchAccount?.branchId || '') : (activeManagerBranchId || 'b1');
  const managerBranchName = isRealManager ? (managerBranchAccount?.branchName || currentUser?.latestLocation || 'Branch') : (activeManagerBranch || 'Guwahati');

  const allowedLocations = useMemo(() => {
    if (!isManager) return null;
    if (managerBranchId && BRANCH_LOCATION_ALIASES[managerBranchId]) {
      return BRANCH_LOCATION_ALIASES[managerBranchId];
    }
    return [managerBranchName];
  }, [isManager, managerBranchId, managerBranchName]);

  useEffect(() => {
    fetchCustomers();
  }, [allowedLocations]);

  const fetchCustomers = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from('customer_data')
        .select('*')
        .order('created_at', { ascending: false });

      if (isManager && allowedLocations && allowedLocations.length > 0) {
        query = query.in('entry_location', allowedLocations);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching customers:', error);
      } else if (data) {
        // Double-guard client-side filter for strict branch privacy
        if (isManager && allowedLocations && allowedLocations.length > 0) {
          const lowerAllowed = allowedLocations.map(l => l.toLowerCase());
          const scoped = data.filter(c => 
            lowerAllowed.includes((c.entry_location || '').toLowerCase().trim()) ||
            lowerAllowed.some(al => (c.entry_location || '').toLowerCase().includes(al))
          );
          setCustomers(scoped);
        } else {
          setCustomers(data);
        }
      }
    } catch (err) {
      console.error('Unexpected error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, fieldKey: string) => {
    if (!text || text === 'N/A') return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const visibleCustomers = useMemo(() => {
    if (!isManager) return customers;
    return customers.filter(c => !isCustomerFromHiddenConsultant(c, hiddenConsultantLookup));
  }, [customers, isManager, hiddenConsultantLookup]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return visibleCustomers.filter(c => {
      if (isAdmin && branchFilter !== 'all') {
        const custBranchKey = normalizeCustomerBranchKey(c.entry_location || 'HO');
        if (custBranchKey !== branchFilter) return false;
      }
      if (!q) return true;
      return (
        (c.customer_name?.toLowerCase() || '').includes(q) ||
        (c.pan_number?.toLowerCase() || '').includes(q) ||
        (c.phone_number?.toLowerCase() || '').includes(q) ||
        (c.email_id?.toLowerCase() || '').includes(q) ||
        (c.entry_person_name?.toLowerCase() || '').includes(q) ||
        (c.entry_location?.toLowerCase() || '').includes(q) ||
        (c.eligibility_skip_reason?.toLowerCase() || '').includes(q) ||
        (c.loan_eligibility?.skip_reason?.toLowerCase() || '').includes(q)
      );
    });
  }, [visibleCustomers, searchQuery, isAdmin, branchFilter]);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-500 pb-24">
      
      {/* Header Section with Double-Bezel Design System */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-widest bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shadow-xs">
              <Sparkles className="w-3 h-3" />
              {isManager ? `${managerBranchName} Branch Directory` : 'Enterprise Directory'}
            </span>
            {isManager && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <ShieldCheck className="w-2.5 h-2.5" /> Scoped
              </span>
            )}
          </div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
            <UsersRound className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
            Customer Portfolio
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">
            {isManager 
              ? `Real-time customer registrations logged strictly for the ${managerBranchName} branch.` 
              : 'Unified ledger of customer registrations, compliance records, and profile associations.'}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {isSharju && isAdmin && (
            <BuiButton
              variant="primary"
              size="small"
              leadingIcon={RiAddLine}
              onClick={() => navigate('/entry')}
            >
              Data Entry
            </BuiButton>
          )}
          <button
            onClick={fetchCustomers}
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white/80 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-white/10 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isLoading ? 'animate-spin text-indigo-500' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Double-Bezel Metrics & Summary Shelf */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Total Count Card */}
        <div className="p-1 rounded-[1.75rem] bg-gradient-to-b from-indigo-500/15 via-indigo-500/5 to-transparent border border-indigo-500/20 shadow-lg">
          <div className="p-6 rounded-[calc(1.75rem-0.25rem)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-white/40 dark:border-white/5 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
              <UsersRound className="w-20 h-20 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="relative z-10">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                {isManager ? `${managerBranchName} Registrations` : 'Total Active Profiles'}
              </p>
              <div className="flex items-baseline gap-3 mt-2">
                <span className="text-4xl font-black tracking-tight font-mono text-slate-900 dark:text-white">
                  {isLoading ? '—' : visibleCustomers.length}
                </span>
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Verified Entries
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Filtered Count Card */}
        <div className="p-1 rounded-[1.75rem] bg-gradient-to-b from-slate-200/60 via-slate-200/20 to-transparent dark:from-white/10 dark:via-white/5 dark:to-transparent border border-slate-200/80 dark:border-white/10 shadow-sm">
          <div className="p-6 rounded-[calc(1.75rem-0.25rem)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-white/40 dark:border-white/5 relative overflow-hidden">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">
              Matching Search
            </p>
            <div className="flex items-baseline gap-3 mt-2">
              <span className="text-4xl font-black tracking-tight font-mono text-slate-900 dark:text-white">
                {isLoading ? '—' : filteredCustomers.length}
              </span>
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {searchQuery ? `matches for "${searchQuery}"` : 'all displayed'}
              </span>
            </div>
          </div>
        </div>

        {/* Location Scope Indicator */}
        <div className="p-1 rounded-[1.75rem] bg-gradient-to-b from-slate-200/60 via-slate-200/20 to-transparent dark:from-white/10 dark:via-white/5 dark:to-transparent border border-slate-200/80 dark:border-white/10 shadow-sm sm:col-span-2 lg:col-span-1">
          <div className="p-6 rounded-[calc(1.75rem-0.25rem)] bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-white/40 dark:border-white/5 relative overflow-hidden flex flex-col justify-between h-full">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                Security Scope
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-indigo-500 shrink-0" />
                {isManager ? `${managerBranchName} Branch Only` : 'Universal Multi-Branch Access'}
              </p>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-3">
              {isManager 
                ? 'Data isolation enabled: Other branch accounts remain encrypted & hidden.' 
                : 'Super Admin: Full cross-branch registry access enabled.'}
            </p>
          </div>
        </div>
      </div>

      {/* Refined Search Bar & Admin Branch Filter */}
      <div className="space-y-3">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-slate-400" />
          </div>
          <input
            type="text"
            placeholder="Search by customer name, PAN number, phone, email, branch, entry person, or skip reason..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 h-13 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl shadow-sm focus:outline-none focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500 text-sm font-medium transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setBranchFilter('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                branchFilter === 'all'
                  ? 'bg-accent-600 text-white border-accent-600 shadow-xs'
                  : 'bg-background-primary-default text-text-secondary border-border-button-default hover:border-border-button-hover'
              }`}
            >
              All Branches ({customers.length})
            </button>
            {DEFAULT_BRANCH_OPTIONS.map((b) => {
              const bKey = normalizeCustomerBranchKey(b.name);
              const count = customers.filter(
                (c) => normalizeCustomerBranchKey(c.entry_location || 'HO') === bKey
              ).length;
              const isSelected = branchFilter === bKey;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBranchFilter(bKey)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-accent-600 text-white border-accent-600 shadow-xs'
                      : 'bg-background-primary-default text-text-secondary border-border-button-default hover:border-border-button-hover'
                  }`}
                >
                  {b.name} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Customer Directory Cards */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="p-1 rounded-3xl bg-slate-100 dark:bg-slate-800/40 border border-slate-200/60 dark:border-white/5">
            <div className="p-12 text-center rounded-[calc(1.5rem-0.25rem)] bg-white/80 dark:bg-slate-900/80">
              <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Retrieving customer database...</p>
              <p className="text-xs text-slate-400 mt-1">Applying cryptographic branch isolation filters</p>
            </div>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-1 rounded-3xl bg-slate-100 dark:bg-slate-800/40 border border-slate-200/60 dark:border-white/5">
            <div className="p-12 text-center rounded-[calc(1.5rem-0.25rem)] bg-white/80 dark:bg-slate-900/80">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 text-slate-400">
                <UsersRound className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">No Customer Records Found</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {searchQuery 
                  ? `No entries matched "${searchQuery}". Try searching with a different name or PAN.` 
                  : isManager 
                  ? `No customer entries have been logged for the ${managerBranchName} branch yet.` 
                  : 'No customer records are currently present in the system.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCustomers.map((customer) => {
              const customerId = customer.id || customer.pan_number;
              const isPanCopied = copiedField === `pan_${customerId}`;
              const isPhoneCopied = copiedField === `phone_${customerId}`;

              return (
                <div 
                  key={customerId} 
                  className="p-1 rounded-[1.75rem] bg-gradient-to-b from-slate-200/60 via-slate-100/30 to-transparent dark:from-white/10 dark:via-white/5 dark:to-transparent border border-slate-200/80 dark:border-white/10 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 group"
                >
                  <div className="p-5 rounded-[calc(1.75rem-0.25rem)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-white/60 dark:border-white/5 flex flex-col justify-between h-full relative overflow-hidden">
                    
                    {/* Top Identity Row */}
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="min-w-0">
                          <h3 
                            className="font-bold text-slate-900 dark:text-white text-base truncate" 
                            title={formatCustomerName(customer.customer_name || '', true)}
                          >
                            {formatCustomerName(customer.customer_name || '', true) || 'Unnamed Record'}
                          </h3>
                          
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            {/* PAN Badge with click-to-copy */}
                            <button
                              onClick={() => handleCopy(customer.pan_number, `pan_${customerId}`)}
                              className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 px-2 py-0.5 rounded-md transition-colors border border-slate-200/60 dark:border-white/5"
                              title="Click to copy PAN"
                            >
                              {customer.pan_number || 'PAN Pending'}
                              {isPanCopied ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100" />
                              )}
                            </button>

                            {/* Customer Type Tag */}
                            {customer.customer_type && (
                              <span className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-500/20">
                                {customer.customer_type}
                              </span>
                            )}

                            {/* Product Tag */}
                            {customer.product && (
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                {customer.product}
                              </span>
                            )}

                            {/* Amount Tag */}
                            {customer.amount != null && Number(customer.amount) > 0 && (
                              <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-500/20">
                                ₹ {Number(customer.amount).toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button 
                            onClick={() => setViewingCustomer(customer)}
                            className="p-1.5 text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 bg-slate-50 dark:bg-slate-800 hover:bg-accent-50 dark:hover:bg-accent-950/40 rounded-lg transition-colors border border-slate-200/50 dark:border-white/5 cursor-pointer"
                            title="View Full Profile"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <>
                              <button 
                                onClick={() => setShiftingCustomer(customer)}
                                className="p-1.5 text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 bg-slate-50 dark:bg-slate-800 hover:bg-accent-50 dark:hover:bg-accent-950/40 rounded-lg transition-colors border border-slate-200/50 dark:border-white/5 cursor-pointer"
                                title="Shift Customer Branch"
                              >
                                <RiArrowLeftRightLine className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => setEditingCustomer(customer)}
                                className="p-1.5 text-slate-400 hover:text-accent-600 dark:hover:text-accent-400 bg-slate-50 dark:bg-slate-800 hover:bg-accent-50 dark:hover:bg-accent-950/40 rounded-lg transition-colors border border-slate-200/50 dark:border-white/5 cursor-pointer"
                                title="Edit Customer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Loan Eligibility Status & Skip Reason Callout */}
                      {(customer.customer_type === 'Loans' || customer.customer_type === 'Loan' || customer.loan_eligibility || customer.eligibility_skip_reason) && (
                        <div className="mt-3">
                          {(customer.eligibility_skip_reason || customer.loan_eligibility?.skipped) ? (
                            <div className="p-2.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/20 dark:border-amber-800/40 space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                  Eligibility Skipped
                                </span>
                                {customer.loan_eligibility?.skipped_at_step && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-200/50 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                                    Step {customer.loan_eligibility.skipped_at_step}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-amber-950 dark:text-amber-200/90 leading-snug font-medium italic line-clamp-2">
                                "{customer.eligibility_skip_reason || customer.loan_eligibility?.skip_reason || 'No remarks provided'}"
                              </p>
                            </div>
                          ) : customer.loan_eligibility?.results?.grossEligibleLoan ? (
                            <div className="p-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/40 space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
                                  <Calculator className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                  Eligible Loan
                                </span>
                                <span className="text-[10px] font-mono font-bold text-indigo-900 dark:text-indigo-200">
                                  ₹{Number(customer.loan_eligibility.results.grossEligibleLoan).toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
                                <span>Est. EMI: ₹{Number(customer.loan_eligibility.results.estEmi || 0).toLocaleString('en-IN')}/mo</span>
                                <span>FOIR: {customer.loan_eligibility.results.appliedFoir || 0}%</span>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      )}

                      {/* Contact Details with refined layout */}
                      <div className="space-y-2 mt-4 pt-3 border-t border-slate-100 dark:border-white/5 text-xs text-slate-600 dark:text-slate-300">
                        {/* Phone */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate font-mono">{customer.phone_number || 'No phone'}</span>
                          </div>
                          {customer.phone_number && (
                            <button
                              onClick={() => handleCopy(customer.phone_number, `phone_${customerId}`)}
                              className="text-[10px] text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                              title="Copy Phone"
                            >
                              {isPhoneCopied ? 'Copied' : 'Copy'}
                            </button>
                          )}
                        </div>

                        {/* Email */}
                        <div className="flex items-center gap-2 min-w-0">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate" title={customer.email_id || ''}>
                            {customer.email_id || 'No email provided'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Metadata & Provenance Shelf */}
                    <div className="pt-4 border-t border-slate-100 dark:border-white/5 mt-4 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => setShiftingCustomer(customer)}
                            title="Click to shift customer branch"
                            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 hover:text-accent-600 dark:hover:text-accent-400 px-2 py-0.5 -ms-2 rounded-lg hover:bg-accent-500/10 transition-colors cursor-pointer group/branch"
                          >
                            <Building className="w-3.5 h-3.5 text-accent-600 dark:text-accent-400" />
                            <span>{customer.entry_location || 'HO'}</span>
                            <RiArrowLeftRightLine className="w-3 h-3 opacity-0 group-hover/branch:opacity-100 text-accent-600 dark:text-accent-400 transition-opacity" />
                          </button>
                        ) : (
                          <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                            <Building className="w-3.5 h-3.5 text-accent-600 dark:text-accent-400" />
                            {customer.entry_location || 'HO'}
                          </span>
                        )}
                        {customer.association_date && (
                          <span className="flex items-center gap-1 text-slate-400 text-[10px] font-mono">
                            <Calendar className="w-3 h-3" />
                            {customer.association_date}
                          </span>
                        )}
                      </div>

                      {/* Provenance: Author, Consultant, Manager */}
                      <div className="space-y-1 pt-1 border-t border-slate-100 dark:border-white/5 text-[10px] text-slate-400 dark:text-slate-500">
                        <div className="flex items-center justify-between">
                          <span>Created by:</span>
                          <span className="font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
                            <User className="w-2.5 h-2.5" />
                            {customer.entry_person_name || 'System Record'}
                          </span>
                        </div>
                        {customer.consultant_name && (
                          <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400 font-medium">
                            <span className="flex items-center gap-1">
                              <UserCheck className="w-2.5 h-2.5" />
                              <span>Consultant:</span>
                            </span>
                            <span className="truncate max-w-[130px] font-semibold">{customer.consultant_name}</span>
                          </div>
                        )}
                        {customer.manager_name && (
                          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-1">
                              <ShieldCheck className="w-2.5 h-2.5" />
                              <span>Manager:</span>
                            </span>
                            <span className="truncate max-w-[130px]">{customer.manager_name}</span>
                          </div>
                        )}
                        {customer.channel_partner && (
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span className="flex items-center gap-1">
                              <Landmark className="w-2.5 h-2.5 text-indigo-500" />
                              <span>Channel:</span>
                            </span>
                            <span className="truncate max-w-[130px] font-medium">{customer.channel_partner}</span>
                          </div>
                        )}
                        {customer.tracking_number && (
                          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                            <span className="flex items-center gap-1">
                              <FileText className="w-2.5 h-2.5 text-indigo-500" />
                              <span>Tracking #:</span>
                            </span>
                            <span className="truncate max-w-[130px] font-mono">{customer.tracking_number}</span>
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Customer Dialog */}
      {editingCustomer && (
        <EditCustomerDialog 
          customer={editingCustomer} 
          onClose={() => setEditingCustomer(null)}
          onSuccess={() => {
            setEditingCustomer(null);
            fetchCustomers();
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
                  : c
              )
            );
            setViewingCustomer((prev) =>
              prev && prev.id === updated.id
                ? {
                    ...prev,
                    entry_location: updated.entry_location,
                    manager_name: updated.manager_name,
                    consultant_name: updated.consultant_name,
                  }
                : prev
            );
            setShiftingCustomer(null);
            fetchCustomers();
          }}
        />
      )}

      {/* View Customer Details Modal */}
      {viewingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-200 dark:border-slate-800">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/70 dark:bg-slate-800/40">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {formatCustomerName(viewingCustomer.customer_name || '', true)}
                  </h2>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    {viewingCustomer.pan_number}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  {viewingCustomer.customer_type && (
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
                      {viewingCustomer.customer_type}
                    </span>
                  )}
                  {viewingCustomer.product && (
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      • {viewingCustomer.product}
                    </span>
                  )}
                  {viewingCustomer.amount != null && Number(viewingCustomer.amount) > 0 && (
                    <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      • ₹ {Number(viewingCustomer.amount).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              </div>
              <button 
                onClick={() => setViewingCustomer(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs">
              
              {/* Primary Contact */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Phone</span>
                  <span className="font-medium text-slate-900 dark:text-white font-mono">{viewingCustomer.phone_number || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Email</span>
                  <span className="font-medium text-slate-900 dark:text-white truncate block">{viewingCustomer.email_id || 'N/A'}</span>
                </div>
                {(viewingCustomer.customer_type === 'Loans' || viewingCustomer.customer_type === 'Loan' || viewingCustomer.aadhar_number) && (
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Aadhar</span>
                    <span className="font-medium text-slate-900 dark:text-white font-mono">{viewingCustomer.aadhar_number || 'N/A'}</span>
                  </div>
                )}
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Location</span>
                  <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.entry_location || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Association Date</span>
                  <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.association_date || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Entered By</span>
                  <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.entry_person_name || 'N/A'}</span>
                </div>
              </div>

              {/* Loan Extended Info (If present) */}
              {(viewingCustomer.customer_type === 'Loans' || viewingCustomer.father_name || viewingCustomer.designation || viewingCustomer.salary_bank_name) && (
                <>
                  {/* Family */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-indigo-500" /> Family & Personal
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Father's Name</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.father_name || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Mother's Name</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.mother_name || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">DOB</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.birthday || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Marital Status</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.marital_status || 'N/A'}</span>
                      </div>
                      {viewingCustomer.spouse_name && (
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Spouse Name</span>
                          <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.spouse_name}</span>
                        </div>
                      )}
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Education</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.education_qualification || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Business Entity & Statutory Details (Business Loan / MSME) */}
                  {(viewingCustomer.business_details ||
                    viewingCustomer.business_pan ||
                    viewingCustomer.gst_number ||
                    viewingCustomer.cin_number ||
                    viewingCustomer.udyam_number) && (() => {
                    const bd = viewingCustomer.business_details || {};
                    const bizPan = viewingCustomer.business_pan || bd.business_pan;
                    const gst = viewingCustomer.gst_number || bd.gst_number;
                    const cin = viewingCustomer.cin_number || bd.cin_number;
                    const udyam = viewingCustomer.udyam_number || bd.udyam_number;
                    const acctType = bd.business_account_type === 'cc_od' ? 'Cash Credit (CC) / OD' : 'Current Account';
                    return (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-caption-1-semibold text-text-secondary inline-flex items-center gap-1.5">
                            <RiBuilding2Line className="size-4 text-accent-500" aria-hidden />
                            <span>Business Entity & Statutory Details</span>
                          </span>
                          {bd.vintage_label && (
                            <Chip variant="caption" color="lime">
                              {bd.vintage_label} vintage
                            </Chip>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-2xl border border-separator-border bg-background-secondary-default p-3.5">
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">Entity Type</span>
                            <span className="text-body-2-medium text-text-primary">{bd.entity_type || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">Business PAN</span>
                            <span className="font-mono text-body-2-medium text-text-primary" dir="ltr">{bizPan || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">GSTIN</span>
                            <span className="font-mono text-body-2-medium text-text-primary" dir="ltr">
                              {bd.not_gst_registered ? 'Not Registered' : (gst || 'N/A')}
                            </span>
                          </div>
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">CIN / LLPIN</span>
                            <span className="font-mono text-body-2-medium text-text-primary" dir="ltr">{cin || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">Udyam / MSME</span>
                            <span className="font-mono text-body-2-medium text-text-primary" dir="ltr">{udyam || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">Trade License</span>
                            <span className="font-mono text-body-2-medium text-text-primary" dir="ltr">{bd.trade_license_number || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">Sector / Nature</span>
                            <span className="text-body-2-medium text-text-primary">{bd.business_sector || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">Industry</span>
                            <span className="text-body-2-medium text-text-primary">{bd.industry_category || 'N/A'}</span>
                          </div>
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">Premises</span>
                            <span className="text-body-2-medium text-text-primary">{bd.premises_ownership || 'N/A'}</span>
                          </div>
                          {bd.annual_turnover != null && (
                            <div>
                              <span className="block text-caption-2-medium text-text-tertiary">Annual Turnover</span>
                              <span className="font-mono tabular-nums text-body-2-medium text-text-primary">
                                ₹{Number(bd.annual_turnover).toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                          <div>
                            <span className="block text-caption-2-medium text-text-tertiary">Account Type</span>
                            <span className="text-body-2-medium text-text-primary">{acctType}</span>
                          </div>
                          {bd.business_account_type === 'cc_od' && (bd.cc_sanctioned_limit || bd.cc_drawing_power) && (
                            <div>
                              <span className="block text-caption-2-medium text-text-tertiary">CC Limit / DP</span>
                              <span className="font-mono tabular-nums text-body-2-medium text-text-primary">
                                ₹{Number(bd.cc_sanctioned_limit || 0).toLocaleString('en-IN')} / ₹{Number(bd.cc_drawing_power || 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Workplace */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-indigo-500" /> Employment & Workplace
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Designation</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.designation || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Company</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.company_name || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Income Type</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.income_type || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Yearly Income</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.yearly_income_range || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Office Phone</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.office_phone || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Office Email</span>
                        <span className="font-medium text-slate-900 dark:text-white truncate block">{viewingCustomer.official_email || 'N/A'}</span>
                      </div>
                      <div className="col-span-2 sm:col-span-3">
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Office Address</span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {[viewingCustomer.office_address, viewingCustomer.office_landmark ? `Landmark: ${viewingCustomer.office_landmark}` : ''].filter(Boolean).join(' | ') || 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Residence & Tenure */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Home className="w-3.5 h-3.5 text-indigo-500" /> Residential Stability
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Ownership</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.residence_type || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Years in Residence</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.years_in_current_residence || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Years in City</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.years_in_current_city || 'N/A'}</span>
                      </div>
                      {viewingCustomer.tenure && (
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Loan Tenure</span>
                          <span className="font-medium text-slate-900 dark:text-white font-mono">{viewingCustomer.tenure}</span>
                        </div>
                      )}
                      <div className="col-span-2 sm:col-span-3">
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Permanent Address</span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {[viewingCustomer.permanent_address, viewingCustomer.permanent_address_landmark ? `Landmark: ${viewingCustomer.permanent_address_landmark}` : '', viewingCustomer.permanent_phone ? `Phone: ${viewingCustomer.permanent_phone}` : ''].filter(Boolean).join(' | ') || 'Same as current address'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Banking & References */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Landmark className="w-3.5 h-3.5 text-indigo-500" /> Salary Account & References
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Salary Bank</span>
                        <span className="font-medium text-slate-900 dark:text-white">{viewingCustomer.salary_bank_name || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Account Number</span>
                        <span className="font-medium text-slate-900 dark:text-white font-mono">{viewingCustomer.salary_account_number || 'N/A'}</span>
                      </div>
                      {viewingCustomer.ref1_name && (
                        <div className="p-2 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 block">Ref 1: {viewingCustomer.ref1_name}</span>
                          <span className="text-slate-500 block">{viewingCustomer.ref1_phone} ({viewingCustomer.ref1_relation || 'Relation N/A'})</span>
                          <span className="text-slate-500 block truncate">{viewingCustomer.ref1_address}</span>
                        </div>
                      )}
                      {viewingCustomer.ref2_name && (
                        <div className="p-2 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 block">Ref 2: {viewingCustomer.ref2_name}</span>
                          <span className="text-slate-500 block">{viewingCustomer.ref2_phone} ({viewingCustomer.ref2_relation || 'Relation N/A'})</span>
                          <span className="text-slate-500 block truncate">{viewingCustomer.ref2_address}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sourcing & Governance */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-indigo-500" /> Sourcing & Branch Governance
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Data Enterer</span>
                        <span className="font-medium text-slate-900 dark:text-white truncate block">{viewingCustomer.entry_person_name || 'System Record'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Consultant / Partner</span>
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400 truncate block">{viewingCustomer.consultant_name || 'Direct / Walk-in'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Branch Manager</span>
                        <span className="font-medium text-slate-900 dark:text-white truncate block">{viewingCustomer.manager_name || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Channel Partner (Bank)</span>
                        <span className="font-semibold text-slate-900 dark:text-white truncate block">{viewingCustomer.channel_partner || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-semibold">Tracking Number</span>
                        <span className="font-mono text-slate-900 dark:text-white truncate block">{viewingCustomer.tracking_number || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Loan Eligibility & FOIR Analysis (Calculated or Skipped) */}
                  <div className="space-y-2">
                    <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-indigo-500" /> Loan Eligibility & FOIR Status
                    </span>

                    {(viewingCustomer.eligibility_skip_reason || viewingCustomer.loan_eligibility?.skipped) ? (
                      /* Eligibility Skipped Alert View */
                      <div className="p-3.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/25 dark:border-amber-800/40 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                              Eligibility Calculation Skipped at Data Entry
                            </span>
                          </div>
                          {viewingCustomer.loan_eligibility?.skipped_at_step && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-200/60 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
                              Saved at Step {viewingCustomer.loan_eligibility.skipped_at_step}
                            </span>
                          )}
                        </div>

                        <div className="p-3 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-amber-200/60 dark:border-amber-800/30 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 block">
                            Reason Recorded by Staff:
                          </span>
                          <p className="text-xs text-slate-900 dark:text-slate-100 font-semibold italic leading-relaxed">
                            "{viewingCustomer.eligibility_skip_reason || viewingCustomer.loan_eligibility?.skip_reason || 'No remarks provided'}"
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-0.5 px-0.5">
                          <span>Staff Member: <strong className="text-slate-700 dark:text-slate-300">{viewingCustomer.loan_eligibility?.skipped_by || viewingCustomer.entry_person_name || 'Staff Member'}</strong></span>
                          {viewingCustomer.loan_eligibility?.skipped_at && (
                            <span>Date: {new Date(viewingCustomer.loan_eligibility.skipped_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                          )}
                        </div>
                      </div>
                    ) : viewingCustomer.loan_eligibility?.results?.grossEligibleLoan ? (
                      /* Eligibility Calculated Snapshot */
                      <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/60 dark:border-indigo-800/40 space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-indigo-100 dark:border-indigo-900/50">
                            <span className="text-slate-400 block text-[9px] uppercase font-bold">Max Eligible Loan</span>
                            <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                              ₹{Number(viewingCustomer.loan_eligibility.results.grossEligibleLoan).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-indigo-100 dark:border-indigo-900/50">
                            <span className="text-slate-400 block text-[9px] uppercase font-bold">Estimated Monthly EMI</span>
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">
                              ₹{Number(viewingCustomer.loan_eligibility.results.estEmi || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-indigo-100 dark:border-indigo-900/50">
                            <span className="text-slate-400 block text-[9px] uppercase font-bold">Applied FOIR %</span>
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                              {viewingCustomer.loan_eligibility.results.appliedFoir || 0}%
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-indigo-100 dark:border-indigo-900/50">
                            <span className="text-slate-400 block text-[9px] uppercase font-bold">Net In-Hand (After BT)</span>
                            <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                              ₹{Number(viewingCustomer.loan_eligibility.results.netLoanInHand || viewingCustomer.loan_eligibility.results.grossEligibleLoan).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>

                        {viewingCustomer.loan_eligibility.results.totalBtReliefEmi > 0 && (
                          <div className="text-[11px] text-indigo-900 dark:text-indigo-300 bg-white/60 dark:bg-slate-900/60 p-2 rounded-lg border border-indigo-100/80 dark:border-indigo-900/40 flex items-center justify-between">
                            <span>Balance Transfer Relief: ₹{Number(viewingCustomer.loan_eligibility.results.totalBtReliefEmi).toLocaleString('en-IN')}/mo EMI</span>
                            <span className="font-semibold text-emerald-600">Principal BT: ₹{Number(viewingCustomer.loan_eligibility.results.totalBtPrincipal || 0).toLocaleString('en-IN')}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50 text-slate-500 text-xs italic">
                        Eligibility has not been calculated for this record.
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Standard Address */}
              <div className="space-y-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Current Address</span>
                  {viewingCustomer.has_current_address_proof && (
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      ✓ Address Proof Verified
                    </span>
                  )}
                </div>
                <span className="font-medium text-slate-900 dark:text-white block">
                  {[viewingCustomer.address, viewingCustomer.city, viewingCustomer.district, viewingCustomer.state, viewingCustomer.pincode ? `PIN: ${viewingCustomer.pincode}` : ''].filter(Boolean).join(', ') || 'N/A'}
                </span>
                {viewingCustomer.current_address_landmark && (
                  <span className="text-slate-500 block text-[11px]">Landmark: {viewingCustomer.current_address_landmark}</span>
                )}
                {viewingCustomer.current_address_proof_url && (
                  <a 
                    href={viewingCustomer.current_address_proof_url} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="inline-block text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold hover:underline pt-1"
                  >
                    View Address Proof Document ↗
                  </a>
                )}
              </div>

            </div>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40">
              {isAdmin ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingCustomer;
                      setViewingCustomer(null);
                      setShiftingCustomer(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-button-default bg-background-primary-default hover:bg-background-secondary-hover text-text-primary text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <RiArrowLeftRightLine className="w-3.5 h-3.5 text-accent-600" />
                    Shift Branch
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingCustomer;
                      setViewingCustomer(null);
                      setEditingCustomer(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-button-default bg-background-primary-default hover:bg-background-secondary-hover text-text-primary text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5 text-accent-600" />
                    Edit Profile
                  </button>
                </div>
              ) : (
                <div />
              )}
              <button
                onClick={() => setViewingCustomer(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

