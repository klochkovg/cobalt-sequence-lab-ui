/** Helpers shared by the command forms (see api_description.md). */

/** How a value is shown in a result table. */
export type Kind = 'text' | 'int' | 'percent' | 'decimal';

/** Shown for null and empty values. */
export const EMPTY = '—';

export function formatValue(value: string | number | null, kind: Kind): string {
  if (value === null || value === '') return EMPTY;
  if (typeof value === 'string') return value;
  switch (kind) {
    case 'percent':
      return `${(value * 100).toFixed(1)}%`;
    case 'decimal':
      return value.toFixed(1);
    default:
      return String(value);
  }
}

type ValidationIssue = { loc: (string | number)[]; msg: string };

/** Turn an API error response into a message: `detail` is a string or a list of validation issues. */
export async function errorMessage(response: Response): Promise<string> {
  const fallback = `${response.status} ${response.statusText}`;
  try {
    const body = (await response.json()) as { detail?: string | ValidationIssue[] };
    if (typeof body.detail === 'string') return body.detail;
    if (Array.isArray(body.detail)) {
      return body.detail.map((e) => `${e.loc.slice(1).join('.')}: ${e.msg}`).join('; ');
    }
  } catch {
    // Not JSON (e.g. a plain-text 500): keep the status line.
  }
  return fallback;
}

/**
 * POST multipart form data to an API endpoint (e.g. `/stats`).
 * Throws an Error with a user-facing message when the response is not OK.
 */
async function post(path: string, form: FormData): Promise<Response> {
  // Don't set Content-Type: the browser adds the multipart boundary.
  const response = await fetch(`/api${path}`, { method: 'POST', body: form });
  if (!response.ok) {
    throw new Error(await errorMessage(response));
  }
  return response;
}

/** POST form data and return the JSON body (see `post` for errors). */
export async function postForm<T>(path: string, form: FormData): Promise<T> {
  return (await (await post(path, form)).json()) as T;
}

/** POST form data and return the plain-text body, e.g. `/normalize` (see `post` for errors). */
export async function postFormText(path: string, form: FormData): Promise<string> {
  return (await post(path, form)).text();
}

/** GET an API endpoint (e.g. `/runs`) and return the JSON body (errors as in `post`). */
export async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`/api${path}`);
  if (!response.ok) {
    throw new Error(await errorMessage(response));
  }
  return (await response.json()) as T;
}

/** POST a JSON body (e.g. `/pipelines`) and return the JSON response (errors as in `post`). */
export async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(await errorMessage(response));
  }
  return (await response.json()) as T;
}

/** Show an ISO 8601 UTC time as `YYYY-MM-DD HH:MM:SS`; null becomes EMPTY. */
export function formatTime(iso: string | null): string {
  if (iso === null || iso === '') return EMPTY;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/.exec(iso);
  return match ? `${match[1]} ${match[2]}` : iso;
}

/** One of the predefined roles (fixed ids: 1 admin, 2 user, 3 guest). */
export type RoleName = 'admin' | 'user' | 'guest';
export type Role = { id: number; name: RoleName };

/** The current user, from `GET /api/me`: the user record joined with its role. */
export type Me = {
  id: number;
  name: string;
  email: string;
  description: string;
  role_id: number;
  role: Role;
};
