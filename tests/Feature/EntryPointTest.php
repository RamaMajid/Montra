<?php

use App\Models\User;

it('redirects guests from the application root to login', function () {
    $this->get('/')->assertRedirect(route('login'));
});

it('redirects authenticated users from the application root to dashboard', function () {
    $user = User::factory()->create(['email_verified_at' => now()]);

    $this->actingAs($user)->get('/')->assertRedirect(route('dashboard'));
});

it('renders the implemented dashboard for authenticated users', function () {
    $user = User::factory()->create(['email_verified_at' => now()]);

    $this->actingAs($user)->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('dashboard'));
});

it('protects dashboard from guests', function () {
    $this->get('/dashboard')->assertRedirect(route('login'));
});
