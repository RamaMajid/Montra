<?php

namespace App\Http\Controllers;

use App\Models\FinancialInsight;
use App\Models\Workspace;
use App\Services\Intelligence\InsightEngine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class IntelligenceController extends Controller
{
    private function activeWorkspace(Request $request): Workspace
    {
        $id = (int) $request->session()->get('active_workspace_id');
        /** @var Workspace $workspace */
        $workspace = Workspace::query()->findOrFail($id);
        Gate::authorize('view', $workspace);

        return $workspace;
    }

    public function index(Request $request, InsightEngine $engine): JsonResponse
    {
        $workspace = $this->activeWorkspace($request);

        // Always run idempotent evaluation to ensure fresh events/thresholds are captured
        $allInsights = $engine->evaluateWorkspace($workspace);

        return Response::json($this->payload($workspace, $request, $engine, $allInsights));
    }

    public function page(Request $request, InsightEngine $engine): InertiaResponse
    {
        $workspace = $this->activeWorkspace($request);
        $allInsights = $engine->getInsights($workspace);

        $ruleKey = $request->query('rule_key');
        $severity = $request->query('severity');
        $isRead = $request->query('is_read');

        return Inertia::render('intelligence/index', [
            ...$this->payload($workspace, $request, $engine, $allInsights),
            'filters' => [
                'rule_key' => is_string($ruleKey) && $ruleKey !== '' ? $ruleKey : null,
                'severity' => in_array($severity, ['info', 'warning', 'critical'], true) ? $severity : null,
                'is_read' => $isRead !== null && $isRead !== '' ? (string) $isRead : null,
            ],
        ]);
    }

    /**
     * @param  Collection<int, FinancialInsight>  $allInsights
     * @return array<string, mixed>
     */
    private function payload(Workspace $workspace, Request $request, InsightEngine $engine, Collection $allInsights): array
    {
        $filters = [
            'rule_key' => $request->query('rule_key'),
            'severity' => $request->query('severity'),
            'is_read' => $request->query('is_read'),
        ];

        $hasFilters = ! empty(array_filter($filters, fn ($value): bool => $value !== null && $value !== ''));
        $insights = $hasFilters ? $engine->getInsights($workspace, $filters) : $allInsights;

        $unreadCount = $allInsights->where('is_read', false)->count();

        $bySeverity = [
            'critical' => $allInsights->where('severity', 'critical')->count(),
            'warning' => $allInsights->where('severity', 'warning')->count(),
            'info' => $allInsights->where('severity', 'info')->count(),
        ];

        $data = $insights->map(fn (FinancialInsight $item): array => [
            'id' => $item->id,
            'rule_key' => $item->rule_key,
            'title' => $item->title,
            'description' => $item->description,
            'severity' => $item->severity,
            'period_start' => $item->period_start ? $item->period_start->format('Y-m-d') : null,
            'period_end' => $item->period_end ? $item->period_end->format('Y-m-d') : null,
            'supporting_data' => $item->supporting_data,
            'is_read' => $item->is_read,
            'generated_at' => $item->generated_at->toIso8601String(),
        ])->all();

        return [
            'summary' => [
                'total_insights' => $allInsights->count(),
                'unread_insights' => $unreadCount,
                'by_severity' => $bySeverity,
            ],
            'insights' => $data,
            'notice' => 'Financial insights are deterministic, explainable rule-based calculations and do not constitute financial or investment advice.',
        ];
    }

    public function markAsRead(Request $request, FinancialInsight $insight, InsightEngine $engine): JsonResponse
    {
        $workspace = $this->activeWorkspace($request);
        if ((int) $insight->workspace_id !== (int) $workspace->id) {
            abort(404);
        }

        $engine->markAsRead($request->user(), $insight);

        return Response::json([
            'message' => 'Insight marked as read.',
        ]);
    }

    public function markAllAsRead(Request $request, InsightEngine $engine): JsonResponse
    {
        $workspace = $this->activeWorkspace($request);
        $updated = $engine->markAllAsRead($request->user(), $workspace);

        return Response::json([
            'message' => 'All insights marked as read.',
            'updated_count' => $updated,
        ]);
    }
}
