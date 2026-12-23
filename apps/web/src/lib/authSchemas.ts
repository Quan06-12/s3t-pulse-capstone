import { z } from 'zod';

// Sign-in payload: validated with Zod before it reaches Firebase.
export const SignInSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(6, 'Password needs at least 6 characters'),
});

export type SignInInput = z.infer<typeof SignInSchema>;

// Registration adds a public username (stored as the Firebase displayName).
export const SignUpSchema = SignInSchema.extend({
  username: z
    .string()
    .trim()
    .min(3, 'Username needs at least 3 characters')
    .max(30, 'Max 30 characters')
    .regex(/^[a-zA-Z0-9_.]+$/, 'Letters, numbers, _ and . only'),
});

export type SignUpInput = z.infer<typeof SignUpSchema>;

// Turns a failed safeParse into { field: firstMessage } for inline form errors.
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}