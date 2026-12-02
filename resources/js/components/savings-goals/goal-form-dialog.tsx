import { router } from '@inertiajs/react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
    store as storeGoal,
    update as updateGoal,
} from '@/actions/App/Http/Controllers/SavingsGoalController';
import AlertError from '@/components/alert-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { jsonRequest } from '@/lib/json-request';
import type { SavingsGoalItem } from './types';

interface GoalFormDialogProps {
    open: boolean;
    goal: SavingsGoalItem | null;
    onOpenChange: (open: boolean) => void;
}

const MAX_BIGINT = 9223372036854775807n;

export function validateGoalForm(values: {
    name: string;
    description: string;
    target_amount: string;
    target_date: string;
}): Record<string, string[]> {
    const errors: Record<string, string[]> = {};
    const trimmedName = values.name.trim();

    if (!trimmedName) {
        errors.name = ['Goal name is required.'];
    } else if (trimmedName.length > 255) {
        errors.name = ['Goal name must not exceed 255 characters.'];
    }

    if (values.description.trim().length > 1000) {
        errors.description = ['Description must not exceed 1000 characters.'];
    }

    const rawAmount = values.target_amount.trim();
    if (!/^\d+$/.test(rawAmount)) {
        errors.target_amount = [
            'Target amount must be a whole positive IDR amount.',
        ];
    } else {
        const parsed = BigInt(rawAmount);
        if (parsed < 1n || parsed > MAX_BIGINT) {
            errors.target_amount = [
                'Target amount must be between Rp1 and Rp9.223.372.036.854.775.807.',
            ];
        }
    }

    if (values.target_date && !/^\d{4}-\d{2}-\d{2}$/.test(values.target_date)) {
        errors.target_date = ['Target date must use YYYY-MM-DD format.'];
    }

    return errors;
}

export function GoalFormDialog({
    open,
    goal,
    onOpenChange,
}: GoalFormDialogProps) {
    const formId = useId();
    const isEditing = goal !== null;

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [targetAmount, setTargetAmount] = useState('');
    const [targetDate, setTargetDate] = useState('');
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) {
            return;
        }
        setName(goal?.name ?? '');
        setDescription(goal?.description ?? '');
        setTargetAmount(goal?.target_amount ?? '');
        setTargetDate(goal?.target_date ?? '');
        setErrors({});
        setFormError(null);
    }, [open, goal]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const clientErrors = validateGoalForm({
            name,
            description,
            target_amount: targetAmount,
            target_date: targetDate,
        });

        if (Object.keys(clientErrors).length > 0) {
            setErrors(clientErrors);
            return;
        }

        setProcessing(true);
        setErrors({});
        setFormError(null);

        const route = isEditing ? updateGoal(goal.id) : storeGoal();
        const result = await jsonRequest<{ message?: string }>(
            route.url,
            isEditing ? 'PUT' : 'POST',
            {
                name: name.trim(),
                description: description.trim() || null,
                target_amount: targetAmount.trim(),
                target_date: targetDate || null,
            },
        );

        setProcessing(false);

        if (!result.ok) {
            if (Object.keys(result.errors).length > 0) {
                setErrors(result.errors);
            } else {
                setFormError(result.message);
            }
            return;
        }

        toast.success(
            result.data.message ??
                (isEditing ? 'Savings goal updated.' : 'Savings goal created.'),
        );
        onOpenChange(false);
        router.reload({
            only: ['summary', 'goals', 'can_create', 'filters'],
        });
    }

    const nameError = errors.name?.[0];
    const descError = errors.description?.[0];
    const amountError = errors.target_amount?.[0];
    const dateError = errors.target_date?.[0];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing
                            ? 'Edit savings goal'
                            : 'Create savings goal'}
                    </DialogTitle>
                    <DialogDescription>
                        Set a target in whole IDR Rupiah. Goal progress updates
                        from recorded contributions without altering account
                        balances.
                    </DialogDescription>
                </DialogHeader>

                <form
                    onSubmit={handleSubmit}
                    className="flex flex-col gap-4"
                    noValidate
                >
                    {formError && (
                        <AlertError
                            title="Unable to save goal"
                            errors={[formError]}
                        />
                    )}

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${formId}-name`}>
                            Goal name <span aria-hidden="true">*</span>
                        </Label>
                        <Input
                            id={`${formId}-name`}
                            name="name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            maxLength={255}
                            required
                            autoFocus
                            aria-invalid={Boolean(nameError)}
                            aria-describedby={
                                nameError ? `${formId}-name-error` : undefined
                            }
                            placeholder="e.g., Dana Darurat 2027"
                        />
                        {nameError && (
                            <p
                                id={`${formId}-name-error`}
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {nameError}
                            </p>
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${formId}-amount`}>
                            Target amount (IDR){' '}
                            <span aria-hidden="true">*</span>
                        </Label>
                        <Input
                            id={`${formId}-amount`}
                            name="target_amount"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={targetAmount}
                            onChange={(e) =>
                                setTargetAmount(
                                    e.target.value.replace(/[^\d]/g, ''),
                                )
                            }
                            required
                            className="font-numeric"
                            aria-invalid={Boolean(amountError)}
                            aria-describedby={
                                amountError
                                    ? `${formId}-amount-error`
                                    : `${formId}-amount-help`
                            }
                            placeholder="10000000"
                        />
                        <p
                            id={`${formId}-amount-help`}
                            className="text-xs text-muted-foreground"
                        >
                            Enter whole Rupiah digits only (minimum Rp1).
                        </p>
                        {amountError && (
                            <p
                                id={`${formId}-amount-error`}
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {amountError}
                            </p>
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${formId}-date`}>
                            Target date (optional)
                        </Label>
                        <Input
                            id={`${formId}-date`}
                            name="target_date"
                            type="date"
                            value={targetDate}
                            onChange={(e) => setTargetDate(e.target.value)}
                            aria-invalid={Boolean(dateError)}
                            aria-describedby={
                                dateError ? `${formId}-date-error` : undefined
                            }
                        />
                        {dateError && (
                            <p
                                id={`${formId}-date-error`}
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {dateError}
                            </p>
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`${formId}-description`}>
                            Description (optional)
                        </Label>
                        <textarea
                            id={`${formId}-description`}
                            name="description"
                            rows={3}
                            maxLength={1000}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            aria-invalid={Boolean(descError)}
                            aria-describedby={
                                descError ? `${formId}-desc-error` : undefined
                            }
                            placeholder="Purpose or notes for this goal"
                            className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        {descError && (
                            <p
                                id={`${formId}-desc-error`}
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {descError}
                            </p>
                        )}
                    </div>

                    <DialogFooter className="mt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing && <Spinner />}
                            {processing
                                ? 'Saving…'
                                : isEditing
                                  ? 'Save changes'
                                  : 'Create goal'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
