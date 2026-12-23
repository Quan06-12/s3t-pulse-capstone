import { useEffect, useId, useRef } from 'react';
import { useAgentState } from '../../agent/agentStore';

// Human-in-the-loop gate for mutating WebMCP tools. A native modal <dialog> (focus trap, Esc,
// inert background) shows exactly what the agent wants to do. "Deny" is the default focus, and
// Esc or closing the dialog counts as a refusal.
export function ConsentDialog() {
  const { consent } = useAgentState();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (consent && !dialog.open) dialog.showModal();
    if (!consent && dialog.open) dialog.close();
  }, [consent]);

  return (
    <dialog
      ref={ref}
      className="consent-dialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={() => consent?.resolve(false)}
    >
      {consent && (
        <form method="dialog" className="consent-form">
          <h2 id={titleId}>An AI agent wants to act for you</h2>
          <p className="consent-tool">
            Tool: <code>{consent.tool}</code>
          </p>
          <p id={descId} className="consent-summary">
            {consent.summary}
          </p>
          <div className="consent-actions">
            <button type="button" className="ghost-button" autoFocus onClick={() => consent.resolve(false)}>
              Deny
            </button>
            <button type="button" onClick={() => consent.resolve(true)}>
              Allow once
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
