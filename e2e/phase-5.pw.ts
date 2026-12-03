import { expect, test, type Page } from '@playwright/test';
import {
    assertNoUnexpectedFailures,
    installPageMonitoring,
} from './monitoring';

const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const goalName = `E2E-Savings-Goal-${suffix}`;
const editedGoalName = `${goalName}-Edited`;
const targetAmount = '9007199254740993';
const contributionAmount = '1234567890123456';

function goalCard(page: Page) {
    return page.locator('li').filter({ hasText: goalName });
}

test.describe('savings goals and intelligence', () => {
    test.beforeEach(async ({ page }) => {
        installPageMonitoring(page);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('creates, validates, edits, contributes to, and persists an E2E savings goal', async ({
        page,
    }) => {
        await page.goto('/savings-goals/page');
        await expect(page.locator('main h1')).toHaveText('Savings goals');
        await expect(
            page.getByRole('region', { name: 'Savings goals summary' }),
        ).toBeVisible();

        await page
            .locator('header')
            .getByRole('button', { name: 'Create goal' })
            .click();
        const form = page.getByRole('dialog');
        await expect(
            form.getByRole('heading', { name: 'Create savings goal' }),
        ).toBeVisible();
        await form.getByRole('button', { name: 'Create goal' }).click();
        await expect(
            form.getByText('Goal name is required.', { exact: true }),
        ).toBeVisible();
        await expect(
            form.getByText(
                'Target amount must be a whole positive IDR amount.',
                { exact: true },
            ),
        ).toBeVisible();
        await form.getByLabel('Goal name').fill(goalName);
        await form.getByLabel('Target amount (IDR)').fill('0');
        await form.getByRole('button', { name: 'Create goal' }).click();
        await expect(
            form.getByText(
                'Target amount must be between Rp1 and Rp9.223.372.036.854.775.807.',
                { exact: true },
            ),
        ).toBeVisible();
        await form.getByLabel('Target amount (IDR)').fill(targetAmount);
        await form.getByLabel('Target date (optional)').fill('2099-12-31');
        await form.getByRole('button', { name: 'Create goal' }).click();

        const card = goalCard(page);
        await expect(card).toBeVisible();
        await expect(card).toContainText('Rp9.007.199.254.740.993');
        await expect(card.getByText('0%')).toBeVisible();

        await card.getByRole('button', { name: 'Edit' }).click();
        const editForm = page.getByRole('dialog');
        await expect(
            editForm.getByRole('heading', { name: 'Edit savings goal' }),
        ).toBeVisible();
        await editForm.getByLabel('Goal name').fill(editedGoalName);
        await editForm.getByRole('button', { name: 'Save changes' }).click();

        const editedCard = page
            .locator('li')
            .filter({ hasText: editedGoalName });
        await expect(editedCard).toBeVisible();
        await editedCard.getByRole('button', { name: 'Contributions' }).click();
        const contributions = page.getByRole('dialog');
        await expect(
            contributions.getByRole('heading', { name: editedGoalName }),
        ).toBeVisible();
        await expect(
            contributions.getByRole('heading', {
                name: 'Contribution history',
            }),
        ).toBeVisible();

        await contributions.getByLabel('Amount (IDR)').fill('0');
        await contributions
            .getByRole('button', { name: 'Add contribution' })
            .click();
        await expect(
            contributions.getByText(
                'Amount must be between Rp1 and Rp9.223.372.036.854.775.807.',
                { exact: true },
            ),
        ).toBeVisible();
        await contributions.getByLabel('Amount (IDR)').fill(contributionAmount);
        await contributions
            .getByLabel('Notes (optional)')
            .fill('E2E contribution');
        await contributions
            .getByRole('button', { name: 'Add contribution' })
            .click();

        await expect(contributions).toContainText('Rp1.234.567.890.123.456');
        await expect(contributions).toContainText('13,71% funded');
        await contributions.getByRole('button', { name: 'Close' }).click();
        await expect(editedCard).toContainText('Rp1.234.567.890.123.456');

        await page.reload();
        const persistedCard = page
            .locator('li')
            .filter({ hasText: editedGoalName });
        await expect(persistedCard).toBeVisible();
        await expect(persistedCard).toContainText('Rp1.234.567.890.123.456');
        await expect(persistedCard).toContainText('Progress');
        await expect(persistedCard).toContainText('13,71%');
        await persistedCard.getByRole('button', { name: 'Archive' }).click();
        const archiveDialog = page.getByRole('dialog');
        await archiveDialog
            .getByRole('button', { name: 'Archive goal' })
            .click();
        await page.getByRole('button', { name: 'Archived' }).click();
        const archivedCard = page
            .locator('li')
            .filter({ hasText: editedGoalName });
        await expect(archivedCard).toBeVisible();
        await expect(archivedCard).toContainText('Archived');
    });

    test('views intelligence and preserves read state for an existing insight', async ({
        page,
    }) => {
        await page.goto('/intelligence/page');
        await expect(page.locator('main h1')).toHaveText(
            'Financial intelligence',
        );
        await expect(
            page.getByRole('region', {
                name: 'Financial intelligence summary',
            }),
        ).toBeVisible();

        const unread = page.getByText('Unread', { exact: true }).first();
        if (await unread.isVisible().catch(() => false)) {
            const card = unread.locator('xpath=ancestor::li');
            const title = await card.locator('h3').textContent();
            await card.getByRole('button', { name: 'Mark as read' }).click();
            await expect(card.getByText('Read', { exact: true })).toBeVisible();
            await page.reload();
            const persistedCard = page
                .locator('li')
                .filter({ hasText: title ?? '' });
            await expect(
                persistedCard.getByText('Read', { exact: true }),
            ).toBeVisible();
        } else {
            await expect(
                page.getByText(/No financial insights yet|All insights read/),
            ).toBeVisible();
        }
    });
});
