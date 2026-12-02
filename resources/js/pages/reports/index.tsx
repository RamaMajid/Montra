import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import AlertError from '@/components/alert-error';
import { PageHeader } from '@/components/page-header';
import { ReportContent } from '@/components/reports/report-content';
import {
    buildReportPageQuery,
    ReportFilters,
} from '@/components/reports/report-filters';
import { ReportVisuals } from '@/components/reports/report-visuals';
import {
    REPORT_TYPE_META,
    type ReportType,
    type ReportsPageProps,
} from '@/components/reports/types';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateId } from '@/lib/format-currency';
import reports from '@/routes/reports';

export function ReportsSkeleton() {
    return (
        <div
            aria-label="Loading report"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
        </div>
    );
}

export default function ReportsIndex({
    type,
    available_types,
    filters,
    report,
}: ReportsPageProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const activePeriod = filters.period ?? report.period.type;
    const activeFrom = filters.date_from ?? report.period.start_date;
    const activeTo = filters.date_to ?? report.period.end_date;
    const meta = REPORT_TYPE_META[type];

    const switchType = (nextType: ReportType) => {
        if (nextType === type || loading) {
            return;
        }
        router.get(
            reports.page.url(),
            buildReportPageQuery(nextType, activePeriod, activeFrom, activeTo),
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
                onStart: () => {
                    setError(null);
                    setLoading(true);
                },
                onNetworkError: () => {
                    setError('Unable to switch report. Please try again.');
                    return false;
                },
                onHttpException: () => {
                    setError('Unable to switch report. Please try again.');
                    return false;
                },
                onFinish: () => setLoading(false),
            },
        );
    };

    return (
        <>
            <Head title={`Reports — ${meta.label}`} />
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
                <PageHeader
                    eyebrow="Insights & reports"
                    title="Reports"
                    description={`${meta.label}: ${meta.description} (${formatDateId(report.period.start_date)} – ${formatDateId(report.period.end_date)})`}
                    actions={
                        <ReportFilters
                            key={`${type}-${activePeriod}-${activeFrom}-${activeTo}`}
                            type={type}
                            period={report.period.type}
                            startDate={report.period.start_date}
                            endDate={report.period.end_date}
                            filters={filters}
                            onLoadingChange={setLoading}
                            onErrorChange={setError}
                        />
                    }
                />

                <nav aria-label="Report types" className="flex flex-wrap gap-2">
                    {available_types.map((itemType) => {
                        const itemMeta = REPORT_TYPE_META[itemType];
                        const isActive = itemType === type;
                        return (
                            <button
                                key={itemType}
                                type="button"
                                aria-current={isActive ? 'page' : undefined}
                                aria-pressed={isActive}
                                disabled={loading}
                                onClick={() => switchType(itemType)}
                                className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none ${
                                    isActive
                                        ? 'border-forest bg-forest/15 text-foreground'
                                        : 'border-border bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                                }`}
                            >
                                {itemMeta.label}
                            </button>
                        );
                    })}
                </nav>

                {type === 'savings' && (
                    <p className="rounded-md border border-border bg-surface px-4 py-2.5 text-xs text-muted-foreground">
                        Savings report shows a point-in-time snapshot of
                        non-archived goals. Contributions are tracked separately
                        from transactions and expenses.
                    </p>
                )}

                {error && <AlertError title="Report error" errors={[error]} />}
                {loading && <ReportsSkeleton />}

                <div
                    aria-busy={loading}
                    className={`flex flex-col gap-6 transition-opacity ${loading ? 'opacity-50' : ''}`}
                >
                    <ReportVisuals report={report} />
                    <ReportContent report={report} />
                </div>
            </div>
        </>
    );
}
