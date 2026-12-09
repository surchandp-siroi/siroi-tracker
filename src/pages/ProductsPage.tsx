import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { useDataStore, filterEntriesForViewer, type ProductCategory } from '@/store/useDataStore';
import { useAuthStore } from '@/store/useAuthStore';
import { StatCards, type Stat } from '@/components/application/dashboard/stat-cards';
import { Chip } from '@/components/base/badges/chip';
import { Button as BuiButton } from '@/components/base/buttons/button';
import { InputBase } from '@/components/base/input/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@/components/base/segmented-control/segmented-control';
import { Select, SelectItem } from '@/components/base/select/select';
import { Switch } from '@/components/base/switch/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from '@/components/base/table/table';
import { ChevronSortDown } from '@/components/foundations/icons/chevrons';
import { DatePicker } from '@/components/ui/date-picker';
import { cx } from '@/utils/cx';
import {
  RiBankCard2Line,
  RiBankCardLine,
  RiBankLine,
  RiBarChart2Fill,
  RiBox3Line,
  RiBriefcase4Line,
  RiCoinsLine,
  RiCurrencyLine,
  RiExchangeDollarLine,
  RiFileCheckLine,
  RiFileTextLine,
  RiFlashlightFill,
  RiFocus3Fill,
  RiHeartPulseLine,
  RiHome4Line,
  RiLineChartLine,
  RiSearchLine,
  RiSendPlaneLine,
  RiShieldCheckLine,
  RiShieldUserLine,
  RiTrophyFill,
  RiUser3Line,
} from '@remixicon/react';

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
type SortField = 'name' | 'category' | 'mtd' | 'ftd' | 'count' | 'share';
type SortDirection = 'asc' | 'desc';

interface CategoryMeta {
  id: ProductCategory;
  title: string;
  barColorVar: string;
  chipColor: 'blue' | 'orange' | 'lime' | 'cyan' | 'purple';
  icon: IconComponent;
}

const CATEGORY_META: CategoryMeta[] = [
  {
    id: 'Loan',
    title: 'Loan Portfolio',
    barColorVar: 'var(--color-chart-1)',
    chipColor: 'cyan',
    icon: RiBankLine,
  },
  {
    id: 'Forex',
    title: 'Forex Services',
    barColorVar: 'var(--color-chart-2)',
    chipColor: 'lime',
    icon: RiExchangeDollarLine,
  },
  {
    id: 'Insurance',
    title: 'Insurance Plans',
    barColorVar: 'var(--color-chart-3)',
    chipColor: 'orange',
    icon: RiShieldCheckLine,
  },
  {
    id: 'Consultancy',
    title: 'Consulting',
    barColorVar: 'var(--color-chart-4)',
    chipColor: 'blue',
    icon: RiFileTextLine,
  },
  {
    id: 'Investments',
    title: 'Investments',
    barColorVar: 'var(--color-chart-5)',
    chipColor: 'purple',
    icon: RiLineChartLine,
  },
];

const PRODUCT_ICON_MAP: Record<string, IconComponent> = {
  'Personal Loan': RiUser3Line,
  'Business Loan': RiBriefcase4Line,
  'Housing Loan/LAP': RiHome4Line,
  'MSME Working Capital': RiCoinsLine,
  'MSME Term Loan': RiBankLine,
  'Life Insurance': RiHeartPulseLine,
  'General Insurance': RiShieldCheckLine,
  'Livlong Loan Protector': RiShieldUserLine,
  'Mutual Fund/SIP': RiLineChartLine,
  'Retail forex sales': RiExchangeDollarLine,
  'Retail forex purchase': RiCurrencyLine,
  'Student Forex Card': RiBankCardLine,
  'Private Forex Card': RiBankCard2Line,
  'Remittance': RiSendPlaneLine,
  'GST filing': RiFileTextLine,
  'ITR filing': RiFileCheckLine,
};

function formatInr(amount: number): string {
  const abs = Math.round(Math.abs(amount)).toLocaleString('en-IN');
  return amount < 0 ? `−₹${abs}` : `₹${abs}`;
}

function getCountLabel(category: string, count: number): string {
  switch (category) {
    case 'Loan':
      return `${count} ${count === 1 ? 'Case' : 'Cases'}`;
    case 'Insurance':
      return `${count} ${count === 1 ? 'Policy' : 'Policies'}`;
    case 'Forex':
      return `${count} ${count === 1 ? 'Txn' : 'Txns'}`;
    case 'Investments':
      return `${count} ${count === 1 ? 'SIP/MF' : 'SIP/MFs'}`;
    default:
      return `${count} ${count === 1 ? 'Record' : 'Records'}`;
  }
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

export default function ProductsPage() {
  const { products, branches, entries, hiddenConsultantLookup } = useDataStore();
  const { user, activePerspective } = useAuthStore();
  const isViewerManager =
    user?.role === 'manager' || user?.role === 'statehead' || activePerspective === 'manager';

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [viewMode, setViewMode] = useState<'achievement' | 'projection'>('achievement');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProductCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showZeroVolume, setShowZeroVolume] = useState(false);
  const [sortField, setSortField] = useState<SortField>('mtd');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const dateObj = new Date(selectedDate + 'T00:00:00');
  const selectedMonth = dateObj.getMonth();
  const selectedYear = dateObj.getFullYear();
  const isNewFY = selectedMonth >= 3;
  const fyStart = isNewFY ? selectedYear : selectedYear - 1;
  const fyEnd = (fyStart + 1).toString().slice(-2);
  const financialYear = `FY ${fyStart}-${fyEnd}`;
  const selectedMonthLabel = dateObj.toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const {
    ftdAchievement,
    mtdAchievement,
    ytdAchievement,
    productAchievement,
    productFtdAchievement,
    categoryAchievement,
    ftdProjection,
    mtdProjection,
    ytdProjection,
    productProjection,
    productFtdProjection,
    categoryProjection,
    productAchievementCount,
    productProjectionCount,
    categoryAchievementCount,
    categoryProjectionCount,
  } = useMemo(() => {
    let ftdA = 0;
    let mtdA = 0;
    let ytdA = 0;
    let ftdP = 0;
    let mtdP = 0;
    let ytdP = 0;

    const mapA: Record<string, number> = {};
    const mapFtdA: Record<string, number> = {};
    const catMapA: Record<string, number> = {};
    const mapP: Record<string, number> = {};
    const mapFtdP: Record<string, number> = {};
    const catMapP: Record<string, number> = {};

    const mapACount: Record<string, number> = {};
    const catMapACount: Record<string, number> = {};
    const mapPCount: Record<string, number> = {};
    const catMapPCount: Record<string, number> = {};

    const sd = new Date(selectedDate);
    const sdYear = sd.getFullYear();
    const sdMonth = sd.getMonth();
    const sdIsNewFY = sdMonth >= 3;
    const sdFyStart = sdIsNewFY ? sdYear : sdYear - 1;

    const validEntries = filterEntriesForViewer(
      entries.filter((e) => !e.isDeleted),
      hiddenConsultantLookup,
      isViewerManager
    );

    validEntries.forEach((entry) => {
      const branchMatch = selectedBranch === 'all' || entry.branchId === selectedBranch;
      if (!branchMatch) return;

      const isProj = entry.recordType === 'projection';
      const isAch = !entry.recordType || entry.recordType === 'achievement';

      const entryProj = isProj
        ? entry.items.reduce(
            (sum, i) =>
              sum + (i.category === 'Forex' || i.category === 'Consultancy' ? 0 : Number(i.amount) || 0),
            0
          )
        : 0;
      const entryAch = isAch
        ? entry.items.reduce((sum, item) => {
            let amt = 0;
            const cat = item.category || 'Loan';
            if (cat === 'Loan') amt = Number(item.disbursedAmount) || 0;
            else if (cat === 'Insurance')
              amt = item.fileStatus === 'Issued' ? Number(item.amount) || 0 : 0;
            else if (cat === 'Investments' || cat === 'Forex' || cat === 'Consultancy')
              amt = Number(item.disbursedAmount) || Number(item.amount) || 0;
            else amt = Number(item.disbursedAmount) || Number(item.amount) || 0;
            return sum + amt;
          }, 0)
        : 0;

      const ed = new Date(entry.entryDate);
      const edYear = ed.getFullYear();
      const edMonth = ed.getMonth();
      const edIsNewFY = edMonth >= 3;
      const edFyStart = edIsNewFY ? edYear : edYear - 1;

      if (edFyStart === sdFyStart && ed <= sd) {
        ytdA += entryAch;
        ytdP += entryProj;

        if (edMonth === sdMonth && edYear === sdYear) {
          mtdA += entryAch;
          mtdP += entryProj;
          const isFtd = entry.entryDate === selectedDate;

          entry.items.forEach((item) => {
            const projAmt =
              item.category === 'Forex' || item.category === 'Consultancy'
                ? 0
                : Number(item.amount) || 0;

            let achAmt = 0;
            const cat = item.category || 'Loan';
            if (cat === 'Loan') achAmt = Number(item.disbursedAmount) || 0;
            else if (cat === 'Insurance')
              achAmt = item.fileStatus === 'Issued' ? Number(item.amount) || 0 : 0;
            else if (cat === 'Investments' || cat === 'Forex' || cat === 'Consultancy')
              achAmt = Number(item.disbursedAmount) || Number(item.amount) || 0;
            else achAmt = Number(item.disbursedAmount) || Number(item.amount) || 0;

            if (item.product && item.product !== 'Grouped') {
              let mappedProduct = item.product.trim();
              if (mappedProduct === 'Mortgage' || mappedProduct === 'Home Loan')
                mappedProduct = 'Housing Loan/LAP';
              else if (
                mappedProduct === 'SIP & Mutual Fund' ||
                mappedProduct === 'Mutual Fund / SIP'
              )
                mappedProduct = 'Mutual Fund/SIP';

              if (isAch) {
                mapA[mappedProduct] = (mapA[mappedProduct] || 0) + achAmt;
                if (achAmt > 0) mapACount[mappedProduct] = (mapACount[mappedProduct] || 0) + 1;
                if (isFtd) mapFtdA[mappedProduct] = (mapFtdA[mappedProduct] || 0) + achAmt;
              }
              if (isProj) {
                mapP[mappedProduct] = (mapP[mappedProduct] || 0) + projAmt;
                if (projAmt > 0) mapPCount[mappedProduct] = (mapPCount[mappedProduct] || 0) + 1;
                if (isFtd) mapFtdP[mappedProduct] = (mapFtdP[mappedProduct] || 0) + projAmt;
              }
            }
            if (item.category) {
              if (isAch) {
                catMapA[item.category] = (catMapA[item.category] || 0) + achAmt;
                if (achAmt > 0)
                  catMapACount[item.category] = (catMapACount[item.category] || 0) + 1;
              }
              if (isProj) {
                catMapP[item.category] = (catMapP[item.category] || 0) + projAmt;
                if (projAmt > 0)
                  catMapPCount[item.category] = (catMapPCount[item.category] || 0) + 1;
              }
            }
          });

          if (isFtd) {
            ftdA += entryAch;
            ftdP += entryProj;
          }
        }
      }
    });

    return {
      ftdAchievement: ftdA,
      mtdAchievement: mtdA,
      ytdAchievement: ytdA,
      productAchievement: mapA,
      productFtdAchievement: mapFtdA,
      categoryAchievement: catMapA,
      ftdProjection: ftdP,
      mtdProjection: mtdP,
      ytdProjection: ytdP,
      productProjection: mapP,
      productFtdProjection: mapFtdP,
      categoryProjection: catMapP,
      productAchievementCount: mapACount,
      productProjectionCount: mapPCount,
      categoryAchievementCount: catMapACount,
      categoryProjectionCount: catMapPCount,
    };
  }, [entries, selectedDate, selectedBranch, hiddenConsultantLookup, isViewerManager]);

  let target = ftdProjection;
  if (target === 0) {
    target = branches
      .filter((b) => selectedBranch === 'all' || b.id === selectedBranch)
      .filter((b) => b.name !== 'Test Branch' && b.name !== 'HO')
      .reduce((acc, b) => acc + b.dailyProjection, 0);
  }
  const achvPctNum = target > 0 ? (ftdAchievement / target) * 100 : 0;
  const achvPct = target > 0 ? achvPctNum.toFixed(1) : '0.0';
  const ftdGap = ftdAchievement - target;

  const currentFTD = viewMode === 'achievement' ? ftdAchievement : ftdProjection;
  const currentMTD = viewMode === 'achievement' ? mtdAchievement : mtdProjection;
  const currentYTD = viewMode === 'achievement' ? ytdAchievement : ytdProjection;
  const productData = viewMode === 'achievement' ? productAchievement : productProjection;
  const productFtdData =
    viewMode === 'achievement' ? productFtdAchievement : productFtdProjection;
  const categoryData = viewMode === 'achievement' ? categoryAchievement : categoryProjection;
  const productCountData =
    viewMode === 'achievement' ? productAchievementCount : productProjectionCount;
  const categoryCountData =
    viewMode === 'achievement' ? categoryAchievementCount : categoryProjectionCount;

  const totalCategoryMtd = useMemo(
    () => CATEGORY_META.reduce((sum, c) => sum + (categoryData[c.id] || 0), 0),
    [categoryData]
  );

  const totalCategoryCount = useMemo(
    () => CATEGORY_META.reduce((sum, c) => sum + (categoryCountData[c.id] || 0), 0),
    [categoryCountData]
  );

  const sortedCategories = useMemo(() => {
    return CATEGORY_META.map((meta) => {
      const total = categoryData[meta.id] || 0;
      const count = categoryCountData[meta.id] || 0;
      const share = totalCategoryMtd > 0 ? (total / totalCategoryMtd) * 100 : 0;
      return { ...meta, total, count, share };
    }).sort((a, b) => b.total - a.total);
  }, [categoryData, categoryCountData, totalCategoryMtd]);

  const activeCategoriesCount = sortedCategories.filter((c) => c.total > 0).length;

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' || field === 'category' ? 'asc' : 'desc');
    }
  };

  const productRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const rows = products
      .filter((p) => selectedCategory === 'all' || p.category === selectedCategory)
      .map((p) => {
        const mtd = productData[p.name] || 0;
        const ftd = productFtdData[p.name] || 0;
        const count = productCountData[p.name] || 0;
        const share = totalCategoryMtd > 0 ? (mtd / totalCategoryMtd) * 100 : 0;
        const meta = CATEGORY_META.find((c) => c.id === p.category) || CATEGORY_META[0];
        const Icon = PRODUCT_ICON_MAP[p.name] || meta.icon;
        return {
          id: p.id,
          name: p.name,
          category: p.category,
          categoryTitle: meta.title,
          barColorVar: meta.barColorVar,
          chipColor: meta.chipColor,
          Icon,
          mtd,
          ftd,
          count,
          share,
        };
      })
      .filter((row) => (showZeroVolume ? true : row.mtd > 0 || row.ftd > 0 || row.count > 0))
      .filter((row) => {
        if (!query) return true;
        return (
          row.name.toLowerCase().includes(query) ||
          row.categoryTitle.toLowerCase().includes(query) ||
          row.category.toLowerCase().includes(query)
        );
      });

    rows.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'category') cmp = a.categoryTitle.localeCompare(b.categoryTitle);
      else if (sortField === 'mtd') cmp = a.mtd - b.mtd;
      else if (sortField === 'ftd') cmp = a.ftd - b.ftd;
      else if (sortField === 'count') cmp = a.count - b.count;
      else if (sortField === 'share') cmp = a.share - b.share;
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return rows;
  }, [
    products,
    selectedCategory,
    productData,
    productFtdData,
    productCountData,
    totalCategoryMtd,
    showZeroVolume,
    searchQuery,
    sortField,
    sortDir,
  ]);

  const kpiStats: Stat[] = [
    {
      icon: RiFlashlightFill,
      label: viewMode === 'achievement' ? 'FTD Acquired' : 'FTD Projected',
      value: formatInr(currentFTD),
      caption:
        viewMode === 'achievement' ? `Target ${formatInr(target)}` : 'Daily projection',
      delta: `${achvPct}%`,
      deltaColor:
        achvPctNum >= 100 ? 'lime' : achvPctNum > 0 ? 'neutral' : 'rose',
      tone: 'teal',
      hint: 'For-the-day volume recorded on the selected date compared against the daily projection target.',
    },
    {
      icon: RiBarChart2Fill,
      label: 'MTD Volume',
      value: formatInr(currentMTD),
      caption: selectedMonthLabel,
      delta: `${totalCategoryCount} ${totalCategoryCount === 1 ? 'record' : 'records'}`,
      deltaColor: totalCategoryCount > 0 ? 'lime' : 'neutral',
      tone: 'teal',
      hint: 'Cumulative month-to-date business volume across all product categories up to the selected date.',
    },
    {
      icon: RiTrophyFill,
      label: 'YTD Bookings',
      value: formatInr(currentYTD),
      caption: `${financialYear} cumulative`,
      delta: `${activeCategoriesCount}/${CATEGORY_META.length} active`,
      deltaColor: activeCategoriesCount > 0 ? 'lime' : 'neutral',
      tone: 'teal',
      hint: `Fiscal year-to-date cumulative bookings for ${financialYear} through the selected date.`,
    },
    {
      icon: RiFocus3Fill,
      label: 'FTD Target Gap',
      value: `${ftdGap > 0 ? '+' : ''}${formatInr(ftdGap)}`,
      caption: `Achv. ${achvPct}% vs target`,
      delta: ftdGap >= 0 ? 'Over Achieved' : 'Shortfall',
      deltaColor: ftdGap >= 0 ? 'lime' : 'rose',
      tone: 'teal',
      hint: 'Difference between FTD achieved volume and the FTD projection target.',
    },
  ];

  const displayBranches = branches.filter((b) => b.name !== 'Test Branch' && b.name !== 'HO');

  const formattedClock = `${currentTime.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })} · ${currentTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })}`;

  return (
    <div className="w-full space-y-6">
      {/* Top Page Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-title-1-semibold text-text-primary">Product Offerings</h1>
            <Chip variant="subtle" color="neutral">
              {financialYear}
            </Chip>
          </div>
          <p className="text-body-regular text-text-tertiary tabular-nums">
            {formattedClock}
          </p>
        </div>

        {/* Header Controls: Mode Switch, Branch Select, DatePicker */}
        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            aria-label="Portfolio view mode"
            selectedKeys={new Set([viewMode])}
            onSelectionChange={(keys) => {
              const next = [...keys][0];
              if (next === 'achievement' || next === 'projection') {
                setViewMode(next);
              }
            }}
          >
            <SegmentedControlItem id="achievement">Achieved</SegmentedControlItem>
            <SegmentedControlItem id="projection">Projected</SegmentedControlItem>
          </SegmentedControl>

          <Select
            aria-label="Filter by branch"
            popoverClassName="min-w-48"
            selectedKey={selectedBranch}
            onSelectionChange={(k) => setSelectedBranch(String(k))}
          >
            <SelectItem id="all" textValue="Consolidated">
              Consolidated
            </SelectItem>
            {displayBranches.map((b) => (
              <SelectItem key={b.id} id={b.id} textValue={b.name}>
                {b.name}
              </SelectItem>
            ))}
          </Select>

          <div className="shrink-0">
            <DatePicker
              value={selectedDate}
              onChange={(_, dateStr) => {
                if (dateStr) setSelectedDate(dateStr);
              }}
              captionLayout="dropdown"
              buttonClassName="h-9 rounded-2lg border border-border-button-default bg-background-primary-default px-3 text-body-medium text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover"
            />
          </div>
        </div>
      </div>

      {/* BoardUI KPI Stat Cards */}
      <StatCards variant="footer" stats={kpiStats} columns={4} />

      {/* Category Distribution Summary Card */}
      <section className="flex w-full flex-col gap-4 rounded-2xl border border-border-button-default bg-background-secondary-default p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-headline-medium text-text-primary">Category Mix</h2>
            <p className="text-body-regular text-text-tertiary">
              {selectedMonthLabel} · Click a category to filter offerings below
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selectedCategory !== 'all' && (
              <BuiButton
                variant="secondary"
                size="small"
                onClick={() => setSelectedCategory('all')}
              >
                Clear filter
              </BuiButton>
            )}
            <Chip variant="subtle" color="neutral" className="tabular-nums">
              MTD: {formatInr(totalCategoryMtd)}
            </Chip>
          </div>
        </div>

        {/* Stacked Category Share Bar */}
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-chart-track">
          {sortedCategories.map((cat) =>
            cat.share > 0 ? (
              <div
                key={cat.id}
                title={`${cat.title}: ${formatInr(cat.total)} (${cat.share.toFixed(1)}%)`}
                className="h-full transition-[width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] first:rounded-s-full last:rounded-e-full"
                style={{
                  width: `${Math.max(1.5, cat.share)}%`,
                  backgroundColor: cat.barColorVar,
                  opacity:
                    selectedCategory === 'all' || selectedCategory === cat.id ? 1 : 0.28,
                }}
              />
            ) : null
          )}
        </div>

        {/* 5 Category Summary Tiles */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {sortedCategories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  setSelectedCategory((prev) => (prev === cat.id ? 'all' : cat.id))
                }
                aria-pressed={isSelected}
                className={cx(
                  'flex min-w-0 cursor-pointer flex-col items-start gap-2 rounded-2lg border bg-background-inner-default p-3.5 text-start shadow-card transition-[background-color,border-color,opacity] duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  isSelected
                    ? 'border-accent-500 bg-background-primary-default'
                    : 'border-border-button-default hover:border-border-button-hover hover:bg-background-primary-hover',
                  selectedCategory !== 'all' && !isSelected && 'opacity-65'
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.barColorVar }}
                      aria-hidden
                    />
                    <span className="truncate text-body-medium text-text-secondary">
                      {cat.title}
                    </span>
                  </div>
                  <span className="shrink-0 text-caption-1-semibold text-text-tertiary tabular-nums">
                    {cat.share.toFixed(cat.share > 0 && cat.share < 10 ? 1 : 0)}%
                  </span>
                </div>

                <div className="flex w-full flex-col gap-0.5">
                  <span className="truncate text-title-3-semibold text-text-primary tabular-nums">
                    {formatInr(cat.total)}
                  </span>
                  <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                    {getCountLabel(cat.id, cat.count)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Product Offerings Breakdown Table */}
      <section className="flex w-full flex-col overflow-hidden rounded-2xl border border-border-table bg-background-primary-default">
        {/* BoardUI Table Toolbar */}
        <div className="flex w-full flex-col items-start gap-3 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col justify-center gap-0.5">
            <p className="text-body-regular whitespace-nowrap text-text-tertiary">
              Product Breakdown
            </p>
            <p className="text-body-medium whitespace-nowrap text-text-primary tabular-nums">
              {productRows.length} {productRows.length === 1 ? 'offering' : 'offerings'}
              {selectedCategory !== 'all'
                ? ` in ${CATEGORY_META.find((c) => c.id === selectedCategory)?.title}`
                : ''}
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 lg:w-auto lg:justify-end">
            <div className="flex items-center gap-2 pe-1">
              <Switch
                isSelected={showZeroVolume}
                onChange={setShowZeroVolume}
                aria-label="Show zero-volume offerings"
              >
                <span className="text-body-2-medium text-text-secondary">
                  Show inactive
                </span>
              </Switch>
            </div>

            <Select
              aria-label="Filter by category"
              popoverClassName="min-w-44"
              selectedKey={selectedCategory}
              onSelectionChange={(k) => setSelectedCategory(k as 'all' | ProductCategory)}
            >
              <SelectItem id="all" textValue="All categories">
                All categories
              </SelectItem>
              {CATEGORY_META.map((cat) => (
                <SelectItem key={cat.id} id={cat.id} textValue={cat.title}>
                  {cat.title}
                </SelectItem>
              ))}
            </Select>

            <InputBase
              aria-label="Search product offerings"
              placeholder="Search product..."
              leadingIcon={RiSearchLine}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              fieldClassName="min-w-[180px] flex-1 rounded-full bg-background-secondary-default sm:w-[210px] sm:min-w-0 sm:flex-none"
              className="text-body-medium"
            />
          </div>
        </div>

        {/* BoardUI Accessible Table */}
        <Table aria-label="Product offerings breakdown" size="md" selectionMode="none" className="w-full min-w-[760px] [&_th:first-child]:ps-5 [&_td:first-child]:ps-5 [&_th:last-child]:pe-5 [&_td:last-child]:pe-5">
          <TableHeader>
            <TableColumn id="product" isRowHeader className="min-w-[240px]">
              <button
                type="button"
                onClick={() => toggleSort('name')}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-text-tertiary transition-colors hover:text-text-secondary"
              >
                Product
                <SortChevron active={sortField === 'name'} dir={sortDir} />
              </button>
            </TableColumn>

            <TableColumn id="category" className="min-w-[160px]">
              <button
                type="button"
                onClick={() => toggleSort('category')}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-text-tertiary transition-colors hover:text-text-secondary"
              >
                Category
                <SortChevron active={sortField === 'category'} dir={sortDir} />
              </button>
            </TableColumn>

            <TableColumn id="mtd" className="min-w-[150px]">
              <button
                type="button"
                onClick={() => toggleSort('mtd')}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-text-tertiary transition-colors hover:text-text-secondary"
              >
                MTD Volume
                <SortChevron active={sortField === 'mtd'} dir={sortDir} />
              </button>
            </TableColumn>

            <TableColumn id="ftd" className="min-w-[140px]">
              <button
                type="button"
                onClick={() => toggleSort('ftd')}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-text-tertiary transition-colors hover:text-text-secondary"
              >
                FTD Volume
                <SortChevron active={sortField === 'ftd'} dir={sortDir} />
              </button>
            </TableColumn>

            <TableColumn id="count" className="min-w-[120px]">
              <button
                type="button"
                onClick={() => toggleSort('count')}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-text-tertiary transition-colors hover:text-text-secondary"
              >
                Records
                <SortChevron active={sortField === 'count'} dir={sortDir} />
              </button>
            </TableColumn>

            <TableColumn id="share" className="min-w-[180px]">
              <button
                type="button"
                onClick={() => toggleSort('share')}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-text-tertiary transition-colors hover:text-text-secondary"
              >
                Share of MTD
                <SortChevron active={sortField === 'share'} dir={sortDir} />
              </button>
            </TableColumn>
          </TableHeader>

          <TableBody
            renderEmptyState={() => (
              <div className="flex h-48 flex-col items-center justify-center gap-3 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-background-secondary-default text-foreground-icon-tertiary">
                  <RiBox3Line className="size-5" aria-hidden />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-body-medium text-text-primary">
                    No active offerings for this selection
                  </p>
                  <p className="text-body-regular text-text-tertiary">
                    Switch filters or toggle &ldquo;Show inactive&rdquo; to browse all catalog products.
                  </p>
                </div>
                {!showZeroVolume && (
                  <BuiButton
                    variant="secondary"
                    size="small"
                    onClick={() => setShowZeroVolume(true)}
                  >
                    Show all catalog products
                  </BuiButton>
                )}
              </div>
            )}
          >
            {productRows.map((row) => (
              <TableRow
                key={row.id}
                id={row.id}
                className="hover:bg-background-secondary-default/60"
              >
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border-button-default bg-background-secondary-default text-foreground-icon-secondary">
                      <row.Icon className="size-4" aria-hidden />
                    </span>
                    <span className="text-body-medium text-text-primary">{row.name}</span>
                  </div>
                </TableCell>

                <TableCell>
                  <Chip variant="subtle" color={row.chipColor}>
                    {row.categoryTitle}
                  </Chip>
                </TableCell>

                <TableCell className="whitespace-nowrap">
                  <span
                    className={cx(
                      'text-body-medium tabular-nums',
                      row.mtd > 0 ? 'text-text-primary' : 'text-text-tertiary'
                    )}
                  >
                    {formatInr(row.mtd)}
                  </span>
                </TableCell>

                <TableCell className="whitespace-nowrap">
                  <span
                    className={cx(
                      'text-body-regular tabular-nums',
                      row.ftd > 0 ? 'text-text-secondary' : 'text-text-tertiary'
                    )}
                  >
                    {row.ftd > 0 ? formatInr(row.ftd) : '—'}
                  </span>
                </TableCell>

                <TableCell className="whitespace-nowrap">
                  <Chip variant="subtle" color="neutral" className="tabular-nums">
                    {getCountLabel(row.category, row.count)}
                  </Chip>
                </TableCell>

                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <div className="relative h-2 min-w-[72px] flex-1 overflow-hidden rounded-full bg-chart-track">
                      <div
                        className="absolute inset-y-0 start-0 rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          width: `${row.share > 0 ? Math.min(100, Math.max(3, row.share)) : 0}%`,
                          backgroundColor: row.barColorVar,
                        }}
                      />
                    </div>
                    <span className="min-w-[44px] text-end text-caption-1-semibold text-text-secondary tabular-nums">
                      {row.share.toFixed(1)}%
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
