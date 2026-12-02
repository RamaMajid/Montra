import {
    ArrowLeftRight,
    BarChart3,
    CreditCard,
    FileChartColumn,
    FolderTree,
    Gauge,
    Landmark,
    Lightbulb,
    PiggyBank,
    Settings,
    Upload,
} from 'lucide-react';
import analytics from '@/routes/analytics';
import intelligence from '@/routes/intelligence';
import reports from '@/routes/reports';
import savingsGoals from '@/routes/savings-goals';
import type { NavGroup } from '@/types';

export const navigationGroups: NavGroup[] = [
    {
        label: 'Overview',
        items: [{ title: 'Dashboard', href: '/dashboard', icon: Gauge }],
    },
    {
        label: 'Financial management',
        items: [
            {
                title: 'Transactions',
                href: '/transactions',
                icon: ArrowLeftRight,
            },
            { title: 'Import transactions', href: '/imports', icon: Upload },
            { title: 'Accounts', href: '/accounts', icon: CreditCard },
            { title: 'Categories', href: '/categories', icon: FolderTree },
            { title: 'Budgets', href: '/budgets', icon: Landmark },
        ],
    },
    {
        label: 'Financial planning',
        items: [
            {
                title: 'Savings goals',
                href: savingsGoals.page.url(),
                icon: PiggyBank,
            },
        ],
    },
    {
        label: 'Insights & reports',
        items: [
            {
                title: 'Analytics',
                href: analytics.page.url(),
                icon: BarChart3,
            },
            {
                title: 'Financial intelligence',
                href: intelligence.page.url(),
                icon: Lightbulb,
            },
            {
                title: 'Reports',
                href: reports.page.url(),
                icon: FileChartColumn,
            },
        ],
    },
    {
        label: 'Workspace & settings',
        items: [
            { title: 'Workspace', href: '/workspaces', icon: Landmark },
            { title: 'Settings', href: '/settings/profile', icon: Settings },
        ],
    },
];
