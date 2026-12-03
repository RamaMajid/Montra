<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ActiveWorkspaceController extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'workspace_id' => ['required', 'integer'],
        ]);

        $workspace = Workspace::query()
            ->whereKey((int) $validated['workspace_id'])
            ->whereHas('members', fn ($query) => $query->where('user_id', $request->user()->id))
            ->first();

        if (! $workspace) {
            abort(404);
        }

        $request->session()->put('active_workspace_id', $workspace->id);

        return back();
    }
}
