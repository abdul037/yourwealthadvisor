// Shared Claude call for the edge functions that turn text into structured data.
//
// Needs the ANTHROPIC_API_KEY function secret. ANTHROPIC_MODEL (optional) picks another
// model without a code change, e.g. a cheaper and faster one.
//
// Every call asks for JSON that matches a schema (structured outputs), so callers get a
// parsed object back and never scrape JSON out of free text.

import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { jsonResponse } from './guard.ts';
import { returnToAllowance, takeFromAllowance } from './limits.ts';

const DEFAULT_MODEL = 'claude-opus-5-6';

let client: Anthropic | null = null;
const getClient = (): Anthropic => {
  // Reads ANTHROPIC_API_KEY from the environment.
  if (!client) client = new Anthropic();
  return client;
};

/** A failure that already has a status and a message that is safe to show the user. */
export class AiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'AiError';
  }
}

/** Turns any error from askForJson into a JSON response for the app. */
export const aiErrorResponse = (error: unknown): Response => {
  if (error instanceof AiError) return jsonResponse({ error: error.message }, error.status);
  console.error('AI request failed:', error);
  return jsonResponse({ error: 'Something went wrong. Please try again.' }, 500);
};

export type JsonSchema = Record<string, unknown>;

const LIMIT_MESSAGES = {
  ai_entry: "You've reached today's limit for AI entries. It resets at midnight UAE time.",
  ai_insights: "You've reached today's limit for AI insights and suggestions. It resets at midnight UAE time.",
};

export interface AskForJsonOptions {
  /** Who is asking, and which of their daily limits this counts towards. */
  userId: string;
  allowance: keyof typeof LIMIT_MESSAGES;
  /** Instructions for the model. */
  system: string;
  /** The request itself, including any user text. */
  prompt: string;
  /** JSON Schema the answer must match. Every object needs additionalProperties: false. */
  schema: JsonSchema;
  /** 'low' for simple extraction, 'medium' for analysis. */
  effort?: 'low' | 'medium' | 'high';
  maxTokens?: number;
}

const toAiError = (error: unknown): AiError => {
  if (error instanceof AiError) return error;
  if (error instanceof Anthropic.RateLimitError) {
    return new AiError(429, 'Too many requests right now. Please try again in a moment.');
  }
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    console.error('Anthropic rejected the API key:', error.message);
    return new AiError(503, 'The AI service is not set up yet. Please try again later.');
  }
  if (error instanceof Anthropic.APIError) {
    console.error(`Anthropic API error ${error.status}:`, error.message);
    const busy = error.status === 529 || (error.status ?? 0) >= 500;
    return new AiError(busy ? 503 : 502, 'The AI service is busy. Please try again in a moment.');
  }
  if (error instanceof Anthropic.APIConnectionError) {
    console.error('Could not reach Anthropic:', error.message);
    return new AiError(503, 'The AI service is busy. Please try again in a moment.');
  }
  console.error('Unexpected AI error:', error);
  return new AiError(500, 'Something went wrong. Please try again.');
};

/**
 * Asks Claude for one JSON object matching `schema` and returns it parsed.
 * Counts towards the person's daily limit, unless the AI service never answered.
 * Throws AiError (status + user-safe message) on any failure.
 */
export async function askForJson<T>(options: AskForJsonOptions): Promise<T> {
  if (!Deno.env.get('ANTHROPIC_API_KEY')) {
    console.error('ANTHROPIC_API_KEY is not set');
    throw new AiError(503, 'The AI service is not set up yet. Please try again later.');
  }

  if (!(await takeFromAllowance(options.userId, options.allowance))) {
    throw new AiError(429, LIMIT_MESSAGES[options.allowance]);
  }
  try {
    return await requestJson<T>(options);
  } catch (error) {
    if (error instanceof AiError && (error.status === 429 || error.status === 503)) {
      await returnToAllowance(options.userId, options.allowance);
    }
    throw error;
  }
}

async function requestJson<T>(options: AskForJsonOptions): Promise<T> {
  const model = Deno.env.get('ANTHROPIC_MODEL') || DEFAULT_MODEL;

  // One retry covers the rare answer that never matched the schema.
  for (let attempt = 1; attempt <= 2; attempt++) {
    let response;
    try {
      response = await getClient().beta.messages.create({
        model,
        max_tokens: options.maxTokens ?? 16000,
        system: options.system,
        messages: [{ role: 'user', content: options.prompt }],
        output_config: {
          effort: options.effort ?? 'low',
          format: { type: 'json_schema', schema: options.schema },
        },
        // If a safety check declines the request, Anthropic re-runs it on its
        // recommended fallback model instead of returning a refusal. The Haiku
        // models have no such fallback.
        ...(model.includes('haiku')
          ? {}
          : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
      });
    } catch (error) {
      throw toAiError(error);
    }

    switch (response.stop_reason) {
      case 'end_turn': {
        const textBlocks = response.content.filter((block) => block.type === 'text');
        const last = textBlocks[textBlocks.length - 1];
        if (!last || last.type !== 'text') break;
        try {
          return JSON.parse(last.text) as T;
        } catch {
          console.error('AI answer was not valid JSON');
          break;
        }
      }
      case 'schema_enforcement_failed':
        console.warn(`AI answer did not match the schema (attempt ${attempt})`);
        continue;
      case 'refusal': {
        const details = response.stop_details;
        const category = details?.type === 'refusal' ? details.category : null;
        console.warn('AI declined the request:', category ?? 'no category');
        throw new AiError(422, "Sorry, we couldn't process that. Please rephrase and try again.");
      }
      case 'max_tokens':
        console.error('AI answer was cut off at max_tokens');
        throw new AiError(502, 'The AI answer was too long. Please try a shorter request.');
      default:
        console.error('Unexpected AI stop reason:', response.stop_reason);
    }
    break;
  }

  throw new AiError(502, "Sorry, we couldn't understand that. Please try again.");
}
