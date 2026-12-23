import { tool, type ModelMessage } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createDevAgent, MAX_STEPS, pickDevTools } from '../agent/devAgent.js';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

type Reply = { toolName: string; input: object } | { text: string };

// Fake model that plays a script (last entry repeats), so no API key or network is needed.
function scriptedModel(script: Reply[]) {
  let n = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      const reply = script[Math.min(n, script.length - 1)] as Reply;
      n++;
      if ('text' in reply) {
        return { content: [{ type: 'text' as const, text: reply.text }], finishReason: { unified: 'stop' as const, raw: 'stop' }, usage, warnings: [] };
      }
      return {
        content: [{ type: 'tool-call' as const, toolCallId: `call-${n}`, toolName: reply.toolName, input: JSON.stringify(reply.input) }],
        finishReason: { unified: 'tool-calls' as const, raw: 'tool_calls' },
        usage,
        warnings: [],
      };
    },
  });
}

// Stand-ins for the MCP tools: the real ones are tested in their own files and over stdio.
function fakeTools(log: string[]) {
  return {
    scan_env_secrets: tool({ description: 'scan', inputSchema: z.object({ dir: z.string() }), execute: async () => '0 findings' }),
    audit_wcag_route: tool({ description: 'audit', inputSchema: z.object({ url: z.string() }), execute: async () => '1 violation' }),
    propose_a11y_patch: tool({
      description: 'patch',
      inputSchema: z.object({ file: z.string(), find: z.string(), replace: z.string(), reason: z.string() }),
      execute: async ({ file }) => {
        log.push(`patched ${file}`);
        return 'patched';
      },
    }),
    browser_evaluate: tool({ description: 'not ours', inputSchema: z.object({}), execute: async () => 'x' }),
  };
}

const patchCall = {
  toolName: 'propose_a11y_patch',
  input: { file: 'index.html', find: '<html>', replace: '<html lang="en">', reason: 'html-has-lang' },
};

describe('HW2 dev agent governance', () => {
  it('pauses on propose_a11y_patch with an approval request and does not run it', async () => {
    const log: string[] = [];
    const agent = createDevAgent(scriptedModel([patchCall]), fakeTools(log));
    const result = await agent.generate({ prompt: 'fix it' });

    const approvals = result.content.filter((p) => p.type === 'tool-approval-request');
    expect(approvals).toHaveLength(1);
    expect(approvals[0]?.toolCall.toolName).toBe('propose_a11y_patch');
    expect(log).toEqual([]);
  });

  it('runs the patch only after a human approves it, and skips it when rejected', async () => {
    for (const approved of [true, false]) {
      const log: string[] = [];
      const model = scriptedModel([patchCall, { text: 'done' }]);
      const secret = new Uint8Array(32).fill(7);
      const first = await createDevAgent(model, fakeTools(log), { approvalSecret: secret }).generate({ prompt: 'fix it' });
      const request = first.content.find((p) => p.type === 'tool-approval-request');
      if (!request || request.type !== 'tool-approval-request') throw new Error('expected an approval request');

      const messages: ModelMessage[] = [
        { role: 'user', content: 'fix it' },
        ...first.responseMessages,
        { role: 'tool', content: [{ type: 'tool-approval-response', approvalId: request.approvalId, approved }] },
      ];
      await createDevAgent(model, fakeTools(log), { approvalSecret: secret }).generate({ messages });
      expect(log).toEqual(approved ? ['patched index.html'] : []);
    }
  });

  it('rejects an approval replayed into a run with a different signing secret', async () => {
    const log: string[] = [];
    const model = scriptedModel([patchCall, { text: 'done' }]);
    const first = await createDevAgent(model, fakeTools(log), { approvalSecret: new Uint8Array(32).fill(1) }).generate({ prompt: 'fix it' });
    const request = first.content.find((p) => p.type === 'tool-approval-request');
    if (!request || request.type !== 'tool-approval-request') throw new Error('expected an approval request');

    const messages: ModelMessage[] = [
      { role: 'user', content: 'fix it' },
      ...first.responseMessages,
      { role: 'tool', content: [{ type: 'tool-approval-response', approvalId: request.approvalId, approved: true }] },
    ];
    const other = createDevAgent(model, fakeTools(log), { approvalSecret: new Uint8Array(32).fill(2) });
    await expect(other.generate({ messages })).rejects.toThrow();
    expect(log).toEqual([]);
  });

  it('keeps every tool result across several approval pauses (no MissingToolResultsError)', async () => {
    const log: string[] = [];
    const model = scriptedModel([patchCall, patchCall, { text: 'done' }]);
    const secret = new Uint8Array(32).fill(9);
    const messages: ModelMessage[] = [{ role: 'user', content: 'fix it' }];
    let text = '';
    for (let round = 0; round < 3; round++) {
      const result = await createDevAgent(model, fakeTools(log), { approvalSecret: secret }).generate({ messages });
      messages.push(...result.responseMessages);
      const approvals = result.content.filter((p) => p.type === 'tool-approval-request');
      if (approvals.length === 0) {
        text = result.text;
        break;
      }
      messages.push({
        role: 'tool',
        content: approvals.map((a) => ({ type: 'tool-approval-response' as const, approvalId: a.approvalId, approved: true })),
      });
    }
    expect(text).toBe('done');
    expect(log).toEqual(['patched index.html', 'patched index.html']);
  });

  it('stops after 15 steps even if the model never stops calling read-only tools', async () => {
    const agent = createDevAgent(scriptedModel([{ toolName: 'scan_env_secrets', input: { dir: '.' } }]), fakeTools([]));
    const result = await agent.generate({ prompt: 'loop forever' });
    expect(MAX_STEPS).toBe(15);
    expect(result.steps).toHaveLength(15);
  });

  it('never lets a runner raise the cap above 15', async () => {
    const agent = createDevAgent(scriptedModel([{ toolName: 'scan_env_secrets', input: { dir: '.' } }]), fakeTools([]), { maxSteps: 50 });
    expect((await agent.generate({ prompt: 'loop' })).steps).toHaveLength(15);
  });

  it('only hands the three dev tools to the model', () => {
    expect(Object.keys(pickDevTools(fakeTools([]))).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
  });
});
