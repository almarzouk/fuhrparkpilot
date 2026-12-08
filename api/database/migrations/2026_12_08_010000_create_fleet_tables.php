<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Core fleet tables: company structure, vehicles and their records, drivers and licences.
 * Every table carries tenant_id; the TenantScope adds it to every query.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenant_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('licence_check_interval_months')->default(6);
            $table->unsignedSmallInteger('licence_reminder_days')->default(14);
            $table->unsignedSmallInteger('licence_escalation_days')->default(7);
            $table->unsignedSmallInteger('deadline_reminder_days')->default(30);
            $table->boolean('booking_requires_approval')->default(false);
            $table->unsignedTinyInteger('check_retention_years')->default(5);
            $table->unsignedSmallInteger('driver_retention_months')->default(36);
            $table->timestamps();
        });

        Schema::create('locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('street')->nullable();
            $table->string('zip', 10)->nullable();
            $table->string('city')->nullable();
            $table->timestamps();
        });

        Schema::create('cost_centers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('code', 20);
            $table->string('name');
            $table->timestamps();
            $table->unique(['tenant_id', 'code']);
        });

        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('location_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('cost_center_id')->nullable()->constrained()->nullOnDelete();
            $table->string('plate', 15);
            $table->string('make', 40);
            $table->string('model', 60);
            $table->string('vin', 17)->nullable();
            $table->string('vehicle_type', 20); // pkw, transporter, lkw
            $table->string('usage_type', 20); // assigned, pool
            $table->string('required_licence_class', 4)->default('B');
            $table->string('fuel_type', 20);
            $table->date('first_registration')->nullable();
            $table->unsignedInteger('odometer_km')->default(0);
            $table->string('status', 20)->default('active'); // active, workshop, decommissioned
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unique(['tenant_id', 'plate']);
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('vehicle_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->string('title');
            $table->string('path')->nullable();
            $table->string('mime', 100)->nullable();
            $table->unsignedInteger('size')->default(0);
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('odometer_readings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('km');
            $table->timestamp('read_at');
            $table->string('source', 20); // manual, pickup, return, fuel, inspection, correction
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note')->nullable();
            $table->timestamps();
            $table->index(['vehicle_id', 'read_at']);
        });

        Schema::create('tyre_sets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->string('season', 12);
            $table->string('size', 30);
            $table->string('dot', 8)->nullable();
            $table->decimal('tread_mm', 3, 1)->nullable();
            $table->boolean('mounted')->default(false);
            $table->string('storage_location')->nullable();
            $table->timestamps();
        });

        Schema::create('leasing_contracts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('lessor');
            $table->string('contract_no', 40);
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedInteger('start_km')->default(0);
            $table->unsignedInteger('included_km');
            $table->unsignedInteger('monthly_rate_cents');
            $table->unsignedInteger('extra_km_cents')->default(0);
            $table->timestamps();
        });

        Schema::create('insurance_policies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->string('insurer');
            $table->string('policy_no', 40);
            $table->string('coverage', 20); // haftpflicht, teilkasko, vollkasko
            $table->unsignedInteger('annual_premium_cents');
            $table->date('valid_until');
            $table->timestamps();
        });

        Schema::create('drivers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->foreignId('location_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('cost_center_id')->nullable()->constrained()->nullOnDelete();
            $table->string('personnel_no', 20);
            $table->string('first_name', 60);
            $table->string('last_name', 60);
            $table->string('email')->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('status', 20)->default('active'); // active, left, anonymized
            $table->date('left_on')->nullable();
            $table->timestamp('anonymized_at')->nullable();
            $table->timestamps();
            $table->unique(['tenant_id', 'personnel_no']);
            $table->index(['tenant_id', 'status']);
        });

        Schema::create('driver_licences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('driver_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('document_type', 10)->default('card'); // card, paper
            $table->date('issued_on');
            $table->date('expires_on')->nullable(); // card validity (15 years since 2013)
            $table->string('issuing_country', 2)->default('DE');
            $table->string('restrictions', 60)->nullable(); // e.g. "01.06" (Brille)
            $table->timestamps();
        });

        Schema::create('driver_licence_classes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driver_licence_id')->constrained()->cascadeOnDelete();
            $table->string('class', 4);
            $table->date('valid_until')->nullable(); // C/CE classes are valid for 5 years (§ 23 FeV)
            $table->unique(['driver_licence_id', 'class']);
        });

        Schema::create('vehicle_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('driver_id')->constrained()->cascadeOnDelete();
            $table->date('starts_on');
            $table->date('ends_on')->nullable();
            $table->string('status', 20); // pending_check, active, ended
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['vehicle_id', 'status']);
            $table->index(['driver_id', 'status']);
        });
    }

    public function down(): void
    {
        foreach (['vehicle_assignments', 'driver_licence_classes', 'driver_licences', 'drivers', 'insurance_policies',
            'leasing_contracts', 'tyre_sets', 'odometer_readings', 'vehicle_documents', 'vehicles', 'cost_centers',
            'locations', 'tenant_settings'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
