import { expect, test, type Locator, type Page } from '@playwright/test';
import {
    assertNoUnexpectedFailures,
    installPageMonitoring,
} from './monitoring';

const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const incomeDescription = `E2E-Income-${suffix}`;
const expenseDescription = `E2E-Expense-${suffix}`;
const editedExpenseDescription = `${expenseDescription}-Edited`;
const transferDescription = `E2E-Transfer-${suffix}`;
const incomeAmount = 1234567890123n;
const expenseAmount = 234567n;
const editedExpenseAmount = 345678n;
const transferAmount = 456789n;
const transactionDate = new Date().toISOString().slice(0, 10);

function selectValues(select: Locator): Promise<string[]> {
    return select
        .locator('option')
        .evaluateAll((options) =>
            options
                .filter((option) => !option.disabled && option.value !== '')
                .map((option) => option.value),
        );
}

function parseIdr(text: string): bigint {
    const match = text.match(/-?Rp[\d.]+/);
    if (!match) throw new Error(`IDR value not found in: ${text}`);
    return BigInt(match[0].replace('Rp', '').replaceAll('.', ''));
}

async function accountBalance(page: Page, name: string): Promise<bigint> {
    await page.goto('/accounts', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main h1')).toHaveText('Accounts');
    const card = page.locator('article').filter({ hasText: name });
    await expect(card).toHaveCount(1);
    return parseIdr(
        (await card
            .getByText(/Current balance/)
            .locator('..')
            .textContent()) ?? '',
    );
}

async function openTransactionForm(page: Page): Promise<void> {
    await page.goto('/transactions', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main h1')).toHaveText('Transactions');
    await page.getByRole('button', { name: 'Add transaction' }).first().click();
    await expect(
        page.getByRole('heading', { name: 'Add transaction' }),
    ).toBeVisible();
}

async function chooseExistingOptions(page: Page): Promise<{
    accountId: string;
    categoryId: string;
}> {
    const form = page.getByRole('region', { name: 'Add transaction' });
    const accounts = form.getByLabel('Account');
    const categories = form.getByLabel('Category');
    const [accountId] = await selectValues(accounts);
    const [categoryId] = await selectValues(categories);
    if (!accountId || !categoryId) {
        throw new Error(
            'Existing active account and category required for Phase 3.',
        );
    }
    await accounts.selectOption(accountId);
    await categories.selectOption(categoryId);
    return { accountId, categoryId };
}

function transactionRow(page: Page, description: string): Locator {
    return page.getByRole('row').filter({ hasText: description });
}

test.describe('transactions and transfers', () => {
    test.beforeEach(async ({ page }) => {
        installPageMonitoring(page);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('renders existing transactions and filters by search, type, and date', async ({
        page,
    }) => {
        await page.goto('/transactions');
        await expect(page.locator('main h1')).toHaveText('Transactions');
        await expect(
            page.getByRole('search', { name: 'Filter and sort transactions' }),
        ).toBeVisible();

        const list = page.locator('#transaction-list-title');
        const empty = page.getByRole('heading', {
            name: 'No transactions found',
        });
        await expect(list)
            .toBeVisible()
            .catch(async () => {
                await expect(empty).toBeVisible();
            });

        await page.getByLabel('Search').fill('unlikely-e2e-no-match');
        await page.getByRole('button', { name: 'Apply filters' }).click();
        await expect(page).toHaveURL(/search=unlikely-e2e-no-match/);
        await expect(
            page.getByRole('heading', { name: 'No transactions found' }),
        ).toBeVisible();

        await page.getByRole('button', { name: 'Clear filters' }).click();
        await expect(page.getByLabel('Search')).toHaveValue('');
        await page.getByLabel('From date').fill('2099-01-01');
        await page.getByLabel('To date').fill('2099-01-01');
        await page.getByRole('button', { name: 'Apply filters' }).click();
        await expect(page).toHaveURL(/date_from=2099-01-01/);
        await expect(
            page.getByRole('heading', { name: 'No transactions found' }),
        ).toBeVisible();
        await page.getByRole('button', { name: 'Clear filters' }).click();
        await page.getByLabel('Type').selectOption('income');
        await page.getByRole('button', { name: 'Apply filters' }).click();
        await expect(page).toHaveURL(/type=income/);
        await expect(page.getByLabel('Type', { exact: true })).toHaveValue(
            'income',
        );
    });

    test('creates income and expense, verifies balances, edits, validates, and deletes E2E transactions', async ({
        page,
    }) => {
        test.setTimeout(60_000);
        await openTransactionForm(page);
        await page.getByLabel('Transaction type').selectOption('income');
        const { accountId, categoryId } = await chooseExistingOptions(page);
        const accountName = await page
            .getByRole('region', { name: 'Add transaction' })
            .getByLabel('Account')
            .locator('option:checked')
            .textContent();
        if (!accountName) throw new Error('Account name unavailable.');
        const beforeIncome = await accountBalance(page, accountName.trim());
        await openTransactionForm(page);
        const incomeForm = page.getByRole('region', {
            name: 'Add transaction',
        });
        await incomeForm.getByLabel('Transaction type').selectOption('income');
        await incomeForm.getByLabel('Description').fill(incomeDescription);
        await incomeForm
            .getByLabel('Amount (IDR)')
            .fill(incomeAmount.toString());
        await incomeForm.locator('#transaction-date').fill(transactionDate);
        await incomeForm.getByLabel('Account').selectOption(accountId);
        await incomeForm.getByLabel('Category').selectOption(categoryId);
        await page.getByRole('button', { name: 'Save transaction' }).click();

        const incomeRow = transactionRow(page, incomeDescription);
        await expect(incomeRow).toContainText(`Rp1.234.567.890.123`);
        await expect(incomeRow).toContainText('Income');
        await page.reload();
        await expect(transactionRow(page, incomeDescription)).toBeVisible();
        expect(await accountBalance(page, accountName.trim())).toBe(
            beforeIncome + incomeAmount,
        );

        await openTransactionForm(page);
        await page.getByLabel('Transaction type').selectOption('expense');
        await page.getByLabel('Description').fill(expenseDescription);
        await page.getByLabel('Amount (IDR)').fill(expenseAmount.toString());
        await page.locator('#transaction-date').fill(transactionDate);
        const transactionForm = page.getByRole('region', {
            name: 'Add transaction',
        });
        await transactionForm.getByLabel('Account').selectOption(accountId);
        const expenseCategoryId = (
            await selectValues(transactionForm.getByLabel('Category'))
        )[0];
        await transactionForm
            .getByLabel('Category')
            .selectOption(expenseCategoryId);
        await page.getByRole('button', { name: 'Save transaction' }).click();
        await page.getByLabel('Search').fill(expenseDescription);
        await page.getByRole('button', { name: 'Apply filters' }).click();
        await expect(transactionRow(page, expenseDescription)).toBeVisible();
        expect(await accountBalance(page, accountName.trim())).toBe(
            beforeIncome + incomeAmount - expenseAmount,
        );
        await page.goto(
            `/transactions?search=${encodeURIComponent(expenseDescription)}`,
        );
        await expect(transactionRow(page, expenseDescription)).toBeVisible();

        const expenseRow = transactionRow(page, expenseDescription);
        await expect(expenseRow).toBeVisible();
        await expect(
            expenseRow.getByRole('button', {
                name: `Edit ${expenseDescription}`,
            }),
        ).toBeEnabled();
        await expenseRow
            .getByRole('button', { name: `Edit ${expenseDescription}` })
            .click();
        const editForm = page.getByRole('region', {
            name: `Edit ${expenseDescription}`,
        });
        await editForm.getByLabel('Description').fill(editedExpenseDescription);
        await editForm
            .getByLabel('Amount (IDR)')
            .fill(editedExpenseAmount.toString());
        await editForm.getByRole('button', { name: 'Save changes' }).click();
        await page.reload();
        await expect(
            transactionRow(page, editedExpenseDescription),
        ).toContainText('-Rp345.678');
        await expect(
            transactionRow(page, editedExpenseDescription),
        ).toBeVisible();
        expect(await accountBalance(page, accountName.trim())).toBe(
            beforeIncome + incomeAmount - editedExpenseAmount,
        );

        await openTransactionForm(page);
        await page.getByLabel('Transaction type').selectOption('expense');
        await page
            .getByLabel('Description')
            .fill('E2E-Validation-Amount-' + suffix);
        await page.getByLabel('Amount (IDR)').fill('0');
        await expect(page.getByLabel('Amount (IDR)')).toHaveJSProperty(
            'validity.valid',
            false,
        );
        await page.getByRole('button', { name: 'Cancel' }).click();

        await page.goto('/transactions', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('main h1')).toHaveText('Transactions');
        await transactionRow(page, incomeDescription)
            .getByRole('button', { name: `Delete ${incomeDescription}` })
            .click();
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Delete transaction' })
            .click();
        await expect(transactionRow(page, incomeDescription)).toHaveCount(0);
        await page.reload();
        await expect(transactionRow(page, incomeDescription)).toHaveCount(0);
        expect(await accountBalance(page, accountName.trim())).toBe(
            beforeIncome - editedExpenseAmount,
        );
    });

    test('creates transfer between two existing accounts and reconciles balances', async ({
        page,
    }) => {
        await openTransactionForm(page);
        await page.getByLabel('Transaction type').selectOption('transfer');
        const source = page.getByLabel('Source account');
        const destination = page.getByLabel('Destination account');
        const sourceId = (await selectValues(source))[0];
        const destinationIds = (await selectValues(destination)).filter(
            (id) => id !== sourceId,
        );
        const destinationId = destinationIds[0];
        if (!sourceId || !destinationId) {
            throw new Error(
                'Two active accounts required for transfer Phase 3.',
            );
        }
        await source.selectOption(sourceId);
        await destination.selectOption(destinationId);
        const sourceName = (
            await source.locator('option:checked').textContent()
        )?.trim();
        const destinationName = (
            await destination.locator('option:checked').textContent()
        )?.trim();
        if (!sourceName || !destinationName)
            throw new Error('Transfer accounts unavailable.');
        const beforeSource = await accountBalance(page, sourceName);
        const beforeDestination = await accountBalance(page, destinationName);

        await openTransactionForm(page);
        await page.getByLabel('Transaction type').selectOption('transfer');
        await page.getByLabel('Source account').selectOption(sourceId);
        await page
            .getByLabel('Destination account')
            .selectOption(destinationId);
        await page.getByLabel('Description').fill(transferDescription);
        await page.getByLabel('Amount (IDR)').fill(transferAmount.toString());
        await page.locator('#transaction-date').fill(transactionDate);
        await page.getByRole('button', { name: 'Save transaction' }).click();

        const transferRow = transactionRow(page, transferDescription);
        await expect(transferRow).toContainText('Transfer');
        await expect(transferRow).toContainText('Rp456.789');
        await expect(transferRow).not.toContainText('Income');
        await expect(transferRow).not.toContainText('Expense');
        await page.reload();
        await expect(transactionRow(page, transferDescription)).toBeVisible();
        expect(await accountBalance(page, sourceName)).toBe(
            beforeSource - transferAmount,
        );
        expect(await accountBalance(page, destinationName)).toBe(
            beforeDestination + transferAmount,
        );
    });
});
