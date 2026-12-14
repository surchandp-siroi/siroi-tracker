import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Focusable } from 'react-aria-components';
import {
    RiArrowRightLine,
    RiBarChart2Fill,
    RiCalendarEventLine,
    RiCustomerService2Line,
    RiFlagFill,
    RiFocus3Fill,
    RiHistoryLine,
    RiInformationFill,
    RiTrophyFill,
} from '@remixicon/react';
import type { RemixiconComponentType } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button as BuiButton } from '@/components/base/buttons/button';
import { ProgressBar } from '@/components/base/progress/progress';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { useDataStore, normalizeEntryCategory } from '@/store/useDataStore';
import { cx } from '@/utils/cx';

export interface TerminalDailySummary {
    targetLabel: string;
    targetAmount: number;
    totalsLabel: string;
    isInsurance: boolean;
    metricLogin: number;
    metricDisbursed: number;
    insuranceIssued: number;
    insuranceNotIssued: number;
}

interface EntryTopRowProps {
    timeContext: 'MTD' | 'YTD';
    dateStr?: string;
    branchId?: string | null;
    branchName?: string | null;
    fallbackMonthlyTarget?: number;
    mode?: 'daily' | 'monthly';
    showAuditLogsButton?: boolean;
    showDashboardButton?: boolean;
    terminalSummary: TerminalDailySummary;
    notificationSlot?: ReactNode;
    bulkUploadSlot?: ReactNode;
    onOpenHelpChat?: () => void;
    onOpenAuditLogs: () => void;
    onNavigateDashboard: () => void;
}

const LiveDateTime = memo(() => {
    const [formatted, setFormatted] = useState(() => {
        const now = new Date();
        const datePart = now.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
        const timePart = now.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
        return `${datePart}, ${timePart}`;
    });

    useEffect(() => {
        const timer = setInterval(() => {
            const now = new Date();
            const datePart = now.toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
            });
            const timePart = now.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
            });
            setFormatted(`${datePart}, ${timePart}`);
        }, 10000);
        return () => clearInterval(timer);
    }, []);

    return (
        <span className="truncate text-caption-1-medium tabular-nums text-text-secondary">
            {formatted}
        </span>
    );
});

LiveDateTime.displayName = 'LiveDateTime';

function KpiInfoHint({ label, hint }: { label: string; hint: string }) {
    const [open, setOpen] = useState(false);

    return (
        <TooltipTrigger delay={200} isOpen={open} onOpenChange={setOpen}>
            <Focusable>
                <button
                    type="button"
                    aria-label={`About ${label}`}
                    onClick={() => setOpen((prev) => !prev)}
                    className="flex shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground-icon-tertiary outline-none transition-colors duration-150 ease-out hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                    <RiInformationFill className="size-4" aria-hidden />
                </button>
            </Focusable>
            <Tooltip size="md">{hint}</Tooltip>
        </TooltipTrigger>
    );
}

function TerminalSummaryHint({ summary }: { summary: TerminalDailySummary }) {
    const [open, setOpen] = useState(false);

    return (
        <TooltipTrigger delay={150} isOpen={open} onOpenChange={setOpen}>
            <Focusable>
                <button
                    type="button"
                    aria-label="Target and totals summary"
                    onClick={() => setOpen((prev) => !prev)}
                    className="flex shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground-icon-tertiary outline-none transition-colors duration-150 ease-out hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                    <RiInformationFill className="size-4" aria-hidden />
                </button>
            </Focusable>
            <Tooltip size="md" className="max-w-[300px] p-3">
                <div className="flex flex-col gap-2.5">
                    <div className="flex flex-col gap-0.5">
                        <span className="text-caption-1-medium text-text-secondary">
                            Target ({summary.targetLabel})
                        </span>
                        <span className="text-headline-semibold tabular-nums text-text-primary">
                            ₹{summary.targetAmount.toLocaleString('en-IN')}
                        </span>
                    </div>

                    <div className="h-px w-full bg-separator-border" />

                    <div className="flex flex-col gap-1.5">
                        <span className="text-caption-1-medium text-text-secondary">
                            Totals ({summary.totalsLabel})
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {summary.isInsurance ? (
                                <>
                                    <Chip variant="subtle" color="lime" className="tabular-nums">
                                        Issued ₹{summary.insuranceIssued.toLocaleString('en-IN')}
                                    </Chip>
                                    <Chip variant="subtle" color="gray" className="tabular-nums">
                                        Pending ₹{summary.insuranceNotIssued.toLocaleString('en-IN')}
                                    </Chip>
                                </>
                            ) : (
                                <>
                                    <Chip variant="subtle" color="gray" className="tabular-nums">
                                        Log ₹{summary.metricLogin.toLocaleString('en-IN')}
                                    </Chip>
                                    <Chip variant="subtle" color="lime" className="tabular-nums">
                                        Disb ₹{summary.metricDisbursed.toLocaleString('en-IN')}
                                    </Chip>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </Tooltip>
        </TooltipTrigger>
    );
}

interface MetricCardProps {
    icon: RemixiconComponentType;
    label: string;
    value: string;
    caption: string;
    hint: string;
}

function EntryKpiCard({ icon: Icon, label, value, caption, hint }: MetricCardProps) {
    return (
        <section className="flex min-h-[160px] min-w-0 flex-col justify-between rounded-2xl bg-background-secondary-default p-2">
            <div className="flex w-full items-start justify-between gap-2 px-2 pt-1.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-2lg bg-gradient-to-br from-accent-500 to-accent-700 text-text-white shadow-xs ring-1 ring-white/10">
                    <Icon className="size-4.5 shrink-0" aria-hidden />
                </span>
                <KpiInfoHint label={label} hint={hint} />
            </div>

            <div className="flex flex-col gap-0.5 px-2 pt-2.5 pb-2.5">
                <p className="truncate text-body-2-medium text-text-secondary">{label}</p>
                <p className="whitespace-nowrap text-title-1-medium text-text-primary tabular-nums">
                    {value}
                </p>
            </div>

            <div className="mt-auto flex w-full items-center justify-between gap-2 rounded-2lg bg-background-inner-default px-2.5 py-1.5 shadow-card">
                <p className="truncate text-caption-1-medium text-text-secondary">{caption}</p>
            </div>
        </section>
    );
}

function formatCompactInr(val: number): string {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(2)}L`;
    return `₹${val.toLocaleString('en-IN')}`;
}

export function EntryTopRow({
    timeContext,
    dateStr,
    branchId,
    branchName,
    fallbackMonthlyTarget = 0,
    mode,
    showAuditLogsButton = true,
    showDashboardButton = false,
    terminalSummary,
    notificationSlot,
    bulkUploadSlot,
    onOpenHelpChat,
    onOpenAuditLogs,
    onNavigateDashboard,
}: EntryTopRowProps) {
    const { entries, branchTargets, branches } = useDataStore();

    const metrics = useMemo(() => {
        const selectedMonth = dateStr
            ? dateStr.substring(0, 7)
            : new Date().toISOString().substring(0, 7);
        const selectedYear = selectedMonth.substring(0, 4);
        const selectedMonthNum = Math.max(1, Math.min(12, parseInt(selectedMonth.substring(5, 7), 10) || 1));

        const dateObj = new Date(`${selectedMonth}-01T00:00:00`);
        const displayMonth = dateObj.toLocaleDateString('en-GB', {
            month: 'short',
            year: 'numeric',
        });

        const activeBranch = branchId ? branches.find((b) => b.id === branchId) : null;
        const resolvedBranchName = branchName || activeBranch?.name || 'All Branches';

        const scopedBranches = branchId
            ? activeBranch
                ? [activeBranch]
                : [{ id: branchId, name: resolvedBranchName, monthlyTarget: fallbackMonthlyTarget }]
            : branches.filter((b) => b.name !== 'HO' && b.name !== 'Test Branch');

        let targetAmt = 0;
        if (timeContext === 'MTD') {
            scopedBranches.forEach((b) => {
                const monthlyRows = branchTargets.filter(
                    (bt) => bt.branchId === b.id && bt.monthYear === selectedMonth
                );
                const explicit = monthlyRows.reduce((sum, bt) => sum + (Number(bt.targetAmount) || 0), 0);
                targetAmt += explicit > 0 ? explicit : (Number(b.monthlyTarget) || fallbackMonthlyTarget || 0);
            });
        } else {
            for (let m = 1; m <= selectedMonthNum; m++) {
                const ym = `${selectedYear}-${String(m).padStart(2, '0')}`;
                scopedBranches.forEach((b) => {
                    const monthlyRows = branchTargets.filter(
                        (bt) => bt.branchId === b.id && bt.monthYear === ym
                    );
                    const explicit = monthlyRows.reduce((sum, bt) => sum + (Number(bt.targetAmount) || 0), 0);
                    targetAmt += explicit > 0 ? explicit : (Number(b.monthlyTarget) || fallbackMonthlyTarget || 0);
                });
            }
        }

        let loggedAmt = 0;
        let achievedAmt = 0;

        entries.forEach((entry) => {
            if (branchId && entry.branchId !== branchId) return;

            const isAch = !entry.recordType || entry.recordType === 'achievement';
            if (!isAch) return;

            // In Month mode, aggregate all entries (daily + legacy monthly) across the full selected month/YTD.
            if (mode && mode !== 'monthly' && entry.mode !== mode) return;

            const isFullMonthScope = mode === 'monthly';
            const includeEntry =
                timeContext === 'MTD'
                    ? entry.entryDate.startsWith(selectedMonth) && (isFullMonthScope || !dateStr || entry.entryDate <= dateStr)
                    : entry.entryDate.substring(0, 7).startsWith(selectedYear) &&
                      entry.entryDate.substring(0, 7) <= selectedMonth &&
                      (isFullMonthScope || !dateStr || entry.entryDate <= dateStr);

            if (!includeEntry) return;

            entry.items.forEach((item) => {
                const amt = Number(item.amount) || 0;
                const disb = Number(item.disbursedAmount) || 0;
                const cat = normalizeEntryCategory(item.category, item.product);

                if (cat === 'Loan') {
                    loggedAmt += amt;
                    achievedAmt += disb;
                } else if (cat === 'Insurance') {
                    if (item.fileStatus === 'Issued' || item.fileStatus === 'POLICY ISSUED') {
                        achievedAmt += amt;
                    } else {
                        loggedAmt += amt;
                    }
                } else if (cat === 'Investments' || cat === 'Forex' || cat === 'Consultancy') {
                    loggedAmt += amt;
                    achievedAmt += amt;
                }
            });
        });

        const gap = Math.max(0, targetAmt - achievedAmt);
        const percentage =
            targetAmt > 0
                ? (achievedAmt / targetAmt) * 100
                : loggedAmt > 0
                  ? (achievedAmt / loggedAmt) * 100
                  : 0;

        return {
            target: targetAmt,
            logged: loggedAmt,
            achieved: achievedAmt,
            gap,
            percentage,
            displayMonth,
            branchLabel: resolvedBranchName,
        };
    }, [entries, branchTargets, branches, dateStr, timeContext, branchId, branchName, fallbackMonthlyTarget, mode]);

    const clampedProgress = Math.min(100, Math.max(0, metrics.percentage));

    return (
        <header className="mb-3 flex shrink-0 flex-col gap-2">
            {/* Slim Top Utility Actions (Notifications + Ask Help + Dark/Light toggle; admin actions hidden for branch MIS) */}
            <div className="flex flex-wrap items-center justify-end gap-2">
                {notificationSlot}

                {onOpenHelpChat && (
                    <BuiButton
                        variant="secondary"
                        size="small"
                        leadingIcon={RiCustomerService2Line}
                        onClick={onOpenHelpChat}
                    >
                        Ask Help
                    </BuiButton>
                )}

                <ThemeToggle appearance="segmented" size="small" />

                {bulkUploadSlot}

                {showAuditLogsButton && (
                    <BuiButton
                        variant="secondary"
                        size="small"
                        leadingIcon={RiHistoryLine}
                        onClick={onOpenAuditLogs}
                    >
                        Audit Logs
                    </BuiButton>
                )}

                {showDashboardButton && (
                    <BuiButton
                        variant="primary"
                        size="small"
                        trailingIcon={RiArrowRightLine}
                        onClick={onNavigateDashboard}
                    >
                        Dashboard
                    </BuiButton>
                )}
            </div>

            {/* Row 1 — BoardUI KPI Cards Grid */}
            <div
                className={cx(
                    'grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.55fr_repeat(4,minmax(0,1fr))]'
                )}
            >
                {/* Box 1: Data Entry Terminal KPI Card with Info Popup, Static Progress Bar & Live Date/Time */}
                <section className="flex min-h-[160px] min-w-0 flex-col justify-between rounded-2xl bg-background-secondary-default p-2 sm:col-span-2 lg:col-span-1">
                    <div className="flex flex-col gap-3 px-2 pt-1.5 pb-2.5">
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 flex-col gap-0.5">
                                <h1 className="truncate text-title-3-semibold text-text-primary">
                                    Data Entry Terminal
                                </h1>
                                <p className="truncate text-body-medium text-text-secondary">
                                    {metrics.branchLabel}
                                </p>
                            </div>
                            <TerminalSummaryHint summary={terminalSummary} />
                        </div>

                        <ProgressBar
                            label={metrics.target > 0 ? 'Target Achievement' : 'Achieved vs Logged'}
                            value={clampedProgress}
                            valueLabel={`${metrics.percentage.toFixed(1)}%`}
                            size="md"
                        />
                    </div>

                    <div className="mt-auto flex w-full items-center gap-2 rounded-2lg bg-background-inner-default px-2.5 py-1.5 shadow-card">
                        <RiCalendarEventLine
                            className="size-3.5 shrink-0 text-foreground-icon-secondary"
                            aria-hidden
                        />
                        <LiveDateTime />
                    </div>
                </section>

                {/* Box 2: Total Target */}
                <EntryKpiCard
                    icon={RiFocus3Fill}
                    label="Total Target"
                    value={formatCompactInr(metrics.target)}
                    caption={`${metrics.displayMonth} · ${timeContext}`}
                    hint={`Target assigned for ${metrics.branchLabel} (${timeContext} up to ${metrics.displayMonth}).`}
                />

                {/* Box 3: Total Achieved */}
                <EntryKpiCard
                    icon={RiTrophyFill}
                    label="Total Achieved"
                    value={formatCompactInr(metrics.achieved)}
                    caption={
                        metrics.target > 0
                            ? `${metrics.percentage.toFixed(1)}% of target`
                            : 'Disbursed & issued'
                    }
                    hint="Total disbursed loans, issued insurance policies, forex, investments, and consultancy."
                />

                {/* Box 4: Target Gap */}
                <EntryKpiCard
                    icon={RiFlagFill}
                    label="Target Gap"
                    value={metrics.gap === 0 && metrics.target > 0 ? '₹0' : formatCompactInr(metrics.gap)}
                    caption={
                        metrics.gap === 0 && metrics.target > 0
                            ? 'Target achieved'
                            : 'Remaining to target'
                    }
                    hint="Shortfall remaining to reach the branch target for the active period."
                />

                {/* Box 5: Logged-in Pipeline */}
                <EntryKpiCard
                    icon={RiBarChart2Fill}
                    label="Logged-in Pipeline"
                    value={formatCompactInr(metrics.logged)}
                    caption={`${metrics.displayMonth} logins`}
                    hint="Total logged-in volume across active entries for the selected period."
                />
            </div>
        </header>
    );
}
