<?php

namespace App\Http\Controllers\Api;

use App\Domain\Audit;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\DeadlineResource;
use App\Models\Deadline;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class DeadlineController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling, Role::Pruefer), 403);
        $q = Deadline::with('vehicle')
            ->when($request->query('type'), fn ($q, $t) => $q->where('type', $t))
            ->when($request->query('status', 'open'), fn ($q, $s) => $s === 'all' ? $q : $q->where('status', $s))
            ->when($request->query('from'), fn ($q, $f) => $q->whereDate('due_on', '>=', $f))
            ->when($request->query('to'), fn ($q, $t) => $q->whereDate('due_on', '<=', $t))
            ->when($request->boolean('overdue'), fn ($q) => $q->where('status', 'open')->whereDate('due_on', '<', today()));

        return $this->paginate($request, $q, DeadlineResource::class, ['due_on', 'type'], 'due_on');
    }

    public function complete(Request $request, Deadline $deadline): JsonResponse
    {
        abort_unless($request->user()->isStaff(), 403);
        $data = $request->validate([
            'note' => ['nullable', 'string', 'max:255'],
            'next_due_on' => ['nullable', 'date', 'after:today'],
        ]);
        abort_if($deadline->status === 'done', 409, 'Die Frist ist bereits erledigt.');
        $deadline->update(['status' => 'done', 'done_at' => now(), 'done_by' => $request->user()->id, 'note' => $data['note'] ?? $deadline->note]);
        if (! empty($data['next_due_on'])) {
            Deadline::create(['vehicle_id' => $deadline->vehicle_id, 'type' => $deadline->type, 'due_on' => $data['next_due_on']]);
        }
        Audit::log('deadline.done', $deadline);

        return response()->json(['data' => new DeadlineResource($deadline->load('vehicle'))]);
    }

    public function update(Request $request, Deadline $deadline): JsonResponse
    {
        abort_unless($request->user()->isStaff(), 403);
        $data = $request->validate(['due_on' => ['required', 'date'], 'note' => ['nullable', 'string', 'max:255'], 'type' => ['sometimes', Rule::in(['hu', 'uvv', 'service', 'tyres', 'leasing_end', 'insurance'])]]);
        $deadline->update($data);
        Audit::log('deadline.updated', $deadline, $data);

        return response()->json(['data' => new DeadlineResource($deadline->load('vehicle'))]);
    }

    /** iCalendar export (RFC 5545) of open deadlines for the next 12 months. */
    public function ics(Request $request): Response
    {
        abort_unless($request->user()->hasRole(Role::Admin, Role::Disponent, Role::Controlling), 403);
        $labels = ['hu' => 'HU', 'uvv' => 'UVV-Prüfung', 'service' => 'Inspektion', 'tyres' => 'Reifenwechsel', 'leasing_end' => 'Leasingende', 'insurance' => 'Versicherung'];
        $lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FuhrparkPilot//Fristen//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:FuhrparkPilot Fristen'];
        $stamp = now()->utc()->format('Ymd\THis\Z');
        Deadline::with('vehicle')->where('status', 'open')->whereDate('due_on', '<=', today()->addYear())->orderBy('due_on')->each(function ($d) use (&$lines, $labels, $stamp) {
            $date = CarbonImmutable::instance($d->due_on);
            $lines[] = 'BEGIN:VEVENT';
            $lines[] = 'UID:deadline-'.$d->id.'@fuhrparkpilot';
            $lines[] = 'DTSTAMP:'.$stamp;
            $lines[] = 'DTSTART;VALUE=DATE:'.$date->format('Ymd');
            $lines[] = 'DTEND;VALUE=DATE:'.$date->addDay()->format('Ymd');
            $lines[] = 'SUMMARY:'.self::escape(($labels[$d->type] ?? $d->type).' '.$d->vehicle->plate);
            $lines[] = 'END:VEVENT';
        });
        $lines[] = 'END:VCALENDAR';

        return response(implode("\r\n", $lines)."\r\n", 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="fuhrparkpilot-fristen.ics"',
        ]);
    }

    private static function escape(string $v): string
    {
        return str_replace([',', ';', "\n"], ['\,', '\;', '\n'], $v);
    }
}
