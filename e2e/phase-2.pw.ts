import { expect, test } from '@playwright/test';
import {
    assertNoUnexpectedFailures,
    installPageMonitoring,
} from './monitoring';

const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const accountName = `E2E-Account-${suffix}`;
const editedAccountName = `${accountName}-Edited`;
const categoryName = `E2E-Category-${suffix}`;
const editedCategoryName = `${categoryName}-Edited`;
const largeBalance = '9007199254740993';

function monitor(page: Parameters<typeof installPageMonitoring>[0]): void {
    installPageMonitoring(page);
}

test.describe('accounts', () => {
    test.beforeEach(async ({ page }) => {
        monitor(page);
        await page.goto('/accounts');
        await expect(page).toHaveURL(/\/accounts$/);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('renders existing account list and formatted IDR balances', async ({
        page,
    }) => {
        await expect(
            page.getByRole('heading', { name: 'Accounts', exact: true }),
        ).toBeVisible();
        const accountList = page.getByRole('heading', { name: 'All accounts' });
        const emptyState = page.getByRole('heading', {
            name: 'No accounts yet',
        });
        await expect(accountList.or(emptyState)).toBeVisible();
        if (await accountList.isVisible()) {
            await expect(
                page.getByText(/Current balance/).first(),
            ).toBeVisible();
            await expect(page.getByText(/Rp\s?[\d.]+/).first()).toBeVisible();
        }
    });

    test('creates, edits, archives, restores, and persists an E2E account', async ({
        page,
    }) => {
        await page
            .locator('header')
            .filter({ hasText: 'Accounts' })
            .getByRole('button', { name: 'Add account' })
            .click();
        await page.getByLabel('Account name').fill(accountName);
        await page.getByLabel('Account type').selectOption('bank');
        await page.getByLabel('Initial balance (IDR)').fill(largeBalance);
        await page.getByLabel('Institution or provider').fill('E2E Bank');
        await page.getByRole('button', { name: 'Create account' }).click();

        const account = page
            .locator('article')
            .filter({ hasText: accountName });
        await expect(account).toHaveCount(1);
        await expect(account).toContainText(accountName);
        await expect(account).toContainText('Rp9.007.199.254.740.993');
        await page.reload();
        await expect(
            page.locator('article').filter({ hasText: accountName }),
        ).toHaveCount(1);

        await account.getByRole('button', { name: 'Edit' }).click();
        await page.getByLabel('Account name').fill(editedAccountName);
        await page
            .getByLabel('Institution or provider')
            .fill('E2E Bank Edited');
        await page.getByRole('button', { name: 'Save changes' }).click();
        const editedAccount = page
            .locator('article')
            .filter({ hasText: editedAccountName });
        await expect(editedAccount).toContainText('E2E Bank Edited');
        await page.reload();
        await expect(
            page.locator('article').filter({ hasText: editedAccountName }),
        ).toHaveCount(1);

        await editedAccount.getByRole('button', { name: 'Archive' }).click();
        await expect(
            page.getByRole('dialog', { name: `Archive ${editedAccountName}?` }),
        ).toBeVisible();
        await page
            .getByRole('dialog', { name: `Archive ${editedAccountName}?` })
            .getByRole('button', { name: 'Archive account' })
            .click();
        const archivedAccount = page
            .locator('article')
            .filter({ hasText: editedAccountName });
        await expect(archivedAccount).toContainText('Archived');
        await expect(
            archivedAccount.getByRole('button', { name: 'Restore' }),
        ).toBeVisible();

        await archivedAccount.getByRole('button', { name: 'Restore' }).click();
        await expect(archivedAccount).not.toContainText('Archived');
        await page.reload();
        await expect(
            page.locator('article').filter({ hasText: editedAccountName }),
        ).toContainText('E2E Bank Edited');
    });

    test('rejects negative initial balance for cash and accepts it for bank', async ({
        page,
    }) => {
        await page
            .locator('header')
            .filter({ hasText: 'Accounts' })
            .getByRole('button', { name: 'Add account' })
            .click();
        await page
            .getByLabel('Account name')
            .fill(`E2E-Cash-Validation-${suffix}`);
        await page.getByLabel('Account type').selectOption('cash');
        await page.getByLabel('Initial balance (IDR)').fill('-1');
        await page.getByRole('button', { name: 'Create account' }).click();
        await expect(page.getByLabel('Initial balance (IDR)')).toHaveJSProperty(
            'validity.valid',
            false,
        );
        await expect(
            page
                .locator('article')
                .filter({ hasText: `E2E-Cash-Validation-${suffix}` }),
        ).toHaveCount(0);
        await page.getByRole('button', { name: 'Cancel' }).click();

        await page
            .locator('header')
            .filter({ hasText: 'Accounts' })
            .getByRole('button', { name: 'Add account' })
            .click();
        const permittedName = `E2E-Bank-Negative-${suffix}`;
        await page.getByLabel('Account name').fill(permittedName);
        await page.getByLabel('Account type').selectOption('bank');
        await page.getByLabel('Initial balance (IDR)').fill('-1');
        await page.getByRole('button', { name: 'Create account' }).click();
        const permittedAccount = page
            .locator('article')
            .filter({ hasText: permittedName });
        await expect(permittedAccount).toContainText('-Rp1');
    });
});

test.describe('categories', () => {
    test.beforeEach(async ({ page }) => {
        monitor(page);
        await page.goto('/categories');
        await expect(page).toHaveURL(/\/categories$/);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('renders category list with existing default categories', async ({
        page,
    }) => {
        await expect(
            page.getByRole('heading', { name: 'Categories', exact: true }),
        ).toBeVisible();
        await expect(
            page.getByRole('heading', { name: 'Income', exact: true }),
        ).toBeVisible();
        await expect(
            page.getByRole('heading', { name: 'Expense', exact: true }),
        ).toBeVisible();
        await expect(page.getByText('Default').first()).toBeVisible();
    });

    test('creates, edits, archives, restores, and persists an E2E category', async ({
        page,
    }) => {
        await page.getByRole('button', { name: 'Add category' }).click();
        await page.getByLabel('Category name').fill(categoryName);
        await page.getByLabel('Category type').selectOption('expense');
        await page.getByLabel('Description').fill('E2E category description');
        await page.getByLabel('Color').fill('#34785A');
        await page.getByRole('button', { name: 'Create category' }).click();

        let category = page.locator('article').filter({
            has: page.getByRole('heading', {
                name: categoryName,
                exact: true,
            }),
        });
        await expect(category).toHaveCount(1);
        await expect(category).toContainText(categoryName);
        await page.reload();
        await expect(
            page.locator('article').filter({
                has: page.getByRole('heading', {
                    name: categoryName,
                    exact: true,
                }),
            }),
        ).toHaveCount(1);

        await category
            .getByRole('button', { name: `Edit ${categoryName}` })
            .click();
        await page.getByLabel('Category name').fill(editedCategoryName);
        await page.getByLabel('Description').fill('E2E edited description');
        await page.getByRole('button', { name: 'Save changes' }).click();
        category = page
            .locator('article')
            .filter({ hasText: editedCategoryName });
        await expect(category).toContainText('E2E edited description');
        await page.reload();
        await expect(
            page.locator('article').filter({ hasText: editedCategoryName }),
        ).toHaveCount(1);

        await category.getByRole('button', { name: 'Archive' }).click();
        await page
            .getByRole('dialog', { name: `Archive ${editedCategoryName}?` })
            .getByRole('button', { name: 'Archive category' })
            .click();
        await expect(category).toContainText('Archived');
        await expect(
            category.getByRole('button', {
                name: `Restore ${editedCategoryName}`,
            }),
        ).toBeVisible();

        await category
            .getByRole('button', { name: `Restore ${editedCategoryName}` })
            .click();
        await expect(category).not.toContainText('Archived');
        await page.reload();
        await expect(
            page.locator('article').filter({ hasText: editedCategoryName }),
        ).toContainText('E2E edited description');
    });

    test('shows validation feedback for missing category name', async ({
        page,
    }) => {
        await page.getByRole('button', { name: 'Add category' }).click();
        await page.getByRole('button', { name: 'Create category' }).click();
        await expect(page.getByLabel('Category name')).toHaveJSProperty(
            'validity.valid',
            false,
        );
        await expect(
            page.getByRole('heading', { name: 'Add category' }),
        ).toBeVisible();
        await expect(page.getByLabel('Category name')).toHaveValue('');
    });
});
