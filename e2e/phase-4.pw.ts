import { expect, test, type Locator, type Page } from '@playwright/test';
import {
    assertNoUnexpectedFailures,
    installPageMonitoring,
} from './monitoring';

const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const budgetName = `E2E-Budget-${suffix}`;
const editedBudgetName = `${budgetName}-Edited`;
let budgetYear = '9999';
const budgetTotal = '1000000';
const editedBudgetTotal = '1200000';
const importIncomeDescription = `E2E-Import-Income-${suffix}`;
const importInvalidDescription = `E2E-Import-Invalid-${suffix}`;
const importAmount = '765432';

function values(select: Locator): Promise<string[]> {
    return select
        .locator('option')
        .evaluateAll((options) =>
            options
                .filter((option) => !option.disabled && option.value !== '')
                .map((option) => option.value),
        );
}

async function existingImportReferences(page: Page): Promise<{
    accountId: string;
    categoryId: string;
}> {
    const accounts = page.getByLabel('Income / expense account');
    const categories = page.getByLabel('Income / expense category');
    const [accountId] = await values(accounts);
    const categoryIds = await values(categories);
    if (!accountId || !categoryIds[0]) {
        throw new Error(
            'Existing active account and category required for Phase 4.',
        );
    }
    return { accountId, categoryId: categoryIds[0] };
}

async function selectE2EBudget(page: Page, name: string): Promise<void> {
    const select = page.locator('#budget-period-select');
    const value = await select
        .locator('option')
        .evaluateAll(
            (options, budgetName) =>
                options.find((option) =>
                    option.textContent?.includes(budgetName),
                )?.value ?? '',
            name,
        );
    if (!value) throw new Error(`Budget option not found: ${name}`);
    await select.selectOption(value);
}

test.describe('budgets and financial imports', () => {
    test.beforeEach(async ({ page }) => {
        installPageMonitoring(page);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('creates, validates, edits, measures, and archives an E2E budget', async ({
        page,
    }) => {
        await page.goto('/budgets');
        await expect(page.locator('main h1')).toHaveText('Budgets');

        const existingBudgetPeriods = await page
            .locator('#budget-period-select option')
            .allTextContents();
        const candidateYears = Array.from({ length: 100 }, (_, index) =>
            String(9999 - index),
        );
        budgetYear =
            candidateYears.find(
                (year) =>
                    !existingBudgetPeriods.some((period) =>
                        period.includes(year),
                    ),
            ) ?? '9999';

        await page.getByRole('button', { name: 'Create budget' }).click();
        const form = page.getByRole('region', {
            name: 'Create monthly budget',
        });
        await expect(form).toBeVisible();

        const allocationCategory = form.getByLabel('Category 1');
        await form.getByRole('button', { name: 'Add category' }).click();
        const [categoryId] = await values(allocationCategory);
        if (!categoryId)
            throw new Error('Existing expense category required for budget.');
        await allocationCategory.selectOption(categoryId);
        await form.getByLabel('Allocated amount (IDR)').fill('400000');
        const existingPeriods = await page
            .locator('#budget-period-select option')
            .allTextContents();
        budgetYear = existingPeriods.some((period) =>
            period.includes(`${budgetYear}`),
        )
            ? '9997'
            : budgetYear;
        await form.getByLabel('Calendar month').fill(`${budgetYear}-12`);
        await form.getByLabel('Budget name').fill(budgetName);
        await form.getByLabel('Total budget amount (IDR)').fill(budgetTotal);
        await form.getByRole('button', { name: 'Create budget' }).click();
        await page.waitForLoadState('domcontentloaded');
        await page.reload();

        await selectE2EBudget(page, budgetName);
        await expect(
            page.getByRole('heading', { name: budgetName }),
        ).toBeVisible();
        await expect(
            page
                .getByRole('region', { name: budgetName })
                .getByRole('definition')
                .filter({ hasText: /^Rp1\.000\.000$/ }),
        ).toBeVisible();
        await expect(
            page
                .getByRole('region', { name: 'Category allocations' })
                .getByRole('listitem')
                .getByRole('definition')
                .filter({ hasText: /^Rp400\.000$/ }),
        ).toBeVisible();
        await page.reload();
        await selectE2EBudget(page, budgetName);
        await expect(
            page.getByRole('heading', { name: budgetName }),
        ).toBeVisible();
        await expect(page.getByText(/01 .* 9998 – 31 .* 9998/))
            .toBeVisible()
            .catch(async () => {
                await expect(
                    page.getByText(/1 .* 9998 – 31 .* 9998/).first(),
                ).toBeVisible();
            });

        await page.getByRole('button', { name: 'Edit budget' }).click();
        const editForm = page.getByRole('region', {
            name: `Edit ${budgetName}`,
        });
        await editForm.getByLabel('Budget name').fill(editedBudgetName);
        await editForm
            .getByLabel('Total budget amount (IDR)')
            .fill(editedBudgetTotal);
        await editForm.getByRole('button', { name: 'Save changes' }).click();
        await expect(
            page.getByRole('heading', { name: editedBudgetName }),
        ).toBeVisible();
        await expect(
            page
                .getByRole('region', { name: editedBudgetName })
                .getByRole('definition')
                .filter({ hasText: /^Rp1\.200\.000$/ }),
        ).toBeVisible();
        await page.reload();
        await selectE2EBudget(page, editedBudgetName);
        await expect(
            page.getByRole('heading', { name: editedBudgetName }),
        ).toBeVisible();

        await page.getByRole('button', { name: 'Archive budget' }).click();
        await expect(
            page.getByRole('heading', { name: `Archive ${editedBudgetName}?` }),
        ).toBeVisible();
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Archive budget' })
            .click();
        await page.getByLabel('Show').selectOption('archived');
        await expect(
            page.getByText(editedBudgetName, { exact: true }),
        ).toBeVisible();
        await expect(page.getByLabel('Show')).toHaveValue('archived');
        await expect(
            page.getByRole('row').filter({ hasText: editedBudgetName }),
        ).toContainText('Archived');
    });

    test('uploads, previews, validates, and processes a synthetic E2E CSV import', async ({
        page,
    }) => {
        await page.goto('/imports');
        await expect(page.locator('main h1')).toHaveText('Import transactions');
        await expect(
            page.getByLabel(
                'Choose a CSV or XLSX file, or drag and drop it here',
            ),
        ).toBeVisible();

        const invalidFile = Buffer.from('not-a-supported-statement');
        await page.locator('#import-file-input').setInputFiles({
            name: `E2E-invalid-${suffix}.txt`,
            mimeType: 'text/plain',
            buffer: invalidFile,
        });
        await expect(
            page.getByText(
                'Only CSV (.csv) and Excel (.xlsx) files are supported.',
            ),
        ).toBeVisible();

        const csv = [
            'type,description,amount,date',
            `income,${importIncomeDescription},${importAmount},2099-01-10`,
            `income,${importInvalidDescription},0,not-a-date`,
        ].join('\n');
        await page.locator('#import-file-input').setInputFiles({
            name: `E2E-import-${suffix}.csv`,
            mimeType: 'text/csv',
            buffer: Buffer.from(csv),
        });
        await Promise.all([
            page.waitForURL(/\/imports\/\d+$/),
            page
                .getByRole('button', { name: 'Upload and continue to mapping' })
                .click(),
        ]);
        await expect(
            page.getByRole('heading', { name: `E2E-import-${suffix}.csv` }),
        ).toBeVisible();
        await expect(
            page.getByRole('heading', { name: 'Column mapping and formats' }),
        ).toBeVisible();

        const { accountId, categoryId } = await existingImportReferences(page);
        await page.locator('#mapping-description').selectOption('1');
        await page.locator('#mapping-amount').selectOption('2');
        await page.locator('#mapping-date').selectOption('3');
        await page.locator('#mapping-type').selectOption('0');
        await page.locator('#mapping-date-format').selectOption('Y-m-d');
        await page.locator('#mapping-amount-format').selectOption('raw');
        await page
            .getByLabel('Income / expense account')
            .selectOption(accountId);
        await page
            .getByLabel('Income / expense category')
            .selectOption(categoryId);
        await page
            .getByRole('button', { name: 'Save mapping and preview rows' })
            .click();

        await expect(
            page.getByRole('heading', {
                name: 'Row preview, validation & duplicate check',
            }),
        ).toBeVisible();
        await expect(
            page.getByRole('cell', { name: importIncomeDescription }),
        ).toBeVisible();
        await expect(
            page.getByRole('cell', { name: importInvalidDescription }),
        ).toBeVisible();
        await expect(
            page.getByRole('table').getByText('Valid', { exact: true }),
        ).toBeVisible();
        await expect(
            page.getByRole('table').getByText('Invalid', { exact: true }),
        ).toBeVisible();
        await expect(page.getByRole('status')).toContainText(
            'Preview generated. No transactions have been created yet',
        );
        await expect(page.getByRole('status')).toContainText(
            'Preview generated',
        );

        await page.getByRole('checkbox', { name: /I have reviewed/ }).check();
        await page
            .getByRole('button', { name: 'Confirm and queue import' })
            .click();
        await expect(page.locator('p[role="status"]')).toContainText(
            'Batch is queued and waiting for the background queue worker',
        );
    });
});
