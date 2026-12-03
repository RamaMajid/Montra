import { defineConfig, devices } from '@playwright/test';
import { expectedBaseURL, runPreflight } from './e2e/preflight';

runPreflight();

export default defineConfig({
    testDir: './e2e',
    testMatch: '**/*.pw.ts',
    outputDir: 'playwright-results',
    reporter: [
        ['list'],
        ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ],
    timeout: 30_000,
    expect: { timeout: 5_000 },
    fullyParallel: false,
    workers: 1,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    use: {
        baseURL: expectedBaseURL,
        browserName: 'chromium',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        video: 'off',
    },
    projects: [
        {
            name: 'setup',
            testMatch: '**/auth.setup.pw.ts',
        },
        {
            name: 'chromium',
            dependencies: ['setup'],
            testMatch:
                '**/{login.smoke,phase-1,phase-2,phase-3,phase-4,phase-5,phase-6,phase-7,phase-8}.pw.ts',
            use: {
                ...devices['Desktop Chrome'],
                storageState: 'playwright-results/auth.json',
            },
        },
    ],
});
