import path from 'node:path';
import fs from 'node:fs';

const expectedBaseURL = 'http://127.0.0.1:8000';
const expectedEmail = 'e2e-ci@montra.test';

export function runCiPreflight(): void {
    const checks = {
        githubActions: process.env.GITHUB_ACTIONS,
        context: process.env.CI_EXECUTION_CONTEXT,
        appEnv: process.env.APP_ENV,
        debug: process.env.APP_DEBUG,
        connection: process.env.DB_CONNECTION,
        database: process.env.DB_DATABASE,
        username: process.env.DB_USERNAME,
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        baseURL: process.env.PLAYWRIGHT_BASE_URL,
        email: process.env.PLAYWRIGHT_LOGIN_EMAIL,
        password: process.env.MONTRA_DEV_USER_PASSWORD,
    };

    const failures = [
        ['GITHUB_ACTIONS', checks.githubActions, 'true'],
        ['CI_EXECUTION_CONTEXT', checks.context, 'github-actions'],
        ['APP_ENV', checks.appEnv, 'testing'],
        ['APP_DEBUG', checks.debug, 'false'],
        ['DB_CONNECTION', checks.connection, 'pgsql'],
        ['DB_DATABASE', checks.database, 'montra_ci'],
        ['DB_USERNAME', checks.username, 'montra_ci'],
        ['DB_HOST', checks.host, '127.0.0.1'],
        ['DB_PORT', checks.port, '5432'],
        ['PLAYWRIGHT_BASE_URL', checks.baseURL, expectedBaseURL],
        ['PLAYWRIGHT_LOGIN_EMAIL', checks.email, expectedEmail],
    ].filter(([, actual, expected]) => actual !== expected);

    if (!checks.password) {
        failures.push(['MONTRA_DEV_USER_PASSWORD', checks.password, 'set']);
    }

    if (checks.database === 'montra' || checks.email === 'dev@montra.test') {
        failures.push(['local credentials', 'detected', 'rejected']);
    }

    if (failures.length > 0) {
        const details = failures
            .map(
                ([key, actual, expected]) =>
                    `${key}: expected ${expected}, got ${actual ?? 'missing'}`,
            )
            .join('; ');
        throw new Error(`CI Playwright preflight failed: ${details}`);
    }

    if (!fs.existsSync(path.resolve(process.cwd(), 'artisan'))) {
        throw new Error(
            'CI Playwright preflight failed: Laravel project root not found.',
        );
    }

    console.log(
        `CI Playwright preflight passed: APP_ENV=${checks.appEnv}, DB_CONNECTION=${checks.connection}, DB_DATABASE=${checks.database}, DB_HOST=${checks.host}, DB_PORT=${checks.port}, baseURL=${checks.baseURL}, loginEmail=${checks.email}`,
    );
}
