import { Form, Head, Link } from '@inertiajs/react';
import WorkspaceInvitationController from '@/actions/App/Http/Controllers/WorkspaceInvitationController';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import workspacesRoutes from '@/routes/workspaces';

export default function Invitation({
    token,
    workspaceName,
}: {
    token: string;
    workspaceName: string;
}) {
    return (
        <>
            <Head title="Accept invitation" />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10 sm:px-6">
                <PageHeader
                    eyebrow="Workspace invitation"
                    title={`Join ${workspaceName}`}
                    description="Confirm to join this family workspace using your signed-in email address."
                />
                <section className="rounded-lg border border-border bg-card p-6">
                    <Form
                        {...WorkspaceInvitationController.accept.form(token)}
                        className="flex flex-wrap items-center gap-3"
                    >
                        {({ processing }) => (
                            <>
                                <Button type="submit" disabled={processing}>
                                    {processing && (
                                        <Spinner className="size-4" />
                                    )}
                                    Join workspace
                                </Button>
                                <Button asChild variant="outline">
                                    <Link href={workspacesRoutes.index.url()}>
                                        Back to workspaces
                                    </Link>
                                </Button>
                            </>
                        )}
                    </Form>
                </section>
            </div>
        </>
    );
}
