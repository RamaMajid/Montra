import { defineConfig, devices } from '@playwright/test';
import { runCiPreflight } from './e2e/preflight.ci';

runCiPreflight();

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
    forbidOnly: true,
    retries: 2,
    use: {
        baseURL: 'http://127.0.0.1:8000',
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
