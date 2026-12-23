import { useId, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../../lib/http';
import { deleteResult, recordResult } from '../../lib/trackerApi';
import { fieldErrors } from '../../lib/authSchemas';
import { ResultInputSchema, type RecordedMatch } from '../../lib/trackerSchemas';

interface AdminResultPanelProps {
  teams: string[];
  focusTeam: string;
  nextMatchday: number;
}

function localNow(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16); // value format for <input type="datetime-local">
}

// Admin-only result entry. The server is the gate (403 for non-admins); the panel just explains it.
// The idempotency key survives retries of the same result, so a double-click cannot create two rows.
export function AdminResultPanel({ teams, focusTeam, nextMatchday }: AdminResultPanelProps) {
  const id = useId();
  const [form, setForm] = useState({
    matchday: String(nextMatchday),
    home: focusTeam,
    away: teams.find((t) => t !== focusTeam) ?? '',
    homeGoals: '0',
    awayGoals: '0',
    playedAt: localNow(),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<RecordedMatch['match'] | null>(null);
  const [message, setMessage] = useState('');
  const requestId = useRef<string | null>(null);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    requestId.current = null; // a different result needs a different key
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setMessage('');
    const parsed = ResultInputSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setBusy(true);
    requestId.current ??= crypto.randomUUID();
    try {
      const { match, replayed } = await recordResult({
        clientRequestId: requestId.current,
        ...parsed.data,
        playedAt: new Date(parsed.data.playedAt).toISOString(),
      });
      setLast(match);
      setMessage(replayed ? 'Already recorded (same request), nothing changed.' : 'Result recorded. The tracker updates live.');
    } catch (err) {
      const text =
        err instanceof ApiError && err.status === 403
          ? 'Only league admins can record results.'
          : err instanceof Error
            ? err.message
            : 'Could not record the result';
      setErrors({ form: text });
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    if (!last || busy) return;
    setBusy(true);
    try {
      await deleteResult(last.id);
      setMessage(`Removed ${last.home} ${last.homeGoals}–${last.awayGoals} ${last.away}.`);
      setLast(null);
      requestId.current = null;
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not remove the result' });
    } finally {
      setBusy(false);
    }
  }

  const teamSelect = (key: 'home' | 'away', label: string) => (
    <div className="field">
      <label htmlFor={`${id}-${key}`}>{label}</label>
      <select id={`${id}-${key}`} value={form[key]} onChange={set(key)} aria-invalid={Boolean(errors[key])}>
        {teams.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      {errors[key] && <p className="field-error">{errors[key]}</p>}
    </div>
  );

  const numberField = (key: 'matchday' | 'homeGoals' | 'awayGoals', label: string, max: number) => (
    <div className="field">
      <label htmlFor={`${id}-${key}`}>{label}</label>
      <input
        id={`${id}-${key}`}
        type="number"
        inputMode="numeric"
        min={key === 'matchday' ? 1 : 0}
        max={max}
        value={form[key]}
        onChange={set(key)}
        aria-invalid={Boolean(errors[key])}
      />
      {errors[key] && <p className="field-error">{errors[key]}</p>}
    </div>
  );

  return (
    <details className="panel admin">
      <summary>Record a result (league admins)</summary>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="grid-2">
          {numberField('matchday', 'Matchday', 38)}
          <div className="field">
            <label htmlFor={`${id}-time`}>Kick-off</label>
            <input id={`${id}-time`} type="datetime-local" value={form.playedAt} onChange={set('playedAt')} />
          </div>
          {teamSelect('home', 'Home team')}
          {teamSelect('away', 'Away team')}
          {numberField('homeGoals', 'Home goals', 30)}
          {numberField('awayGoals', 'Away goals', 30)}
        </div>
        <div className="actions">
          <button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Record result'}
          </button>
          {last && (
            <button type="button" className="ghost-button" onClick={() => void undo()} disabled={busy}>
              Undo last result
            </button>
          )}
        </div>
        <p role="status" className="muted">
          {message}
        </p>
        {errors['form'] && (
          <p role="alert" className="form-error">
            {errors['form']}
          </p>
        )}
      </form>
    </details>
  );
}
