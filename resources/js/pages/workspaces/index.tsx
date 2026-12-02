import { Form, Head, Link, usePage } from '@inertiajs/react';
import { Building2, CheckCircle2, Plus } from 'lucide-react';
import ActiveWorkspaceController from '@/actions/App/Http/Controllers/ActiveWorkspaceController';
import WorkspaceController from '@/actions/App/Http/Controllers/WorkspaceController';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import workspacesRoutes from '@/routes/workspaces';

export interface WorkspaceSummaryItem {
    id: number;
    name: string;
    type: string;
    description?: string | null;
    role: string;
}

export default function WorkspacesIndex({
    workspaces,
}: {
    workspaces: WorkspaceSummaryItem[];
}) {
    const { activeWorkspace } = usePage().props;

    return (
        <>
            <Head title="Workspaces" />
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
                <PageHeader
                    eyebrow="Workspace & settings"
                    title="Workspaces"
                    description="Switch active workspaces, inspect memberships, or create a new family workspace."
                />

                {workspaces.length === 0 ? (
                    <EmptyState
                        icon={Building2}
                        title="No workspaces found"
                        description="Create a family workspace below to start collaborating."
                    />
                ) : (
                    <section
                        aria-labelledby="workspaces-list-heading"
                        className="grid gap-4 sm:grid-cols-2"
                    >
                        <h2 id="workspaces-list-heading" className="sr-only">
                            Your workspaces
                        </h2>
                        {workspaces.map((workspace) => {
                            const isActive =
                                activeWorkspace?.id === workspace.id;
                            return (
                                <article
                                    key={workspace.id}
                                    className={`flex flex-col justify-between gap-4 rounded-lg border bg-card p-5 ${
                                        isActive
                                            ? 'border-forest bg-forest/5'
                                            : 'border-border'
                                    }`}
                                >
                                    <div className="flex flex-col gap-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <h3 className="text-base font-semibold tracking-tight">
                                                {workspace.name}
                                            </h3>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {isActive && (
                                                    <Badge
                                                        variant="secondary"
                                                        className="border-forest/40 bg-forest/15 text-mint gap-1"
                                                    >
                                                        <CheckCircle2
                                                            aria-hidden="true"
                                                            className="size-3"
                                                        />
                                                        Active
                                                    </Badge>
                                                )}
                                                <Badge
                                                    variant="outline"
                                                    className="capitalize"
                                                >
                                                    {workspace.type}
                                                </Badge>
                                                <Badge
                                                    variant="outline"
                                                    className="capitalize"
                                                >
                                                    {workspace.role}
                                                </Badge>
                                            </div>
                                        </div>
                                        {workspace.description && (
                                            <p className="text-sm text-muted-foreground">
                                                {workspace.description}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="outline"
                                        >
                                            <Link
                                                href={workspacesRoutes.show.url(
                                                    workspace.id,
                                                )}
                                            >
                                                Manage workspace
                                            </Link>
                                        </Button>
                                        {!isActive && (
                                            <Form
                                                {...ActiveWorkspaceController.form()}
                                            >
                                                {({ processing }) => (
                                                    <>
                                                        <input
                                                            type="hidden"
                                                            name="workspace_id"
                                                            value={workspace.id}
                                                        />
                                                        <Button
                                                            type="submit"
                                                            size="sm"
                                                            variant="secondary"
                                                            disabled={
                                                                processing
                                                            }
                                                        >
                                                            {processing && (
                                                                <Spinner className="size-3.5" />
                                                            )}
                                                            Set active
                                                        </Button>
                                                    </>
                                                )}
                                            </Form>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                )}

                <section
                    aria-labelledby="create-workspace-heading"
                    className="max-w-lg rounded-lg border border-border bg-card p-5 sm:p-6"
                >
                    <div className="mb-4 flex items-center gap-2">
                        <Plus
                            aria-hidden="true"
                            className="size-4 text-muted-foreground"
                        />
                        <h2
                            id="create-workspace-heading"
                            className="text-base font-semibold tracking-tight"
                        >
                            Create family workspace
                        </h2>
                    </div>
                    <Form
                        {...WorkspaceController.store.form()}
                        className="flex flex-col gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="workspace-name">
                                        Workspace name{' '}
                                        <span aria-hidden="true">*</span>
                                    </Label>
                                    <Input
                                        id="workspace-name"
                                        name="name"
                                        required
                                        maxLength={255}
                                        placeholder="e.g. Household Finance"
                                        aria-invalid={Boolean(errors.name)}
                                        aria-describedby={
                                            errors.name
                                                ? 'workspace-name-error'
                                                : undefined
                                        }
                                    />
                                    <InputError
                                        id="workspace-name-error"
                                        message={errors.name}
                                    />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="workspace-description">
                                        Description
                                    </Label>
                                    <Input
                                        id="workspace-description"
                                        name="description"
                                        maxLength={2000}
                                        placeholder="Optional shared workspace notes"
                                        aria-invalid={Boolean(
                                            errors.description,
                                        )}
                                        aria-describedby={
                                            errors.description
                                                ? 'workspace-description-error'
                                                : undefined
                                        }
                                    />
                                    <InputError
                                        id="workspace-description-error"
                                        message={errors.description}
                                    />
                                </div>
                                <div>
                                    <Button type="submit" disabled={processing}>
                                        {processing && (
                                            <Spinner className="size-4" />
                                        )}
                                        Create workspace
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                </section>
            </div>
        </>
    );
}
