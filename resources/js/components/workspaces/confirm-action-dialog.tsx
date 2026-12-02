import { Form } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';

export function ConfirmActionDialog({
    triggerLabel,
    triggerVariant = 'outline',
    triggerSize = 'sm',
    title,
    description,
    confirmLabel,
    confirmVariant = 'destructive',
    formProps,
}: {
    triggerLabel: string;
    triggerVariant?: 'outline' | 'destructive' | 'secondary' | 'ghost';
    triggerSize?: 'sm' | 'default';
    title: string;
    description: string;
    confirmLabel: string;
    confirmVariant?: 'destructive' | 'default';
    formProps: { action: string; method: 'post' | 'delete' | 'put' | 'patch' };
}) {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant={triggerVariant}
                    size={triggerSize}
                >
                    {triggerLabel}
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <Form {...formProps}>
                    {({ processing }) => (
                        <DialogFooter className="gap-2">
                            <DialogClose asChild>
                                <Button
                                    type="button"
                                    variant="outline"
                                    autoFocus
                                    disabled={processing}
                                >
                                    Cancel
                                </Button>
                            </DialogClose>
                            <Button
                                type="submit"
                                variant={confirmVariant}
                                disabled={processing}
                            >
                                {processing && <Spinner className="size-4" />}
                                {confirmLabel}
                            </Button>
                        </DialogFooter>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}
