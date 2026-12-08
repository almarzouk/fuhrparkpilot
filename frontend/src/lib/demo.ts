/** Public demo credentials. Shown on the site on purpose: demo accounts are read-only in the API. */
export const DEMO_PASSWORD = 'FuhrparkPilot-Demo-2026';

export const DEMO_ACCOUNTS = [
  { email: 'demo.admin@nordlicht.example', role: 'admin', company: 'Nordlicht Technik Service' },
  { email: 'demo.disponent@nordlicht.example', role: 'disponent', company: 'Nordlicht Technik Service' },
  { email: 'demo.fahrer@nordlicht.example', role: 'fahrer', company: 'Nordlicht Technik Service' },
  { email: 'demo.pruefer@nordlicht.example', role: 'pruefer', company: 'Nordlicht Technik Service' },
  { email: 'demo.controlling@nordlicht.example', role: 'controlling', company: 'Nordlicht Technik Service' },
  { email: 'demo.admin@bauer-haustechnik.example', role: 'admin', company: 'Bauer Haustechnik' },
] as const;
