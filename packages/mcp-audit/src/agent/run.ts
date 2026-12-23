import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import readline from 'node:readline/promises';
import { google } from '@ai-sdk/google';
import type { ModelMessage } from 'ai';
import { loadConfig } from '../config.js';
import { planA11yPatch, type PatchInput } from '../tools/proposeA11yPatch.js';
import { createDevAgent, MAX_STEPS } from './devAgent.js';
import { connectDevServer } from './mcpClient.js';

// packages/mcp-audit/.env (git-ignored) holds the Gemini key; values already set in the environment win.
if (existsSync('.env')) process.loadEnvFile('.env');

// QA agent runner (ported from Lab 6 HW2): our MCP server over stdio + Gemini + a human approval prompt for every patch.
// gemini-2.5-flash returns 404 "no longer available to new users" for new API keys (Dec 2026).
const MODEL = process.env['GEMINI_MODEL'] || 'gemini-3.5-flash-lite';
const APP_URL = process.env['APP_URL'] ?? 'http://127.0.0.1:5180/';

if (!process.env['GOOGLE_GENERATIVE_AI_API_KEY']) {
  console.error('Set GOOGLE_GENERATIVE_AI_API_KEY in .env (https://aistudio.google.com/apikey)');
  process.exit(1);
}

const config = loadConfig();
const client = await connectDevServer();
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const approvalSecret = randomBytes(32); // one secret per run: approvals from another run are rejected

const task =
  process.argv.slice(2).join(' ') ||
  `Scan "apps/web/src", "apps/web/dist" and "apps/api/src" for exposed secrets. ` +
    `Then audit ${APP_URL} for WCAG 2.2 AA violations and fix them in "index.html" with propose_a11y_patch, ` +
    `then audit ${APP_URL} again.`;
const messages: ModelMessage[] = [{ role: 'user', content: task }];

// Shows exactly what the patch would change before the human decides (plan only, nothing written).
async function preview(input: unknown): Promise<string> {
  try {
    return (await planA11yPatch(config.patchRoot, input as PatchInput)).diff;
  } catch (err) {
    // Show what the model asked for, so a refused patch can be judged (and reported) from the log.
    const { find, replace } = input as Partial<PatchInput>;
    return (
      `(the server will refuse this patch: ${err instanceof Error ? err.message : String(err)})\n` +
      `  find:    ${JSON.stringify(find)}\n  replace: ${JSON.stringify(replace)}`
    );
  }
}

let used = 0;
try {
  const tools = await client.tools();
  console.log(`[agent] model=${MODEL} tools=${Object.keys(tools).join(', ')} | step budget ${MAX_STEPS}`);

  // Each round runs until the model finishes, the budget is spent, or a patch needs approval.
  while (used < MAX_STEPS) {
    const agent = createDevAgent(google(MODEL), tools, { maxSteps: MAX_STEPS - used, approvalSecret });
    const result = await agent.generate({ messages });
    // responseMessages = tool results of the approvals resumed in this round + every step's messages.
    // (result.response.messages is only the LAST step: using it lost tool results -> MissingToolResultsError.)
    messages.push(...result.responseMessages);
    used += result.steps.length;
    const calls = result.steps.flatMap((s) => s.toolCalls.map((c) => c.toolName));
    console.log(`\n[agent] steps used ${used}/${MAX_STEPS}; tools called: ${calls.join(', ') || 'none'}`);

    const approvals = result.content.filter((part) => part.type === 'tool-approval-request');
    if (approvals.length === 0) {
      console.log(`\n${result.text}`);
      break;
    }

    const responses = [];
    for (const request of approvals) {
      const input = request.toolCall.input as Partial<PatchInput>;
      console.log(`\n=== ${request.toolCall.toolName} wants to change ${input.file ?? '?'} (${input.reason ?? 'no reason given'})`);
      console.log(await preview(request.toolCall.input));
      const answer = (await rl.question('Apply this patch? (y/N) ')).trim().toLowerCase();
      responses.push({
        type: 'tool-approval-response' as const,
        approvalId: request.approvalId,
        approved: answer === 'y',
        ...(answer === 'y' ? {} : { reason: 'Rejected by the human reviewer' }),
      });
    }
    messages.push({ role: 'tool', content: responses });
  }
  if (used >= MAX_STEPS) console.log(`\n[agent] stopped: step budget of ${MAX_STEPS} reached`);
} catch (err) {
  // Never dump SDK error objects (they carry request bodies and headers): status + message only.
  const status = (err as { statusCode?: unknown }).statusCode;
  console.error(`[agent] failed${typeof status === 'number' ? ` (HTTP ${status})` : ''}: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
} finally {
  rl.close();
  await client.close();
}
