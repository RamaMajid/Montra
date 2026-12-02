export type SavingsGoalStatus = 'active' | 'completed' | 'archived';

export type SavingsGoalStatusFilter = SavingsGoalStatus | null;

export interface SavingsGoalProgress {
    target_amount: string;
    total_contributions: string;
    remaining_amount: string;
    progress_percentage: string;
    is_completed: boolean;
    status: SavingsGoalStatus;
}

export interface SavingsGoalItem {
    id: number;
    name: string;
    description: string | null;
    target_amount: string;
    target_date: string | null;
    status: SavingsGoalStatus;
    created_by: number;
    creator_name: string;
    can_edit: boolean;
    can_archive: boolean;
    progress: SavingsGoalProgress | null;
}

export interface SavingsGoalSummary {
    total_goals: number;
    active_goals: number;
    completed_goals: number;
    total_target_amount: string;
    total_saved_amount: string;
}

export interface GoalContributionItem {
    id: number;
    amount: string;
    contribution_date: string;
    notes: string | null;
    created_by: number;
    creator_name: string;
    can_edit: boolean;
    can_delete: boolean;
}

export interface SavingsGoalsPageProps {
    summary: SavingsGoalSummary;
    goals: SavingsGoalItem[];
    can_create: boolean;
    filters: {
        status: SavingsGoalStatusFilter;
    };
}
