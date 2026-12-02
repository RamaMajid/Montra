import { router } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { archive as archiveGoal } from '@/actions/App/Http/Controllers/SavingsGoalController';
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
import { Spinner } from '@/components/ui/spinner';
import { jsonRequest } from '@/lib/json-request';
import type { SavingsGoalItem } from './types';

interface ArchiveGoalDialogProps {
    goal: SavingsGoalItem | null;
    onOpenChange: (open: boolean) => void;
}

export function ArchiveGoalDialog({
    goal,
    onOpenChange,
}: ArchiveGoalDialogProps) {
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleArchive() {
        if (!goal) {
            return;
        }

        setProcessing(true);
        setError(null);

        const result = await jsonRequest<{ message?: string }>(
            archiveGoal(goal.id).url,
            'POST',
        );

        setProcessing(false);

        if (!result.ok) {
            setError(result.message);
            return;
        }

        toast.success(result.data.message ?? 'Savings goal archived.');
        onOpenChange(false);
        router.reload({
            only: ['summary', 'goals', 'can_create', 'filters'],
        });
    }

    return (
        <Dialog
            open={goal !== null}
            onOpenChange={(open) => {
                if (!open) {
                    setError(null);
                    onOpenChange(false);
                }
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Archive savings goal?</DialogTitle>
                    <DialogDescription>
                        {goal
                            ? `Archiving "${goal.name}" preserves existing contribution records and stops new contributions from being added.`
                            : ''}
                    </DialogDescription>
                </DialogHeader>

                {error && (
                    <AlertError title="Archive failed" errors={[error]} />
                )}

                <DialogFooter className="mt-2">
                    <Button
                        type="button"
                        variant="outline"
                        autoFocus
                        disabled={processing}
                        onClick={() => onOpenChange(false)}
                    >
                        Keep goal
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={processing}
                        onClick={handleArchive}
                    >
                        {processing && <Spinner />}
                        {processing ? 'Archiving…' : 'Archive goal'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
