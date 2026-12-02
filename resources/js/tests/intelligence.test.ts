import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import type { FinancialInsightItem } from '@/components/intelligence/types';
import IntelligenceIndex, {
    IntelligenceSkeleton,
    buildIntelligenceQuery,
    canMarkInsightsAsRead,
    formatSupportingValue,
} from '@/pages/intelligence/index';
import intelligence from '@/routes/intelligence';

let mockRole = 'owner';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: { get: vi.fn(), reload: vi.fn() },
    usePage: () => ({
        props: {
            activeWorkspace: {
                id: 1,
                name: 'Family',
                type: 'family',
                role: mockRole,
            },
        },
    }),
}));

const sampleInsights: FinancialInsightItem[] = [
    {
        id: 10,
        rule_key: 'budget_exceeded',
        title: 'Anggaran Bulanan Terlampaui',
        description: 'Pengeluaran mencapai 110% dari batas anggaran.',
        severity: 'critical',
        period_start: '2026-11-01',
        period_end: '2026-11-30',
        supporting_data: {
            allocated_amount: '1000000',
            spent_amount: '1100000',
            utilization: '110',
        },
        is_read: false,
        generated_at: '2026-11-20T12:00:00Z',
    },
    {
        id: 11,
        rule_key: 'spending_increase',
        title: 'Peningkatan Pengeluaran: Food',
        description: 'Pengeluaran kategori Food naik 60% dibanding bulan lalu.',
        severity: 'warning',
        period_start: '2026-11-01',
        period_end: '2026-11-30',
        supporting_data: {
            previous_amount: '500000',
            current_amount: '800000',
            change_percentage: '60',
        },
        is_read: true,
        generated_at: '2026-11-20T12:00:00Z',
    },
];

const noticeText =
    'Financial insights are deterministic, explainable rule-based calculations and do not constitute financial or investment advice.';

describe('Financial Intelligence Phase 7', () => {
    it('uses generated Wayfinder intelligence.page route and builds contract-supported filters', () => {
        expect(intelligence.page.url()).toBe('/intelligence/page');
        expect(
            buildIntelligenceQuery({
                rule_key: 'budget_exceeded',
                severity: 'critical',
                is_read: 'false',
            }),
        ).toEqual({
            rule_key: 'budget_exceeded',
            severity: 'critical',
            is_read: 'false',
        });
        expect(buildIntelligenceQuery({})).toEqual({});
    });

    it('renders summary, notice, severity badges, supporting data, and read actions for owner/admin/member', () => {
        mockRole = 'owner';
        const html = renderToStaticMarkup(
            createElement(IntelligenceIndex, {
                summary: {
                    total_insights: 2,
                    unread_insights: 1,
                    by_severity: { critical: 1, warning: 1, info: 0 },
                },
                insights: sampleInsights,
                notice: noticeText,
                filters: { rule_key: null, severity: null, is_read: null },
            }),
        );

        expect(html).toContain(noticeText);
        expect(html).toContain('Critical');
        expect(html).toContain('Warning');
        expect(html).toContain('Unread');
        expect(html).toContain('Read');
        expect(html).toContain('Rp1.100.000');
        expect(html).toContain('110%');
        expect(html).toContain('Mark all as read');
        expect(html).toContain('Mark as read');
        expect(html).not.toContain('Dismiss');
        expect(html).not.toContain('AI-generated');
    });

    it('hides mark-as-read actions for viewer role', () => {
        expect(canMarkInsightsAsRead('owner')).toBe(true);
        expect(canMarkInsightsAsRead('admin')).toBe(true);
        expect(canMarkInsightsAsRead('member')).toBe(true);
        expect(canMarkInsightsAsRead('viewer')).toBe(false);
        expect(canMarkInsightsAsRead(null)).toBe(false);

        mockRole = 'viewer';
        const html = renderToStaticMarkup(
            createElement(IntelligenceIndex, {
                summary: {
                    total_insights: 2,
                    unread_insights: 1,
                    by_severity: { critical: 1, warning: 1, info: 0 },
                },
                insights: sampleInsights,
                notice: noticeText,
                filters: { rule_key: null, severity: null, is_read: null },
            }),
        );

        expect(html).not.toContain('Mark all as read');
        expect(html).not.toContain('Mark as read');
    });

    it('formats supporting monetary and percentage values safely without Number precision loss', () => {
        expect(formatSupportingValue('amount', '9007199254740993')).toBe(
            'Rp9.007.199.254.740.993',
        );
        expect(formatSupportingValue('utilization', '92.5')).toBe('92,5%');
        expect(formatSupportingValue('category', 'Food')).toBe('Food');
    });

    it('renders empty states and loading skeleton', () => {
        mockRole = 'owner';
        const filteredEmpty = renderToStaticMarkup(
            createElement(IntelligenceIndex, {
                summary: {
                    total_insights: 2,
                    unread_insights: 1,
                    by_severity: { critical: 1, warning: 1, info: 0 },
                },
                insights: [],
                notice: noticeText,
                filters: {
                    rule_key: null,
                    severity: 'critical',
                    is_read: null,
                },
            }),
        );
        expect(filteredEmpty).toContain('No insights match your filters');
        expect(filteredEmpty).toContain('Clear filters');

        const allReadEmpty = renderToStaticMarkup(
            createElement(IntelligenceIndex, {
                summary: {
                    total_insights: 3,
                    unread_insights: 0,
                    by_severity: { critical: 0, warning: 1, info: 2 },
                },
                insights: [],
                notice: noticeText,
                filters: { rule_key: null, severity: null, is_read: null },
            }),
        );
        expect(allReadEmpty).toContain('All insights read');

        const skeletonHtml = renderToStaticMarkup(
            createElement(IntelligenceSkeleton),
        );
        expect(skeletonHtml).toContain('Loading financial intelligence');
    });
});
