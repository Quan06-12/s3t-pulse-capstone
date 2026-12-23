import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { SignInSchema, SignUpSchema, fieldErrors, type SignInInput, type SignUpInput } from '../../lib/authSchemas';
import '../../styles/auth.css';

type Mode = 'signin' | 'signup';

interface AuthDialogProps {
  open: boolean;
  onClose: () => void;
  onSignIn: (input: SignInInput) => Promise<void>;
  onSignUp: (input: SignUpInput) => Promise<void>;
}

// Firebase Auth errors carry a string code like "auth/wrong-password". Read it by shape instead of
// `instanceof FirebaseError`, so this dialog does not pull the Firebase SDK into the first bundle (M4).
function authCode(err: unknown): string | null {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code.startsWith('auth/') ? code : null;
}

// Maps common Firebase Auth codes to short, user-facing messages (never the raw SDK error).
function authMessage(err: unknown): string {
  const code = authCode(err);
  if (code) {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Wrong email or password.';
      case 'auth/email-already-in-use':
        return 'This email is already registered.';
      case 'auth/operation-not-allowed':
        return 'Email/Password sign-in is not enabled in Firebase.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Try again in a few minutes.';
      case 'auth/network-request-failed':
        return 'Network error. Check your connection and try again.';
      default:
        return 'Sign-in failed. Please try again.';
    }
  }
  return err instanceof Error ? err.message : 'Something went wrong.';
}

// Native <dialog> (focus trap + Esc built in), labels linked with useId(), Zod-validated FormData.
export function AuthDialog({ open, onClose, onSignIn, onSignUp }: AuthDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>('signin');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const id = useId();
  const titleId = `${id}-title`;
  const usernameId = `${id}-username`;
  const emailId = `${id}-email`;
  const passwordId = `${id}-password`;

  // Sync the `open` prop with the native modal API.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Keep the form element now: React clears event.currentTarget after an await.
    const form = event.currentTarget;
    const raw = Object.fromEntries(new FormData(form));

    let action: () => Promise<void>;
    if (mode === 'signup') {
      const parsed = SignUpSchema.safeParse(raw);
      if (!parsed.success) return setErrors(fieldErrors(parsed.error));
      action = () => onSignUp(parsed.data);
    } else {
      const parsed = SignInSchema.safeParse(raw);
      if (!parsed.success) return setErrors(fieldErrors(parsed.error));
      action = () => onSignIn(parsed.data);
    }

    setErrors({});
    setSubmitting(true);
    try {
      await action();
      form.reset();
      onClose();
    } catch (err) {
      setErrors({ form: authMessage(err) });
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode() {
    setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
    setErrors({});
  }

  // Shared props for an input + its inline error (aria-invalid / aria-describedby).
  function fieldProps(name: string, inputId: string) {
    const hasError = Boolean(errors[name]);
    return {
      id: inputId,
      name,
      'aria-invalid': hasError,
      ...(hasError ? { 'aria-describedby': `${inputId}-error` } : {}),
    };
  }

  function fieldError(name: string, inputId: string) {
    const message = errors[name];
    return message ? (
      <p id={`${inputId}-error`} className="field-error">
        {message}
      </p>
    ) : null;
  }

  return (
    <dialog ref={dialogRef} className="auth-dialog" aria-labelledby={titleId} onClose={onClose}>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <h2 id={titleId}>{mode === 'signin' ? 'Sign in' : 'Create account'}</h2>

        {mode === 'signup' && (
          <div className="field">
            <label htmlFor={usernameId}>Username</label>
            <input {...fieldProps('username', usernameId)} type="text" autoComplete="username" />
            {fieldError('username', usernameId)}
          </div>
        )}

        <div className="field">
          <label htmlFor={emailId}>Email</label>
          <input {...fieldProps('email', emailId)} type="email" autoComplete="email" />
          {fieldError('email', emailId)}
        </div>

        <div className="field">
          <label htmlFor={passwordId}>Password</label>
          <input
            {...fieldProps('password', passwordId)}
            type="password"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          />
          {fieldError('password', passwordId)}
        </div>

        {errors['form'] && (
          <p role="alert" className="form-error">
            {errors['form']}
          </p>
        )}

        <div className="auth-actions">
          <button type="submit" disabled={submitting}>
            {submitting ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Sign up'}
          </button>
          <button type="button" className="ghost-button" onClick={switchMode}>
            {mode === 'signin' ? 'No account? Sign up' : 'Have an account? Sign in'}
          </button>
          <button type="button" className="ghost-button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}