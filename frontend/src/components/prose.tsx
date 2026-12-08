import type { ReactNode } from 'react';

export function Prose({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="prose-fp mx-auto max-w-3xl px-4 py-12 text-[15px]">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {children}
    </article>
  );
}

export function FictionNote({ de }: { de: boolean }) {
  return (
    <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      {de
        ? 'Dies ist ein Demonstrations- und Portfolio-Projekt. Die Unternehmen, Personen, Fahrzeuge und Kennzeichen sind frei erfunden. Bitte geben Sie hier keine echten Daten ein.'
        : 'This is a demonstration and portfolio project. All companies, people, vehicles and plates are fictitious. Please do not enter real data.'}
    </p>
  );
}
