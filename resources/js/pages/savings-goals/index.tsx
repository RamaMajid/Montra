import { Head, router } from '@inertiajs/react';
import {
    Archive,
    Calendar,
    CheckCircle2,
    CircleDot,
    History,
    Pencil,
    PiggyBank,
    Plus,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { ArchiveGoalDialog } from '@/components/savings-goals/archive-goal-dialog';
import { GoalContributionsDialog } from '@/components/savings-goals/goal-contributions-dialog';
import { GoalFormDialog } from '@/components/savings-goals/goal-form-dialog';
import type {
    SavingsGoalItem,
    SavingsGoalStatusFilter,
    SavingsGoalsPageProps,
} from '@/components/savings-goals/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
    formatDateId,
    formatIdr,
    formatPercent,
    ratio,
} from '@/lib/format-currency';
import savingsGoals from '@/routes/savings-goals';

export const savingsGoalStatusOptions: Array<{
    value: SavingsGoalStatusFilter;
    label: string;
}> = [
    { value: null, label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'completed', label: 'Completed' },
    { value: 'archived', label: 'Archived' },
];

export function buildSavingsGoalsQuery(
    status: SavingsGoalStatusFilter,
): Record<string, string> {
    return status ? { status } : {};
}

export function SavingsGoalsSkeleton() {
    return (
        <div aria-label="Loading savings goals" className="flex flex-col gap-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
                <Skeleton className="h-52" />
                <Skeleton className="h-52" />
            </div>
        </div>
    );
}

function GoalStatusBadge({ status }: { status: SavingsGoalItem['status'] }) {
    if (status === 'completed') {
        return (
            <Badge
                variant="secondary"
                className="gap-1 border-primary/30 bg-primary/15 text-primary"
            >
                <CheckCircle2 aria-hidden="true" className="size-3.5" />
                Completed
            </Badge>
        );
    }

    if (status === 'archived') {
        return (
            <Badge variant="outline" className="gap-1 text-muted-foreground">
                <Archive aria-hidden="true" className="size-3.5" />
                Archived
            </Badge>
        );
    }

    return (
        <Badge variant="outline" className="gap-1 text-foreground">
            <CircleDot aria-hidden="true" className="size-3.5 text-primary" />
            Active
        </Badge>
    );
}

export default function SavingsGoalsIndex({
    summary,
    goals,
    can_create,
    filters,
}: SavingsGoalsPageProps) {
    const [loadingFilter, setLoadingFilter] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [editingGoal, setEditingGoal] = useState<SavingsGoalItem | null>(
        null,
    );
    const [archiveTarget, setArchiveTarget] = useState<SavingsGoalItem | null>(
        null,
    );
    const [contributionsTarget, setContributionsTarget] =
        useState<SavingsGoalItem | null>(null);

    if (!summary || !goals) {
        return (
            <>
                <Head title="Savings goals" />
                <main className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-6 sm:px-6 lg:px-8">
                    <PageHeader
                        eyebrow="Financial planning"
                        title="Savings goals"
                        description="Set savings targets and record contributions without altering account balances."
                    />
                    <SavingsGoalsSkeleton />
                </main>
            </>
        );
    }

    const activeStatus = filters?.status ?? null;
    const totalSavedRatio = ratio(
        summary.total_saved_amount,
        summary.total_target_amount,
    );

    function handleFilterChange(status: SavingsGoalStatusFilter) {
        setLoadingFilter(true);
        router.get(
            savingsGoals.page.url({
                query: buildSavingsGoalsQuery(status),
            }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                onFinish: () => setLoadingFilter(false),
            },
        );
    }

    return (
        <>
            <Head title="Savings goals" />
            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
                <PageHeader
                    eyebrow="Financial planning"
                    title="Savings goals"
                    description="Track workspace savings targets and contributions. Contributions record goal progress separately from transactions and account balances."
                    actions={
                        can_create ? (
                            <Button
                                type="button"
                                onClick={() => {
                                    setEditingGoal(null);
                                    setFormOpen(true);
                                }}
                            >
                                <Plus aria-hidden="true" /> Create goal
                            </Button>
                        ) : undefined
                    }
                />

                <section
                    aria-label="Savings goals summary"
                    className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground">
                                Total saved
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-numeric text-2xl font-semibold text-foreground">
                                {formatIdr(summary.total_saved_amount)}
                            </p>
                            <div
                                role="progressbar"
                                aria-label="Overall savings progress across workspace goals"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.min(
                                    100,
                                    Math.round(totalSavedRatio * 100),
                                )}
                                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary"
                            >
                                <div
                                    className="h-full rounded-full bg-primary motion-reduce:transition-none"
                                    style={{
                                        width: `${Math.round(totalSavedRatio * 100)}%`,
                                    }}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground">
                                Total target
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-numeric text-2xl font-semibold text-foreground">
                                {formatIdr(summary.total_target_amount)}
                            </p>
                            <p className="font-numeric mt-1 text-xs text-muted-foreground">
                                Across {summary.total_goals}{' '}
                                {summary.total_goals === 1 ? 'goal' : 'goals'}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground">
                                Active goals
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-numeric text-2xl font-semibold text-foreground">
                                {summary.active_goals}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Currently accepting contributions
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-xs font-medium text-muted-foreground">
                                Completed goals
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-numeric text-2xl font-semibold text-primary">
                                {summary.completed_goals}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Reached 100% of target
                            </p>
                        </CardContent>
                    </Card>
                </section>

                <nav
                    aria-label="Filter savings goals by status"
                    className="flex flex-wrap items-center gap-2"
                >
                    {savingsGoalStatusOptions.map((option) => {
                        const isSelected = activeStatus === option.value;
                        return (
                            <Button
                                key={option.label}
                                type="button"
                                size="sm"
                                variant={isSelected ? 'default' : 'outline'}
                                aria-pressed={isSelected}
                                disabled={loadingFilter}
                                onClick={() => handleFilterChange(option.value)}
                            >
                                {option.label}
                            </Button>
                        );
                    })}
                </nav>

                {goals.length === 0 ? (
                    <EmptyState
                        icon={PiggyBank}
                        title={
                            activeStatus
                                ? `No ${activeStatus} savings goals`
                                : 'No savings goals yet'
                        }
                        description={
                            activeStatus
                                ? 'Switch to another status filter or view all workspace savings goals.'
                                : can_create
                                  ? 'Create your first savings goal to start tracking contributions toward a target.'
                                  : 'Savings goals created by workspace members will appear here.'
                        }
                        action={
                            activeStatus ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => handleFilterChange(null)}
                                >
                                    Show all goals
                                </Button>
                            ) : can_create ? (
                                <Button
                                    type="button"
                                    onClick={() => {
                                        setEditingGoal(null);
                                        setFormOpen(true);
                                    }}
                                >
                                    <Plus aria-hidden="true" /> Create goal
                                </Button>
                            ) : undefined
                        }
                    />
                ) : (
                    <ul
                        aria-busy={loadingFilter}
                        className={`grid gap-4 transition-opacity lg:grid-cols-2 ${loadingFilter ? 'opacity-60' : ''}`}
                    >
                        {goals.map((goal) => {
                            const progress = goal.progress;
                            const savedAmount =
                                progress?.total_contributions ?? '0';
                            const remainingAmount =
                                progress?.remaining_amount ??
                                goal.target_amount;
                            const percentText = formatPercent(
                                progress?.progress_percentage ?? '0',
                            );
                            const barRatio = ratio(
                                savedAmount,
                                goal.target_amount,
                            );

                            return (
                                <li key={goal.id}>
                                    <Card className="flex h-full flex-col justify-between">
                                        <CardHeader className="gap-2">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <CardTitle className="truncate text-base font-semibold text-foreground">
                                                        {goal.name}
                                                    </CardTitle>
                                                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                        <span className="inline-flex items-center gap-1">
                                                            <Calendar
                                                                aria-hidden="true"
                                                                className="size-3.5"
                                                            />
                                                            {goal.target_date
                                                                ? `Target ${formatDateId(goal.target_date)}`
                                                                : 'No target date'}
                                                        </span>
                                                        <span>
                                                            By{' '}
                                                            {goal.creator_name}
                                                        </span>
                                                    </p>
                                                </div>
                                                <GoalStatusBadge
                                                    status={goal.status}
                                                />
                                            </div>
                                            {goal.description && (
                                                <p className="text-sm text-muted-foreground">
                                                    {goal.description}
                                                </p>
                                            )}
                                        </CardHeader>

                                        <CardContent className="flex flex-col gap-4">
                                            <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/30 p-3">
                                                <div>
                                                    <p className="text-xs text-muted-foreground">
                                                        Saved
                                                    </p>
                                                    <p className="font-numeric text-sm font-semibold text-foreground">
                                                        {formatIdr(savedAmount)}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">
                                                        Target
                                                    </p>
                                                    <p className="font-numeric text-sm font-semibold text-foreground">
                                                        {formatIdr(
                                                            goal.target_amount,
                                                        )}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-muted-foreground">
                                                        Remaining
                                                    </p>
                                                    <p className="font-numeric text-sm font-semibold text-foreground">
                                                        {formatIdr(
                                                            remainingAmount,
                                                        )}
                                                    </p>
                                                </div>
                                            </div>

                                            <div>
                                                <div className="mb-1.5 flex items-center justify-between text-xs">
                                                    <span className="text-muted-foreground">
                                                        Progress
                                                    </span>
                                                    <span className="font-numeric font-medium text-foreground">
                                                        {percentText}
                                                    </span>
                                                </div>
                                                <div
                                                    role="progressbar"
                                                    aria-label={`Progress for ${goal.name}`}
                                                    aria-valuemin={0}
                                                    aria-valuemax={100}
                                                    aria-valuenow={Math.min(
                                                        100,
                                                        Math.round(
                                                            barRatio * 100,
                                                        ),
                                                    )}
                                                    className="h-2 w-full overflow-hidden rounded-full bg-secondary"
                                                >
                                                    <div
                                                        className="h-full rounded-full bg-primary transition-[width]"
                                                        style={{
                                                            width: `${Math.round(barRatio * 100)}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        setContributionsTarget(
                                                            goal,
                                                        )
                                                    }
                                                >
                                                    <History aria-hidden="true" />
                                                    Contributions
                                                </Button>

                                                {goal.can_edit && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setEditingGoal(
                                                                goal,
                                                            );
                                                            setFormOpen(true);
                                                        }}
                                                    >
                                                        <Pencil aria-hidden="true" />
                                                        Edit
                                                    </Button>
                                                )}

                                                {goal.can_archive &&
                                                    goal.status !==
                                                        'archived' && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="text-destructive hover:text-destructive"
                                                            onClick={() =>
                                                                setArchiveTarget(
                                                                    goal,
                                                                )
                                                            }
                                                        >
                                                            <Archive aria-hidden="true" />
                                                            Archive
                                                        </Button>
                                                    )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </main>

            <GoalFormDialog
                open={formOpen}
                goal={editingGoal}
                onOpenChange={setFormOpen}
            />

            <ArchiveGoalDialog
                goal={archiveTarget}
                onOpenChange={(open) => {
                    if (!open) {
                        setArchiveTarget(null);
                    }
                }}
            />

            <GoalContributionsDialog
                goal={contributionsTarget}
                onOpenChange={(open) => {
                    if (!open) {
                        setContributionsTarget(null);
                    }
                }}
            />
        </>
    );
}
