@extends('pdf.layout')
@section('title', 'Übergabeprotokoll')
@section('content')
<h1>Übergabeprotokoll Poolfahrzeug</h1>
<div class="muted">{{ $b->tenant->name }} · Buchung Nr. {{ $b->id }}</div>
<table>
  <tr><th>Fahrzeug</th><td>{{ $b->vehicle->plate }} · {{ $b->vehicle->make }} {{ $b->vehicle->model }}</td></tr>
  <tr><th>Fahrer/in</th><td>{{ $b->driver->full_name }} ({{ $b->driver->personnel_no }})</td></tr>
  <tr><th>Zeitraum</th><td>{{ $b->starts_at->format('d.m.Y H:i') }} – {{ $b->ends_at->format('d.m.Y H:i') }} Uhr</td></tr>
  <tr><th>Zweck</th><td>{{ $b->purpose }}{{ $b->destination ? ' · ' . $b->destination : '' }}</td></tr>
</table>
<table>
  <thead><tr><th>Vorgang</th><th>Zeitpunkt</th><th>km-Stand</th><th>Tank</th><th>Sauber</th><th>Schaden</th><th>Bemerkung</th></tr></thead>
  <tbody>
  @foreach ($b->protocols as $p)
    <tr>
      <td>{{ $p->type === 'pickup' ? 'Abholung' : 'Rückgabe' }}</td>
      <td>{{ $p->recorded_at->format('d.m.Y H:i') }}</td>
      <td>{{ number_format($p->km, 0, ',', '.') }}</td>
      <td>{{ $p->fuel_level }}/8</td>
      <td>{{ $p->clean ? 'ja' : 'nein' }}</td>
      <td>{{ $p->damage_noted ? 'gemeldet' : 'keiner' }}</td>
      <td>{{ $p->notes }}</td>
    </tr>
  @endforeach
  </tbody>
</table>
@if ($b->end_km && $b->start_km)<div class="box">Gefahrene Strecke: <strong>{{ number_format($b->end_km - $b->start_km, 0, ',', '.') }} km</strong></div>@endif
<div class="sign">Unterschrift Fahrer/in</div>
@endsection
