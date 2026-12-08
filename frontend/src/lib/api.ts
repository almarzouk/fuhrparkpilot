/**
 * Fetch wrapper for the Laravel API. The session lives in an httpOnly cookie (Sanctum SPA mode);
 * mutating requests carry the XSRF token Laravel sets as a readable cookie. Errors are RFC 9457.
 */
export interface Problem {
  status: number;
  code: string;
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
  reasons?: string[];
}

export class ApiError extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.detail ?? problem.title ?? problem.code);
  }
  get status() {
    return this.problem.status;
  }
  get code() {
    return this.problem.code;
  }
}

function xsrf(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : undefined;
}

export async function ensureCsrf() {
  await fetch('/api/sanctum/csrf-cookie', { credentials: 'include' });
}

type Query = Record<string, string | number | boolean | undefined | null>;

export function qs(query?: Query) {
  if (!query) return '';
  const p = new URLSearchParams(
    Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  );
  return p.size ? `?${p}` : '';
}

async function toError(res: Response): Promise<ApiError> {
  let problem: Problem = { status: res.status, code: 'error' };
  try {
    problem = await res.json();
  } catch {
    /* not JSON */
  }
  if (!problem.code) problem.code = `http_${res.status}`;
  return new ApiError({ ...problem, status: res.status });
}

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; query?: Query } = {}, retried = false): Promise<T> {
  const method = init.method ?? 'GET';
  if (method !== 'GET' && !xsrf()) await ensureCsrf();
  const res = await fetch(`/api/v1${path}${qs(init.query)}`, {
    method,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(method !== 'GET' ? { 'X-XSRF-TOKEN': xsrf() ?? '' } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  // 419 = CSRF token expired: fetch a fresh one once and retry.
  if (res.status === 419 && !retried) {
    await ensureCsrf();
    return api<T>(path, init, true);
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('content-type') ?? '';
  return (type.includes('json') ? res.json() : res.text()) as Promise<T>;
}

/** Multipart upload (photos, documents, CSV). The browser sets the boundary itself. */
export async function upload<T = unknown>(path: string, form: FormData): Promise<T> {
  if (!xsrf()) await ensureCsrf();
  const res = await fetch(`/api/v1${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json', 'X-XSRF-TOKEN': xsrf() ?? '' },
    body: form,
  });
  if (!res.ok) throw await toError(res);
  return res.json() as Promise<T>;
}

/** Same-origin URL of an API resource, e.g. for CSV/PDF/iCal download links. */
export const apiUrl = (path: string, query?: Query) => `/api/v1${path}${qs(query)}`;
