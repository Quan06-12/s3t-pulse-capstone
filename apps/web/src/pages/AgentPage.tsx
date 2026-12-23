import { useAgentState } from '../agent/agentStore';
import { TOOL_NAMES } from '../agent/tools';
import { getModelContext } from '../agent/webmcp';
import { usePageTitle } from '../hooks/usePageTitle';
import '../styles/agent.css';

const READ_ONLY = new Set(['searchEvidenceReels', 'getDossier', 'getTrackerSummary']);
const RUNTIME_LABEL = { native: 'native WebMCP (document.modelContext)', 'dev-shim': 'dev shim (window.__webmcp)', none: 'not available in this browser' };

// Human side of the dual interface: which tools a browser agent can call, what it did, and the
// rule that every write waits for the person at the keyboard.
export default function AgentPage() {
  usePageTitle('Agent console');
  const { log } = useAgentState();
  const { kind } = getModelContext();

  return (
    <div className="agent">
      <h1 className="page-title">Agent console</h1>
      <p className="lead">
        Browser AI agents can use these WebMCP tools. Reading is automatic; every write opens a confirmation dialog and
        only runs after you choose <strong>Allow once</strong>.
      </p>
      <p className="muted">
        Runtime: {RUNTIME_LABEL[kind]}. Machine-readable summary: <a href="/llms.txt" className="target">
          /llms.txt
        </a>
      </p>

      <section aria-labelledby="tools-title" className="agent-card">
        <h2 id="tools-title">Tools</h2>
        <ul className="tool-list">
          {TOOL_NAMES.map((name) => (
            <li key={name}>
              <code>{name}</code>
              <span className="tool-tag" data-kind={READ_ONLY.has(name) ? 'read' : 'write'}>
                {READ_ONLY.has(name) ? 'read-only' : 'needs your consent'}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="log-title" className="agent-card">
        <h2 id="log-title">Activity</h2>
        {log.length === 0 ? (
          <p className="muted">No agent calls yet.</p>
        ) : (
          <ol className="agent-log" aria-live="polite">
            {log.map((e) => (
              <li key={e.id} data-outcome={e.outcome}>
                <time dateTime={e.at}>{new Date(e.at).toLocaleTimeString('en-GB')}</time> <code>{e.tool}</code>{' '}
                <span className="outcome">{e.outcome}</span>
                {e.detail ? `: ${e.detail}` : ''}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
