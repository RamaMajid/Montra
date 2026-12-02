import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import { validateContributionForm } from '@/components/savings-goals/goal-contributions-dialog';
import { validateGoalForm } from '@/components/savings-goals/goal-form-dialog';
import type { SavingsGoalItem } from '@/components/savings-goals/types';
import SavingsGoalsIndex, {
    SavingsGoalsSkeleton,
    buildSavingsGoalsQuery,
    savingsGoalStatusOptions,
} from '@/pages/savings-goals/index';
import savingsGoals from '@/routes/savings-goals';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: { get: vi.fn(), reload: vi.fn() },
}));

const sampleGoals: SavingsGoalItem[] = [
    {
        id: 1,
        name: 'Dana Darurat 2027',
        description: 'Tabungan darurat keluarga',
        target_amount: '9007199254740993',
        target_date: '2027-12-31',
        status: 'active',
        created_by: 1,
        creator_name: 'Rifki',
        can_edit: true,
        can_archive: true,
        progress: {
            target_amount: '9007199254740993',
            total_contributions: '4503599627370496',
            remaining_amount: '4503599627370497',
            progress_percentage: '50',
            is_completed: false,
            status: 'active',
        },
    },
    {
        id: 2,
        name: 'Dana Pendidikan',
        description: null,
        target_amount: '5000000',
        target_date: null,
        status: 'completed',
        created_by: 2,
        creator_name: 'Ayu',
        can_edit: false,
        can_archive: false,
        progress: {
            target_amount: '5000000',
            total_contributions: '5000000',
            remaining_amount: '0',
            progress_percentage: '100',
            is_completed: true,
            status: 'completed',
        },
    },
];

describe('Savings Goals Phase 7', () => {
    it('uses generated Wayfinder savingsGoals.page route and contract-supported status filters', () => {
        expect(savingsGoals.page.url()).toBe('/savings-goals/page');
        expect(savingsGoalStatusOptions.map((o) => o.value)).toEqual([
            null,
            'active',
            'completed',
            'archived',
        ]);
        expect(buildSavingsGoalsQuery(null)).toEqual({});
        expect(buildSavingsGoalsQuery('active')).toEqual({ status: 'active' });
        expect(buildSavingsGoalsQuery('completed')).toEqual({
            status: 'completed',
        });
        expect(buildSavingsGoalsQuery('archived')).toEqual({
            status: 'archived',
        });
    });

    it('renders summary, 64-bit BigInt IDR amounts, accessible progressbars, and role-based actions', () => {
        const html = renderToStaticMarkup(
            createElement(SavingsGoalsIndex, {
                summary: {
                    total_goals: 2,
                    active_goals: 1,
                    completed_goals: 1,
                    total_target_amount: '9007199259740993',
                    total_saved_amount: '4503599632370496',
                },
                goals: sampleGoals,
                can_create: true,
                filters: { status: null },
            }),
        );

        expect(html).toContain('Rp9.007.199.254.740.993');
        expect(html).toContain('Rp4.503.599.627.370.496');
        expect(html).toContain('Rp4.503.599.627.370.497');
        expect(html).toContain('50%');
        expect(html).toContain('role="progressbar"');
        expect(html).toContain('Create goal');
        expect(html).toContain('Contributions');
        expect(html).toContain('Edit');
        expect(html).toContain('Archive');
    });

    it('hides create, edit, and archive controls for viewer permissions', () => {
        const viewerGoals = sampleGoals.map((g) => ({
            ...g,
            can_edit: false,
            can_archive: false,
        }));

        const html = renderToStaticMarkup(
            createElement(SavingsGoalsIndex, {
                summary: {
                    total_goals: 2,
                    active_goals: 1,
                    completed_goals: 1,
                    total_target_amount: '9007199259740993',
                    total_saved_amount: '4503599632370496',
                },
                goals: viewerGoals,
                can_create: false,
                filters: { status: null },
            }),
        );

        expect(html).not.toContain('Create goal');
        expect(html).not.toContain('>Edit<');
        expect(html).not.toContain('>Archive<');
        expect(html).toContain('Contributions');
    });

    it('validates goal and contribution forms with BigInt bounds and date format', () => {
        expect(
            validateGoalForm({
                name: '   ',
                description: '',
                target_amount: '0',
                target_date: 'invalid',
            }),
        ).toEqual({
            name: ['Goal name is required.'],
            target_amount: [
                'Target amount must be between Rp1 and Rp9.223.372.036.854.775.807.',
            ],
            target_date: ['Target date must use YYYY-MM-DD format.'],
        });

        expect(
            validateGoalForm({
                name: 'Dana Darurat',
                description: 'Catatan',
                target_amount: '9007199254740993',
                target_date: '2027-12-31',
            }),
        ).toEqual({});

        expect(
            validateContributionForm({
                amount: '9999999999999999999',
                contribution_date: '2026-11-20',
                notes: '',
            }),
        ).toEqual({
            amount: [
                'Amount must be between Rp1 and Rp9.223.372.036.854.775.807.',
            ],
        });

        expect(
            validateContributionForm({
                amount: '500000',
                contribution_date: '2026-11-20',
                notes: 'Setoran rutin',
            }),
        ).toEqual({});
    });

    it('renders empty states and loading skeleton', () => {
        const emptyHtml = renderToStaticMarkup(
            createElement(SavingsGoalsIndex, {
                summary: {
                    total_goals: 0,
                    active_goals: 0,
                    completed_goals: 0,
                    total_target_amount: '0',
                    total_saved_amount: '0',
                },
                goals: [],
                can_create: true,
                filters: { status: 'archived' },
            }),
        );

        expect(emptyHtml).toContain('No archived savings goals');
        expect(emptyHtml).toContain('Show all goals');

        const skeletonHtml = renderToStaticMarkup(
            createElement(SavingsGoalsSkeleton),
        );
        expect(skeletonHtml).toContain('Loading savings goals');
    });
});
