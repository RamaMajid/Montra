<?php

namespace App\Console\Commands;

use App\Actions\Workspaces\InitializePersonalWorkspace;
use App\Enums\AccountType;
use App\Models\Account;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class ProvisionCiE2e extends Command
{
    protected $signature = 'ci:provision-e2e';

    protected $description = 'Provision the isolated CI Playwright user and baseline fixtures';

    public function handle(InitializePersonalWorkspace $initializer): int
    {
        $this->guardEnvironment();

        $email = (string) (getenv('PLAYWRIGHT_LOGIN_EMAIL') ?: '');
        $password = (string) (getenv('MONTRA_DEV_USER_PASSWORD') ?: '');

        DB::transaction(function () use ($email, $password, $initializer): void {
            $user = User::query()->updateOrCreate(
                ['email' => $email],
                [
                    'name' => 'Montra CI User',
                    'password' => Hash::make($password),
                    'email_verified_at' => now(),
                ],
            );

            $workspace = $initializer->for($user);

            foreach ([
                ['CI Transfer Source', AccountType::Bank],
                ['CI Transfer Destination', AccountType::Bank],
            ] as [$name, $type]) {
                Account::query()->firstOrCreate(
                    ['workspace_id' => $workspace->id, 'name' => $name],
                    [
                        'type' => $type,
                        'initial_balance' => 0,
                        'is_active' => true,
                    ],
                );
            }
        });

        $this->info('CI Playwright fixtures provisioned.');

        return self::SUCCESS;
    }

    private function guardEnvironment(): void
    {
        $connection = config('database.default');
        $database = config('database.connections.pgsql.database');
        $host = config('database.connections.pgsql.host');
        $port = (string) config('database.connections.pgsql.port');
        $username = (string) config('database.connections.pgsql.username');
        $debug = config('app.debug');

        if (
            getenv('GITHUB_ACTIONS') !== 'true'
            || getenv('CI_EXECUTION_CONTEXT') !== 'github-actions'
            || app()->environment() !== 'testing'
            || $connection !== 'pgsql'
            || $database !== 'montra_ci'
            || $host !== '127.0.0.1'
            || $port !== '5432'
            || $username !== 'montra_ci'
            || $debug !== false
            || getenv('DB_DATABASE') === 'montra'
            || getenv('PLAYWRIGHT_LOGIN_EMAIL') === 'dev@montra.test'
            || ! getenv('PLAYWRIGHT_LOGIN_EMAIL')
            || ! getenv('MONTRA_DEV_USER_PASSWORD')
        ) {
            throw new RuntimeException('CI E2E provisioning requires guarded github-actions testing configuration for montra_ci.');
        }

        try {
            DB::connection('pgsql')->getPdo();
            $actualDatabase = (string) DB::connection('pgsql')->selectOne('SELECT current_database() AS database')->database;
        } catch (\Throwable) {
            throw new RuntimeException('CI E2E provisioning could not verify the PostgreSQL database.');
        }

        if ($actualDatabase !== 'montra_ci') {
            throw new RuntimeException('CI E2E provisioning database identity verification failed.');
        }
    }
}
