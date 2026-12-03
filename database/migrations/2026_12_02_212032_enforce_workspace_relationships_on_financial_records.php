<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('budget_categories', function (Blueprint $table): void {
            $table->unsignedBigInteger('workspace_id')->nullable()->after('id');
        });

        DB::table('budget_categories')->orderBy('id')->each(function (object $allocation): void {
            DB::table('budget_categories')
                ->where('id', $allocation->id)
                ->update([
                    'workspace_id' => DB::table('budgets')->where('id', $allocation->budget_id)->value('workspace_id'),
                ]);
        });

        Schema::table('budget_categories', function (Blueprint $table): void {
            $table->unsignedBigInteger('workspace_id')->nullable(false)->change();
        });

        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        Schema::table('accounts', function (Blueprint $table): void {
            $table->unique(['workspace_id', 'id'], 'accounts_workspace_id_id_unique');
        });

        Schema::table('categories', function (Blueprint $table): void {
            $table->unique(['workspace_id', 'id'], 'categories_workspace_id_id_unique');
        });

        Schema::table('budgets', function (Blueprint $table): void {
            $table->unique(['workspace_id', 'id'], 'budgets_workspace_id_id_unique');
        });

        Schema::table('budget_categories', function (Blueprint $table): void {
            $table->foreign(['workspace_id', 'budget_id'], 'budget_categories_workspace_budget_foreign')
                ->references(['workspace_id', 'id'])
                ->on('budgets')
                ->cascadeOnDelete();
            $table->foreign(['workspace_id', 'category_id'], 'budget_categories_workspace_category_foreign')
                ->references(['workspace_id', 'id'])
                ->on('categories')
                ->restrictOnDelete();
        });

        Schema::table('transactions', function (Blueprint $table): void {
            $table->foreign(['workspace_id', 'account_id'], 'transactions_workspace_account_foreign')
                ->references(['workspace_id', 'id'])
                ->on('accounts')
                ->restrictOnDelete();
            $table->foreign(['workspace_id', 'source_account_id'], 'transactions_workspace_source_account_foreign')
                ->references(['workspace_id', 'id'])
                ->on('accounts')
                ->restrictOnDelete();
            $table->foreign(['workspace_id', 'destination_account_id'], 'transactions_workspace_destination_account_foreign')
                ->references(['workspace_id', 'id'])
                ->on('accounts')
                ->restrictOnDelete();
            $table->foreign(['workspace_id', 'category_id'], 'transactions_workspace_category_foreign')
                ->references(['workspace_id', 'id'])
                ->on('categories')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            Schema::table('transactions', function (Blueprint $table): void {
                $table->dropForeign('transactions_workspace_account_foreign');
                $table->dropForeign('transactions_workspace_source_account_foreign');
                $table->dropForeign('transactions_workspace_destination_account_foreign');
                $table->dropForeign('transactions_workspace_category_foreign');
            });

            Schema::table('budget_categories', function (Blueprint $table): void {
                $table->dropForeign('budget_categories_workspace_budget_foreign');
                $table->dropForeign('budget_categories_workspace_category_foreign');
            });

            Schema::table('budgets', function (Blueprint $table): void {
                $table->dropUnique('budgets_workspace_id_id_unique');
            });

            Schema::table('categories', function (Blueprint $table): void {
                $table->dropUnique('categories_workspace_id_id_unique');
            });

            Schema::table('accounts', function (Blueprint $table): void {
                $table->dropUnique('accounts_workspace_id_id_unique');
            });
        }

        Schema::table('budget_categories', function (Blueprint $table): void {
            $table->dropColumn('workspace_id');
        });
    }
};
