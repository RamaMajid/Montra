import { expect, test } from '@playwright/test';
import {
    assertNoUnexpectedFailures,
    installPageMonitoring,
} from './monitoring';

const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'mobile', width: 390, height: 844 },
    { name: 'small mobile', width: 375, height: 812 },
] as const;

const readOnlyRoutes = [
    '/dashboard',
    '/accounts',
    '/categories',
    '/transactions',
    '/imports',
    '/budgets',
    '/savings-goals/page',
    '/intelligence/page',
    '/analytics/page',
    '/reports/page',
    '/workspaces',
    '/settings/profile',
] as const;

test.describe('responsive application regression', () => {
    for (const viewport of viewports) {
        test(`${viewport.name} layout keeps primary content usable`, async ({
            page,
        }) => {
            test.setTimeout(120_000);
            await page.setViewportSize(viewport);
            installPageMonitoring(page);

            for (const route of readOnlyRoutes) {
                await page.goto(route);
                await expect(page.locator('#main-content')).toBeVisible();
                const overflow = await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth >
                        window.innerWidth,
                );
                expect(overflow, `${route} overflows at ${viewport.name}`).toBe(
                    false,
                );
            }

            await page.goto('/dashboard');
            await expect(
                page.getByRole('button', { name: 'Toggle navigation' }),
            ).toBeVisible();
            if (viewport.width < 768) {
                await page
                    .getByRole('button', { name: 'Toggle navigation' })
                    .click();
                await expect(
                    page.getByRole('link', {
                        name: 'Transactions',
                        exact: true,
                    }),
                ).toBeVisible();
                await page.keyboard.press('Escape');
            } else {
                await expect(
                    page.getByRole('link', {
                        name: 'Transactions',
                        exact: true,
                    }),
                ).toBeVisible();
            }
        });
    }
});

test.describe('accessibility and reliability', () => {
    test.beforeEach(async ({ page }) => {
        installPageMonitoring(page);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('primary pages expose landmarks, titles, headings, and named controls', async ({
        page,
    }) => {
        for (const route of [
            '/dashboard',
            '/transactions',
            '/analytics/page',
            '/reports/page',
            '/settings/profile',
        ]) {
            await page.goto(route);
            await expect(page).toHaveTitle(/.+/);
            await expect(page.locator('#main-content')).toBeVisible();
            await expect(
                page.locator('#main-content h1, #main-content h2').first(),
            ).toBeVisible();
            await expect(
                page.getByRole('button', { name: 'Toggle navigation' }),
            ).toHaveAccessibleName('Toggle navigation');
        }
    });

    test('keyboard reaches skip link and navigation controls', async ({
        page,
    }) => {
        await page.goto('/dashboard');
        await page.keyboard.press('Tab');
        await expect(
            page.getByRole('link', { name: 'Skip to main content' }),
        ).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.locator('#main-content')).toBeFocused();

        await page.getByRole('button', { name: 'Toggle navigation' }).focus();
        await expect(
            page.getByRole('button', { name: 'Toggle navigation' }),
        ).toBeFocused();
    });

    test('reload preserves authenticated context and report controls', async ({
        page,
    }) => {
        await page.goto('/reports/page?period=previous_month');
        await expect(
            page.getByRole('heading', { name: 'Reports' }),
        ).toBeVisible();
        await page.reload();
        await expect(page).toHaveURL(/period=previous_month/);
        await expect(page.getByLabel('Report period filters')).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'Export CSV' }),
        ).toBeVisible();
    });
});
