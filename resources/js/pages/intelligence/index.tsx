import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    BellRing,
    Check,
    CheckCheck,
    Info,
    Lightbulb,
    ShieldAlert,
} from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
    markAllAsRead,
    markAsRead,
} from '@/actions/App/Http/Controllers/IntelligenceController';
import AlertError from '@/components/alert-error';
import { EmptyState } from '@/components/empty-state';
import type {
    FinancialInsightItem,
    InsightSeverity,
    IntelligenceFilters,
    IntelligencePageProps,
} from '@/components/intelligence/types';
import { PageHeader } from '@/components/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { formatDateId, formatIdr, formatPercent } from '@/lib/format-currency';
import { jsonRequest } from '@/lib/json-request';
import intelligence from '@/routes/intelligence';

export const insightRuleOptions: Array<{ value: string; label: string }> = [
    { value: '', label: 'All rules' },
    { value: 'budget_warning', label: 'Budget warning (>=70%)' },
    { value: 'budget_critical', label: 'Budget critical (>=90%)' },
    { value: 'budget_exceeded', label: 'Budget exceeded (>=100%)' },
    { value: 'spending_increase', label: 'Spending increase' },
    { value: 'spending_decrease', label: 'Spending decrease' },
    { value: 'income_increase', label: 'Income increase' },
    { value: 'income_decrease', label: 'Income decrease' },
    { value: 'income_zero', label: 'Zero income' },
    { value: 'savings_milestone_50', label: 'Savings milestone 50%' },
    { value: 'savings_milestone_80', label: 'Savings milestone 80%' },
    { value: 'savings_goal_completed', label: 'Savings goal completed' },
    { value: 'unusual_expense', label: 'Unusual expense' },
];

export const insightSeverityOptions: Array<{
    value: '' | InsightSeverity;
    label: string;
}> = [
    { value: '', label: 'All severities' },
    { value: 'critical', label: 'Critical' },
    { value: 'warning', label: 'Warning' },
    { value: 'info', label: 'Info' },
];

export const insightReadOptions: Array<{ value: string; label: string }> = [
    { value: '', label: 'All states' },
    { value: 'false', label: 'Unread only' },
    { value: 'true', label: 'Read only' },
];

export function buildIntelligenceQuery(
    filters: Partial<IntelligenceFilters>,
): Record<string, string> {
    const query: Record<string, string> = {};

    if (filters.rule_key) {
        query.rule_key = filters.rule_key;
    }
    if (filters.severity) {
        query.severity = filters.severity;
    }
    if (filters.is_read === 'true' || filters.is_read === 'false') {
        query.is_read = filters.is_read;
    }

    return query;
}

export function canMarkInsightsAsRead(
    workspaceRole: string | null | undefined,
): boolean {
    return (
        workspaceRole === 'owner' ||
        workspaceRole === 'admin' ||
        workspaceRole === 'member'
    );
}

const MONEY_KEYS = new Set([
    'amount',
    'allocated_amount',
    'spent_amount',
    'current_amount',
    'previous_amount',
    'average_amount',
    'target_amount',
    'total_contributions',
    'remaining_amount',
    'threshold',
]);

const PERCENT_KEYS = new Set([
    'utilization',
    'change_percentage',
    'progress_percentage',
]);

export function formatSupportingValue(key: string, value: unknown): string {
    if (value === null || value === undefined) {
        return '—';
    }

    const str =
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
            ? String(value)
            : JSON.stringify(value);
    if (MONEY_KEYS.has(key) && /^-?\d+$/.test(str)) {
        return formatIdr(str);
    }

    if (PERCENT_KEYS.has(key)) {
        return formatPercent(str);
    }

    return str;
}

function formatSupportingLabel(key: string): string {
    return key.replaceAll('_', ' ');
}

export function IntelligenceSkeleton() {
    return (
        <div
            aria-label="Loading financial intelligence"
            className="flex flex-col gap-6"
        >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
            </div>
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
        </div>
    );
}

function SeverityBadge({ severity }: { severity: InsightSeverity }) {
    if (severity === 'critical') {
        return (
            <Badge variant="destructive" className="gap-1">
                <ShieldAlert aria-hidden="true" className="size-3.5" />
                Critical
            </Badge>
        );
    }

    if (severity === 'warning') {
        return (
            <Badge
                variant="outline"
                className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-400"
            >
                <AlertTriangle aria-hidden="true" className="size-3.5" />
                Warning
            </Badge>
        );
    }

    return (
        <Badge
            variant="outline"
            className="gap-1 border-primary/30 bg-primary/10 text-primary"
        >
            <Info aria-hidden="true" className="size-3.5" />
            Info
        </Badge>
    );
}

export default function IntelligenceIndex({
    summary,
    insights,
    notice,
    filters,
}: IntelligencePageProps) {
    const filterId = useId();
    const { activeWorkspace } = usePage<{
        activeWorkspace?: {
            id: number;
            name: string;
            type: string;
            role: string;
        } | null;
    }>().props;
    const canMarkRead = canMarkInsightsAsRead(activeWorkspace?.role);

    const [ruleKey, setRuleKey] = useState(filters?.rule_key ?? '');
    const [severity, setSeverity] = useState<'' | InsightSeverity>(
        filters?.severity ?? '',
    );
    const [isRead, setIsRead] = useState(filters?.is_read ?? '');
    const [loadingFilter, setLoadingFilter] = useState(false);
    const [markingId, setMarkingId] = useState<number | null>(null);
    const [markingAll, setMarkingAll] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);

    if (!summary || !insights) {
        return (
            <>
                <Head title="Financial intelligence" />
                <main className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-6 sm:px-6 lg:px-8">
                    <PageHeader
                        eyebrow="Insights & reports"
                        title="Financial intelligence"
                        description="Deterministic, rule-based observations derived from workspace activity."
                    />
                    <IntelligenceSkeleton />
                </main>
            </>
        );
    }

    const hasActiveFilters = Boolean(
        filters?.rule_key || filters?.severity || filters?.is_read,
    );

    function applyFilters(next: Partial<IntelligenceFilters>) {
        setLoadingFilter(true);
        router.get(
            intelligence.page.url({
                query: buildIntelligenceQuery(next),
            }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                onFinish: () => setLoadingFilter(false),
            },
        );
    }

    function handleFilterSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        applyFilters({
            rule_key: ruleKey || null,
            severity: severity || null,
            is_read: isRead || null,
        });
    }

    function handleResetFilters() {
        setRuleKey('');
        setSeverity('');
        setIsRead('');
        applyFilters({});
    }

    async function handleMarkRead(insight: FinancialInsightItem) {
        setMarkingId(insight.id);
        setActionError(null);
        const result = await jsonRequest<{ message?: string }>(
            markAsRead(insight.id).url,
            'PATCH',
        );
        setMarkingId(null);

        if (!result.ok) {
            setActionError(result.message);
            return;
        }

        toast.success(result.data.message ?? 'Insight marked as read.');
        router.reload({
            only: ['summary', 'insights', 'notice', 'filters'],
        });
    }

    async function handleMarkAllRead() {
        setMarkingAll(true);
        setActionError(null);
        const result = await jsonRequest<{
            message?: string;
            updated_count?: number;
        }>(markAllAsRead().url, 'POST');
        setMarkingAll(false);

        if (!result.ok) {
            setActionError(result.message);
            return;
        }

        toast.success(result.data.message ?? 'All insights marked as read.');
        router.reload({
            only: ['summary', 'insights', 'notice', 'filters'],
        });
    }

    return (
        <>
            <Head title="Financial intelligence" />
            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
                <PageHeader
                    eyebrow="Insights & reports"
                    title="Financial intelligence"
                    description="Deterministic, explainable rule-based observations calculated from workspace budgets, cash flow, savings goals, and expenses."
                    actions={
                        canMarkRead && summary.unread_insights > 0 ? (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={markingAll}
                                onClick={handleMarkAllRead}
                            >
                                {markingAll ? (
                                    <Spinner />
                                ) : (
                                    <CheckCheck aria-hidden="true" />
                                )}
                                {markingAll ? 'Updating…' : 'Mark all as read'}
                            </Button>
                        ) : undefined
                    }
                />

                {notice && (
                    <Alert>
                        <Lightbulb aria-hidden="true" className="size-4" />
                        <AlertTitle>Rule-based notice</AlertTitle>
                        <AlertDescription>{notice}</AlertDescription>
                    </Alert>
                )}

                {actionError && (
                    <AlertError
                        title="Unable to update insight"
                        errors={[actionError]}
                    />
                )}

                <section
                    aria-label="Financial intelligence summary"
                    className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground">
                                Total insights
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-numeric text-2xl font-semibold text-foreground">
                                {summary.total_insights}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Recorded in active workspace
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground">
                                Unread insights
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-numeric text-2xl font-semibold text-primary">
                                {summary.unread_insights}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Pending review
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground">
                                Critical alerts
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-numeric text-2xl font-semibold text-destructive">
                                {summary.by_severity.critical}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Budget critical or exceeded
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground">
                                Warnings
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-numeric text-2xl font-semibold text-amber-400">
                                {summary.by_severity.warning}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Thresholds and pattern shifts
                            </p>
                        </CardContent>
                    </Card>
                </section>

                <search aria-label="Filter financial insights">
                    <form
                        onSubmit={handleFilterSubmit}
                        className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
                    >
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor={`${filterId}-rule`}>Rule</Label>
                            <select
                                id={`${filterId}-rule`}
                                name="rule_key"
                                value={ruleKey}
                                onChange={(e) => setRuleKey(e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                                {insightRuleOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor={`${filterId}-severity`}>
                                Severity
                            </Label>
                            <select
                                id={`${filterId}-severity`}
                                name="severity"
                                value={severity}
                                onChange={(e) =>
                                    setSeverity(
                                        e.target.value as '' | InsightSeverity,
                                    )
                                }
                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                                {insightSeverityOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor={`${filterId}-read`}>
                                Read status
                            </Label>
                            <select
                                id={`${filterId}-read`}
                                name="is_read"
                                value={isRead}
                                onChange={(e) => setIsRead(e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                                {insightReadOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button type="submit" disabled={loadingFilter}>
                                {loadingFilter && <Spinner />}
                                Apply filters
                            </Button>
                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={loadingFilter}
                                    onClick={handleResetFilters}
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                    </form>
                </search>

                {insights.length === 0 ? (
                    <EmptyState
                        icon={Lightbulb}
                        title={
                            hasActiveFilters
                                ? 'No insights match your filters'
                                : summary.total_insights > 0 &&
                                    summary.unread_insights === 0
                                  ? 'All insights read'
                                  : 'No financial insights yet'
                        }
                        description={
                            hasActiveFilters
                                ? 'Try clearing or adjusting the rule, severity, or read-status filters.'
                                : 'Rule-based insights appear automatically after workspace evaluations detect budget, spending, income, or savings milestones.'
                        }
                        action={
                            hasActiveFilters ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleResetFilters}
                                >
                                    Clear filters
                                </Button>
                            ) : undefined
                        }
                    />
                ) : (
                    <ul
                        aria-busy={loadingFilter}
                        className={`flex flex-col gap-4 transition-opacity ${loadingFilter ? 'opacity-60' : ''}`}
                    >
                        {insights.map((insight) => {
                            const supportingEntries = insight.supporting_data
                                ? Object.entries(insight.supporting_data)
                                : [];

                            return (
                                <li key={insight.id}>
                                    <Card
                                        className={
                                            insight.is_read
                                                ? 'opacity-85'
                                                : 'border-primary/40'
                                        }
                                    >
                                        <CardHeader className="gap-2">
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <SeverityBadge
                                                        severity={
                                                            insight.severity
                                                        }
                                                    />
                                                    {insight.is_read ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 text-muted-foreground"
                                                        >
                                                            <Check
                                                                aria-hidden="true"
                                                                className="size-3"
                                                            />
                                                            Read
                                                        </Badge>
                                                    ) : (
                                                        <Badge
                                                            variant="secondary"
                                                            className="gap-1"
                                                        >
                                                            <BellRing
                                                                aria-hidden="true"
                                                                className="size-3"
                                                            />
                                                            Unread
                                                        </Badge>
                                                    )}
                                                    <span className="text-xs text-muted-foreground">
                                                        Rule: {insight.rule_key}
                                                    </span>
                                                </div>

                                                {canMarkRead &&
                                                    !insight.is_read && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={
                                                                markingId ===
                                                                insight.id
                                                            }
                                                            onClick={() =>
                                                                handleMarkRead(
                                                                    insight,
                                                                )
                                                            }
                                                        >
                                                            {markingId ===
                                                            insight.id ? (
                                                                <Spinner />
                                                            ) : (
                                                                <Check aria-hidden="true" />
                                                            )}
                                                            Mark as read
                                                        </Button>
                                                    )}
                                            </div>

                                            <CardTitle className="text-base font-semibold text-foreground">
                                                {insight.title}
                                            </CardTitle>
                                        </CardHeader>

                                        <CardContent className="flex flex-col gap-3">
                                            <p className="text-sm text-muted-foreground">
                                                {insight.description}
                                            </p>

                                            {(insight.period_start ||
                                                insight.period_end) && (
                                                <p className="font-numeric text-xs text-muted-foreground">
                                                    Period:{' '}
                                                    {insight.period_start
                                                        ? formatDateId(
                                                              insight.period_start,
                                                          )
                                                        : '—'}{' '}
                                                    –{' '}
                                                    {insight.period_end
                                                        ? formatDateId(
                                                              insight.period_end,
                                                          )
                                                        : '—'}
                                                </p>
                                            )}

                                            {supportingEntries.length > 0 && (
                                                <dl className="grid gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-2 lg:grid-cols-4">
                                                    {supportingEntries.map(
                                                        ([key, value]) => (
                                                            <div key={key}>
                                                                <dt className="text-xs text-muted-foreground capitalize">
                                                                    {formatSupportingLabel(
                                                                        key,
                                                                    )}
                                                                </dt>
                                                                <dd className="font-numeric text-sm font-medium text-foreground">
                                                                    {formatSupportingValue(
                                                                        key,
                                                                        value,
                                                                    )}
                                                                </dd>
                                                            </div>
                                                        ),
                                                    )}
                                                </dl>
                                            )}
                                        </CardContent>
                                    </Card>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </main>
        </>
    );
}
