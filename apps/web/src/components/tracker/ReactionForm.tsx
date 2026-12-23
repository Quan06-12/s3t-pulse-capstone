import { useId, useRef, useState, useTransition, type FormEvent } from 'react';
import type { SendOutcome } from '../../hooks/useReactionOutbox';
import type { ReactionPayload } from '../../lib/reactionSync';
import { MOOD_LABEL } from '../../lib/trackerText';
import { fieldErrors } from '../../lib/authSchemas';
import { MOODS, ReactionInputSchema, type Mood, type TeamMatch } from '../../lib/trackerSchemas';

interface ReactionFormProps {
  signedIn: boolean;
  team: string;
  matches: TeamMatch[];
  /** Shows the optimistic card and sends (or queues) the reaction. Runs inside a transition. */
  onSend: (payload: ReactionPayload) => Promise<SendOutcome>;
}

const MAX = 140;

// One idempotency key per reaction: a double-click or a retry after a network error re-sends the
// same key, so the server returns the first story instead of posting it twice. The send runs in a
// React 19 async transition: the optimistic card shows at once and isPending replaces a busy flag.
export function ReactionForm({ signedIn, team, matches, onSend }: ReactionFormProps) {
  const id = useId();
  const [matchId, setMatchId] = useState(matches[0]?.id ?? '');
  const [mood, setMood] = useState<Mood>('heartbroken');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, startTransition] = useTransition();
  const [done, setDone] = useState('');
  const requestId = useRef<string | null>(null);

  const selected = matchId || matches[0]?.id || '';

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setDone('');
    const parsed = ReactionInputSchema.safeParse({ matchId: selected, mood, text });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    requestId.current ??= crypto.randomUUID();
    const payload = { clientRequestId: requestId.current, ...parsed.data };
    startTransition(async () => {
      try {
        const outcome = await onSend(payload);
        requestId.current = null; // next reaction gets a new key
        setText('');
        setDone(outcome === 'posted' ? 'Reaction posted.' : 'You are offline. The reaction is saved on this device and will sync when you are back online.');
      } catch (err) {
        setErrors({ form: err instanceof Error ? err.message : 'Could not post the reaction' });
      }
    });
  }

  if (!signedIn) {
    return (
      <section className="panel" aria-labelledby={`${id}-title`}>
        <h2 id={`${id}-title`} className="section-title">
          Post a reaction
        </h2>
        <p className="muted">Sign in to post a reaction to a {team} match.</p>
      </section>
    );
  }

  return (
    <section className="panel" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="section-title">
        Post a reaction
      </h2>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={`${id}-match`}>Match</label>
          <select id={`${id}-match`} value={selected} onChange={(e) => setMatchId(e.target.value)} aria-invalid={Boolean(errors['matchId'])}>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                MD {m.matchday}: {m.venue === 'home' ? 'vs' : 'at'} {m.opponent} ({m.goalsFor}–{m.goalsAgainst})
              </option>
            ))}
          </select>
          {errors['matchId'] && <p className="field-error">{errors['matchId']}</p>}
        </div>

        <fieldset>
          <legend>Mood</legend>
          <div className="moods">
            {MOODS.map((m) => (
              <label key={m} className="mood-option">
                <input type="radio" name={`${id}-mood`} value={m} checked={mood === m} onChange={() => setMood(m)} />
                <span aria-hidden="true">{MOOD_LABEL[m].emoji}</span> {MOOD_LABEL[m].label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor={`${id}-text`}>Your reaction</label>
          <textarea
            id={`${id}-text`}
            rows={3}
            maxLength={MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={Boolean(errors['text'])}
            aria-describedby={`${id}-count${errors['text'] ? ` ${id}-text-error` : ''}`}
          />
          <p id={`${id}-count`} className="field-hint">
            {text.length}/{MAX} characters
          </p>
          {errors['text'] && (
            <p id={`${id}-text-error`} className="field-error">
              {errors['text']}
            </p>
          )}
        </div>

        <button type="submit" disabled={busy}>
          {busy ? 'Posting…' : 'Post reaction'}
        </button>
        <p role="status" className="muted">
          {done}
        </p>
        {errors['form'] && (
          <p role="alert" className="form-error">
            {errors['form']}
          </p>
        )}
      </form>
    </section>
  );
}
