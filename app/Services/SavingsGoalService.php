<?php

namespace App\Services;

use App\Models\SavingsGoal;
use App\Models\Workspace;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class SavingsGoalService
{
    public function __construct(
        protected FinancialAnalyticsService $analyticsService,
    ) {}

    /**
     * Calculate progress details for a single goal.
     *
     * @return array{
     *     target_amount: string,
     *     total_contributions: string,
     *     remaining_amount: string,
     *     progress_percentage: string,
     *     is_completed: bool,
     *     status: string
     * }
     */
    public function calculateProgress(SavingsGoal $goal, ?string $preloadedContributions = null): array
    {
        $target = (string) $goal->target_amount;
        $total = $preloadedContributions ?? '0';
        if ($preloadedContributions === null) {
            $goal->contributions()->pluck('amount')->each(function (mixed $amount) use (&$total): void {
                $total = AccountBalanceService::addDecimal($total, (string) $amount);
            });
        }

        $isCompleted = AccountBalanceService::compareDecimal($total, $target) >= 0;
        $remaining = $isCompleted ? '0' : AccountBalanceService::subtractDecimal($target, $total);

        $percentage = '0';
        if ($target !== '0') {
            $percentage = $this->analyticsService->percentageDecimal($total, $target) ?? '0';
        }

        return [
            'target_amount' => $target,
            'total_contributions' => $total,
            'remaining_amount' => $remaining,
            'progress_percentage' => $percentage,
            'is_completed' => $isCompleted,
            'status' => $goal->status,
        ];
    }

    /**
     * Batch-calculate progress for multiple goals avoiding N+1 queries.
     *
     * @param  Collection<int, SavingsGoal>  $goals
     * @return array<int, array<string, mixed>>
     */
    public function calculateMany(Collection $goals): array
    {
        if ($goals->isEmpty()) {
            return [];
        }

        $sums = [];
        DB::table('goal_contributions')
            ->select(['savings_goal_id', 'amount'])
            ->whereIn('savings_goal_id', $goals->pluck('id'))
            ->get()
            ->each(function (object $contribution) use (&$sums): void {
                $goalId = (int) $contribution->savings_goal_id;
                $sums[$goalId] = AccountBalanceService::addDecimal(
                    $sums[$goalId] ?? '0',
                    (string) $contribution->amount,
                );
            });

        $results = [];
        foreach ($goals as $goal) {
            $results[$goal->id] = $this->calculateProgress($goal, $sums[$goal->id] ?? '0');
        }

        return $results;
    }

    /**
     * Sync goal status (active vs completed) based on contributions total.
     * If archived, status remains archived.
     */
    public function syncStatus(SavingsGoal $goal): void
    {
        if ($goal->status === 'archived') {
            return;
        }

        $total = '0';
        $goal->contributions()->pluck('amount')->each(function (mixed $amount) use (&$total): void {
            $total = AccountBalanceService::addDecimal($total, (string) $amount);
        });

        if (AccountBalanceService::compareDecimal($total, (string) $goal->target_amount) >= 0 && $goal->status !== 'completed') {
            $goal->update(['status' => 'completed']);
        } elseif (AccountBalanceService::compareDecimal($total, (string) $goal->target_amount) < 0 && $goal->status === 'completed') {
            $goal->update(['status' => 'active']);
        }
    }

    /**
     * Summary metrics for all goals in the workspace.
     *
     * @return array{
     *     total_goals: int,
     *     active_goals: int,
     *     completed_goals: int,
     *     total_target_amount: string,
     *     total_saved_amount: string
     * }
     */
    public function getWorkspaceSummary(Workspace $workspace): array
    {
        $goals = $workspace->savingsGoals()->get();
        $progress = $this->calculateMany($goals);

        $totalTarget = '0';
        $totalSaved = '0';
        $activeCount = 0;
        $completedCount = 0;

        foreach ($goals as $goal) {
            if ($goal->status !== 'archived') {
                $totalTarget = AccountBalanceService::addDecimal($totalTarget, $goal->target_amount);
                $totalSaved = AccountBalanceService::addDecimal(
                    $totalSaved,
                    $progress[$goal->id]['total_contributions'] ?? '0',
                );

                if ($goal->status === 'completed') {
                    $completedCount++;
                } else {
                    $activeCount++;
                }
            }
        }

        return [
            'total_goals' => $goals->where('status', '!=', 'archived')->count(),
            'active_goals' => $activeCount,
            'completed_goals' => $completedCount,
            'total_target_amount' => (string) $totalTarget,
            'total_saved_amount' => (string) $totalSaved,
        ];
    }
}
