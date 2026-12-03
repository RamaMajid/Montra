<?php

use App\Models\Account;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMember;
use Database\Seeders\DevelopmentUserSeeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

it('creates a verified development user and personal owner workspace', function () {
    $this->app['env'] = 'local';
    config(['app.env' => 'local']);
    config([
        'montra.development_user.name' => 'Development User',
        'montra.development_user.email' => 'development@example.test',
        'montra.development_user.password' => 'local-secret',
    ]);

    $this->seed(DevelopmentUserSeeder::class);

    $user = User::query()->where('email', 'development@example.test')->firstOrFail();
    $workspace = Workspace::query()->where('owner_id', $user->id)->where('type', 'personal')->firstOrFail();

    expect($user->name)->toBe('Development User')
        ->and($user->email_verified_at)->not->toBeNull()
        ->and(Hash::check('local-secret', $user->password))->toBeTrue()
        ->and($workspace->membershipFor($user)?->role)->toBe('owner');
});

it('is idempotent and preserves existing financial data and credentials', function () {
    $this->app['env'] = 'local';
    config(['app.env' => 'local']);
    config([
        'montra.development_user.email' => 'development@example.test',
        'montra.development_user.password' => 'first-secret',
    ]);

    $this->seed(DevelopmentUserSeeder::class);
    $user = User::query()->where('email', 'development@example.test')->firstOrFail();
    Account::factory()->for($user->ownedWorkspaces()->firstOrFail())->create();
    $password = $user->password;

    config(['montra.development_user.password' => 'second-secret']);
    $this->seed(DevelopmentUserSeeder::class);

    expect(User::query()->where('email', 'development@example.test')->count())->toBe(1)
        ->and(Workspace::query()->where('owner_id', $user->id)->where('type', 'personal')->count())->toBe(1)
        ->and(WorkspaceMember::query()->where('user_id', $user->id)->count())->toBe(1)
        ->and(Account::query()->count())->toBe(1)
        ->and($user->fresh()->password)->toBe($password);
});

it('refuses to run outside local environment', function () {
    $this->app['env'] = 'testing';
    config(['app.env' => 'testing']);

    expect(fn () => $this->seed(DevelopmentUserSeeder::class))
        ->toThrow(RuntimeException::class);
});
