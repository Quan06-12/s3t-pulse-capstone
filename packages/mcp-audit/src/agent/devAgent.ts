import { randomBytes } from 'node:crypto';
import { isStepCount, ToolLoopAgent, type LanguageModel, type ToolSet } from 'ai';

// Slide 20/31 governance: a hard step bound and a human gate on the only mutating tool.
export const MAX_STEPS = 15;
export const MUTATING_TOOL = 'propose_a11y_patch';
export const READ_ONLY_TOOLS = ['scan_env_secrets', 'audit_wcag_route'] as const;

// Written after the first live run: the model proposed one patch per pause, stopped after a single
// rejection, and re-ran every scan after each pause (5 of 15 steps wasted). These rules batch the
// proposals and keep the step budget for fixing and re-checking. Third run: patches refused for a
// text mismatch were never retried, so one corrected retry is now allowed.
export const INSTRUCTIONS = [
  'You are a web-dev QA agent with three MCP tools.',
  '1. Call scan_env_secrets once for each folder you are given; report each finding as file:line rule severity.',
  '2. Call audit_wcag_route once on the URL you are given.',
  '3. In ONE step, call propose_a11y_patch once for EVERY violation you can fix in the patchable file',
  '   (parallel tool calls), each with the smallest exact find/replace: alt text for images, an aria-label',
  '   for icon buttons, lang="en" on <html>, a darker text colour for low contrast, the correct heading level.',
  '   A human approves or rejects each patch. Never retry a rejected patch, but do not drop the other ones.',
  '4. After the human has answered, do NOT repeat scans you already ran. If an approved patch came back as',
  '   an error that lists "Source lines with", propose that one patch once more using the exact source text',
  '   shown there. Then call audit_wcag_route exactly once more to confirm the result, and finish.',
  'Never invent findings: only report what the tools returned.',
  'Finish with a short summary: secret findings, violations before/after, patches applied and patches rejected.',
].join('\n');

// Only the three expected tools are passed to the model, whatever else the MCP server exposes.
export function pickDevTools(all: ToolSet): ToolSet {
  const allowed = new Set<string>([...READ_ONLY_TOOLS, MUTATING_TOOL]);
  return Object.fromEntries(Object.entries(all).filter(([name]) => allowed.has(name)));
}

// Bounded, self-healing QA agent (ported from Lab 6 HW2):
// - stopWhen: isStepCount(15) caps the tool loop,
// - toolApproval marks propose_a11y_patch as 'user-approval', so the loop pauses and returns an
//   approval request instead of editing files on its own,
// - approval requests are HMAC-signed with a per-run secret, so a forged approval cannot be replayed.
// `maxSteps` lets the runner pass the budget that is left after an approval pause, so all rounds
// of one task together never exceed MAX_STEPS.
export function createDevAgent(
  model: LanguageModel,
  tools: ToolSet,
  options: { maxSteps?: number; approvalSecret?: Uint8Array } = {},
) {
  const maxSteps = Math.min(options.maxSteps ?? MAX_STEPS, MAX_STEPS);
  return new ToolLoopAgent({
    model,
    instructions: INSTRUCTIONS,
    tools: pickDevTools(tools),
    stopWhen: isStepCount(maxSteps),
    toolApproval: { [MUTATING_TOOL]: 'user-approval' },
    experimental_toolApprovalSecret: options.approvalSecret ?? randomBytes(32),
  });
}
