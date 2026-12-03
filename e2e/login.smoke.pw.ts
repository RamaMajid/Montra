import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('login page renders Montra login UI', async ({ page }) => {
    await page.goto('/login');

    await expect(page).toHaveTitle(/Log in/i);
    await expect(
        page.getByRole('heading', { name: /log in to your account/i }),
    ).toBeVisible();
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Password' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
});
