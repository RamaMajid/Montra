import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

export const expectedBaseURL = 'http://127.0.0.1:8000';
export const expectedLoginEmail = 'dev@montra.test';

let loaded = false;

export function runPreflight(): void {
    if (loaded) {
        return;
    }

    dotenv.config({ path: path.resolve(process.cwd(), '.env') });

    const checks = {
        APP_ENV: process.env.APP_ENV,
        DB_CONNECTION: process.env.DB_CONNECTION,
        DB_DATABASE: process.env.DB_DATABASE,
        DB_HOST: process.env.DB_HOST,
        PLAYWRIGHT_BASE_URL: process.env.PLAYWRIGHT_BASE_URL ?? expectedBaseURL,
        PLAYWRIGHT_LOGIN_EMAIL:
            process.env.PLAYWRIGHT_LOGIN_EMAIL ?? expectedLoginEmail,
        PLAYWRIGHT_LOGIN_PASSWORD: process.env.MONTRA_DEV_USER_PASSWORD,
    };

    const failures = [
        ['APP_ENV', checks.APP_ENV, 'local'],
        ['DB_CONNECTION', checks.DB_CONNECTION, 'pgsql'],
        ['DB_DATABASE', checks.DB_DATABASE, 'montra'],
        ['DB_HOST', checks.DB_HOST, '127.0.0.1'],
        ['PLAYWRIGHT_BASE_URL', checks.PLAYWRIGHT_BASE_URL, expectedBaseURL],
        [
            'PLAYWRIGHT_LOGIN_EMAIL',
            checks.PLAYWRIGHT_LOGIN_EMAIL,
            expectedLoginEmail,
        ],
        ['PLAYWRIGHT_LOGIN_PASSWORD', checks.PLAYWRIGHT_LOGIN_PASSWORD, 'set'],
    ].filter(([, actual, expected]) =>
        expected === 'set'
            ? typeof actual !== 'string' || actual.length === 0
            : actual !== expected,
    );

    if (failures.length > 0) {
        const details = failures
            .map(
                ([key, actual, expected]) =>
                    `${key}: expected ${expected}, got ${actual ?? 'missing'}`,
            )
            .join('; ');

        throw new Error(`Playwright preflight failed: ${details}`);
    }

    if (!fs.existsSync(path.resolve(process.cwd(), 'artisan'))) {
        throw new Error(
            'Playwright preflight failed: Laravel project root not found.',
        );
    }

    loaded = true;
    console.log(
        `Playwright preflight passed: APP_ENV=${checks.APP_ENV}, DB_CONNECTION=${checks.DB_CONNECTION}, DB_DATABASE=${checks.DB_DATABASE}, DB_HOST=${checks.DB_HOST}, baseURL=${checks.PLAYWRIGHT_BASE_URL}, loginEmail=${checks.PLAYWRIGHT_LOGIN_EMAIL}`,
    );
}
