import type { PeriodType } from '@/components/dashboard/types';

export type ReportType =
    | 'monthly-summary'
    | 'income'
    | 'expense'
    | 'category'
    | 'budget'
    | 'savings';

export interface ReportPeriod {
    type: PeriodType;
    start_date: string;
    end_date: string;
}

export interface ReportFiltersState {
    period?: PeriodType | null;
    date_from?: string | null;
    date_to?: string | null;
}

export interface MonthlySummaryRow {
    metric: string;
    value: string | null;
}

export interface CategoryReportRow {
    type: 'income' | 'expense';
    category_id: number;
    category_name: string;
    amount: string;
    transaction_count: number;
    percentage: string;
}

export interface BudgetReportRow {
    budget_id: number;
    budget_name: string;
    period_start: string;
    period_end: string;
    category_name: string;
    budgeted_amount: string;
    actual_amount: string;
    remaining_amount: string;
    utilization: string | null;
    warning: string;
}

export interface SavingsReportRow {
    goal_id: number;
    name: string;
    status: string;
    target_date: string | null;
    target_amount: string;
    total_contributions: string;
    remaining_amount: string;
    progress_percentage: string | null;
}

export type ReportRow =
    | MonthlySummaryRow
    | CategoryReportRow
    | BudgetReportRow
    | SavingsReportRow;

export interface ReportPayload {
    report: ReportType;
    period: ReportPeriod;
    columns: string[];
    rows: ReportRow[];
    totals: Record<string, string>;
}

export interface ReportsPageProps {
    type: ReportType;
    available_types: ReportType[];
    filters: ReportFiltersState;
    report: ReportPayload;
}

export const REPORT_TYPE_META: Record<
    ReportType,
    { label: string; description: string }
> = {
    'monthly-summary': {
        label: 'Monthly Summary',
        description:
            'Income, expenses, net cash flow, savings rate, and period-over-period changes.',
    },
    income: {
        label: 'Income',
        description:
            'Valid income transactions grouped by category. Transfers are excluded.',
    },
    expense: {
        label: 'Expense',
        description:
            'Valid expense transactions grouped by category. Transfers are excluded.',
    },
    category: {
        label: 'Category',
        description:
            'Combined income and expense category breakdown with net cash flow.',
    },
    budget: {
        label: 'Budget',
        description:
            'Active budgets and category allocations with backend-authoritative utilization.',
    },
    savings: {
        label: 'Savings',
        description:
            'Point-in-time progress of non-archived savings goals from valid contributions.',
    },
};
