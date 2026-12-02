import { router } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
    destroy as destroyContribution,
    store as storeContribution,
    update as updateContribution,
} from '@/actions/App/Http/Controllers/GoalContributionController';
import { show as showGoal } from '@/actions/App/Http/Controllers/SavingsGoalController';
import AlertError from '@/components/alert-error';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
    formatDateId,
    formatIdr,
    formatPercent,
    ratio,
} from '@/lib/format-currency';
import { jsonRequest } from '@/lib/json-request';
import type { GoalContributionItem, SavingsGoalItem } from './types';

interface GoalDetailPayload {
    goal: SavingsGoalItem;
    contributions: GoalContributionItem[];
    can_contribute: boolean;
}

interface GoalContributionsDialogProps {
    goal: SavingsGoalItem | null;
    onOpenChange: (open: boolean) => void;
}

const MAX_BIGINT = 9223372036854775807n;

export function validateContributionForm(values: {
    amount: string;
    contribution_date: string;
    notes: string;
}): Record<string, string[]> {
    const errors: Record<string, string[]> = {};
    const rawAmount = values.amount.trim();

    if (!/^\d+$/.test(rawAmount)) {
        errors.amount = ['Amount must be a whole positive IDR amount.'];
    } else {
        const parsed = BigInt(rawAmount);
        if (parsed < 1n || parsed > MAX_BIGINT) {
            errors.amount = [
                'Amount must be between Rp1 and Rp9.223.372.036.854.775.807.',
            ];
        }
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.contribution_date)) {
        errors.contribution_date = [
            'Contribution date is required (YYYY-MM-DD).',
        ];
    }

    if (values.notes.trim().length > 1000) {
        errors.notes = ['Notes must not exceed 1000 characters.'];
    }

    return errors;
}

function todayIso(): string {
    return new Date().toISOString().slice(0, 10);
}

export function GoalContributionsDialog({
    goal,
    onOpenChange,
}: GoalContributionsDialogProps) {
    const formId = useId();
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [detail, setDetail] = useState<GoalDetailPayload | null>(null);

    const [editingId, setEditingId] = useState<number | null>(null);
    const [amount, setAmount] = useState('');
    const [contributionDate, setContributionDate] = useState(todayIso());
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [formErrors, setFormErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const loadDetail = useCallback(async (goalId: number) => {
        setLoading(true);
        setLoadError(null);
        const result = await jsonRequest<GoalDetailPayload>(
            showGoal(goalId).url,
            'GET',
        );
        setLoading(false);

        if (!result.ok) {
            setLoadError(result.message);
            return;
        }
        setDetail(result.data);
    }, []);

    useEffect(() => {
        if (!goal) {
            setDetail(null);
            setEditingId(null);
            setConfirmDeleteId(null);
            return;
        }
        setEditingId(null);
        setAmount('');
        setContributionDate(todayIso());
        setNotes('');
        setFormErrors({});
        setFormError(null);
        setConfirmDeleteId(null);
        void loadDetail(goal.id);
    }, [goal, loadDetail]);

    function startEdit(item: GoalContributionItem) {
        setEditingId(item.id);
        setAmount(item.amount);
        setContributionDate(item.contribution_date);
        setNotes(item.notes ?? '');
        setFormErrors({});
        setFormError(null);
    }

    function resetForm() {
        setEditingId(null);
        setAmount('');
        setContributionDate(todayIso());
        setNotes('');
        setFormErrors({});
        setFormError(null);
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!goal) {
            return;
        }

        const clientErrors = validateContributionForm({
            amount,
            contribution_date: contributionDate,
            notes,
        });
        if (Object.keys(clientErrors).length > 0) {
            setFormErrors(clientErrors);
            return;
        }

        setSubmitting(true);
        setFormErrors({});
        setFormError(null);

        const route =
            editingId !== null
                ? updateContribution({
                      savings_goal: goal.id,
                      contribution: editingId,
                  })
                : storeContribution(goal.id);

        const result = await jsonRequest<{ message?: string }>(
            route.url,
            editingId !== null ? 'PUT' : 'POST',
            {
                amount: amount.trim(),
                contribution_date: contributionDate,
                notes: notes.trim() || null,
            },
        );

        setSubmitting(false);

        if (!result.ok) {
            if (Object.keys(result.errors).length > 0) {
                setFormErrors(result.errors);
            } else {
                setFormError(result.message);
            }
            return;
        }

        toast.success(
            result.data.message ??
                (editingId !== null
                    ? 'Contribution updated.'
                    : 'Contribution recorded.'),
        );
        resetForm();
        await loadDetail(goal.id);
        router.reload({
            only: ['summary', 'goals', 'can_create', 'filters'],
        });
    }

    async function handleDelete(contributionId: number) {
        if (!goal) {
            return;
        }

        setDeletingId(contributionId);
        const result = await jsonRequest<{ message?: string }>(
            destroyContribution({
                savings_goal: goal.id,
                contribution: contributionId,
            }).url,
            'DELETE',
        );
        setDeletingId(null);

        if (!result.ok) {
            setFormError(result.message);
            return;
        }

        toast.success(result.data.message ?? 'Contribution removed.');
        setConfirmDeleteId(null);
        if (editingId === contributionId) {
            resetForm();
        }
        await loadDetail(goal.id);
        router.reload({
            only: ['summary', 'goals', 'can_create', 'filters'],
        });
    }

    const activeGoal = detail?.goal ?? goal;
    const progress = activeGoal?.progress;
    const canContribute =
        Boolean(detail?.can_contribute) && activeGoal?.status !== 'archived';
    const progressRatio = progress
        ? ratio(progress.total_contributions, progress.target_amount)
        : 0;

    return (
        <Dialog open={goal !== null} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {activeGoal?.name ?? 'Savings goal contributions'}
                    </DialogTitle>
                    <DialogDescription>
                        Contributions track goal progress separately and do not
                        create expense transactions or change account balances.
                    </DialogDescription>
                </DialogHeader>

                {loading && !detail ? (
                    <div
                        aria-label="Loading goal contributions"
                        className="flex flex-col gap-3 py-2"
                    >
                        <Skeleton className="h-20 w-full" />
                        <Skeleton className="h-32 w-full" />
                    </div>
                ) : loadError ? (
                    <div className="flex flex-col gap-3">
                        <AlertError
                            title="Unable to load contributions"
                            errors={[loadError]}
                        />
                        {goal && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => loadDetail(goal.id)}
                            >
                                Try again
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="flex flex-col gap-5">
                        {progress && (
                            <div className="rounded-lg border border-border bg-muted/40 p-4">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                    <div>
                                        <p className="text-xs text-muted-foreground">
                                            Saved toward target
                                        </p>
                                        <p className="font-numeric text-lg font-semibold text-foreground">
                                            {formatIdr(
                                                progress.total_contributions,
                                            )}{' '}
                                            <span className="text-sm font-normal text-muted-foreground">
                                                /{' '}
                                                {formatIdr(
                                                    progress.target_amount,
                                                )}
                                            </span>
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-muted-foreground">
                                            Remaining
                                        </p>
                                        <p className="font-numeric text-sm font-medium text-foreground">
                                            {formatIdr(
                                                progress.remaining_amount,
                                            )}
                                        </p>
                                    </div>
                                </div>
                                <div
                                    role="progressbar"
                                    aria-label={`Progress for ${activeGoal?.name ?? 'savings goal'}`}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={Math.min(
                                        100,
                                        Math.round(progressRatio * 100),
                                    )}
                                    className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary"
                                >
                                    <div
                                        className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none"
                                        style={{
                                            width: `${Math.round(progressRatio * 100)}%`,
                                        }}
                                    />
                                </div>
                                <p className="font-numeric mt-1.5 text-xs text-muted-foreground">
                                    {formatPercent(
                                        progress.progress_percentage,
                                    )}{' '}
                                    funded
                                </p>
                            </div>
                        )}

                        {canContribute && (
                            <form
                                onSubmit={handleSubmit}
                                className="flex flex-col gap-3 rounded-lg border border-border p-4"
                                noValidate
                            >
                                <div className="flex items-center justify-between">
                                    <h2 className="text-sm font-semibold text-foreground">
                                        {editingId !== null
                                            ? 'Edit contribution'
                                            : 'Record contribution'}
                                    </h2>
                                    {editingId !== null && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={resetForm}
                                        >
                                            Cancel edit
                                        </Button>
                                    )}
                                </div>

                                {formError && (
                                    <AlertError
                                        title="Contribution error"
                                        errors={[formError]}
                                    />
                                )}

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="flex flex-col gap-1.5">
                                        <Label htmlFor={`${formId}-amount`}>
                                            Amount (IDR){' '}
                                            <span aria-hidden="true">*</span>
                                        </Label>
                                        <Input
                                            id={`${formId}-amount`}
                                            name="amount"
                                            type="text"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            value={amount}
                                            onChange={(e) =>
                                                setAmount(
                                                    e.target.value.replace(
                                                        /[^\d]/g,
                                                        '',
                                                    ),
                                                )
                                            }
                                            required
                                            className="font-numeric"
                                            aria-invalid={Boolean(
                                                formErrors.amount,
                                            )}
                                            aria-describedby={
                                                formErrors.amount
                                                    ? `${formId}-amount-error`
                                                    : undefined
                                            }
                                            placeholder="500000"
                                        />
                                        {formErrors.amount && (
                                            <p
                                                id={`${formId}-amount-error`}
                                                role="alert"
                                                className="text-xs text-destructive"
                                            >
                                                {formErrors.amount[0]}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <Label htmlFor={`${formId}-date`}>
                                            Contribution date{' '}
                                            <span aria-hidden="true">*</span>
                                        </Label>
                                        <Input
                                            id={`${formId}-date`}
                                            name="contribution_date"
                                            type="date"
                                            value={contributionDate}
                                            onChange={(e) =>
                                                setContributionDate(
                                                    e.target.value,
                                                )
                                            }
                                            required
                                            aria-invalid={Boolean(
                                                formErrors.contribution_date,
                                            )}
                                            aria-describedby={
                                                formErrors.contribution_date
                                                    ? `${formId}-date-error`
                                                    : undefined
                                            }
                                        />
                                        {formErrors.contribution_date && (
                                            <p
                                                id={`${formId}-date-error`}
                                                role="alert"
                                                className="text-xs text-destructive"
                                            >
                                                {
                                                    formErrors
                                                        .contribution_date[0]
                                                }
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor={`${formId}-notes`}>
                                        Notes (optional)
                                    </Label>
                                    <Input
                                        id={`${formId}-notes`}
                                        name="notes"
                                        type="text"
                                        maxLength={1000}
                                        value={notes}
                                        onChange={(e) =>
                                            setNotes(e.target.value)
                                        }
                                        aria-invalid={Boolean(formErrors.notes)}
                                        aria-describedby={
                                            formErrors.notes
                                                ? `${formId}-notes-error`
                                                : undefined
                                        }
                                        placeholder="Monthly transfer allocation"
                                    />
                                    {formErrors.notes && (
                                        <p
                                            id={`${formId}-notes-error`}
                                            role="alert"
                                            className="text-xs text-destructive"
                                        >
                                            {formErrors.notes[0]}
                                        </p>
                                    )}
                                </div>

                                {formErrors.savings_goal && (
                                    <p
                                        role="alert"
                                        className="text-xs text-destructive"
                                    >
                                        {formErrors.savings_goal[0]}
                                    </p>
                                )}

                                <div className="flex justify-end">
                                    <Button type="submit" disabled={submitting}>
                                        {submitting ? (
                                            <Spinner />
                                        ) : (
                                            <Plus aria-hidden="true" />
                                        )}
                                        {submitting
                                            ? 'Saving…'
                                            : editingId !== null
                                              ? 'Update contribution'
                                              : 'Add contribution'}
                                    </Button>
                                </div>
                            </form>
                        )}

                        <div className="flex flex-col gap-2">
                            <h2 className="text-sm font-semibold text-foreground">
                                Contribution history
                            </h2>
                            {!detail || detail.contributions.length === 0 ? (
                                <EmptyState
                                    icon={Plus}
                                    title="No contributions yet"
                                    description="Recorded contributions will appear here and update goal progress."
                                />
                            ) : (
                                <>
                                    <ul className="flex flex-col gap-2 sm:hidden">
                                        {detail.contributions.map((item) => (
                                            <li
                                                key={item.id}
                                                className="flex flex-col gap-2 rounded-lg border border-border p-3"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <p className="font-numeric font-semibold text-foreground">
                                                            {formatIdr(
                                                                item.amount,
                                                            )}
                                                        </p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {formatDateId(
                                                                item.contribution_date,
                                                            )}{' '}
                                                            by{' '}
                                                            {item.creator_name}
                                                        </p>
                                                    </div>
                                                    {(item.can_edit ||
                                                        item.can_delete) && (
                                                        <div className="flex items-center gap-1">
                                                            {item.can_edit && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={`Edit contribution from ${formatDateId(item.contribution_date)}`}
                                                                    onClick={() =>
                                                                        startEdit(
                                                                            item,
                                                                        )
                                                                    }
                                                                >
                                                                    <Pencil
                                                                        aria-hidden="true"
                                                                        className="size-4"
                                                                    />
                                                                </Button>
                                                            )}
                                                            {item.can_delete && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={`Delete contribution from ${formatDateId(item.contribution_date)}`}
                                                                    onClick={() =>
                                                                        setConfirmDeleteId(
                                                                            item.id,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2
                                                                        aria-hidden="true"
                                                                        className="size-4 text-destructive"
                                                                    />
                                                                </Button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                                {item.notes && (
                                                    <p className="text-sm text-muted-foreground">
                                                        {item.notes}
                                                    </p>
                                                )}
                                                {confirmDeleteId ===
                                                    item.id && (
                                                    <div className="flex items-center justify-end gap-2 border-t border-border pt-2">
                                                        <span className="text-xs text-muted-foreground">
                                                            Remove entry?
                                                        </span>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                setConfirmDeleteId(
                                                                    null,
                                                                )
                                                            }
                                                        >
                                                            Cancel
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="destructive"
                                                            disabled={
                                                                deletingId ===
                                                                item.id
                                                            }
                                                            onClick={() =>
                                                                handleDelete(
                                                                    item.id,
                                                                )
                                                            }
                                                        >
                                                            {deletingId ===
                                                                item.id && (
                                                                <Spinner />
                                                            )}
                                                            Delete
                                                        </Button>
                                                    </div>
                                                )}
                                            </li>
                                        ))}
                                    </ul>

                                    <div className="hidden overflow-x-auto rounded-lg border border-border sm:block">
                                        <table className="w-full text-left text-sm">
                                            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                                                <tr>
                                                    <th className="px-3 py-2 font-medium">
                                                        Date
                                                    </th>
                                                    <th className="px-3 py-2 font-medium">
                                                        Amount
                                                    </th>
                                                    <th className="px-3 py-2 font-medium">
                                                        Notes
                                                    </th>
                                                    <th className="px-3 py-2 font-medium">
                                                        Recorded by
                                                    </th>
                                                    <th className="px-3 py-2 text-right font-medium">
                                                        Actions
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {detail.contributions.map(
                                                    (item) => (
                                                        <tr key={item.id}>
                                                            <td className="px-3 py-2 whitespace-nowrap">
                                                                {formatDateId(
                                                                    item.contribution_date,
                                                                )}
                                                            </td>
                                                            <td className="font-numeric px-3 py-2 font-medium whitespace-nowrap">
                                                                {formatIdr(
                                                                    item.amount,
                                                                )}
                                                            </td>
                                                            <td className="px-3 py-2 text-muted-foreground">
                                                                {item.notes ??
                                                                    '—'}
                                                            </td>
                                                            <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                                                                {
                                                                    item.creator_name
                                                                }
                                                            </td>
                                                            <td className="px-3 py-2 text-right whitespace-nowrap">
                                                                {confirmDeleteId ===
                                                                item.id ? (
                                                                    <div className="inline-flex items-center gap-1.5">
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="outline"
                                                                            onClick={() =>
                                                                                setConfirmDeleteId(
                                                                                    null,
                                                                                )
                                                                            }
                                                                        >
                                                                            Cancel
                                                                        </Button>
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="destructive"
                                                                            disabled={
                                                                                deletingId ===
                                                                                item.id
                                                                            }
                                                                            onClick={() =>
                                                                                handleDelete(
                                                                                    item.id,
                                                                                )
                                                                            }
                                                                        >
                                                                            {deletingId ===
                                                                                item.id && (
                                                                                <Spinner />
                                                                            )}
                                                                            Confirm
                                                                        </Button>
                                                                    </div>
                                                                ) : (
                                                                    <div className="inline-flex items-center gap-1">
                                                                        {item.can_edit && (
                                                                            <Button
                                                                                type="button"
                                                                                variant="ghost"
                                                                                size="icon"
                                                                                aria-label={`Edit contribution from ${formatDateId(item.contribution_date)}`}
                                                                                onClick={() =>
                                                                                    startEdit(
                                                                                        item,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <Pencil
                                                                                    aria-hidden="true"
                                                                                    className="size-4"
                                                                                />
                                                                            </Button>
                                                                        )}
                                                                        {item.can_delete && (
                                                                            <Button
                                                                                type="button"
                                                                                variant="ghost"
                                                                                size="icon"
                                                                                aria-label={`Delete contribution from ${formatDateId(item.contribution_date)}`}
                                                                                onClick={() =>
                                                                                    setConfirmDeleteId(
                                                                                        item.id,
                                                                                    )
                                                                                }
                                                                            >
                                                                                <Trash2
                                                                                    aria-hidden="true"
                                                                                    className="size-4 text-destructive"
                                                                                />
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ),
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
