import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vite-plus/test';
import AppSidebarLayout from '@/layouts/app/app-sidebar-layout';
import { ratio } from '@/lib/format-currency';

vi.mock('@inertiajs/react', () => ({
    Link: ({
        href,
        children,
        ...props
    }: {
        href: string;
        children?: React.ReactNode;
        [key: string]: unknown;
    }) => createElement('a', { href, ...props }, children),
    usePage: () => ({
        props: {
            auth: { user: { name: 'Rifki', email: 'rifki@example.com' } },
            workspaces: [
                { id: 1, name: 'Personal', type: 'personal', role: 'owner' },
            ],
            activeWorkspace: {
                id: 1,
                name: 'Personal',
                type: 'personal',
                role: 'owner',
            },
        },
    }),
}));

vi.mock('@/components/app-sidebar', () => ({
    AppSidebar: () => createElement('aside', { 'aria-label': 'Sidebar' }),
}));
vi.mock('@/components/app-sidebar-header', () => ({
    AppSidebarHeader: () => createElement('header', null, 'Header'),
}));
vi.mock('@/components/app-content', () => ({
    AppContent: ({
        children,
        ...props
    }: {
        children?: React.ReactNode;
        [key: string]: unknown;
    }) => createElement('main', props, children),
}));
vi.mock('@/components/app-shell', () => ({
    AppShell: ({ children }: { children?: React.ReactNode }) =>
        createElement('div', null, children),
}));

describe('Phase 10 frontend regression checks', () => {
    it('keeps large monetary ratios bounded without Number money arithmetic', () => {
        expect(ratio('9007199254740993', '18014398509481986')).toBe(0.5);
        expect(ratio('200', '100')).toBe(1);
        expect(ratio('0', '100')).toBe(0);
    });

    it('keeps one main landmark and a skip target in the authenticated shell', () => {
        const html = renderToStaticMarkup(
            createElement(AppSidebarLayout, {
                children: createElement('p', null, 'Content'),
            }),
        );

        expect(html.match(/<main\b/g)).toHaveLength(1);
        expect(html).toContain('href="#main-content"');
        expect(html).toContain('id="main-content"');
    });
});
