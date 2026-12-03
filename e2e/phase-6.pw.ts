import { expect, test } from '@playwright/test';
import {
    assertNoUnexpectedFailures,
    installPageMonitoring,
} from './monitoring';

const reportTypes = [
    'Monthly Summary',
    'Income',
    'Expense',
    'Category',
    'Budget',
    'Savings',
] as const;

test.describe('analytics, reports, and export', () => {
    test.beforeEach(async ({ page }) => {
        installPageMonitoring(page);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('filters analytics and preserves rendered data after reload', async ({
        page,
    }) => {
        await page.goto('/analytics/page');
        await expect(page.locator('main h1')).toHaveText('Analytics');
        await expect(page.getByLabel('Analytics period')).toBeVisible();
        await expect(page.getByText(/Income:/).first()).toBeVisible();
        const analyticsPeriod = page.getByLabel('Period', { exact: true });
        await expect(analyticsPeriod).toHaveValue('current_month');

        await analyticsPeriod.selectOption('previous_month');
        await page.getByRole('button', { name: 'Apply period' }).click();
        await expect(page).toHaveURL(/period=previous_month/);
        await expect(page.locator('main h1')).toHaveText('Analytics');
        await expect(page.getByLabel('Period', { exact: true })).toHaveValue(
            'previous_month',
        );

        await page.reload();
        await expect(page.getByLabel('Period', { exact: true })).toHaveValue(
            'previous_month',
        );
        await expect(page.locator('main h1')).toHaveText('Analytics');
        await page.getByRole('link', { name: 'Reports', exact: true }).click();
        await expect(page).toHaveURL(/\/reports\/page$/);
        await expect(page.locator('main h1')).toHaveText('Reports');
    });

    test('renders every supported report and exports parseable CSV', async ({
        page,
    }) => {
        test.setTimeout(120_000);
        await page.goto('/reports/page');
        await expect(page.locator('main h1')).toHaveText('Reports');
        await expect(
            page.getByRole('navigation', { name: 'Report types' }),
        ).toBeVisible();

        for (const type of reportTypes) {
            const typeButton = page.getByRole('button', {
                name: type,
                exact: true,
            });
            await typeButton.click();
            await expect(typeButton).toHaveAttribute('aria-current', 'page');
            await expect(page.locator('main h1')).toHaveText('Reports');
            await expect(
                page.getByLabel('Report period filters'),
            ).toBeVisible();
            await expect(
                page.getByRole('button', { name: 'Export CSV' }),
            ).toBeVisible();

            const downloadPromise = page.waitForEvent('download');
            await page.getByRole('button', { name: 'Export CSV' }).click();
            const download = await downloadPromise;
            const filename = download.suggestedFilename();
            expect(filename).toMatch(
                /^montra-[a-z-]+-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.csv$/,
            );

            const content = await download.createReadStream();
            if (!content) {
                throw new Error(`Unable to read CSV download for ${type}.`);
            }
            const chunks: Buffer[] = [];
            for await (const chunk of content) {
                chunks.push(Buffer.from(chunk));
            }
            const csv = Buffer.concat(chunks).toString('utf8');
            const lines = csv.trimEnd().split(/\r?\n/);
            expect(lines[0]).not.toBe('');
            expect(lines.length).toBeGreaterThanOrEqual(1);
            expect(csv).toContain(',');
            await expect(page.getByRole('status')).toContainText('Exported');
        }
    });

    test('applies custom report period and keeps it after reload', async ({
        page,
    }) => {
        await page.goto('/reports/page');
        await page.getByLabel('Period', { exact: true }).selectOption('custom');
        await page.getByLabel('From', { exact: true }).fill('2024-02-29');
        await page.getByLabel('To', { exact: true }).fill('2024-02-29');
        await page.getByRole('button', { name: 'Apply filters' }).click();

        await expect(page).toHaveURL(/period=custom/);
        await expect(page).toHaveURL(/date_from=2024-02-29/);
        await expect(page).toHaveURL(/date_to=2024-02-29/);
        await expect(page.getByLabel('Period', { exact: true })).toHaveValue(
            'custom',
        );
        await expect(page.getByLabel('From', { exact: true })).toHaveValue(
            '2024-02-29',
        );
        await expect(page.getByLabel('To', { exact: true })).toHaveValue(
            '2024-02-29',
        );

        await page.reload();
        await expect(page.getByLabel('Period', { exact: true })).toHaveValue(
            'custom',
        );
        await expect(page.getByLabel('From', { exact: true })).toHaveValue(
            '2024-02-29',
        );
        await expect(page.getByLabel('To', { exact: true })).toHaveValue(
            '2024-02-29',
        );
    });
});
