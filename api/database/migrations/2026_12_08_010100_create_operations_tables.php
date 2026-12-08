<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Licence checks, deadlines, UVV inspections, instructions, pool bookings, damages, costs and audit.
 * State changes of checks, bookings and damages are appended to *_events tables (never updated).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('licence_checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('driver_id')->constrained()->cascadeOnDelete();
            $table->date('due_on');
            $table->string('status', 20)->default('open'); // open, passed, failed
            $table->string('reason', 20)->default('periodic'); // periodic, first_handover, manual
            $table->timestamp('performed_at')->nullable();
            $table->foreignId('performed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->boolean('original_seen')->default(false);
            $table->json('classes_seen')->nullable();
            $table->date('expires_on_seen')->nullable();
            $table->string('restrictions_seen', 60)->nullable();
            $table->string('note')->nullable();
            $table->timestamp('reminded_at')->nullable();
            $table->timestamp('escalated_at')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status', 'due_on']);
            $table->index(['driver_id', 'status']);
        });

        Schema::create('licence_check_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('licence_check_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20); // created, reminded, escalated, passed, failed
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->json('payload')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('deadlines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20); // hu, uvv, service, tyres, leasing_end, insurance
            $table->date('due_on');
            $table->string('status', 10)->default('open'); // open, done
            $table->timestamp('done_at')->nullable();
            $table->foreignId('done_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note')->nullable();
            $table->timestamp('reminded_at')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status', 'due_on']);
            $table->index(['vehicle_id', 'type', 'status']);
        });

        Schema::create('reminders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->morphs('remindable');
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 20); // reminder, escalation
            $table->timestamp('sent_at');
        });

        Schema::create('inspection_templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('vehicle_type', 20)->nullable();
            $table->timestamps();
        });

        Schema::create('inspection_template_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('inspection_template_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('position');
            $table->string('category', 40);
            $table->string('label');
        });

        Schema::create('inspections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('inspection_template_id')->constrained()->restrictOnDelete();
            $table->foreignId('inspector_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('scheduled_on');
            $table->timestamp('performed_at')->nullable();
            $table->string('status', 24)->default('scheduled'); // scheduled, passed, passed_with_defects, failed
            $table->unsignedInteger('odometer_km')->nullable();
            $table->text('notes')->nullable();
            $table->date('next_due_on')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('inspection_findings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('inspection_id')->constrained()->cascadeOnDelete();
            $table->foreignId('inspection_template_item_id')->nullable()->constrained()->nullOnDelete();
            $table->string('label');
            $table->string('result', 10); // ok, defect, severe
            $table->string('note')->nullable();
        });

        Schema::create('instructions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('body');
            $table->unsignedSmallInteger('year');
            $table->date('due_on');
            $table->timestamp('published_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('instruction_confirmations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('instruction_id')->constrained()->cascadeOnDelete();
            $table->foreignId('driver_id')->constrained()->cascadeOnDelete();
            $table->timestamp('confirmed_at');
            $table->unique(['instruction_id', 'driver_id']);
        });

        Schema::create('pool_bookings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('driver_id')->constrained()->cascadeOnDelete();
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            $table->string('purpose');
            $table->string('destination')->nullable();
            $table->string('status', 20); // requested, confirmed, picked_up, returned, cancelled, rejected
            $table->unsignedInteger('start_km')->nullable();
            $table->unsignedInteger('end_km')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['vehicle_id', 'starts_at', 'ends_at']);
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('booking_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('pool_booking_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->json('payload')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('handover_protocols', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('pool_booking_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_assignment_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('type', 10); // pickup, return
            $table->unsignedInteger('km');
            $table->unsignedTinyInteger('fuel_level'); // eighths, 0..8
            $table->boolean('clean')->default(true);
            $table->boolean('damage_noted')->default(false);
            $table->string('notes')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('recorded_at');
        });

        Schema::create('damages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('driver_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('reported_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('occurred_at');
            $table->string('location_text')->nullable();
            $table->text('description');
            $table->string('severity', 20); // minor, medium, not_roadworthy
            $table->string('status', 20)->default('reported'); // reported, assessment, workshop, repaired, closed
            $table->boolean('third_party')->default(false);
            $table->string('insurance_ref', 40)->nullable();
            $table->unsignedInteger('cost_cents')->nullable();
            $table->timestamps();
            $table->index(['tenant_id', 'status']);
            $table->index(['vehicle_id', 'status']);
        });

        Schema::create('damage_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('damage_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('mime', 100);
            $table->unsignedInteger('size');
            $table->timestamps();
        });

        Schema::create('damage_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('damage_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20)->nullable();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('repair_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('damage_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->string('workshop_name');
            $table->text('description');
            $table->string('status', 20)->default('open'); // open, in_progress, done
            $table->unsignedInteger('estimated_cost_cents')->nullable();
            $table->unsignedInteger('final_cost_cents')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('fuel_imports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('filename');
            $table->unsignedInteger('rows_total')->default(0);
            $table->unsignedInteger('rows_imported')->default(0);
            $table->unsignedInteger('rows_failed')->default(0);
            $table->json('errors')->nullable();
            $table->foreignId('imported_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('fuel_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('fuel_import_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('driver_id')->nullable()->constrained()->nullOnDelete();
            $table->dateTime('refuelled_at');
            $table->decimal('litres', 7, 2);
            $table->unsignedInteger('amount_cents');
            $table->unsignedInteger('km')->nullable();
            $table->string('station')->nullable();
            $table->timestamps();
            $table->index(['vehicle_id', 'refuelled_at']);
        });

        Schema::create('cost_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->string('category', 20); // fuel, repair, leasing, insurance, tax, tyres, maintenance, other
            $table->integer('amount_cents');
            $table->date('booked_on');
            $table->string('description');
            $table->nullableMorphs('source');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['tenant_id', 'booked_on']);
            $table->index(['vehicle_id', 'booked_on']);
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 60);
            $table->string('subject_type', 60)->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('changes')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['tenant_id', 'created_at']);
        });

        Schema::create('mail_outbox', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('to_email');
            $table->string('subject');
            $table->text('body');
            $table->timestamp('created_at')->useCurrent();
            $table->index(['tenant_id', 'created_at']);
        });
    }

    public function down(): void
    {
        foreach (['mail_outbox', 'audit_logs', 'cost_entries', 'fuel_transactions', 'fuel_imports', 'repair_orders',
            'damage_events', 'damage_photos', 'damages', 'handover_protocols', 'booking_events', 'pool_bookings',
            'instruction_confirmations', 'instructions', 'inspection_findings', 'inspections',
            'inspection_template_items', 'inspection_templates', 'reminders', 'deadlines', 'licence_check_events',
            'licence_checks'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
