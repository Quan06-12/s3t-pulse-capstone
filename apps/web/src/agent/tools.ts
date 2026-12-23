import { z } from 'zod';
import { badgeState } from '../lib/telemetry';
import { MOODS, type Mood, type Reaction, type TrackerSummary } from '../lib/trackerSchemas';
import { PLAYERS, STAGES, type Reel } from '../lib/reelsApi';
import type { Dossier, SignResult } from '../lib/dossierApi';
import { DossierIdSchema } from '../lib/dossierId';
import { checkInjection, sanitizeText } from './injectionGuard';
import type { Outcome } from './agentStore';
import type { ToolClient, WebMcpTool } from './webmcp';

// The five WebMCP tools of S3T Pulse. Built from injected dependencies, so the whole pipeline
// (schema -> injection guard -> sign-in check -> human consent -> write) is unit-tested without
// a browser, a WebMCP runtime or the API.

export interface ToolDeps {
  fetchReels(signal: AbortSignal): Promise<Reel[]>;
  fetchDossier(slug: string, signal: AbortSignal): Promise<Dossier | null>;
  fetchTracker(signal?: AbortSignal): Promise<TrackerSummary>;
  signDossier(slug: string, clientRequestId: string, token: string): Promise<SignResult>;
  postReaction(input: { clientRequestId: string; matchId: string; mood: Mood; text: string }): Promise<Reaction>;
  getIdToken(): Promise<string | null>;
  requestConsent(tool: string, summary: string): Promise<boolean>;
  log(tool: string, outcome: Outcome, detail: string): void;
  newId(): string;
}

// Strict input contracts: unknown fields (e.g. "signatureCount", "authorUid") are rejected.
export const SearchReelsInput = z.strictObject({
  player: z.enum(PLAYERS).optional(),
  stage: z.enum(STAGES).optional(),
});
export const DossierInput = z.strictObject({ slug: DossierIdSchema });
export const EmptyInput = z.strictObject({});
export const DraftReactionInput = z.strictObject({
  mood: z.enum(MOODS),
  text: z.string().min(1).max(140),
});

type ToolError = { error: string };
const issues = (e: z.ZodError) => e.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ');
const jsonSchema = (s: z.ZodType) => z.toJSONSchema(s) as Record<string, unknown>;

export const TOOL_NAMES = ['searchEvidenceReels', 'getDossier', 'getTrackerSummary', 'signPetition', 'draftFanReaction'] as const;

export function createTools(deps: ToolDeps): WebMcpTool[] {
  const { log } = deps;

  function parse<T>(tool: string, schema: z.ZodType<T>, input: unknown): T | ToolError {
    const parsed = schema.safeParse(input ?? {});
    if (parsed.success) return parsed.data;
    log(tool, 'rejected', issues(parsed.error));
    return { error: issues(parsed.error) };
  }
  const isError = (v: unknown): v is ToolError => typeof v === 'object' && v !== null && 'error' in v;
  const fail = (tool: string, err: unknown): ToolError => {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    log(tool, 'error', message);
    return { error: message };
  };

  // Shared mutating gate: signed in -> human consent (requestUserInteraction) -> caller's write.
  async function gated<T>(tool: string, client: ToolClient, summary: string, write: (token: string) => Promise<T>) {
    const token = await deps.getIdToken();
    if (!token) {
      log(tool, 'rejected', 'user not signed in');
      return { error: 'The user is not signed in. Ask them to sign in first.' };
    }
    const approved = await client.requestUserInteraction(() => deps.requestConsent(tool, summary));
    if (!approved) {
      log(tool, 'cancelled', 'user declined');
      return { error: 'Cancelled by the user' };
    }
    try {
      return await write(token);
    } catch (err) {
      return fail(tool, err);
    }
  }

  return [
    {
      name: 'searchEvidenceReels',
      description:
        'Lists Track A handcam evidence reels with recoil telemetry (fps, vertical recoil, sync offset) and the HUD badge NOMINAL/MARGINAL/DESYNC. Optional filters: player, stage.',
      inputSchema: jsonSchema(SearchReelsInput),
      annotations: { readOnlyHint: true },
      async execute(input) {
        const name = 'searchEvidenceReels';
        const args = parse(name, SearchReelsInput, input);
        if (isError(args)) return args;
        try {
          const reels = (await deps.fetchReels(new AbortController().signal)).filter(
            (r) => (!args.player || r.playerTag === args.player) && (!args.stage || r.stage === args.stage),
          );
          log(name, 'ok', `${reels.length} reels`);
          return reels.map((r) => ({
            slug: r.slug,
            title: r.title,
            player: r.playerTag,
            stage: r.stage,
            zone: r.zone,
            ...r.telemetry,
            badge: badgeState(r.telemetry.fps),
          }));
        } catch (err) {
          return fail(name, err);
        }
      },
    },
    {
      name: 'getDossier',
      description: 'Returns one Track A case dossier (title, summary, petition signature count) by its slug, e.g. "case-001".',
      inputSchema: jsonSchema(DossierInput),
      annotations: { readOnlyHint: true },
      async execute(input) {
        const name = 'getDossier';
        const args = parse(name, DossierInput, input);
        if (isError(args)) return args;
        try {
          const dossier = await deps.fetchDossier(args.slug, new AbortController().signal);
          log(name, dossier ? 'ok' : 'rejected', dossier ? args.slug : `${args.slug} not found`);
          return dossier ?? { error: `No dossier "${args.slug}"` };
        } catch (err) {
          return fail(name, err);
        }
      },
    },
    {
      name: 'getTrackerSummary',
      description:
        "Returns Man Dan FC's current losing streak, league position, gap to 2nd from bottom and the last five results.",
      inputSchema: jsonSchema(EmptyInput),
      annotations: { readOnlyHint: true },
      async execute(input) {
        const name = 'getTrackerSummary';
        const args = parse(name, EmptyInput, input);
        if (isError(args)) return args;
        try {
          const s = await deps.fetchTracker();
          log(name, 'ok', `streak ${s.currentLosingStreak}, ${s.position}th`);
          const { team, currentLosingStreak, longestLosingStreak, position, pointsGapToSecondFromBottom, isSecondFromBottom, recent } = s;
          return { team, currentLosingStreak, longestLosingStreak, position, pointsGapToSecondFromBottom, isSecondFromBottom, recent };
        } catch (err) {
          return fail(name, err);
        }
      },
    },
    {
      name: 'signPetition',
      description:
        'Signs the petition of one dossier as the signed-in user. Mutating: the user is always asked to confirm in the page first. One signature per account.',
      inputSchema: jsonSchema(DossierInput),
      annotations: { readOnlyHint: false },
      async execute(input, client) {
        const name = 'signPetition';
        const args = parse(name, DossierInput, input);
        if (isError(args)) return args;
        const requestId = deps.newId(); // one id for this call: a retried write is not counted twice
        return gated(name, client, `Sign the petition for dossier "${args.slug}" with your account.`, async (token) => {
          const result = await deps.signDossier(args.slug, requestId, token);
          log(name, 'ok', result.alreadySigned ? `${args.slug}: already signed` : `${args.slug}: signed`);
          return result;
        });
      },
    },
    {
      name: 'draftFanReaction',
      description:
        "Posts a short fan reaction (max 140 characters) to Man Dan FC's latest match as the signed-in user. Mutating: the user always confirms the exact text first.",
      inputSchema: jsonSchema(DraftReactionInput),
      annotations: { readOnlyHint: false },
      async execute(input, client) {
        const name = 'draftFanReaction';
        const args = parse(name, DraftReactionInput, input);
        if (isError(args)) return args;

        // Injection boundary: the agent may have copied this text from untrusted content.
        const text = sanitizeText(args.text);
        const guard = checkInjection(text);
        if (!guard.ok) {
          log(name, 'blocked', guard.reason);
          return { error: `Rejected: ${guard.reason}` };
        }
        if (!text) return { error: 'text is empty after removing hidden characters' };

        let matchId: string;
        let matchLabel: string;
        try {
          const latest = (await deps.fetchTracker()).recent[0];
          if (!latest) return { error: 'No match to react to yet' };
          matchId = latest.id;
          matchLabel = `MD ${latest.matchday} ${latest.venue === 'home' ? 'vs' : 'at'} ${latest.opponent}`;
        } catch (err) {
          return fail(name, err);
        }

        const requestId = deps.newId();
        return gated(name, client, `Post a "${args.mood}" reaction to ${matchLabel}:\n\n“${text}”`, async () => {
          const reaction = await deps.postReaction({ clientRequestId: requestId, matchId, mood: args.mood, text });
          log(name, 'ok', `reaction ${reaction._id}`);
          return { ok: true, reactionId: reaction._id, expiresAt: reaction.expiresAt };
        });
      },
    },
  ];
}
