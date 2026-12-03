import { expect, test as setup } from '@playwright/test';
import {
    installPageMonitoring,
    assertNoUnexpectedFailures,
} from './monitoring';

const email = process.env.PLAYWRIGHT_LOGIN_EMAIL ?? 'dev@montra.test';
const password = process.env.MONTRA_DEV_USER_PASSWORD;

setup('authenticate development account', async ({ page }) => {
    const requestStartedAt = new Map<string, number>();

    installPageMonitoring(page);
    page.on('request', (request) => {
        if (
            request.url().endsWith('/login') ||
            request.url().endsWith('/dashboard')
        ) {
            requestStartedAt.set(request.url(), Date.now());
        }
    });
    page.on('response', (response) => {
        const url = response.url();
        if (url.endsWith('/login') || url.endsWith('/dashboard')) {
            const startedAt = requestStartedAt.get(url);
            console.log(
                `${response.request().method()} ${new URL(url).pathname} ${response.status()} ${startedAt ? `${Date.now() - startedAt}ms` : 'timing unavailable'}`,
            );
        }
    });

    await page.goto('/login');
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('textbox', { name: 'Password' }).fill(password ?? '');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
    assertNoUnexpectedFailures(page);
    await page.context().storageState({ path: 'playwright-results/auth.json' });
});
