import type { Page, Request } from '@playwright/test';

const monitoredFailures = new WeakMap<Page, string[]>();
const ignoredConsoleMessages = [/Download the React DevTools/i];

function isApplicationRequest(request: Request): boolean {
    return new URL(request.url()).origin === 'http://127.0.0.1:8000';
}

export function installPageMonitoring(page: Page): void {
    const failures: string[] = [];
    monitoredFailures.set(page, failures);

    page.on('console', (message) => {
        if (
            message.type() === 'error' &&
            !ignoredConsoleMessages.some((pattern) =>
                pattern.test(message.text()),
            )
        ) {
            failures.push(`console.error: ${message.text()}`);
        }
    });
    page.on('pageerror', (error) =>
        failures.push(`pageerror: ${error.message}`),
    );
    page.on('requestfailed', (request) => {
        const errorText = request.failure()?.errorText ?? 'unknown';
        if (isApplicationRequest(request) && errorText !== 'net::ERR_ABORTED') {
            failures.push(
                `requestfailed: ${request.method()} ${request.url()} (${errorText})`,
            );
        }
    });
    page.on('response', (response) => {
        if (
            response.status() >= 500 &&
            isApplicationRequest(response.request())
        ) {
            failures.push(
                `HTTP ${response.status()}: ${response.request().method()} ${response.url()}`,
            );
        }
    });
}

export function assertNoUnexpectedFailures(page: Page): void {
    const failures = monitoredFailures.get(page) ?? [];
    if (failures.length > 0) {
        throw new Error(
            `Unexpected browser/network failures:\n${failures.join('\n')}`,
        );
    }
}
