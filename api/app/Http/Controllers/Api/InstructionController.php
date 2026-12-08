<?php

namespace App\Http\Controllers\Api;

use App\Domain\Audit;
use App\Domain\DomainException;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\Driver;
use App\Models\Instruction;
use App\Models\InstructionConfirmation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Annual driver instruction (§ 12 ArbSchG, DGUV Vorschrift 1): publish, confirm, report who is missing. */
class InstructionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $active = Driver::where('status', 'active')->count();
        $q = Instruction::withCount('confirmations')->orderByDesc('year')->orderByDesc('id');
        if ($user->hasRole(Role::Fahrer)) {
            $q->whereNotNull('published_at');
        }
        $driverId = $user->driver?->id;

        return response()->json(['data' => $q->get()->map(fn (Instruction $i) => [
            'id' => $i->id, 'title' => $i->title, 'year' => $i->year, 'due_on' => $i->due_on->toDateString(),
            'published_at' => $i->published_at?->toIso8601String(),
            'confirmations' => $i->confirmations_count, 'drivers' => $active,
            'confirmed_by_me' => $driverId ? $i->confirmations()->where('driver_id', $driverId)->exists() : null,
        ])]);
    }

    public function show(Request $request, Instruction $instruction): JsonResponse
    {
        $user = $request->user();
        abort_if($user->hasRole(Role::Fahrer) && ! $instruction->published_at, 404);
        $data = $instruction->only(['id', 'title', 'body', 'year']) + [
            'due_on' => $instruction->due_on->toDateString(),
            'published_at' => $instruction->published_at?->toIso8601String(),
        ];
        if ($user->driver) {
            $c = $instruction->confirmations()->where('driver_id', $user->driver->id)->first();
            $data['confirmed_at'] = $c?->confirmed_at?->toIso8601String();
        }
        if ($user->hasRole(Role::Admin, Role::Disponent, Role::Controlling)) {
            $confirmed = $instruction->confirmations()->pluck('confirmed_at', 'driver_id');
            $data['missing'] = Driver::where('status', 'active')->orderBy('last_name')->get()
                ->reject(fn ($d) => $confirmed->has($d->id))
                ->map(fn ($d) => ['id' => $d->id, 'name' => $d->full_name, 'personnel_no' => $d->personnel_no])->values();
            $data['confirmed_count'] = $confirmed->count();
        }

        return response()->json(['data' => $data]);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->isStaff(), 403);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'body' => ['required', 'string', 'max:20000'],
            'year' => ['required', 'integer', 'between:2020,2100'],
            'due_on' => ['required', 'date'],
            'publish' => ['sometimes', 'boolean'],
        ]);
        $i = Instruction::create([
            ...collect($data)->except('publish')->all(),
            'published_at' => ($data['publish'] ?? false) ? now() : null,
            'created_by' => $request->user()->id,
        ]);
        Audit::log('instruction.created', $i);

        return response()->json(['data' => ['id' => $i->id]], 201);
    }

    public function publish(Request $request, Instruction $instruction): JsonResponse
    {
        abort_unless($request->user()->isStaff(), 403);
        abort_if($instruction->published_at !== null, 409, 'Bereits veröffentlicht.');
        $instruction->update(['published_at' => now()]);
        Audit::log('instruction.published', $instruction);

        return response()->json(['data' => ['published_at' => $instruction->published_at->toIso8601String()]]);
    }

    public function confirm(Request $request, Instruction $instruction): JsonResponse
    {
        $driver = $request->user()->driver;
        if (! $driver || ! $instruction->published_at) {
            throw new DomainException('not_a_driver', 'Nur Fahrer bestätigen veröffentlichte Unterweisungen.', status: 403);
        }
        $c = InstructionConfirmation::firstOrCreate(
            ['instruction_id' => $instruction->id, 'driver_id' => $driver->id],
            ['tenant_id' => $instruction->tenant_id, 'confirmed_at' => now()]
        );

        return response()->json(['data' => ['confirmed_at' => $c->confirmed_at->toIso8601String()]], $c->wasRecentlyCreated ? 201 : 200);
    }
}
