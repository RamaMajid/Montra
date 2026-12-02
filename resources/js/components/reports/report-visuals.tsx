import { BarChart3 } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { formatIdr, formatPercent, ratio } from '@/lib/format-currency';
import type {
    BudgetReportRow,
    CategoryReportRow,
    ReportPayload,
    SavingsReportRow,
} from './types';

function bigMax(values: string[]): string {
    return values
        .reduce((max, raw) => {
            const val = BigInt(raw);
            return val > max ? val : max;
        }, 0n)
        .toString();
}

function clampPercent(value: string | null): number {
    if (value === null || value === '') {
        return 0;
    }
    const parsed = Number.parseFloat(value);
    if (!Number.isFinite(parsed)) {
        return 0;
    }
    return Math.min(100, Math.max(0, parsed));
}

export function ReportVisuals({ report }: { report: ReportPayload }) {
    if (report.report === 'monthly-summary') {
        const income = report.totals.total_income ?? '0';
        const expense = report.totals.total_expense ?? '0';
        const max = bigMax([income, expense]);
        if (max === '0') {
            return null;
        }

        return (
            <section
                aria-labelledby="report-visual-heading"
                className="rounded-lg border border-border bg-card p-5 sm:p-6"
            >
                <h2
                    id="report-visual-heading"
                    className="text-base font-semibold tracking-tight"
                >
                    Income vs expense comparison
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    Period cash flow comparison. Transfers are excluded. Full
                    metrics are listed in the table below.
                </p>
                <div
                    role="img"
                    aria-label={`Income ${formatIdr(income)} versus expense ${formatIdr(expense)}. Detailed metrics in the table below.`}
                    className="mt-4 grid gap-3"
                >
                    <div className="grid gap-1.5">
                        <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">Income</span>
                            <span className="font-numeric text-income">
                                {formatIdr(income)}
                            </span>
                        </div>
                        <div className="h-3 overflow-hidden rounded-full bg-muted">
                            <div
                                className="h-full rounded-full bg-income transition-[width] motion-reduce:transition-none"
                                style={{
                                    width: `${ratio(income, max) * 100}%`,
                                }}
                            />
                        </div>
                    </div>
                    <div className="grid gap-1.5">
                        <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">Expense</span>
                            <span className="font-numeric text-expense">
                                {formatIdr(expense)}
                            </span>
                        </div>
                        <div className="h-3 overflow-hidden rounded-full bg-muted">
                            <div
                                className="h-full rounded-full bg-expense transition-[width] motion-reduce:transition-none"
                                style={{
                                    width: `${ratio(expense, max) * 100}%`,
                                }}
                            />
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    if (
        report.report === 'income' ||
        report.report === 'expense' ||
        report.report === 'category'
    ) {
        const rows = report.rows as CategoryReportRow[];
        if (rows.length === 0) {
            return null;
        }
        const max = bigMax(rows.map((r) => r.amount));

        return (
            <section
                aria-labelledby="report-visual-heading"
                className="rounded-lg border border-border bg-card p-5 sm:p-6"
            >
                <h2
                    id="report-visual-heading"
                    className="text-base font-semibold tracking-tight"
                >
                    Category distribution
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    Relative category totals for the selected period. Exact
                    figures appear in the table below.
                </p>
                <ul
                    role="list"
                    aria-label="Category totals bar chart"
                    className="mt-4 grid gap-3"
                >
                    {rows.slice(0, 10).map((row) => {
                        const barColor =
                            row.type === 'income' ? 'bg-income' : 'bg-expense';
                        return (
                            <li
                                key={`${row.type}-${row.category_id}`}
                                className="grid gap-1.5"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <span className="font-medium">
                                        {row.category_name}
                                        {report.report === 'category' && (
                                            <span className="ml-2 text-xs text-muted-foreground">
                                                ({row.type})
                                            </span>
                                        )}
                                    </span>
                                    <span className="font-numeric text-muted-foreground">
                                        {formatIdr(row.amount)} (
                                        {formatPercent(row.percentage)})
                                    </span>
                                </div>
                                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                                    <div
                                        className={`h-full rounded-full ${barColor} transition-[width] motion-reduce:transition-none`}
                                        style={{
                                            width: `${ratio(row.amount, max) * 100}%`,
                                        }}
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </section>
        );
    }

    if (report.report === 'budget') {
        const rows = (report.rows as BudgetReportRow[]).filter(
            (r) => r.category_name === '',
        );
        if (rows.length === 0) {
            return null;
        }

        return (
            <section
                aria-labelledby="report-visual-heading"
                className="rounded-lg border border-border bg-card p-5 sm:p-6"
            >
                <h2
                    id="report-visual-heading"
                    className="text-base font-semibold tracking-tight"
                >
                    Budget utilization
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    Actual expense spending versus budgeted limits.
                </p>
                <ul className="mt-4 grid gap-3">
                    {rows.map((row) => {
                        const pct = clampPercent(row.utilization);
                        const barColor =
                            row.warning === 'exceeded'
                                ? 'bg-expense'
                                : row.warning === 'near_limit'
                                  ? 'bg-warning'
                                  : 'bg-income';
                        return (
                            <li
                                key={`${row.budget_id}-${row.period_start}`}
                                className="grid gap-1.5"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <span className="font-medium">
                                        {row.budget_name}
                                    </span>
                                    <span className="font-numeric text-muted-foreground">
                                        {formatIdr(row.actual_amount)} /{' '}
                                        {formatIdr(row.budgeted_amount)} (
                                        {formatPercent(row.utilization)})
                                    </span>
                                </div>
                                <div
                                    role="progressbar"
                                    aria-label={`${row.budget_name} utilization`}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={Math.round(pct)}
                                    className="h-2.5 overflow-hidden rounded-full bg-muted"
                                >
                                    <div
                                        className={`h-full rounded-full ${barColor} transition-[width] motion-reduce:transition-none`}
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </section>
        );
    }

    if (report.report === 'savings') {
        const rows = report.rows as SavingsReportRow[];
        if (rows.length === 0) {
            return (
                <EmptyState
                    icon={BarChart3}
                    title="No active savings goals"
                    description="Create a savings goal to track progress in this report."
                />
            );
        }

        return (
            <section
                aria-labelledby="report-visual-heading"
                className="rounded-lg border border-border bg-card p-5 sm:p-6"
            >
                <h2
                    id="report-visual-heading"
                    className="text-base font-semibold tracking-tight"
                >
                    Savings goal progress
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    Point-in-time progress from valid goal contributions.
                </p>
                <ul className="mt-4 grid gap-3">
                    {rows.map((row) => {
                        const pct = clampPercent(row.progress_percentage);
                        return (
                            <li key={row.goal_id} className="grid gap-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <span className="font-medium">
                                        {row.name}
                                    </span>
                                    <span className="font-numeric text-muted-foreground">
                                        {formatIdr(row.total_contributions)} /{' '}
                                        {formatIdr(row.target_amount)} (
                                        {formatPercent(row.progress_percentage)}
                                        )
                                    </span>
                                </div>
                                <div
                                    role="progressbar"
                                    aria-label={`${row.name} progress`}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={Math.round(pct)}
                                    className="h-2.5 overflow-hidden rounded-full bg-muted"
                                >
                                    <div
                                        className="bg-forest h-full rounded-full transition-[width] motion-reduce:transition-none"
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </section>
        );
    }

    return null;
}
