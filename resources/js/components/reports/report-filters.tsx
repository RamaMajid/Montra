import { router, usePage } from '@inertiajs/react';
import { Download } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { PeriodType } from '@/components/dashboard/types';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import reports from '@/routes/reports';
import type { ReportFiltersState, ReportType } from './types';

export const reportPeriodOptions: { value: PeriodType; label: string }[] = [
    { value: 'current_month', label: 'This month' },
    { value: 'previous_month', label: 'Last month' },
    { value: 'custom', label: 'Custom range' },
];

export function buildReportPageQuery(
    type: ReportType,
    period: PeriodType,
    from: string,
    to: string,
): Record<string, string> {
    return period === 'custom'
        ? { type, period, date_from: from, date_to: to }
        : { type, period };
}

export function buildReportExportQuery(
    period: PeriodType,
    from: string,
    to: string,
): Record<string, string> {
    return period === 'custom'
        ? { period, date_from: from, date_to: to }
        : { period };
}

export function validateCustomPeriod(
    period: PeriodType,
    from: string,
    to: string,
): string | null {
    if (period !== 'custom') {
        return null;
    }

    if (!from || !to) {
        return 'Select both start and end dates for a custom range.';
    }

    if (to < from) {
        return 'End date must be on or after the start date.';
    }

    return null;
}

export function parseDownloadFilename(
    contentDisposition: string | null,
    fallback: string,
): string {
    if (!contentDisposition) {
        return fallback;
    }

    const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1].trim());
        } catch {
            return fallback;
        }
    }

    const quotedMatch = /filename="([^"]+)"/i.exec(contentDisposition);
    if (quotedMatch?.[1]) {
        return quotedMatch[1].trim();
    }

    const plainMatch = /filename=([^;]+)/i.exec(contentDisposition);
    if (plainMatch?.[1]) {
        return plainMatch[1].trim();
    }

    return fallback;
}

export async function downloadReportCsv(
    type: ReportType,
    period: PeriodType,
    from: string,
    to: string,
): Promise<string> {
    const url = reports.export.url(
        { type },
        { query: buildReportExportQuery(period, from, to) },
    );

    const response = await fetch(url, {
        method: 'GET',
        headers: {
            Accept: 'text/csv, application/json',
        },
        credentials: 'same-origin',
    });

    if (!response.ok) {
        let message = 'Unable to export CSV report. Please try again.';
        const contentType = response.headers.get('content-type') ?? '';
        if (contentType.includes('application/json')) {
            try {
                const payload = (await response.json()) as {
                    message?: string;
                };
                if (payload.message) {
                    message = payload.message;
                }
            } catch {
                // Keep fallback message when error body is unreadable.
            }
        }
        throw new Error(message);
    }

    const blob = await response.blob();
    const fallbackName = `montra-${type}-${from}-${to}.csv`;
    const filename = parseDownloadFilename(
        response.headers.get('content-disposition'),
        fallbackName,
    );

    const objectUrl = URL.createObjectURL(blob);
    try {
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename;
        link.rel = 'noopener';
        document.body.append(link);
        link.click();
        link.remove();
    } finally {
        URL.revokeObjectURL(objectUrl);
    }

    return filename;
}

export function ReportFilters({
    type,
    period,
    startDate,
    endDate,
    filters,
    onLoadingChange,
    onErrorChange,
}: {
    type: ReportType;
    period: PeriodType;
    startDate: string;
    endDate: string;
    filters: ReportFiltersState;
    onLoadingChange: (loading: boolean) => void;
    onErrorChange: (error: string | null) => void;
}) {
    const errors = usePage().props.errors as Record<string, string> | undefined;
    const serverPeriod = filters.period ?? period;
    const serverFrom = filters.date_from ?? startDate;
    const serverTo = filters.date_to ?? endDate;

    const [selected, setSelected] = useState<PeriodType>(serverPeriod);
    const [from, setFrom] = useState(serverFrom);
    const [to, setTo] = useState(serverTo);
    const [clientError, setClientError] = useState<string | null>(null);
    const [exporting, setExporting] = useState(false);
    const [exportSuccess, setExportSuccess] = useState<string | null>(null);

    const serverError = errors ? Object.values(errors)[0] : undefined;
    const validationError = clientError ?? serverError ?? null;

    const visit = (
        nextPeriod: PeriodType,
        nextFrom: string,
        nextTo: string,
    ) => {
        router.get(
            reports.page.url(),
            buildReportPageQuery(type, nextPeriod, nextFrom, nextTo),
            {
                only: [
                    'type',
                    'available_types',
                    'filters',
                    'report',
                    'errors',
                ],
                preserveScroll: true,
                preserveState: true,
                replace: true,
                onStart: () => {
                    setExportSuccess(null);
                    onErrorChange(null);
                    onLoadingChange(true);
                },
                onSuccess: () => onErrorChange(null),
                onNetworkError: () => {
                    onErrorChange('Unable to load report. Please try again.');
                    return false;
                },
                onHttpException: () => {
                    onErrorChange('Unable to load report. Please try again.');
                    return false;
                },
                onFinish: () => onLoadingChange(false),
            },
        );
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const rangeError = validateCustomPeriod(selected, from, to);
        if (rangeError) {
            setClientError(rangeError);
            return;
        }
        setClientError(null);
        visit(selected, from, to);
    };

    const reset = () => {
        setClientError(null);
        setSelected('current_month');
        onErrorChange(null);
        visit('current_month', startDate, endDate);
    };

    const handleExport = async () => {
        if (exporting) {
            return;
        }

        const rangeError = validateCustomPeriod(
            serverPeriod,
            serverFrom,
            serverTo,
        );
        if (rangeError) {
            onErrorChange(rangeError);
            return;
        }

        setExporting(true);
        setExportSuccess(null);
        onErrorChange(null);

        try {
            const filename = await downloadReportCsv(
                type,
                serverPeriod,
                serverFrom,
                serverTo,
            );
            setExportSuccess(`Exported ${filename}.`);
        } catch (err) {
            onErrorChange(
                err instanceof Error
                    ? err.message
                    : 'Unable to export CSV report. Please try again.',
            );
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="flex flex-col gap-2 sm:items-end">
            <search>
                <form
                    action={reports.page.url()}
                    method="get"
                    onSubmit={submit}
                    aria-label="Report period filters"
                    className="flex flex-wrap items-end gap-3"
                >
                    <input type="hidden" name="type" value={type} />
                    <div className="grid gap-1.5">
                        <label
                            htmlFor="report-period"
                            className="text-xs font-medium text-muted-foreground"
                        >
                            Period
                        </label>
                        <select
                            id="report-period"
                            name="period"
                            value={selected}
                            onChange={(event) => {
                                setClientError(null);
                                setSelected(event.target.value as PeriodType);
                            }}
                            aria-invalid={Boolean(validationError)}
                            aria-describedby={
                                validationError
                                    ? 'report-period-error'
                                    : undefined
                            }
                            className="h-10 min-w-40 rounded-md border border-input bg-surface px-3 text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:text-sm"
                        >
                            {reportPeriodOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    {selected === 'custom' && (
                        <>
                            <div className="grid gap-1.5">
                                <label
                                    htmlFor="report-date-from"
                                    className="text-xs font-medium text-muted-foreground"
                                >
                                    From
                                </label>
                                <input
                                    id="report-date-from"
                                    name="date_from"
                                    type="date"
                                    required
                                    value={from}
                                    onChange={(event) => {
                                        setClientError(null);
                                        setFrom(event.target.value);
                                    }}
                                    aria-invalid={Boolean(validationError)}
                                    aria-describedby={
                                        validationError
                                            ? 'report-period-error'
                                            : undefined
                                    }
                                    className="h-10 rounded-md border border-input bg-surface px-3 text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:text-sm"
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <label
                                    htmlFor="report-date-to"
                                    className="text-xs font-medium text-muted-foreground"
                                >
                                    To
                                </label>
                                <input
                                    id="report-date-to"
                                    name="date_to"
                                    type="date"
                                    required
                                    value={to}
                                    onChange={(event) => {
                                        setClientError(null);
                                        setTo(event.target.value);
                                    }}
                                    aria-invalid={Boolean(validationError)}
                                    aria-describedby={
                                        validationError
                                            ? 'report-period-error'
                                            : undefined
                                    }
                                    className="h-10 rounded-md border border-input bg-surface px-3 text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:text-sm"
                                />
                            </div>
                        </>
                    )}
                    <Button type="submit" size="sm">
                        Apply filters
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={reset}
                    >
                        Reset
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={exporting}
                        aria-busy={exporting}
                        onClick={handleExport}
                    >
                        {exporting ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Download className="size-4" aria-hidden="true" />
                        )}
                        {exporting ? 'Exporting CSV...' : 'Export CSV'}
                    </Button>
                </form>
            </search>
            {validationError && (
                <p
                    id="report-period-error"
                    role="alert"
                    className="text-xs text-destructive"
                >
                    {validationError}
                </p>
            )}
            {exportSuccess && (
                <p
                    role="status"
                    aria-live="polite"
                    className="text-mint text-xs"
                >
                    {exportSuccess}
                </p>
            )}
        </div>
    );
}
