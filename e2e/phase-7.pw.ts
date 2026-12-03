import { expect, test } from '@playwright/test';
import {
    assertNoUnexpectedFailures,
    installPageMonitoring,
} from './monitoring';

test.describe('workspace and settings', () => {
    test.beforeEach(async ({ page }) => {
        installPageMonitoring(page);
    });

    test.afterEach(async ({ page }) => {
        assertNoUnexpectedFailures(page);
    });

    test('shows active workspace context and preserves it after navigation', async ({
        page,
    }) => {
        await page.goto('/workspaces');
        await expect(page.locator('main h1')).toHaveText('Workspaces');
        await expect(
            page.getByRole('heading', { name: 'Your workspaces' }),
        ).toBeVisible();
        await expect(page.getByText('Active', { exact: true })).toBeVisible();
        await expect(
            page
                .locator('#main-content')
                .getByText('owner', { exact: true })
                .first(),
        ).toBeVisible();
        await expect(
            page.getByRole('link', { name: 'Manage workspace' }),
        ).toBeVisible();

        await page.getByRole('link', { name: 'Manage workspace' }).click();
        await expect(page).toHaveURL(/\/workspaces\/\d+$/);
        await expect(page.getByText('Workspace management')).toBeVisible();
        await expect(
            page.getByText('Members (', { exact: false }),
        ).toBeVisible();
        await expect(
            page
                .locator('#main-content')
                .getByText('owner', { exact: true })
                .first(),
        ).toBeVisible();

        await page.reload();
        await expect(page.getByText('Workspace management')).toBeVisible();
        await page.getByRole('link', { name: 'All workspaces' }).click();
        await expect(page).toHaveURL(/\/workspaces$/);
        await expect(page.getByText('Active', { exact: true })).toBeVisible();
    });

    test('renders membership controls without mutating members or invitations', async ({
        page,
    }) => {
        await page.goto('/workspaces');
        await page.getByRole('link', { name: 'Manage workspace' }).click();

        await expect(
            page.getByRole('heading', { name: /Members \(/ }),
        ).toBeVisible();
        await expect(page.getByText('You', { exact: true })).toBeVisible();
        await expect(
            page.getByRole('heading', { name: 'Invite a family member' }),
        ).toHaveCount(0);
        await expect(page.getByText(/Pending invitations/)).toHaveCount(0);
        await expect(
            page.getByRole('button', { name: 'Create invitation' }),
        ).toHaveCount(0);
    });

    test('loads profile settings and navigates across safe settings sections', async ({
        page,
    }) => {
        await page.goto('/settings/profile');
        await expect(page).toHaveURL(/\/settings\/profile$/);
        await expect(
            page.getByRole('heading', { name: 'Settings', exact: true }),
        ).toBeVisible();
        await expect(
            page.getByRole('heading', { name: 'Profile', exact: true }),
        ).toBeVisible();
        await expect(page.getByLabel('Name')).not.toHaveValue('');
        await expect(page.getByLabel('Email address')).toHaveValue(
            'dev@montra.test',
        );
        await expect(
            page.getByRole('navigation', { name: 'Settings' }),
        ).toBeVisible();

        await page.getByRole('link', { name: 'Security' }).click();
        await expect(page).toHaveURL(/\/user\/confirm-password$/);
        await expect(
            page.getByRole('heading', { name: 'Confirm password' }),
        ).toBeVisible();
        await page.goBack();

        await page.getByRole('link', { name: 'Profile', exact: true }).click();
        await expect(page).toHaveURL(/\/settings\/profile$/);
        await expect(
            page.getByRole('heading', { name: 'Profile', exact: true }),
        ).toBeVisible();
    });

    test('changes and restores appearance preference locally', async ({
        page,
    }) => {
        await page.goto('/settings/appearance');
        await expect(
            page.locator('h2').filter({ hasText: 'Appearance settings' }),
        ).toBeVisible();

        const options = page.getByRole('button', {
            name: /^(Light|Dark|System)$/,
        });
        const original = await options.evaluateAll((buttons) =>
            buttons
                .find(
                    (button) => button.getAttribute('aria-pressed') === 'true',
                )
                ?.textContent?.trim(),
        );
        expect(original).toBeTruthy();

        const replacement = original === 'Dark' ? 'Light' : 'Dark';
        await page
            .getByRole('button', { name: replacement, exact: true })
            .click();
        await expect(
            page.getByRole('button', { name: replacement, exact: true }),
        ).toHaveAttribute('aria-pressed', 'true');

        await page
            .getByRole('button', { name: original!, exact: true })
            .click();
        await expect(
            page.getByRole('button', { name: original!, exact: true }),
        ).toHaveAttribute('aria-pressed', 'true');
    });
});
