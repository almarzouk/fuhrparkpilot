@extends('pdf.layout')
@section('title', 'UVV-Prüfbericht')
@section('content')
<h1>Prüfbericht UVV (DGUV Vorschrift 70)</h1>
<div class="muted">{{ $i->tenant->name }} · Bericht Nr. {{ $i->id }}</div>
<table>
  <tr><th>Fahrzeug</th><td>{{ $i->vehicle->plate }} · {{ $i->vehicle->make }} {{ $i->vehicle->model }}</td><th>Prüfdatum</th><td>{{ $i->performed_at->timezone('Europe/Berlin')->format('d.m.Y') }}</td></tr>
  <tr><th>Prüfer/in</th><td>{{ $i->inspector?->name }}</td><th>km-Stand</th><td>{{ $i->odometer_km !== null ? number_format($i->odometer_km, 0, ',', '.') . ' km' : '–' }}</td></tr>
  <tr><th>Vorlage</th><td>{{ $i->template->name }}</td><th>Ergebnis</th><td>{{ ['passed' => 'Bestanden', 'passed_with_defects' => 'Bestanden mit Mängeln', 'failed' => 'Nicht bestanden'][$i->status] ?? $i->status }}</td></tr>
</table>
<table>
  <thead><tr><th>Prüfpunkt</th><th>Ergebnis</th><th>Bemerkung</th></tr></thead>
  <tbody>
  @foreach ($i->findings as $f)
    <tr><td>{{ $f->label }}</td><td class="{{ $f->result }}">{{ ['ok' => 'in Ordnung', 'defect' => 'Mangel', 'severe' => 'Erheblicher Mangel'][$f->result] }}</td><td>{{ $f->note }}</td></tr>
  @endforeach
  </tbody>
</table>
@if ($i->notes)<div class="box"><strong>Hinweise:</strong> {{ $i->notes }}</div>@endif
<div class="box">Nächste Prüfung fällig: <strong>{{ $i->next_due_on ? $i->next_due_on->format('d.m.Y') : 'nach Behebung der erheblichen Mängel – Fahrzeug gesperrt' }}</strong></div>
<div class="sign">Unterschrift Sachkundige/r</div>
@endsection
