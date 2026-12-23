import { z } from 'zod';

export const API = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5003').replace(/\/+$/, '');

const ErrorBodySchema = z.object({ error: z.string() });

// Error with the HTTP status, so screens can react to 401/403/404 instead of a generic message.
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// Checks res.ok BEFORE trusting the body, then validates the body with the expected schema.
// Nothing from the network reaches React state without passing a Zod schema.
export async function readJson<T>(res: Response, schema: z.ZodType<T>): Promise<T> {
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ErrorBodySchema.safeParse(body);
    throw new ApiError(res.status, parsed.success ? parsed.data.error : `Request failed (HTTP ${res.status})`);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError(res.status, 'Unexpected response from the server');
  return parsed.data;
}

export async function getJson<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal, token?: string): Promise<T> {
  const init: RequestInit = {};
  if (signal) init.signal = signal;
  if (token) init.headers = { Authorization: `Bearer ${token}` };
  return readJson(await fetch(`${API}${path}`, init), schema);
}

// POST/PATCH/DELETE with a Firebase ID token. The token comes from the caller so this file stays free of auth code.
export async function postJson<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  token: string,
  method: 'POST' | 'PATCH' | 'DELETE' = 'POST',
): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return readJson(res, schema);
}