import { create } from 'zustand';
import { supabase } from '@/lib/supabase';

export type ProductCategory = 'Loan' | 'Insurance' | 'Forex' | 'Consultancy' | 'Investments';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  business: number; // This will now be computed
}

export interface Channel {
  id: string;
  name: string;
  business: number;
}

export interface Branch {
  id: string;
  name: string;
  managerName: string;
  managerEmail: string;
  dailyProjection: number;
  dailyAchievement: number; // Computed
  monthlyTarget: number;
}

export interface EntryItem {
    date: string;
    staffName: string;
    customerName: string;
    category: ProductCategory;
    product: string;
    channel: string; // Used as Bank Name
    amount: number; // Used as Login Amount
    status: string;
    projectionAmt?: number;
    isManual?: boolean;
    
    // Expanded schema fields
    fileLogin?: 'WBO' | 'EXPRESS LINK' | 'ILENS' | 'Online' | 'Branch walkin' | 'lead force' | '';
    trackingNumber?: string;
    branchLocation?: string;
    customerDOB?: string;
    phoneNumber?: string;
    emailId?: string;
    customerAddress?: string;
    firmName?: string;
    fileStatus?: 'Sold' | 'Login' | 'Processing' | 'Underwriting' | 'Sanctioned' | 'Disbursed' | 'Rejected' | 'Customer Reject' | 'Issued' | 'POLICY ISSUED' | 'Not Issued' | '';
    sanctionedAmount?: number;
    disbursedAmount?: number;
    disbursedDate?: string;
    emiDate?: string;
    repaymentBank?: string;
    managerName?: string;
    relationshipManagerName?: string;
    consultantName?: string;
    consultantEmail?: string;
    rejectionRemark?: string;
    payoutPercentage?: number;
    incomeRecordedDate?: string;
    commissionPercentage?: number;
    settlementStatus?: 'Not Settled' | 'Settled';
    settlementDate?: string;
    _isSessionEditing?: boolean;
}

export interface BranchEntry {
    id: string;
    branchId: string;
    entryDate: string;
    mode: 'daily' | 'monthly';
    recordType: 'projection' | 'achievement';
    items: EntryItem[];
    totalAmount: number;
    authorId: string;
    authorEmail: string;
    isDeleted?: boolean;
}

export interface BranchTarget {
    id?: string;
    branchId: string;
    monthYear: string; // e.g. "2026-04"
    targetAmount: number;
    productTargets?: Record<string, number>;
}

export interface OrgMember {
    id: string;
    name: string;
    branch: string | null;
}

export interface Consultant {
    id: string;
    name: string;
    phone: string;
    email: string;
    pan_number: string;
    pan_file_url: string;
    aadhar_number: string;
    aadhar_file_url: string;
    bank_name: string;
    account_number: string;
    account_type: string;
    ifsc_code: string;
    address: string;
    pincode: string;
    state: string;
    city: string;
    current_workspace: string;
    associated_branch: string;
    status: string;
    created_at: string;
    hidden_from_statehead?: boolean;
}

export interface HiddenConsultantLookup {
  names: Set<string>;
  emails: Set<string>;
}

export function buildHiddenConsultantLookup(consultants: Consultant[]): HiddenConsultantLookup {
  const names = new Set<string>();
  const emails = new Set<string>();
  consultants.forEach((c) => {
    if (c.hidden_from_statehead) {
      const cleanName = (c.name || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const cleanEmail = (c.email || '').trim().toLowerCase();
      if (cleanName) names.add(cleanName);
      if (cleanEmail && cleanEmail !== '-') emails.add(cleanEmail);
    }
  });
  return { names, emails };
}

export function isEntryItemFromHiddenConsultant(
  item: { consultantName?: string | null; consultantEmail?: string | null },
  lookup: HiddenConsultantLookup
): boolean {
  if (!lookup || (lookup.names.size === 0 && lookup.emails.size === 0)) return false;
  const iName = (item.consultantName || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const iEmail = (item.consultantEmail || '').trim().toLowerCase();
  if (iName && iName !== '-' && iName !== 'direct / walk-in' && iName !== 'direct walk-in' && lookup.names.has(iName)) {
    return true;
  }
  if (iEmail && iEmail !== '-' && lookup.emails.has(iEmail)) {
    return true;
  }
  return false;
}

export function isCustomerFromHiddenConsultant(
  customer: { consultant_name?: string | null; consultant_email?: string | null },
  lookup: HiddenConsultantLookup
): boolean {
  if (!lookup || (lookup.names.size === 0 && lookup.emails.size === 0)) return false;
  const cName = (customer.consultant_name || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const cEmail = (customer.consultant_email || '').trim().toLowerCase();
  if (cName && cName !== '-' && cName !== 'direct / walk-in' && cName !== 'direct walk-in' && lookup.names.has(cName)) {
    return true;
  }
  if (cEmail && cEmail !== '-' && lookup.emails.has(cEmail)) {
    return true;
  }
  return false;
}

export function normalizeEntryCategory(
  category?: string | null,
  product?: string | null
): 'Loan' | 'Insurance' | 'Forex' | 'Consultancy' | 'Investments' {
  const raw = (category || '').trim().toUpperCase();
  if (raw === 'LOAN' || raw === 'LOANS') return 'Loan';
  if (raw === 'INSURANCE') return 'Insurance';
  if (raw === 'FOREX') return 'Forex';
  if (raw === 'CONSULTANCY' || raw === 'CONSULTING') return 'Consultancy';
  if (raw === 'INVESTMENTS' || raw === 'INVESTMENT') return 'Investments';

  const prod = (product || '').trim().toLowerCase();
  if (prod.includes('forex') || prod.includes('remittance')) return 'Forex';
  if (prod.includes('insurance') || prod.includes('protector')) return 'Insurance';
  if (prod.includes('gst') || prod.includes('itr')) return 'Consultancy';
  if (prod.includes('mutual') || prod.includes('sip')) return 'Investments';
  return 'Loan';
}

export function filterEntriesForViewer(
  entries: BranchEntry[],
  lookup: HiddenConsultantLookup,
  hideHiddenConsultants: boolean
): BranchEntry[] {
  if (!hideHiddenConsultants || (lookup.names.size === 0 && lookup.emails.size === 0)) {
    return entries;
  }
  return entries.map((entry) => {
    const isAch = !entry.recordType || entry.recordType === 'achievement';
    if (!isAch || !Array.isArray(entry.items)) return entry;
    const visibleItems = entry.items.filter(
      (it) => !isEntryItemFromHiddenConsultant(it, lookup)
    );
    if (visibleItems.length === entry.items.length) return entry;
    const newTotal = visibleItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
    return {
      ...entry,
      items: visibleItems,
      totalAmount: newTotal,
    };
  });
}

const staticChannels: Channel[] = [
  'Aditya Birla', 'Axis Bank', 'Axis Finance', 'Bajaj Finserv', 'Bajaj Market',
  'Bandhan Bank', 'Cholamandalam', 'Finnable', 'SMFG India', 'HDFC BANK',
  'ICICI BANK', 'IDFC FIRST BANK', 'INCRED', 'INDUSIND BANK', 'L&T',
  'PIRAMAL CAPITAL', 'POONAWALA', 'TATA CAPITAL', 'YES BANK', 'INDIFI',
  'Credit SAISON', 'SLICE', 'ICICI Lombard', 'Niva Bupa', 'Tata AIG',
  'Manipal Cigna', 'Star Health', 'Care Health', 'SBI', 'Magma',
  'Galaxy Health', 'SIROI', 'Bank of Baroda', 'Punjab & Sind Bank', 'BANK OF INDIA'
].map((name, i) => ({ id: `ch-${i}`, name, business: 0 }));

const staticBranches: Branch[] = [
  { id: 'b1', name: 'Guwahati', managerName: 'Aroop Sharma', managerEmail: 'aroop.sharma@siroiforex.com', dailyProjection: 0, dailyAchievement: 0, monthlyTarget: 1500000 },
  { id: 'b2', name: 'Manipur', managerName: 'Ajay Waikhom', managerEmail: 'ajay.waikhom@siroiforex.com', dailyProjection: 0, dailyAchievement: 0, monthlyTarget: 900000 },
  { id: 'b3', name: 'Itanagar', managerName: 'Nobin Nani', managerEmail: 'nobin.nani@siroiforex.com', dailyProjection: 0, dailyAchievement: 0, monthlyTarget: 600000 },
  { id: 'b4', name: 'Nagaland & Mizoram', managerName: 'Ramesh Singh', managerEmail: 'ramesh@siroiforex.com', dailyProjection: 0, dailyAchievement: 0, monthlyTarget: 150000 },
];

const staticProducts: Omit<Product, 'business'>[] = [
  { id: 'p1', name: 'Personal Loan', category: 'Loan' },
  { id: 'p2', name: 'Business Loan', category: 'Loan' },
  { id: 'p3', name: 'Housing Loan/LAP', category: 'Loan' },
  { id: 'p3_2', name: 'MSME Working Capital', category: 'Loan' },
  { id: 'p3_3', name: 'MSME Term Loan', category: 'Loan' },
  { id: 'p4', name: 'Life Insurance', category: 'Insurance' },
  { id: 'p5', name: 'General Insurance', category: 'Insurance' },
  { id: 'p6', name: 'Livelong-Loan protector', category: 'Insurance' },
  { id: 'p7', name: 'Mutual Fund/SIP', category: 'Investments' },
  { id: 'p8', name: 'Retail forex sales', category: 'Forex' },
  { id: 'p8_2', name: 'Retail forex purchase', category: 'Forex' },
  { id: 'p8_3', name: 'Student Forex Card', category: 'Forex' },
  { id: 'p8_4', name: 'Private Forex Card', category: 'Forex' },
  { id: 'p8_5', name: 'Remittance', category: 'Forex' },
  { id: 'p9', name: 'GST filing', category: 'Consultancy' },
  { id: 'p10', name: 'ITR filing', category: 'Consultancy' }
];

interface DataState {
  products: Product[];
  channels: Channel[];
  branches: Branch[];
  entries: BranchEntry[];
  branchTargets: BranchTarget[];
  orgMembers: OrgMember[];
  consultants: Consultant[];
  hiddenConsultantLookup: HiddenConsultantLookup;
  isLoading: boolean;
  initSync: (role?: string, branchId?: string | null) => Promise<void>;
  unsubscribeSync: () => void;
  toggleConsultantVisibility: (consultantId: string, hidden: boolean) => Promise<boolean>;
  addChannel: (name: string) => void;
  deleteChannel: (id: string) => void;
  addProduct: (product: Omit<Product, 'id' | 'business'>) => void;
  deleteProduct: (id: string) => void;
  addBranch: (branch: Omit<Branch, 'id' | 'dailyAchievement'>) => void;
  deleteBranch: (id: string) => void;
  setBranchTarget: (branchId: string, monthYear: string, targetAmount: number, authorId: string, productTargets?: Record<string, number>) => Promise<boolean>;
  setBranchTargetsBatch: (monthYear: string, targets: Array<{ branchId: string; targetAmount: number }>, authorId?: string | null) => Promise<boolean>;
  refreshOrgMembers: () => Promise<void>;
  updateCommission: (entryId: string, itemIdx: number, updates: { payoutPercentage?: number, incomeRecordedDate?: string, commissionPercentage?: number, settlementStatus?: 'Not Settled' | 'Settled', settlementDate?: string }) => Promise<boolean>;
}

let globalSubscription: any = null;

export const useDataStore = create<DataState>((set, get) => ({
  products: staticProducts.map(p => ({ ...p, business: 0 })),
  channels: staticChannels,
  branches: staticBranches,
  entries: [],
  branchTargets: [],
  orgMembers: [],
  consultants: [],
  hiddenConsultantLookup: { names: new Set(), emails: new Set() },
  isLoading: true,
  toggleConsultantVisibility: async (consultantId: string, hidden: boolean) => {
    try {
      const { error } = await supabase
        .from('consultants')
        .update({ hidden_from_statehead: hidden })
        .eq('id', consultantId);
      if (error) throw error;

      set((state) => {
        const nextConsultants = state.consultants.map((c) =>
          c.id === consultantId ? { ...c, hidden_from_statehead: hidden } : c
        );
        return {
          consultants: nextConsultants,
          hiddenConsultantLookup: buildHiddenConsultantLookup(nextConsultants),
        };
      });
      return true;
    } catch (e) {
      console.error('Failed to toggle consultant visibility:', e);
      return false;
    }
  },
  refreshOrgMembers: async () => {
    try {
      const { data: orgData } = await supabase.from('org_nodes').select('id, name, branch');
      if (orgData) {
        const allOrgMembers = orgData.filter((m: any) => m.name).map((m: any) => ({
          id: m.id,
          name: m.name,
          branch: m.branch || null,
        }));
        set({ orgMembers: allOrgMembers });
      }
    } catch (e) {
      console.warn('Could not refresh org_nodes.', e);
    }
  },
  addChannel: () => {},
  deleteChannel: () => {},
  addProduct: () => {},
  deleteProduct: () => {},
  addBranch: () => {},
  deleteBranch: () => {},
  setBranchTarget: async (branchId, monthYear, targetAmount, authorId, productTargets) => {
      try {
          const existing = get().branchTargets.find(t => t.branchId === branchId && t.monthYear === monthYear);
          const resolvedProductTargets = productTargets !== undefined ? productTargets : existing?.productTargets;
          const payload: Record<string, unknown> = {
              branchId,
              monthYear,
              targetAmount,
              authorId: authorId || null,
          };
          if (resolvedProductTargets !== undefined) {
              payload.productTargets = resolvedProductTargets;
          }

          // Attempt to upsert the target
          const { error } = await supabase.from('branch_targets').upsert(
              payload,
              { onConflict: 'branchId,monthYear' }
          );
          if (error) {
              console.error("Error setting branch target:", error);
              return false;
          }
          
          // Refresh state locally
          set((state) => {
             const existingIndex = state.branchTargets.findIndex(t => t.branchId === branchId && t.monthYear === monthYear);
             if (existingIndex >= 0) {
                 const newTargets = [...state.branchTargets];
                 newTargets[existingIndex] = { ...newTargets[existingIndex], targetAmount, productTargets: resolvedProductTargets };
                 return { branchTargets: newTargets };
             } else {
                 return { branchTargets: [...state.branchTargets, { branchId, monthYear, targetAmount, productTargets: resolvedProductTargets }] };
             }
          });
          return true;
      } catch (e) {
          console.error("Exception setting branch target:", e);
          return false;
      }
  },
  setBranchTargetsBatch: async (monthYear, targets, authorId) => {
      try {
          const currentTargets = get().branchTargets;
          const rows = targets.map(({ branchId, targetAmount }) => {
              const existing = currentTargets.find(t => t.branchId === branchId && t.monthYear === monthYear);
              const row: Record<string, unknown> = {
                  branchId,
                  monthYear,
                  targetAmount,
                  authorId: authorId || null,
              };
              if (existing?.productTargets !== undefined) {
                  row.productTargets = existing.productTargets;
              }
              return row;
          });

          const { error } = await supabase.from('branch_targets').upsert(
              rows,
              { onConflict: 'branchId,monthYear' }
          );
          if (error) {
              console.error("Error saving branch targets batch:", error);
              return false;
          }

          set((state) => {
              const nextTargets = [...state.branchTargets];
              targets.forEach(({ branchId, targetAmount }) => {
                  const idx = nextTargets.findIndex(t => t.branchId === branchId && t.monthYear === monthYear);
                  if (idx >= 0) {
                      nextTargets[idx] = { ...nextTargets[idx], targetAmount };
                  } else {
                      nextTargets.push({ branchId, monthYear, targetAmount });
                  }
              });
              return { branchTargets: nextTargets };
          });
          return true;
      } catch (e) {
          console.error("Exception saving branch targets batch:", e);
          return false;
      }
  },
  updateCommission: async (entryId, itemIdx, updates) => {
      try {
          const { data, error } = await supabase.from('entries').select('*').eq('id', entryId).single();
          if (error || !data) throw error;
          
          const items = [...data.items];
          if (items[itemIdx]) {
              items[itemIdx] = { ...items[itemIdx], ...updates };
              
              const { error: updateError } = await supabase.from('entries').update({ items }).eq('id', entryId);
              if (updateError) throw updateError;
              
              set((state) => ({
                  entries: state.entries.map(e => e.id === entryId ? { ...e, items } : e)
              }));
              return true;
          }
          return false;
      } catch (e) {
          console.error("Error updating commission/settlement:", e);
          return false;
      }
  },

  initSync: async (role?: string, branchId?: string | null) => {
    if (globalSubscription) {
        supabase.removeChannel(globalSubscription);
        globalSubscription = null;
    }

    if (!role) {
        set({ isLoading: false });
        return;
    }

    if (role !== 'admin' && role !== 'statehead' && role !== 'manager') {
        set({ isLoading: false });
        return;
    }

    try {
      let allEntries: BranchEntry[] = [];
      let page = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
          let pageQuery = supabase.from('entries').select('*').range(page * pageSize, (page + 1) * pageSize - 1);
          if ((role === 'statehead' || role === 'manager') && branchId) {
              pageQuery = pageQuery.eq('branchId', branchId);
          }
          
          const { data, error } = await pageQuery;
          if (error) throw error;
          
          if (data && data.length > 0) {
              allEntries = [...allEntries, ...data] as any as BranchEntry[];
          }
          
          if (!data || data.length < pageSize) {
              hasMore = false;
          } else {
              page++;
          }
      }
      
      // Deduplicate entries to prevent double counting if accidental duplicates exist
      const uniqueEntries = new Map<string, BranchEntry>();
      allEntries.forEach(e => {
          const recType = !e.recordType || e.recordType === 'achievement' ? 'achievement' : 'projection';
          const key = `${e.branchId}_${e.entryDate}_${e.mode}_${recType}`;
          const existing = uniqueEntries.get(key);
          // If duplicate exists, prefer the one with more items (likely the one actively updated)
          if (!existing || (e.items && existing.items && e.items.length > existing.items.length)) {
              uniqueEntries.set(key, e);
          }
      });
      const initialEntries = Array.from(uniqueEntries.values());
      
      let allTargets: BranchTarget[] = [];
      try {
          const { data: targetData, error: targetError } = await supabase.from('branch_targets').select('*');
          if (!targetError && targetData) {
              allTargets = targetData as BranchTarget[];
          }
      } catch (e) {
          console.warn('Could not fetch branch_targets, table might not exist yet.', e);
      }
      
      // Fetch org members (staff list per branch)
      let allOrgMembers: OrgMember[] = [];
      try {
          const { data: orgData } = await supabase.from('org_nodes').select('id, name, branch');
          if (orgData) {
              allOrgMembers = orgData.filter((m: any) => m.name).map((m: any) => ({
                  id: m.id,
                  name: m.name,
                  branch: m.branch || null,
              }));
              set({ orgMembers: allOrgMembers });
          }
      } catch (e) {
          console.warn('Could not fetch org_nodes.', e);
      }

      const loadAndFilterConsultants = async (): Promise<HiddenConsultantLookup> => {
        let lookup: HiddenConsultantLookup = { names: new Set(), emails: new Set() };
        try {
          const { data: allApproved } = await supabase
            .from('consultants')
            .select('*')
            .eq('status', 'approved');
          if (allApproved) {
            const typedAll = allApproved as Consultant[];
            lookup = buildHiddenConsultantLookup(typedAll);

            let visibleConsultants = typedAll;
            if (role !== 'admin') {
              visibleConsultants = typedAll.filter((c) => !c.hidden_from_statehead);
              if (branchId) {
                const bName = staticBranches.find((b) => b.id === branchId)?.name;
                if (bName) {
                  const parts = bName.includes('&')
                    ? bName.split('&').map((p) => p.trim().toLowerCase())
                    : [bName.toLowerCase()];
                  visibleConsultants = visibleConsultants.filter((c) => {
                    const ab = (c.associated_branch || '').toLowerCase();
                    const st = (c.state || '').toLowerCase();
                    return parts.some((p) => ab.includes(p) || st.includes(p));
                  });
                }
              }
            }
            set({ consultants: visibleConsultants, hiddenConsultantLookup: lookup });
          }
        } catch (e) {
          console.warn('Could not fetch consultants.', e);
        }
        return lookup;
      };

      let latestHiddenLookup = await loadAndFilterConsultants();
      const shouldHideConsultantBusiness = role !== 'admin';
      
      const computeStats = (entries: BranchEntry[], targets: BranchTarget[], lookup: HiddenConsultantLookup) => {
        // Deduplicate entries safely inside computeStats to catch any realtime insertion overlaps
        const uniqueEntriesMap = new Map<string, BranchEntry>();
        entries.forEach(e => {
            const recType = !e.recordType || e.recordType === 'achievement' ? 'achievement' : 'projection';
            const key = `${e.branchId}_${e.entryDate}_${e.mode}_${recType}`;
            const existing = uniqueEntriesMap.get(key);
            if (!existing || (e.items && existing.items && e.items.length > existing.items.length)) {
                uniqueEntriesMap.set(key, e);
            }
        });
        const dedupedEntries = Array.from(uniqueEntriesMap.values()).map((entry) => {
            const isAch = !entry.recordType || entry.recordType === 'achievement';
            if (!isAch || !Array.isArray(entry.items)) return entry;
            return {
                ...entry,
                items: entry.items.map((it) => ({
                    ...it,
                    category: normalizeEntryCategory(it.category, it.product),
                })),
            };
        });
        const validEntries = filterEntriesForViewer(dedupedEntries, lookup, shouldHideConsultantBusiness);

        const productBusiness: Record<string, number> = {};
        const branchAchievements: Record<string, number> = {};
        const branchProjections: Record<string, number> = {};
        const channelBusiness: Record<string, number> = {};
        
        // Use today's date for daily projections check
        const todayStr = new Date().toISOString().split('T')[0];
        
        validEntries.forEach(entry => {
            const isAchievement = !entry.recordType || entry.recordType === 'achievement';
            const isProjection = entry.recordType === 'projection';
            
            if (isAchievement) {
                branchAchievements[entry.branchId] = (branchAchievements[entry.branchId] || 0) + entry.totalAmount;
                
                entry.items.forEach(item => {
                    productBusiness[item.product] = (productBusiness[item.product] || 0) + item.amount;
                    channelBusiness[item.channel] = (channelBusiness[item.channel] || 0) + item.amount;
                });
            } else if (isProjection && entry.entryDate === todayStr) {
                // If it's a projection for today, sum it up
                branchProjections[entry.branchId] = (branchProjections[entry.branchId] || 0) + entry.totalAmount;
            }
        });

        set((state) => ({
            entries: validEntries,
            branches: state.branches.map(b => ({ 
                ...b, 
                dailyAchievement: branchAchievements[b.id] || 0,
                dailyProjection: branchProjections[b.id] !== undefined ? branchProjections[b.id] : b.dailyProjection
            })),
            products: state.products.map(p => ({ ...p, business: productBusiness[p.name] || 0 })),
            channels: state.channels.map(c => ({ ...c, business: channelBusiness[c.name] || 0 })),
            branchTargets: targets,
            isLoading: false
        }));
      };

      computeStats((initialEntries || []) as any as BranchEntry[], allTargets, latestHiddenLookup);

      const refreshAllEntriesAndStats = async () => {
        latestHiddenLookup = await loadAndFilterConsultants();
        let refreshQuery = supabase.from('entries').select('*');
        if ((role === 'statehead' || role === 'manager') && branchId) {
          refreshQuery = refreshQuery.eq('branchId', branchId);
        }
        const { data: refreshedEntries } = await refreshQuery;

        let refreshedTargets: BranchTarget[] = [];
        try {
          const { data: targetData } = await supabase.from('branch_targets').select('*');
          if (targetData) refreshedTargets = targetData as BranchTarget[];
        } catch (e) {}

        if (refreshedEntries) {
          computeStats(refreshedEntries as any as BranchEntry[], refreshedTargets, latestHiddenLookup);
        }
      };

      // Subscribe to changes on both entries and consultants
      const channelName = `entries_changes_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      globalSubscription = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'entries' },
          async () => {
            await refreshAllEntriesAndStats();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'consultants' },
          async () => {
            await refreshAllEntriesAndStats();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'branch_targets' },
          async () => {
            await refreshAllEntriesAndStats();
          }
        )
        .subscribe();

    } catch (error) {
      console.error("Supabase sync error:", error);
      set({ isLoading: false });
    }
  },
  
  unsubscribeSync: () => {
      if (globalSubscription) {
          supabase.removeChannel(globalSubscription);
          globalSubscription = null;
      }
  }
}));
