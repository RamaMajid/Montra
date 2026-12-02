import { FileChartColumn } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import {
    formatDateId,
    formatIdr,
    formatPercent,
    formatSignedIdr,
} from '@/lib/format-currency';
import type {
    BudgetReportRow,
    CategoryReportRow,
    MonthlySummaryRow,
    ReportPayload,
    SavingsReportRow,
} from './types';

const SUMMARY_METRIC_LABELS: Record<
    string,
    { label: string; format: 'idr' | 'signed_idr' | 'percent' | 'count' }
> = {
    total_income: { label: 'Total income', format: 'idr' },
    total_expense: { label: 'Total expense', format: 'idr' },
    net_cash_flow: { label: 'Net cash flow', format: 'signed_idr' },
    savings_rate: { label: 'Savings rate', format: 'percent' },
    total_balance: { label: 'Total account balance', format: 'idr' },
    income_count: { label: 'Income transactions', format: 'count' },
    expense_count: { label: 'Expense transactions', format: 'count' },
    transfer_count: { label: 'Transfer transactions', format: 'count' },
    income_change: { label: 'Income change vs prior', format: 'signed_idr' },
    income_change_percentage: {
        label: 'Income change (%)',
        format: 'percent',
    },
    expense_change: { label: 'Expense change vs prior', format: 'signed_idr' },
    expense_change_percentage: {
        label: 'Expense change (%)',
        format: 'percent',
    },
    net_cash_flow_change: {
        label: 'Net cash flow change vs prior',
        format: 'signed_idr',
    },
};

function formatMetricValue(
    metric: string,
    value: string | null | undefined,
): string {
    if (value === null || value === undefined || value === '') {
        return '—';
    }
    const meta = SUMMARY_METRIC_LABELS[metric];
    if (!meta) {
        return value;
    }
    switch (meta.format) {
        case 'idr':
            return formatIdr(value);
        case 'signed_idr':
            return formatSignedIdr(value);
        case 'percent':
            return formatPercent(value);
        case 'count':
            return value;
    }
}

function warningBadge(warning: string): { label: string; className: string } {
    switch (warning) {
        case 'exceeded':
            return {
                label: 'Exceeded',
                className: 'bg-expense/15 text-expense border-expense/30',
            };
        case 'near_limit':
            return {
                label: 'Near limit',
                className: 'bg-warning/15 text-warning border-warning/30',
            };
        default:
            return {
                label: 'On track',
                className: 'bg-income/15 text-income border-income/30',
            };
    }
}

function TotalsCards({ report }: { report: ReportPayload }) {
    const entries = Object.entries(report.totals);
    if (entries.length === 0) {
        return null;
    }

    const labelMap: Record<string, string> = {
        total_income: 'Total income',
        total_expense: 'Total expense',
        net_cash_flow: 'Net cash flow',
        total_budgeted: 'Total budgeted',
        total_actual: 'Total actual spending',
        total_target: 'Total goal target',
        total_saved: 'Total saved',
    };

    return (
        <section
            aria-label="Report totals"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
            {entries.map(([key, value]) => {
                const isSigned = key === 'net_cash_flow';
                const tone =
                    key === 'total_income' || key === 'total_saved'
                        ? 'text-income'
                        : key === 'total_expense'
                          ? 'text-expense'
                          : key === 'net_cash_flow' && BigInt(value) < 0n
                            ? 'text-expense'
                            : key === 'net_cash_flow' && BigInt(value) > 0n
                              ? 'text-income'
                              : '';
                return (
                    <div
                        key={key}
                        className="rounded-lg border border-border bg-card p-5"
                    >
                        <p className="text-sm text-muted-foreground">
                            {labelMap[key] ?? key.replaceAll('_', ' ')}
                        </p>
                        <p
                            className={`font-numeric mt-2 text-2xl font-semibold tracking-tight ${tone}`}
                        >
                            {isSigned
                                ? formatSignedIdr(value)
                                : formatIdr(value)}
                        </p>
                    </div>
                );
            })}
        </section>
    );
}

export function ReportContent({ report }: { report: ReportPayload }) {
    return (
        <div className="flex flex-col gap-6">
            <TotalsCards report={report} />

            {report.report === 'monthly-summary' && (
                <MonthlySummaryTable
                    rows={report.rows as MonthlySummaryRow[]}
                />
            )}

            {(report.report === 'income' ||
                report.report === 'expense' ||
                report.report === 'category') && (
                <CategoryReportTable
                    reportType={report.report}
                    rows={report.rows as CategoryReportRow[]}
                />
            )}

            {report.report === 'budget' && (
                <BudgetReportTable rows={report.rows as BudgetReportRow[]} />
            )}

            {report.report === 'savings' && (
                <SavingsReportTable rows={report.rows as SavingsReportRow[]} />
            )}
        </div>
    );
}

function MonthlySummaryTable({ rows }: { rows: MonthlySummaryRow[] }) {
    if (rows.length === 0) {
        return (
            <EmptyState
                icon={FileChartColumn}
                title="No summary data available"
                description="Record transactions in this period to view summary metrics."
            />
        );
    }

    return (
        <section
            aria-labelledby="report-table-heading"
            className="rounded-lg border border-border bg-card p-5 sm:p-6"
        >
            <h2
                id="report-table-heading"
                className="text-base font-semibold tracking-tight"
            >
                Summary metrics
            </h2>
            <div
                tabIndex={0}
                role="region"
                aria-labelledby="report-table-heading"
                className="mt-4 overflow-x-auto"
            >
                <table className="w-full border-collapse text-sm">
                    <caption className="sr-only">
                        Monthly summary metrics and period comparisons
                    </caption>
                    <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                            <th scope="col" className="py-2 pr-4 font-medium">
                                Metric
                            </th>
                            <th
                                scope="col"
                                className="py-2 text-right font-medium"
                            >
                                Value
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr
                                key={row.metric}
                                className="border-b border-border/60 last:border-b-0"
                            >
                                <th
                                    scope="row"
                                    className="py-2.5 pr-4 text-left font-medium"
                                >
                                    {SUMMARY_METRIC_LABELS[row.metric]?.label ??
                                        row.metric}
                                </th>
                                <td className="font-numeric py-2.5 text-right">
                                    {formatMetricValue(row.metric, row.value)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

function CategoryReportTable({
    reportType,
    rows,
}: {
    reportType: 'income' | 'expense' | 'category';
    rows: CategoryReportRow[];
}) {
    if (rows.length === 0) {
        return (
            <EmptyState
                icon={FileChartColumn}
                title="No category transactions in this period"
                description="Choose another period or record transactions to populate this report."
            />
        );
    }

    return (
        <section
            aria-labelledby="report-table-heading"
            className="rounded-lg border border-border bg-card p-5 sm:p-6"
        >
            <h2
                id="report-table-heading"
                className="text-base font-semibold tracking-tight"
            >
                Category breakdown
            </h2>
            <ul className="mt-4 grid gap-3 sm:hidden">
                {rows.map((row) => (
                    <li
                        key={`${row.type}-${row.category_id}`}
                        className="rounded-md border border-border bg-surface p-3.5"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">
                                {row.category_name}
                            </span>
                            {reportType === 'category' && (
                                <span className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground capitalize">
                                    {row.type}
                                </span>
                            )}
                        </div>
                        <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                            <div>
                                <dt className="text-muted-foreground">
                                    Amount
                                </dt>
                                <dd className="font-numeric mt-0.5 font-medium">
                                    {formatIdr(row.amount)}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Count</dt>
                                <dd className="font-numeric mt-0.5">
                                    {row.transaction_count}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Share</dt>
                                <dd className="font-numeric mt-0.5">
                                    {formatPercent(row.percentage)}
                                </dd>
                            </div>
                        </dl>
                    </li>
                ))}
            </ul>
            <div
                tabIndex={0}
                role="region"
                aria-labelledby="report-table-heading"
                className="mt-4 hidden overflow-x-auto sm:block"
            >
                <table className="w-full border-collapse text-sm">
                    <caption className="sr-only">
                        Category totals and transaction counts
                    </caption>
                    <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                            {reportType === 'category' && (
                                <th
                                    scope="col"
                                    className="py-2 pr-4 font-medium"
                                >
                                    Type
                                </th>
                            )}
                            <th scope="col" className="py-2 pr-4 font-medium">
                                Category
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Amount
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Transactions
                            </th>
                            <th
                                scope="col"
                                className="py-2 text-right font-medium"
                            >
                                Share
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr
                                key={`${row.type}-${row.category_id}`}
                                className="border-b border-border/60 last:border-b-0"
                            >
                                {reportType === 'category' && (
                                    <td className="py-2.5 pr-4 text-muted-foreground capitalize">
                                        {row.type}
                                    </td>
                                )}
                                <th
                                    scope="row"
                                    className="py-2.5 pr-4 text-left font-medium"
                                >
                                    {row.category_name}
                                </th>
                                <td className="font-numeric py-2.5 pr-4 text-right">
                                    {formatIdr(row.amount)}
                                </td>
                                <td className="font-numeric py-2.5 pr-4 text-right">
                                    {row.transaction_count}
                                </td>
                                <td className="font-numeric py-2.5 text-right">
                                    {formatPercent(row.percentage)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

function BudgetReportTable({ rows }: { rows: BudgetReportRow[] }) {
    if (rows.length === 0) {
        return (
            <EmptyState
                icon={FileChartColumn}
                title="No active budgets in this period"
                description="Create a budget overlapping this date range to view utilization."
            />
        );
    }

    return (
        <section
            aria-labelledby="report-table-heading"
            className="rounded-lg border border-border bg-card p-5 sm:p-6"
        >
            <h2
                id="report-table-heading"
                className="text-base font-semibold tracking-tight"
            >
                Budget & allocation breakdown
            </h2>
            <ul className="mt-4 grid gap-3 sm:hidden">
                {rows.map((row, idx) => {
                    const badge = warningBadge(row.warning);
                    const isAllocation = row.category_name !== '';
                    return (
                        <li
                            key={`${row.budget_id}-${row.category_name}-${idx}`}
                            className="rounded-md border border-border bg-surface p-3.5"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-medium">
                                        {isAllocation
                                            ? row.category_name
                                            : row.budget_name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {isAllocation
                                            ? `${row.budget_name} allocation`
                                            : `${formatDateId(row.period_start)} – ${formatDateId(row.period_end)}`}
                                    </p>
                                </div>
                                <span
                                    className={`rounded border px-2 py-0.5 text-xs ${badge.className}`}
                                >
                                    {badge.label}
                                </span>
                            </div>
                            <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                                <div>
                                    <dt className="text-muted-foreground">
                                        Budgeted
                                    </dt>
                                    <dd className="font-numeric mt-0.5">
                                        {formatIdr(row.budgeted_amount)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">
                                        Actual
                                    </dt>
                                    <dd className="font-numeric mt-0.5">
                                        {formatIdr(row.actual_amount)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">
                                        Remaining
                                    </dt>
                                    <dd className="font-numeric mt-0.5">
                                        {formatIdr(row.remaining_amount)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">
                                        Utilization
                                    </dt>
                                    <dd className="font-numeric mt-0.5">
                                        {formatPercent(row.utilization)}
                                    </dd>
                                </div>
                            </dl>
                        </li>
                    );
                })}
            </ul>
            <div
                tabIndex={0}
                role="region"
                aria-labelledby="report-table-heading"
                className="mt-4 hidden overflow-x-auto sm:block"
            >
                <table className="w-full border-collapse text-sm">
                    <caption className="sr-only">
                        Budget and category allocation spending details
                    </caption>
                    <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                            <th scope="col" className="py-2 pr-4 font-medium">
                                Budget
                            </th>
                            <th scope="col" className="py-2 pr-4 font-medium">
                                Category
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Budgeted
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Actual
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Remaining
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Utilization
                            </th>
                            <th scope="col" className="py-2 font-medium">
                                Status
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, idx) => {
                            const badge = warningBadge(row.warning);
                            return (
                                <tr
                                    key={`${row.budget_id}-${row.category_name}-${idx}`}
                                    className="border-b border-border/60 last:border-b-0"
                                >
                                    <th
                                        scope="row"
                                        className="py-2.5 pr-4 text-left font-medium"
                                    >
                                        {row.budget_name}
                                    </th>
                                    <td className="py-2.5 pr-4 text-muted-foreground">
                                        {row.category_name || 'Overall budget'}
                                    </td>
                                    <td className="font-numeric py-2.5 pr-4 text-right">
                                        {formatIdr(row.budgeted_amount)}
                                    </td>
                                    <td className="font-numeric py-2.5 pr-4 text-right">
                                        {formatIdr(row.actual_amount)}
                                    </td>
                                    <td className="font-numeric py-2.5 pr-4 text-right">
                                        {formatIdr(row.remaining_amount)}
                                    </td>
                                    <td className="font-numeric py-2.5 pr-4 text-right">
                                        {formatPercent(row.utilization)}
                                    </td>
                                    <td className="py-2.5">
                                        <span
                                            className={`inline-block rounded border px-2 py-0.5 text-xs ${badge.className}`}
                                        >
                                            {badge.label}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

function SavingsReportTable({ rows }: { rows: SavingsReportRow[] }) {
    if (rows.length === 0) {
        return null;
    }

    return (
        <section
            aria-labelledby="report-table-heading"
            className="rounded-lg border border-border bg-card p-5 sm:p-6"
        >
            <h2
                id="report-table-heading"
                className="text-base font-semibold tracking-tight"
            >
                Savings goals snapshot
            </h2>
            <ul className="mt-4 grid gap-3 sm:hidden">
                {rows.map((row) => (
                    <li
                        key={row.goal_id}
                        className="rounded-md border border-border bg-surface p-3.5"
                    >
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{row.name}</span>
                            <span className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground capitalize">
                                {row.status}
                            </span>
                        </div>
                        <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                            <div>
                                <dt className="text-muted-foreground">
                                    Target
                                </dt>
                                <dd className="font-numeric mt-0.5">
                                    {formatIdr(row.target_amount)}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Saved</dt>
                                <dd className="font-numeric mt-0.5">
                                    {formatIdr(row.total_contributions)}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">
                                    Remaining
                                </dt>
                                <dd className="font-numeric mt-0.5">
                                    {formatIdr(row.remaining_amount)}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">
                                    Target date
                                </dt>
                                <dd className="mt-0.5">
                                    {row.target_date
                                        ? formatDateId(row.target_date)
                                        : '—'}
                                </dd>
                            </div>
                        </dl>
                    </li>
                ))}
            </ul>
            <div
                tabIndex={0}
                role="region"
                aria-labelledby="report-table-heading"
                className="mt-4 hidden overflow-x-auto sm:block"
            >
                <table className="w-full border-collapse text-sm">
                    <caption className="sr-only">
                        Non-archived savings goals and contribution progress
                    </caption>
                    <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                            <th scope="col" className="py-2 pr-4 font-medium">
                                Goal
                            </th>
                            <th scope="col" className="py-2 pr-4 font-medium">
                                Status
                            </th>
                            <th scope="col" className="py-2 pr-4 font-medium">
                                Target date
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Target
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Saved
                            </th>
                            <th
                                scope="col"
                                className="py-2 pr-4 text-right font-medium"
                            >
                                Remaining
                            </th>
                            <th
                                scope="col"
                                className="py-2 text-right font-medium"
                            >
                                Progress
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr
                                key={row.goal_id}
                                className="border-b border-border/60 last:border-b-0"
                            >
                                <th
                                    scope="row"
                                    className="py-2.5 pr-4 text-left font-medium"
                                >
                                    {row.name}
                                </th>
                                <td className="py-2.5 pr-4 text-muted-foreground capitalize">
                                    {row.status}
                                </td>
                                <td className="py-2.5 pr-4 text-muted-foreground">
                                    {row.target_date
                                        ? formatDateId(row.target_date)
                                        : '—'}
                                </td>
                                <td className="font-numeric py-2.5 pr-4 text-right">
                                    {formatIdr(row.target_amount)}
                                </td>
                                <td className="font-numeric py-2.5 pr-4 text-right">
                                    {formatIdr(row.total_contributions)}
                                </td>
                                <td className="font-numeric py-2.5 pr-4 text-right">
                                    {formatIdr(row.remaining_amount)}
                                </td>
                                <td className="font-numeric py-2.5 text-right">
                                    {formatPercent(row.progress_percentage)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
