import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import AppearanceToggleTab from '@/components/appearance-tabs';
import { WorkspaceSwitcher } from '@/components/workspace-switcher';
import Appearance from '@/pages/settings/appearance';
import Profile from '@/pages/settings/profile';
import Security from '@/pages/settings/security';
import WorkspacesIndex from '@/pages/workspaces/index';
import Invitation from '@/pages/workspaces/invitation';
import WorkspaceShow from '@/pages/workspaces/show';

let mockEmailVerifiedAt: string | null = '2026-11-01T00:00:00Z';
let mockInvitationUrl: string | undefined;

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({
        href,
        children,
        ...props
    }: {
        href: string | { url: string };
        children?: React.ReactNode;
        [key: string]: unknown;
    }) =>
        createElement(
            'a',
            {
                href: typeof href === 'string' ? href : href.url,
                ...props,
            },
            children,
        ),
    Form: ({
        action,
        method,
        children,
        className,
    }: {
        action: string;
        method?: string;
        className?: string;
        children:
            | React.ReactNode
            | ((props: {
                  errors: Record<string, string>;
                  processing: boolean;
                  recentlySuccessful: boolean;
                  resetAndClearErrors: () => void;
              }) => React.ReactNode);
    }) =>
        createElement(
            'form',
            { action, method: method ?? 'post', className },
            typeof children === 'function'
                ? children({
                      errors: {},
                      processing: false,
                      recentlySuccessful: false,
                      resetAndClearErrors: () => {},
                  })
                : children,
        ),
    usePage: () => ({
        props: {
            auth: {
                user: {
                    id: 1,
                    name: 'Rifki',
                    email: 'rifki@example.com',
                    email_verified_at: mockEmailVerifiedAt,
                },
            },
            activeWorkspace: {
                id: 1,
                name: 'Personal',
                type: 'personal',
                role: 'owner',
            },
            invitation_url: mockInvitationUrl,
        },
    }),
}));

describe('Phase 9 — Workspace & Settings', () => {
    it('renders WorkspacesIndex with active workspace indicator, switch action, create form, and empty state', () => {
        const html = renderToStaticMarkup(
            createElement(WorkspacesIndex, {
                workspaces: [
                    {
                        id: 1,
                        name: 'Personal',
                        type: 'personal',
                        role: 'owner',
                    },
                    {
                        id: 2,
                        name: 'Keluarga',
                        type: 'family',
                        description: 'Shared household budget',
                        role: 'admin',
                    },
                ],
            }),
        );

        expect(html).toContain('<h1');
        expect(html).toContain('Personal');
        expect(html).toContain('Active');
        expect(html).toContain('Keluarga');
        expect(html).toContain('Set active');
        expect(html).toContain('action="/workspaces/active"');
        expect(html).toContain('action="/workspaces"');

        const emptyHtml = renderToStaticMarkup(
            createElement(WorkspacesIndex, { workspaces: [] }),
        );
        expect(emptyHtml).toContain('No workspaces found');
    });

    it('renders WorkspaceShow respecting capability flags for owner vs viewer and invitation url', () => {
        mockInvitationUrl = 'https://montra.test/invitations/token-123/accept';
        const ownerHtml = renderToStaticMarkup(
            createElement(WorkspaceShow, {
                workspace: {
                    id: 2,
                    name: 'Keluarga',
                    type: 'family',
                    description: 'Shared household',
                    members: [
                        {
                            id: 10,
                            user_id: 1,
                            role: 'owner',
                            user: { name: 'Rifki', email: 'rifki@example.com' },
                        },
                        {
                            id: 11,
                            user_id: 2,
                            role: 'member',
                            user: { name: 'Ayu', email: 'ayu@example.com' },
                        },
                    ],
                },
                membership: { user_id: 1, role: 'owner' },
                invitations: [
                    {
                        id: 5,
                        email: 'budi@example.com',
                        role: 'viewer',
                        expires_at: '2026-12-10T00:00:00Z',
                    },
                ],
                can: {
                    update: true,
                    manageMembers: true,
                    transferOwnership: true,
                    delete: true,
                },
            }),
        );

        expect(ownerHtml).toContain('Workspace details');
        expect(ownerHtml).toContain('Save role');
        expect(ownerHtml).toContain('Transfer ownership');
        expect(ownerHtml).toContain('Invite a family member');
        expect(ownerHtml).toContain('budi@example.com');
        expect(ownerHtml).toContain('Invitation link ready');
        expect(ownerHtml).toContain('Delete family workspace');

        mockInvitationUrl = undefined;
        const viewerHtml = renderToStaticMarkup(
            createElement(WorkspaceShow, {
                workspace: {
                    id: 2,
                    name: 'Keluarga',
                    type: 'family',
                    members: [
                        {
                            id: 11,
                            user_id: 2,
                            role: 'viewer',
                            user: { name: 'Ayu', email: 'ayu@example.com' },
                        },
                    ],
                },
                membership: { user_id: 2, role: 'viewer' },
                invitations: [],
                can: {
                    update: false,
                    manageMembers: false,
                    transferOwnership: false,
                    delete: false,
                },
            }),
        );

        expect(viewerHtml).not.toContain('Workspace details');
        expect(viewerHtml).not.toContain('Invite a family member');
        expect(viewerHtml).not.toContain('Delete family workspace');
        expect(viewerHtml).not.toContain('Save role');
    });

    it('renders WorkspaceSwitcher and Invitation page with Wayfinder actions', () => {
        const switcherHtml = renderToStaticMarkup(
            createElement(WorkspaceSwitcher, {
                activeWorkspaceId: 1,
                workspaces: [
                    {
                        id: 1,
                        name: 'Personal',
                        type: 'personal',
                        role: 'owner',
                    },
                    { id: 2, name: 'Keluarga', type: 'family', role: 'member' },
                ],
            }),
        );
        expect(switcherHtml).toContain('action="/workspaces/active"');
        expect(switcherHtml).toContain('Personal (personal)');
        expect(switcherHtml).toContain('Keluarga (family)');

        const inviteHtml = renderToStaticMarkup(
            createElement(Invitation, {
                token: 'abc-123',
                workspaceName: 'Keluarga',
            }),
        );
        expect(inviteHtml).toContain('Join Keluarga');
        expect(inviteHtml).toContain('action="/invitations/abc-123/accept"');
    });

    it('renders Profile, Security, and Appearance settings with verified/unverified states and accessible attributes', () => {
        mockEmailVerifiedAt = null;
        const unverifiedProfile = renderToStaticMarkup(
            createElement(Profile, {
                mustVerifyEmail: true,
                status: 'verification-link-sent',
            }),
        );
        expect(unverifiedProfile).toContain('Rifki');
        expect(unverifiedProfile).toContain('rifki@example.com');
        expect(unverifiedProfile).toContain('Your email address is unverified');
        expect(unverifiedProfile).toContain(
            'A new verification link has been sent to your email address.',
        );

        mockEmailVerifiedAt = '2026-11-01T00:00:00Z';
        const verifiedProfile = renderToStaticMarkup(
            createElement(Profile, { mustVerifyEmail: true }),
        );
        expect(verifiedProfile).not.toContain(
            'Your email address is unverified',
        );

        const securityHtml = renderToStaticMarkup(
            createElement(Security, { passwordRules: 'minlength: 8;' }),
        );
        expect(securityHtml).toContain('Current password');
        expect(securityHtml).toContain('New password');
        expect(securityHtml).toContain('Confirm password');
        expect(securityHtml).toContain('minlength: 8;');

        const appearanceHtml = renderToStaticMarkup(createElement(Appearance));
        expect(appearanceHtml).toContain('Appearance settings');
        const tabsHtml = renderToStaticMarkup(
            createElement(AppearanceToggleTab),
        );
        expect(tabsHtml).toContain('aria-pressed="true"');
        expect(tabsHtml).toContain('Light');
        expect(tabsHtml).toContain('Dark');
        expect(tabsHtml).toContain('System');
    });
});
