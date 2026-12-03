<?php

namespace Database\Seeders;

use App\Actions\Workspaces\InitializePersonalWorkspace;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class DevelopmentUserSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('DevelopmentUserSeeder may run only in the local environment.');
        }

        $email = (string) config('montra.development_user.email');
        $name = (string) config('montra.development_user.name');
        $password = config('montra.development_user.password');
        if (! is_string($password) || trim($password) === '') {
            throw new RuntimeException('MONTRA_DEV_USER_PASSWORD must be set for local development.');
        }

        $user = User::query()->firstOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
                'email_verified_at' => now(),
            ],
        );

        if (! $user->email_verified_at) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        app(InitializePersonalWorkspace::class)->for($user);
    }
}
