<?php

namespace App\Http\Controllers\Api;

use App\Actions\Settings;
use App\Domain\Audit;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CostCenter;
use App\Models\Location;
use App\Models\MailOutbox;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Company master data: locations, cost centres, users, settings, audit log and the demo mailbox. */
class OrganisationController extends Controller
{
    public function locations(): JsonResponse
    {
        return response()->json(['data' => Location::withCount('vehicles')->orderBy('name')->get()]);
    }

    public function storeLocation(Request $request): JsonResponse
    {
        $loc = Location::create($request->validate($this->locationRules()));
        Audit::log('location.created', $loc);

        return response()->json(['data' => $loc], 201);
    }

    public function updateLocation(Request $request, Location $location): JsonResponse
    {
        $location->update($request->validate($this->locationRules()));

        return response()->json(['data' => $location]);
    }

    public function destroyLocation(Location $location): JsonResponse
    {
        abort_if($location->vehicles()->exists(), 409, 'Dem Standort sind noch Fahrzeuge zugeordnet.');
        $location->delete();

        return response()->json(null, 204);
    }

    public function costCenters(): JsonResponse
    {
        return response()->json(['data' => CostCenter::orderBy('code')->get()]);
    }

    public function storeCostCenter(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:20', Rule::unique('cost_centers')->where('tenant_id', $request->user()->tenant_id)],
            'name' => ['required', 'string', 'max:120'],
        ]);

        return response()->json(['data' => CostCenter::create($data)], 201);
    }

    public function users(Request $request): JsonResponse
    {
        $q = User::query()->when($request->query('role'), fn ($q, $r) => $q->where('role', $r));
        $this->search($q, $request->query('q'), ['name', 'email']);

        return response()->json(['data' => $q->orderBy('name')->limit(500)->get()->map(fn (User $u) => [
            'id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'role' => $u->role->value,
            'is_active' => $u->is_active, 'is_demo' => $u->is_demo, 'last_login_at' => $u->last_login_at?->toIso8601String(),
        ])]);
    }

    public function storeUser(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email:rfc', 'max:120', 'unique:users,email'],
            'role' => ['required', Rule::enum(Role::class)],
        ]);
        // A one-time password is shown once to the admin; it is never stored in clear text.
        $password = Str::password(16, symbols: false);
        $user = User::create([...$data, 'password' => Hash::make($password), 'tenant_id' => $request->user()->tenant_id]);
        Audit::log('user.created', $user, ['role' => $data['role']]);

        return response()->json(['data' => ['id' => $user->id, 'one_time_password' => $password]], 201);
    }

    public function updateUser(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'role' => ['sometimes', Rule::enum(Role::class)],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        abort_if($user->id === $request->user()->id, 409, 'Das eigene Konto kann hier nicht geändert werden.');
        abort_if($user->is_demo, 409, 'Demo-Konten werden nicht verändert.');
        $user->update($data);
        Audit::log('user.updated', $user, $data);

        return response()->json(['data' => ['id' => $user->id]]);
    }

    public function settings(Request $request): JsonResponse
    {
        return response()->json(['data' => Settings::for($request->user()->tenant_id)]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'licence_check_interval_months' => ['required', 'integer', 'between:1,24'],
            'licence_reminder_days' => ['required', 'integer', 'between:1,90'],
            'licence_escalation_days' => ['required', 'integer', 'between:1,60'],
            'deadline_reminder_days' => ['required', 'integer', 'between:1,180'],
            'booking_requires_approval' => ['required', 'boolean'],
            'check_retention_years' => ['required', 'integer', 'between:1,10'],
            'driver_retention_months' => ['required', 'integer', 'between:6,120'],
        ]);
        $settings = Settings::for($request->user()->tenant_id);
        $settings->update($data);
        Audit::log('settings.updated', $settings, $data);

        return response()->json(['data' => $settings]);
    }

    public function auditLog(Request $request): JsonResponse
    {
        $q = AuditLog::with('user:id,name')->when($request->query('action'), fn ($q, $a) => $q->where('action', 'like', $a.'%'))
            ->orderByDesc('id');
        $page = $q->paginate(min(100, (int) $request->query('per_page', 50)));

        return response()->json([
            'data' => collect($page->items())->map(fn ($l) => [
                'id' => $l->id, 'action' => $l->action, 'subject' => $l->subject_type ? $l->subject_type.' #'.$l->subject_id : null,
                'user' => $l->user?->name, 'ip' => $l->ip, 'changes' => $l->changes, 'at' => $l->created_at?->toIso8601String(),
            ]),
            'meta' => ['page' => $page->currentPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'last_page' => $page->lastPage()],
        ]);
    }

    public function outbox(Request $request): JsonResponse
    {
        $page = MailOutbox::orderByDesc('id')->paginate(min(100, (int) $request->query('per_page', 25)));

        return response()->json([
            'data' => $page->items(),
            'meta' => ['page' => $page->currentPage(), 'per_page' => $page->perPage(), 'total' => $page->total(), 'last_page' => $page->lastPage()],
        ]);
    }

    private function locationRules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'street' => ['nullable', 'string', 'max:120'],
            'zip' => ['nullable', 'regex:/^\d{5}$/'],
            'city' => ['nullable', 'string', 'max:80'],
        ];
    }
}
