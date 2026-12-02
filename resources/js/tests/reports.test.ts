import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import {
    buildReportExportQuery,
    buildReportPageQuery,
    downloadReportCsv,
    parseDownloadFilename,
    validateCustomPeriod,
} from '@/components/reports/report-filters';
import type {
    ReportPayload,
    ReportType,
    ReportsPageProps,
} from '@/components/reports/types';
import ReportsIndex, { ReportsSkeleton } from '@/pages/reports/index';
import reports from '@/routes/reports';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: { get: vi.fn() },
    usePage: () => ({
        props: {
            errors: {},
            activeWorkspace: {
                id: 1,
                name: 'Family',
                type: 'family',
                role: 'viewer',
            },
        },
    }),
}));

const ALL_TYPES: ReportType[] = [
    'monthly-summary',
    'income',
    'expense',
    'category',
    'budget',
    'savings',
];

function makeReport(type: ReportType): ReportPayload {
    switch (type) {
        case 'monthly-summary':
            return {
                report: 'monthly-summary',
                period: {
                    type: 'current_month',
                    start_date: '2026-11-01',
                    end_date: '2026-11-30',
                },
                columns: ['metric', 'value'],
                rows: [
                    { metric: 'total_income', value: '9007199254740993' },
                    { metric: 'total_expense', value: '1250000' },
                    { metric: 'net_cash_flow', value: '9007199253490993' },
                    { metric: 'savings_rate', value: null },
                ],
                totals: {
                    total_income: '9007199254740993',
                    total_expense: '1250000',
                    net_cash_flow: '9007199253490993',
                },
            };
        case 'income':
            return {
                report: 'income',
                period: {
                    type: 'current_month',
                    start_date: '2026-11-01',
                    end_date: '2026-11-30',
                },
                columns: [
                    'type',
                    'category_id',
                    'category_name',
                    'amount',
                    'transaction_count',
                    'percentage',
                ],
                rows: [
                    {
                        type: 'income',
                        category_id: 1,
                        category_name: 'Gaji',
                        amount: '10000000',
                        transaction_count: 1,
                        percentage: '100',
                    },
                ],
                totals: { total_income: '10000000' },
            };
        case 'expense':
            return {
                report: 'expense',
                period: {
                    type: 'current_month',
                    start_date: '2026-11-01',
                    end_date: '2026-11-30',
                },
                columns: [
                    'type',
                    'category_id',
                    'category_name',
                    'amount',
                    'transaction_count',
                    'percentage',
                ],
                rows: [
                    {
                        type: 'expense',
                        category_id: 2,
                        category_name: 'Makan',
                        amount: '750000',
                        transaction_count: 3,
                        percentage: '100',
                    },
                ],
                totals: { total_expense: '750000' },
            };
        case 'category':
            return {
                report: 'category',
                period: {
                    type: 'current_month',
                    start_date: '2026-11-01',
                    end_date: '2026-11-30',
                },
                columns: [
                    'type',
                    'category_id',
                    'category_name',
                    'amount',
                    'transaction_count',
                    'percentage',
                ],
                rows: [
                    {
                        type: 'income',
                        category_id: 1,
                        category_name: 'Gaji',
                        amount: '5000000',
                        transaction_count: 1,
                        percentage: '100',
                    },
                    {
                        type: 'expense',
                        category_id: 2,
                        category_name: 'Makan',
                        amount: '1000000',
                        transaction_count: 2,
                        percentage: '100',
                    },
                ],
                totals: {
                    total_income: '5000000',
                    total_expense: '1000000',
                    net_cash_flow: '4000000',
                },
            };
        case 'budget':
            return {
                report: 'budget',
                period: {
                    type: 'current_month',
                    start_date: '2026-11-01',
                    end_date: '2026-11-30',
                },
                columns: [
                    'budget_id',
                    'budget_name',
                    'period_start',
                    'period_end',
                    'category_name',
                    'budgeted_amount',
                    'actual_amount',
                    'remaining_amount',
                    'utilization',
                    'warning',
                ],
                rows: [
                    {
                        budget_id: 4,
                        budget_name: 'November Budget',
                        period_start: '2026-11-01',
                        period_end: '2026-11-30',
                        category_name: '',
                        budgeted_amount: '3000000',
                        actual_amount: '2700000',
                        remaining_amount: '300000',
                        utilization: '90',
                        warning: 'near_limit',
                    },
                ],
                totals: {
                    total_budgeted: '3000000',
                    total_actual: '2700000',
                },
            };
        case 'savings':
            return {
                report: 'savings',
                period: {
                    type: 'current_month',
                    start_date: '2026-11-01',
                    end_date: '2026-11-30',
                },
                columns: [
                    'goal_id',
                    'name',
                    'status',
                    'target_date',
                    'target_amount',
                    'total_contributions',
                    'remaining_amount',
                    'progress_percentage',
                ],
                rows: [
                    {
                        goal_id: 7,
                        name: 'Dana Darurat',
                        status: 'active',
                        target_date: '2027-06-01',
                        target_amount: '10000000',
                        total_contributions: '2500000',
                        remaining_amount: '7500000',
                        progress_percentage: '25',
                    },
                ],
                totals: {
                    total_target: '10000000',
                    total_saved: '2500000',
                },
            };
    }
}

function renderReportPage(
    type: ReportType,
    overrides?: Partial<ReportsPageProps>,
): string {
    return renderToStaticMarkup(
        createElement(ReportsIndex, {
            type,
            available_types: ALL_TYPES,
            filters: {},
            report: makeReport(type),
            ...overrides,
        }),
    );
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('Reports & Export (Phase 8)', () => {
    it('renders all six report types with semantic landmarks, accessible tables, BigInt IDR, and null handling', () => {
        for (const type of ALL_TYPES) {
            const html = renderReportPage(type);
            expect(html).toContain('<h1');
            expect(html).toContain('aria-label="Report types"');
            expect(html).toContain('aria-current="page"');
            expect(html).toContain('Export CSV');
            expect(html).toContain('<table');
            expect(html).toContain('<caption');
        }

        const summaryHtml = renderReportPage('monthly-summary');
        expect(summaryHtml).toContain('Rp9.007.199.254.740.993');
        expect(summaryHtml).toContain('—');
        expect(summaryHtml).toContain('Income vs expense comparison');

        const budgetHtml = renderReportPage('budget');
        expect(budgetHtml).toContain('November Budget');
        expect(budgetHtml).toContain('Near limit');
        expect(budgetHtml).toContain('role="progressbar"');

        const savingsHtml = renderReportPage('savings');
        expect(savingsHtml).toContain('Dana Darurat');
        expect(savingsHtml).toContain('point-in-time snapshot');
    });

    it('renders empty states and loading skeleton cleanly', () => {
        const emptyExpense = renderReportPage('expense', {
            report: {
                report: 'expense',
                period: {
                    type: 'previous_month',
                    start_date: '2026-10-01',
                    end_date: '2026-10-31',
                },
                columns: [
                    'type',
                    'category_id',
                    'category_name',
                    'amount',
                    'transaction_count',
                    'percentage',
                ],
                rows: [],
                totals: { total_expense: '0' },
            },
        });
        expect(emptyExpense).toContain(
            'No category transactions in this period',
        );
        expect(emptyExpense).toContain('Rp0');

        const skeletonHtml = renderToStaticMarkup(
            createElement(ReportsSkeleton),
        );
        expect(skeletonHtml).toContain('Loading report');
    });

    it('builds valid page and export queries and validates custom date ranges', () => {
        expect(
            buildReportPageQuery(
                'expense',
                'custom',
                '2026-11-01',
                '2026-11-15',
            ),
        ).toEqual({
            type: 'expense',
            period: 'custom',
            date_from: '2026-11-01',
            date_to: '2026-11-15',
        });

        expect(
            buildReportExportQuery('custom', '2026-11-01', '2026-11-15'),
        ).toEqual({
            period: 'custom',
            date_from: '2026-11-01',
            date_to: '2026-11-15',
        });

        expect(
            reports.export.url(
                { type: 'category' },
                {
                    query: buildReportExportQuery(
                        'previous_month',
                        '2026-10-01',
                        '2026-10-31',
                    ),
                },
            ),
        ).toBe('/reports/category/export?period=previous_month');

        expect(validateCustomPeriod('custom', '', '2026-11-10')).toContain(
            'Select both start and end dates',
        );
        expect(
            validateCustomPeriod('custom', '2026-11-15', '2026-11-01'),
        ).toContain('End date must be on or after');
        expect(
            validateCustomPeriod('custom', '2026-11-01', '2026-11-15'),
        ).toBeNull();
        expect(validateCustomPeriod('current_month', '', '')).toBeNull();
    });

    it('parses Content-Disposition filenames and surfaces CSV export errors without fabricating success', async () => {
        expect(
            parseDownloadFilename(
                'attachment; filename="montra-expense-2026-11-01-2026-11-30.csv"',
                'fallback.csv',
            ),
        ).toBe('montra-expense-2026-11-01-2026-11-30.csv');

        expect(parseDownloadFilename(null, 'fallback.csv')).toBe(
            'fallback.csv',
        );

        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(
                new Response(
                    JSON.stringify({ message: 'Too Many Attempts.' }),
                    {
                        status: 429,
                        headers: { 'Content-Type': 'application/json' },
                    },
                ),
            ),
        );

        await expect(
            downloadReportCsv(
                'expense',
                'current_month',
                '2026-11-01',
                '2026-11-30',
            ),
        ).rejects.toThrow('Too Many Attempts.');
    });
});
