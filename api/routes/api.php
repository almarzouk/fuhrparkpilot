<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CostController;
use App\Http\Controllers\Api\DamageController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DeadlineController;
use App\Http\Controllers\Api\DriverController;
use App\Http\Controllers\Api\InspectionController;
use App\Http\Controllers\Api\InstructionController;
use App\Http\Controllers\Api\LicenceCheckController;
use App\Http\Controllers\Api\MeController;
use App\Http\Controllers\Api\OrganisationController;
use App\Http\Controllers\Api\PoolController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\VehicleController;
use Illuminate\Support\Facades\Route;

/*
| All routes live under /api/v1. Authentication is a Sanctum SPA session (httpOnly cookie).
| Roles are checked per route group, record ownership in policies, demo accounts are blocked
| from writing by the BlockDemoWrites middleware.
*/

Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:20,1')->name('auth.login');

Route::middleware(['auth:sanctum', 'throttle:240,1'])->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
    Route::get('me', [AuthController::class, 'me']);
    Route::put('me/password', [AuthController::class, 'updatePassword']);
    Route::put('me/locale', [AuthController::class, 'updateLocale']);
    Route::get('me/overview', [MeController::class, 'overview']);

    Route::get('dashboard', DashboardController::class)->middleware('role:admin,disponent,controlling');
    Route::get('dashboard/series', [DashboardController::class, 'series'])->middleware('role:admin,disponent,controlling');

    // Signed, short-lived file URLs (private storage)
    Route::get('files/damage-photos/{photo}', [DamageController::class, 'photo'])->middleware('signed:relative')->name('files.damage-photo');
    Route::get('files/vehicle-documents/{document}', [VehicleController::class, 'downloadDocument'])->middleware('signed:relative')->name('files.vehicle-document');

    // Company
    Route::get('locations', [OrganisationController::class, 'locations']);
    Route::get('cost-centers', [OrganisationController::class, 'costCenters']);
    Route::middleware('role:admin')->group(function () {
        Route::post('locations', [OrganisationController::class, 'storeLocation']);
        Route::put('locations/{location}', [OrganisationController::class, 'updateLocation']);
        Route::delete('locations/{location}', [OrganisationController::class, 'destroyLocation']);
        Route::post('cost-centers', [OrganisationController::class, 'storeCostCenter']);
        Route::get('users', [OrganisationController::class, 'users']);
        Route::post('users', [OrganisationController::class, 'storeUser']);
        Route::patch('users/{user}', [OrganisationController::class, 'updateUser']);
        Route::get('settings', [OrganisationController::class, 'settings']);
        Route::put('settings', [OrganisationController::class, 'updateSettings']);
        Route::get('audit-logs', [OrganisationController::class, 'auditLog']);
    });
    Route::get('outbox', [OrganisationController::class, 'outbox'])->middleware('role:admin,disponent');

    // Vehicles
    Route::get('vehicles', [VehicleController::class, 'index']);
    Route::post('vehicles', [VehicleController::class, 'store']);
    Route::get('vehicles/{vehicle}', [VehicleController::class, 'show']);
    Route::put('vehicles/{vehicle}', [VehicleController::class, 'update']);
    Route::delete('vehicles/{vehicle}', [VehicleController::class, 'destroy']);
    Route::get('vehicles/{vehicle}/odometer', [VehicleController::class, 'odometer']);
    Route::post('vehicles/{vehicle}/odometer', [VehicleController::class, 'storeOdometer']);
    Route::get('vehicles/{vehicle}/assignments', [VehicleController::class, 'assignments']);
    Route::post('vehicles/{vehicle}/assignments', [VehicleController::class, 'assign']);
    Route::post('assignments/{assignment}/end', [VehicleController::class, 'endAssignment']);
    Route::get('vehicles/{vehicle}/costs', [VehicleController::class, 'costs']);
    Route::get('vehicles/{vehicle}/tyres', [VehicleController::class, 'tyres']);
    Route::post('vehicles/{vehicle}/tyres', [VehicleController::class, 'storeTyres']);
    Route::get('vehicles/{vehicle}/insurance', [VehicleController::class, 'insurance']);
    Route::get('vehicles/{vehicle}/deadlines', [VehicleController::class, 'deadlines']);
    Route::post('vehicles/{vehicle}/deadlines', [VehicleController::class, 'storeDeadline']);
    Route::get('vehicles/{vehicle}/documents', [VehicleController::class, 'documents']);
    Route::post('vehicles/{vehicle}/documents', [VehicleController::class, 'storeDocument']);

    // Drivers
    Route::get('drivers', [DriverController::class, 'index']);
    Route::post('drivers', [DriverController::class, 'store']);
    Route::get('drivers/{driver}', [DriverController::class, 'show']);
    Route::put('drivers/{driver}', [DriverController::class, 'update']);
    Route::post('drivers/{driver}/offboard', [DriverController::class, 'offboard']);
    Route::get('drivers/{driver}/data-export', [DriverController::class, 'export']);
    Route::post('drivers/{driver}/anonymize', [DriverController::class, 'anonymize']);

    // Licence checks (personal data: fleet staff only)
    Route::middleware('role:admin,disponent')->group(function () {
        Route::get('licence-checks', [LicenceCheckController::class, 'index']);
        Route::post('licence-checks', [LicenceCheckController::class, 'store']);
        Route::get('licence-checks/{licenceCheck}', [LicenceCheckController::class, 'show']);
        Route::post('licence-checks/{licenceCheck}/complete', [LicenceCheckController::class, 'complete']);
        Route::get('reports/licence-compliance', [ReportController::class, 'licenceCompliance']);
    });

    // Deadlines
    Route::get('deadlines', [DeadlineController::class, 'index']);
    Route::get('deadlines.ics', [DeadlineController::class, 'ics']);
    Route::put('deadlines/{deadline}', [DeadlineController::class, 'update']);
    Route::post('deadlines/{deadline}/complete', [DeadlineController::class, 'complete']);

    // UVV inspections
    Route::get('inspection-templates', [InspectionController::class, 'templates'])->middleware('role:admin,disponent,pruefer');
    Route::get('inspectors', [InspectionController::class, 'inspectors'])->middleware('role:admin,disponent');
    Route::get('inspections', [InspectionController::class, 'index']);
    Route::post('inspections', [InspectionController::class, 'store']);
    Route::get('inspections/{inspection}', [InspectionController::class, 'show']);
    Route::post('inspections/{inspection}/complete', [InspectionController::class, 'complete']);
    Route::get('inspections/{inspection}/report.pdf', [InspectionController::class, 'pdf']);

    // Driver instructions
    Route::get('instructions', [InstructionController::class, 'index'])->middleware('role:admin,disponent,controlling,fahrer');
    Route::post('instructions', [InstructionController::class, 'store']);
    Route::get('instructions/{instruction}', [InstructionController::class, 'show'])->middleware('role:admin,disponent,controlling,fahrer');
    Route::post('instructions/{instruction}/publish', [InstructionController::class, 'publish']);
    Route::post('instructions/{instruction}/confirm', [InstructionController::class, 'confirm']);

    // Pool bookings
    Route::get('pool/availability', [PoolController::class, 'availability'])->middleware('role:admin,disponent,controlling,fahrer');
    Route::get('pool/bookings', [PoolController::class, 'index']);
    Route::post('pool/bookings', [PoolController::class, 'store']);
    Route::get('pool/bookings/{booking}', [PoolController::class, 'show']);
    Route::post('pool/bookings/{booking}/approve', [PoolController::class, 'approve']);
    Route::post('pool/bookings/{booking}/cancel', [PoolController::class, 'cancel']);
    Route::post('pool/bookings/{booking}/pickup', [PoolController::class, 'pickup']);
    Route::post('pool/bookings/{booking}/return', [PoolController::class, 'return']);
    Route::get('pool/bookings/{booking}/protocol.pdf', [PoolController::class, 'protocolPdf']);

    // Damages and repair orders
    Route::get('damages', [DamageController::class, 'index']);
    Route::post('damages', [DamageController::class, 'store']);
    Route::get('damages/{damage}', [DamageController::class, 'show']);
    Route::patch('damages/{damage}', [DamageController::class, 'update']);
    Route::post('damages/{damage}/transition', [DamageController::class, 'transition']);
    Route::post('damages/{damage}/repair-orders', [DamageController::class, 'storeRepairOrder']);
    Route::get('repair-orders', [DamageController::class, 'repairOrders']);
    Route::patch('repair-orders/{repairOrder}', [DamageController::class, 'updateRepairOrder']);
    Route::post('repair-orders/{repairOrder}/complete', [DamageController::class, 'completeRepairOrder']);

    // Costs and fuel import
    Route::get('costs', [CostController::class, 'index']);
    Route::post('costs', [CostController::class, 'store']);
    Route::delete('costs/{cost}', [CostController::class, 'destroy']);
    Route::get('fuel-imports', [CostController::class, 'imports']);
    Route::post('fuel-imports', [CostController::class, 'import']);

    // Reports (JSON or ?format=csv)
    Route::get('reports/tco', [ReportController::class, 'tco']);
    Route::get('reports/leasing', [ReportController::class, 'leasing']);
    Route::get('reports/damages', [ReportController::class, 'damages']);
    Route::get('reports/instructions', [ReportController::class, 'instructions']);
});
