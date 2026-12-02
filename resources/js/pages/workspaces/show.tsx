import { Form, Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Check, Copy, Mail, ShieldAlert, Users } from 'lucide-react';
import { useState } from 'react';
import WorkspaceController from '@/actions/App/Http/Controllers/WorkspaceController';
import WorkspaceInvitationController from '@/actions/App/Http/Controllers/WorkspaceInvitationController';
import WorkspaceMemberController from '@/actions/App/Http/Controllers/WorkspaceMemberController';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { ConfirmActionDialog } from '@/components/workspaces/confirm-action-dialog';
import { formatDateId } from '@/lib/format-currency';
import workspacesRoutes from '@/routes/workspaces';

export interface WorkspaceMemberItem {
    id: number;
    user_id: number;
    role: string;
    user: { id?: number; name: string; email: string };
}

export interface WorkspaceInvitationItem {
    id: number;
    email: string;
    role: string;
    expires_at: string;
}

export interface WorkspaceShowProps {
    workspace: {
        id: number;
        name: string;
        type?: string;
        description?: string | null;
        members: WorkspaceMemberItem[];
    };
    membership: { user_id: number; role: string };
    invitations: WorkspaceInvitationItem[];
    can: {
        update: boolean;
        manageMembers: boolean;
        transferOwnership: boolean;
        delete: boolean;
    };
}

const ASSIGNABLE_ROLES = [
    { value: 'member', label: 'Member' },
    { value: 'admin', label: 'Admin' },
    { value: 'viewer', label: 'Viewer' },
];

export default function WorkspaceShow({
    workspace,
    membership,
    invitations,
    can,
}: WorkspaceShowProps) {
    const { invitation_url } = usePage<{ invitation_url?: string }>().props;
    const [copied, setCopied] = useState(false);

    const copyInvitationUrl = async () => {
        if (!invitation_url || !navigator.clipboard) {
            return;
        }
        try {
            await navigator.clipboard.writeText(invitation_url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    return (
        <>
            <Head title={workspace.name} />
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
                <PageHeader
                    eyebrow="Workspace management"
                    title={workspace.name}
                    description={
                        workspace.description ||
                        `Manage workspace details, members, and pending invitations. Your role: ${membership.role}.`
                    }
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            {workspace.type && (
                                <Badge variant="outline" className="capitalize">
                                    {workspace.type}
                                </Badge>
                            )}
                            <Badge variant="secondary" className="capitalize">
                                {membership.role}
                            </Badge>
                            <Button asChild size="sm" variant="outline">
                                <Link href={workspacesRoutes.index.url()}>
                                    <ArrowLeft
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                    All workspaces
                                </Link>
                            </Button>
                        </div>
                    }
                />

                {can.update && (
                    <section
                        aria-labelledby="workspace-details-heading"
                        className="max-w-lg rounded-lg border border-border bg-card p-5 sm:p-6"
                    >
                        <h2
                            id="workspace-details-heading"
                            className="mb-4 text-base font-semibold tracking-tight"
                        >
                            Workspace details
                        </h2>
                        <Form
                            {...WorkspaceController.update.form(workspace.id)}
                            className="flex flex-col gap-4"
                        >
                            {({ errors, processing, recentlySuccessful }) => (
                                <>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="workspace-edit-name">
                                            Workspace name{' '}
                                            <span aria-hidden="true">*</span>
                                        </Label>
                                        <Input
                                            id="workspace-edit-name"
                                            name="name"
                                            required
                                            maxLength={255}
                                            defaultValue={workspace.name}
                                            aria-invalid={Boolean(errors.name)}
                                            aria-describedby={
                                                errors.name
                                                    ? 'workspace-edit-name-error'
                                                    : undefined
                                            }
                                        />
                                        <InputError
                                            id="workspace-edit-name-error"
                                            message={errors.name}
                                        />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="workspace-edit-description">
                                            Description
                                        </Label>
                                        <Input
                                            id="workspace-edit-description"
                                            name="description"
                                            maxLength={2000}
                                            defaultValue={
                                                workspace.description ?? ''
                                            }
                                            aria-invalid={Boolean(
                                                errors.description,
                                            )}
                                            aria-describedby={
                                                errors.description
                                                    ? 'workspace-edit-description-error'
                                                    : undefined
                                            }
                                        />
                                        <InputError
                                            id="workspace-edit-description-error"
                                            message={errors.description}
                                        />
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                        >
                                            {processing && (
                                                <Spinner className="size-4" />
                                            )}
                                            Save changes
                                        </Button>
                                        {recentlySuccessful && (
                                            <p
                                                role="status"
                                                aria-live="polite"
                                                className="text-mint text-sm"
                                            >
                                                Changes saved.
                                            </p>
                                        )}
                                    </div>
                                </>
                            )}
                        </Form>
                    </section>
                )}

                <section
                    aria-labelledby="workspace-members-heading"
                    className="rounded-lg border border-border bg-card p-5 sm:p-6"
                >
                    <div className="mb-4 flex items-center gap-2">
                        <Users
                            aria-hidden="true"
                            className="size-4 text-muted-foreground"
                        />
                        <h2
                            id="workspace-members-heading"
                            className="text-base font-semibold tracking-tight"
                        >
                            Members ({workspace.members.length})
                        </h2>
                    </div>

                    <div className="divide-y divide-border">
                        {workspace.members.map((member) => {
                            const isSelf =
                                member.user_id === membership.user_id;
                            const canManageThisMember =
                                can.manageMembers &&
                                member.role !== 'owner' &&
                                !isSelf;

                            return (
                                <div
                                    key={member.id}
                                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-medium">
                                                {member.user.name}
                                            </p>
                                            {isSelf && (
                                                <Badge variant="outline">
                                                    You
                                                </Badge>
                                            )}
                                            <Badge
                                                variant="secondary"
                                                className="capitalize"
                                            >
                                                {member.role}
                                            </Badge>
                                        </div>
                                        <p className="truncate text-sm text-muted-foreground">
                                            {member.user.email}
                                        </p>
                                    </div>

                                    {canManageThisMember && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Form
                                                {...WorkspaceMemberController.update.form(
                                                    {
                                                        workspace: workspace.id,
                                                        member: member.id,
                                                    },
                                                )}
                                                className="flex flex-wrap items-center gap-2"
                                            >
                                                {({ processing, errors }) => (
                                                    <>
                                                        <select
                                                            name="role"
                                                            aria-label={`Role for ${member.user.name}`}
                                                            defaultValue={
                                                                member.role
                                                            }
                                                            className="h-9 rounded-md border border-input bg-surface px-2.5 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                                        >
                                                            {ASSIGNABLE_ROLES.map(
                                                                (role) => (
                                                                    <option
                                                                        key={
                                                                            role.value
                                                                        }
                                                                        value={
                                                                            role.value
                                                                        }
                                                                    >
                                                                        {
                                                                            role.label
                                                                        }
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>
                                                        <Button
                                                            type="submit"
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={
                                                                processing
                                                            }
                                                        >
                                                            Save role
                                                        </Button>
                                                        <InputError
                                                            message={
                                                                errors.role
                                                            }
                                                        />
                                                    </>
                                                )}
                                            </Form>

                                            <ConfirmActionDialog
                                                triggerLabel="Remove"
                                                triggerVariant="outline"
                                                title={`Remove ${member.user.name}?`}
                                                description="They will immediately lose access to this workspace and its financial records."
                                                confirmLabel="Remove member"
                                                formProps={WorkspaceMemberController.destroy.form(
                                                    {
                                                        workspace: workspace.id,
                                                        member: member.id,
                                                    },
                                                )}
                                            />

                                            {can.transferOwnership && (
                                                <ConfirmActionDialog
                                                    triggerLabel="Transfer ownership"
                                                    triggerVariant="secondary"
                                                    title={`Transfer ownership to ${member.user.name}?`}
                                                    description="You will become an Admin and they will become the Workspace Owner."
                                                    confirmLabel="Transfer ownership"
                                                    confirmVariant="default"
                                                    formProps={WorkspaceController.transferOwnership.form(
                                                        {
                                                            workspace:
                                                                workspace.id,
                                                            member: member.id,
                                                        },
                                                    )}
                                                />
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </section>

                {can.manageMembers && (
                    <section
                        aria-labelledby="workspace-invitations-heading"
                        className="rounded-lg border border-border bg-card p-5 sm:p-6"
                    >
                        <div className="mb-1 flex items-center gap-2">
                            <Mail
                                aria-hidden="true"
                                className="size-4 text-muted-foreground"
                            />
                            <h2
                                id="workspace-invitations-heading"
                                className="text-base font-semibold tracking-tight"
                            >
                                Invite a family member
                            </h2>
                        </div>
                        <p className="mb-4 text-sm text-muted-foreground">
                            Invitations expire after seven days. Share the
                            generated link privately with the invited email
                            address.
                        </p>

                        <Form
                            {...WorkspaceInvitationController.store.form(
                                workspace.id,
                            )}
                            className="flex flex-col gap-3 sm:flex-row sm:items-end"
                            resetOnSuccess
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid grow gap-1.5">
                                        <Label htmlFor="invite-email">
                                            Email{' '}
                                            <span aria-hidden="true">*</span>
                                        </Label>
                                        <Input
                                            id="invite-email"
                                            name="email"
                                            type="email"
                                            required
                                            placeholder="member@example.com"
                                            aria-invalid={Boolean(errors.email)}
                                            aria-describedby={
                                                errors.email
                                                    ? 'invite-email-error'
                                                    : undefined
                                            }
                                        />
                                        <InputError
                                            id="invite-email-error"
                                            message={errors.email}
                                        />
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label htmlFor="invite-role">
                                            Role
                                        </Label>
                                        <select
                                            id="invite-role"
                                            name="role"
                                            defaultValue="member"
                                            aria-invalid={Boolean(errors.role)}
                                            aria-describedby={
                                                errors.role
                                                    ? 'invite-role-error'
                                                    : undefined
                                            }
                                            className="h-10 rounded-md border border-input bg-surface px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                        >
                                            {ASSIGNABLE_ROLES.map((role) => (
                                                <option
                                                    key={role.value}
                                                    value={role.value}
                                                >
                                                    {role.label}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError
                                            id="invite-role-error"
                                            message={errors.role}
                                        />
                                    </div>
                                    <Button type="submit" disabled={processing}>
                                        {processing && (
                                            <Spinner className="size-4" />
                                        )}
                                        Create invitation
                                    </Button>
                                </>
                            )}
                        </Form>

                        {invitation_url && (
                            <div
                                role="status"
                                aria-live="polite"
                                className="border-forest/40 bg-forest/10 mt-4 grid gap-1.5 rounded-md border p-3.5"
                            >
                                <Label htmlFor="invitation-url">
                                    Invitation link ready
                                </Label>
                                <div className="flex flex-wrap gap-2">
                                    <Input
                                        id="invitation-url"
                                        readOnly
                                        value={invitation_url}
                                        className="flex-1"
                                        onFocus={(event) =>
                                            event.currentTarget.select()
                                        }
                                    />
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={copyInvitationUrl}
                                    >
                                        {copied ? (
                                            <Check
                                                aria-hidden="true"
                                                className="text-mint size-4"
                                            />
                                        ) : (
                                            <Copy
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        )}
                                        {copied ? 'Copied' : 'Copy link'}
                                    </Button>
                                </div>
                            </div>
                        )}

                        <div className="mt-6">
                            <h3 className="mb-3 text-sm font-medium text-muted-foreground">
                                Pending invitations ({invitations.length})
                            </h3>
                            {invitations.length === 0 ? (
                                <EmptyState
                                    icon={Mail}
                                    title="No pending invitations"
                                    description="Create an invitation above to add someone to this family workspace."
                                />
                            ) : (
                                <ul className="divide-y divide-border">
                                    {invitations.map((invitation) => (
                                        <li
                                            key={invitation.id}
                                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                                        >
                                            <div>
                                                <p className="font-medium">
                                                    {invitation.email}{' '}
                                                    <Badge
                                                        variant="outline"
                                                        className="ml-1 capitalize"
                                                    >
                                                        {invitation.role}
                                                    </Badge>
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Expires{' '}
                                                    {formatDateId(
                                                        invitation.expires_at.slice(
                                                            0,
                                                            10,
                                                        ),
                                                    )}
                                                </p>
                                            </div>
                                            <ConfirmActionDialog
                                                triggerLabel="Revoke"
                                                triggerVariant="outline"
                                                title={`Revoke invitation for ${invitation.email}?`}
                                                description="The invitation link will stop working immediately."
                                                confirmLabel="Revoke invitation"
                                                formProps={WorkspaceInvitationController.destroy.form(
                                                    {
                                                        workspace: workspace.id,
                                                        invitation:
                                                            invitation.id,
                                                    },
                                                )}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </section>
                )}

                {can.delete && (
                    <section
                        aria-labelledby="workspace-danger-heading"
                        className="rounded-lg border border-destructive/30 bg-destructive/5 p-5 sm:p-6"
                    >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2 text-destructive">
                                    <ShieldAlert
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                    <h2
                                        id="workspace-danger-heading"
                                        className="text-base font-semibold tracking-tight"
                                    >
                                        Delete family workspace
                                    </h2>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    All members will lose access to this
                                    workspace.
                                </p>
                            </div>
                            <ConfirmActionDialog
                                triggerLabel="Delete family workspace"
                                triggerVariant="destructive"
                                triggerSize="default"
                                title={`Delete ${workspace.name}?`}
                                description="All members will lose access to this family workspace. This action cannot be undone."
                                confirmLabel="Delete workspace"
                                formProps={WorkspaceController.destroy.form(
                                    workspace.id,
                                )}
                            />
                        </div>
                    </section>
                )}
            </div>
        </>
    );
}
