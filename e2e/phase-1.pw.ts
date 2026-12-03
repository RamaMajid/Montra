import { expect, test } from '@playwright/test';
import {
    assertNoUnexpectedFailures,
    installPageMonitoring,
} from './monitoring';

const loginEmail = process.env.PLAYWRIGHT_LOGIN_EMAIL ?? 'dev@montra.test';
const loginPassword = process.env.MONTRA_DEV_USER_PASSWORD;

test.describe('authenticated journeys', () => {
    test.beforeEach(async ({ page }) => {
        installPageMonitoring(page);
        await page.goto('/dashboard');
        await expect(page).toHaveURL(/\/dashboard$/);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('logs in through UI and renders active workspace dashboard', async ({
        page,
    }) => {
        await expect(
            page.getByRole('heading', { name: 'Dashboard' }),
        ).toBeVisible();
        await page.goto('/workspaces');
        await expect(
            page.getByText(/personal workspace/i).first(),
        ).toBeVisible();
        await page.goto('/dashboard');
        await expect(
            page
                .getByRole('navigation', { name: 'Primary navigation' })
                .getByRole('link', { name: 'Dashboard' }),
        ).toBeVisible();
    });

    test('authenticated root redirects to dashboard', async ({ page }) => {
        await page.goto('/');
        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(
            page.getByRole('heading', { name: 'Dashboard' }),
        ).toBeVisible();
    });

    test('dashboard refresh retains authentication and workspace context', async ({
        page,
    }) => {
        await page.reload();
        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(
            page.getByRole('heading', { name: 'Dashboard' }),
        ).toBeVisible();
        await page.goto('/workspaces');
        await expect(
            page.getByText(/personal workspace/i).first(),
        ).toBeVisible();
    });

    test('all sidebar navigation opens valid pages', async ({ page }) => {
        const navigation = page.getByRole('navigation', {
            name: 'Primary navigation',
        });
        const destinations = [
            ['Dashboard', /\/dashboard$/],
            ['Transactions', /\/transactions$/],
            ['Import transactions', /\/imports$/],
            ['Accounts', /\/accounts$/],
            ['Categories', /\/categories$/],
            ['Budgets', /\/budgets$/],
            ['Savings goals', /\/savings-goals\/page$/],
            ['Analytics', /\/analytics\/page$/],
            ['Financial intelligence', /\/intelligence\/page$/],
            ['Reports', /\/reports\/page$/],
            ['Workspace', /\/workspaces$/],
            ['Settings', /\/settings\/profile$/],
        ] as const;

        for (const [name, url] of destinations) {
            await navigation.getByRole('link', { name, exact: true }).click();
            await expect(page).toHaveURL(url);
            await expect(page.locator('main h1')).toBeVisible();
        }
    });
});

test('logout returns user to login', async ({ browser }) => {
    const context = await browser.newContext({
        storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    installPageMonitoring(page);
    await page.goto('/login');
    await page.getByLabel('Email address').fill(loginEmail);
    await page
        .getByRole('textbox', { name: 'Password' })
        .fill(loginPassword ?? '');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('button', { name: /Montra Developer/ }).click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
    assertNoUnexpectedFailures(page);
    await context.close();
});

test('invalid password stays on login with visible accessible feedback', async ({
    browser,
}) => {
    const context = await browser.newContext({
        storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    installPageMonitoring(page);
    await page.goto('/login');
    await page.getByLabel('Email address').fill(loginEmail);
    await page
        .getByRole('textbox', { name: 'Password' })
        .fill('invalid-phase-1-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('alert')).toHaveText(
        'Unable to log in with these credentials.',
    );
    await expect(page.getByLabel('Email address')).toHaveValue(loginEmail);
    assertNoUnexpectedFailures(page);
    await context.close();
});

test('guest access to dashboard redirects to login', async ({ browser }) => {
    const context = await browser.newContext({
        storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    installPageMonitoring(page);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
    assertNoUnexpectedFailures(page);
    await context.close();
});
