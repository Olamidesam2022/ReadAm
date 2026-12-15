import { z } from 'zod';
import { ModelError, type ModelClient, type ModelPart } from './model.js';

/**
 * The Meta Model API implementation of ModelClient (muse-spark models), over its OpenAI-compatible
 * Chat Completions endpoint. Plain fetch, no SDK: one attempt per call (the pipeline does its own single
 * retry) and an abort at timeoutMs.
 */

export const META_DEFAULT_BASE_URL = 'https://api.meta.ai/v1';

export type ReasoningEffort = 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export type MetaOptions = {
  apiKey: string;
  modelId: string;
  reasoningEffort?: ReasoningEffort;
  /** Output token cap. Reasoning tokens count toward it, so it must leave room for both. */
  maxCompletionTokens?: number;
  /** Override the API host. Tests point this at a local stub server. */
  baseUrl?: string;
};

// ---- Zod -> strict json_schema ----

type JsonSchema = Record<string, unknown> & {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  anyOf?: JsonSchema[];
};

/** Keywords outside the documented strict subset. Zod still enforces them when it validates the reply. */
const DROPPED = new Set([
  '$schema',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'minItems',
  'maxItems',
  'minLength',
  'maxLength',
  'pattern',
  'format',
]);

/**
 * Meta's strict mode needs every object closed (additionalProperties: false) with all keys required.
 * Nullable types (["string","null"]) become anyOf [{type:"string"}, {type:"null"}]: the docs list anyOf
 * as supported below the root but say nothing about type arrays.
 */
export function toStrictJsonSchema(js: JsonSchema): JsonSchema {
  const out = Object.fromEntries(Object.entries(js).filter(([k]) => !DROPPED.has(k))) as JsonSchema;
  if (Array.isArray(out.type)) {
    const { type, description, ...inner } = out;
    const variants = type.map((t) => (t === 'null' ? { type: 'null' } : toStrictJsonSchema({ ...inner, type: t })));
    return { anyOf: variants, ...(description ? { description } : {}) };
  }
  if (out.properties) {
    out.properties = Object.fromEntries(Object.entries(out.properties).map(([k, v]) => [k, toStrictJsonSchema(v)]));
    out.required = Object.keys(out.properties);
    out.additionalProperties = false;
  }
  if (out.items) out.items = toStrictJsonSchema(out.items);
  if (out.anyOf) out.anyOf = out.anyOf.map(toStrictJsonSchema);
  return out;
}

const schemaCache = new WeakMap<z.ZodType, JsonSchema>();
export function toMetaSchema(schema: z.ZodType): JsonSchema {
  let converted = schemaCache.get(schema);
  if (!converted) {
    converted = toStrictJsonSchema(z.toJSONSchema(schema, { io: 'output' }) as JsonSchema);
    schemaCache.set(schema, converted);
  }
  return converted;
}

// ---- client ----

type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string; detail: 'high' } };

function toContent(parts: ModelPart[]): ContentPart[] {
  return parts.map((p) =>
    'text' in p
      ? { type: 'text', text: p.text }
      : { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${p.jpeg.toString('base64')}`, detail: 'high' } },
  );
}

type ChatCompletion = {
  choices?: { finish_reason?: string | null; message?: { content?: string | null; refusal?: string | null } }[];
};

type ErrorEnvelope = { error?: { code?: string | null; type?: string | null } };

export function createMetaClient(options: MetaOptions): ModelClient {
  const url = `${(options.baseUrl ?? META_DEFAULT_BASE_URL).replace(/\/$/, '')}/chat/completions`;

  return {
    async generateJson({ systemInstruction, parts, schema, timeoutMs }) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      // temperature is left unset: Meta tunes Muse Spark for the default and does not document it alongside
      // reasoning_effort. Determinism comes from the strict schema and the rules engine, not sampling.
      const body = {
        model: options.modelId,
        messages: [
          { role: 'developer', content: systemInstruction },
          { role: 'user', content: toContent(parts) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'readam_output', strict: true, schema: toMetaSchema(schema) },
        },
        ...(options.reasoningEffort ? { reasoning_effort: options.reasoningEffort } : {}),
        max_completion_tokens: options.maxCompletionTokens ?? 16_000,
        store: false,
      };

      try {
        let res: Response;
        try {
          res = await fetch(url, {
            method: 'POST',
            headers: { Authorization: `Bearer ${options.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal,
          });
        } catch {
          throw new ModelError(controller.signal.aborted ? 'timeout' : 'network');
        }

        if (!res.ok) {
          const envelope = (await res.json().catch(() => ({}))) as ErrorEnvelope;
          const code = envelope.error?.code;
          if (code === 'content_policy_violation') throw new ModelError('blocked', res.status);
          if (res.status === 504 || code === 'gateway_timeout') throw new ModelError('timeout', res.status);
          throw new ModelError('api', res.status);
        }

        let completion: ChatCompletion;
        try {
          completion = (await res.json()) as ChatCompletion;
        } catch {
          throw new ModelError(controller.signal.aborted ? 'timeout' : 'invalid_json');
        }

        const choice = completion.choices?.[0];
        if (!choice) throw new ModelError('empty');
        if (choice.finish_reason === 'content_filter' || choice.message?.refusal) throw new ModelError('blocked');
        if (choice.finish_reason === 'length') throw new ModelError('truncated');

        const text = choice.message?.content?.trim() ?? '';
        if (!text) throw new ModelError('empty');
        try {
          return JSON.parse(text) as unknown;
        } catch {
          throw new ModelError('invalid_json');
        }
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
