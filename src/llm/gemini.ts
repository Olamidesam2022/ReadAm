import {
  ApiError,
  BlockedReason,
  FinishReason,
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentConfig,
  type Part,
  type Schema,
} from '@google/genai';
import { z } from 'zod';

/**
 * The only module that talks to Gemini. Everything else depends on the ModelClient interface,
 * so tests inject a fake and the pipeline never sees SDK types.
 */

export type ModelPart = { text: string } | { jpeg: Buffer };

export type GenerateJsonRequest = {
  systemInstruction: string;
  parts: ModelPart[];
  /** Output schema. Sent to Gemini as responseSchema; the caller still validates with Zod. */
  schema: z.ZodType;
  timeoutMs: number;
};

export interface ModelClient {
  /** Returns the parsed JSON body of the model's reply. Throws ModelError on any failure. */
  generateJson(request: GenerateJsonRequest): Promise<unknown>;
}

export type ModelErrorKind = 'timeout' | 'api' | 'blocked' | 'empty' | 'truncated' | 'invalid_json' | 'network';

/** Carries a kind and HTTP status only. Never the prompt, the reply or the provider's message text. */
export class ModelError extends Error {
  constructor(
    readonly kind: ModelErrorKind,
    readonly status?: number,
  ) {
    super(`model_${kind}`);
    this.name = 'ModelError';
  }
}

const BLOCKED_FINISH = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.RECITATION,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
  FinishReason.IMAGE_SAFETY,
  FinishReason.IMAGE_PROHIBITED_CONTENT,
  FinishReason.LANGUAGE,
  FinishReason.OTHER,
]);

// ---- Zod -> Gemini responseSchema ----

type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  enum?: unknown[];
  const?: unknown;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  description?: string;
};

const TYPE_MAP: Record<string, Type> = {
  object: Type.OBJECT,
  array: Type.ARRAY,
  string: Type.STRING,
  number: Type.NUMBER,
  integer: Type.INTEGER,
  boolean: Type.BOOLEAN,
};

/** Converts the JSON Schema that Zod emits into Gemini's OpenAPI-subset Schema. */
export function jsonSchemaToGemini(js: JsonSchema): Schema {
  if (js.anyOf) {
    const nonNull = js.anyOf.filter((s) => s.type !== 'null');
    if (nonNull.length !== 1 || !nonNull[0]) throw new Error('Unsupported union in response schema');
    const inner = jsonSchemaToGemini({ ...nonNull[0], ...(js.description ? { description: js.description } : {}) });
    return nonNull.length < js.anyOf.length ? { ...inner, nullable: true } : inner;
  }

  let typeName = js.type;
  let nullable = false;
  if (Array.isArray(typeName)) {
    nullable = typeName.includes('null');
    const rest = typeName.filter((t) => t !== 'null');
    if (rest.length !== 1) throw new Error('Unsupported type list in response schema');
    typeName = rest[0];
  }
  if (typeName === undefined && (js.enum || js.const !== undefined)) typeName = 'string';
  const type = typeName ? TYPE_MAP[typeName] : undefined;
  if (!type) throw new Error(`Unsupported type in response schema: ${String(typeName)}`);

  const out: Schema = { type };
  if (nullable) out.nullable = true;
  if (js.description) out.description = js.description;
  if (js.enum) out.enum = js.enum.filter((v): v is string => typeof v === 'string');
  if (js.const !== undefined) out.enum = [String(js.const)];
  if (js.minimum !== undefined) out.minimum = js.minimum;
  if (js.maximum !== undefined) out.maximum = js.maximum;
  if (js.minItems !== undefined) out.minItems = String(js.minItems);
  if (js.maxItems !== undefined) out.maxItems = String(js.maxItems);
  if (js.items) out.items = jsonSchemaToGemini(js.items);
  if (js.properties) {
    out.properties = Object.fromEntries(Object.entries(js.properties).map(([k, v]) => [k, jsonSchemaToGemini(v)]));
    out.propertyOrdering = Object.keys(js.properties);
    out.required = js.required ?? Object.keys(js.properties);
  }
  return out;
}

const schemaCache = new WeakMap<z.ZodType, Schema>();
export function toGeminiSchema(schema: z.ZodType): Schema {
  let converted = schemaCache.get(schema);
  if (!converted) {
    converted = jsonSchemaToGemini(z.toJSONSchema(schema, { io: 'output' }) as JsonSchema);
    schemaCache.set(schema, converted);
  }
  return converted;
}

// ---- client ----

function toParts(parts: ModelPart[]): Part[] {
  return parts.map((p) =>
    'text' in p ? { text: p.text } : { inlineData: { mimeType: 'image/jpeg', data: p.jpeg.toString('base64') } },
  );
}

export type GeminiOptions = {
  apiKey: string;
  modelId: string;
  thinkingLevel?: 'MINIMAL' | 'LOW' | 'MEDIUM' | 'HIGH';
  /** Override the API host. Tests point this at a local stub server. */
  baseUrl?: string;
};

export function createGeminiClient(options: GeminiOptions): ModelClient {
  // SDK-level retries are off: the pipeline retries once itself, within the request budget.
  const ai = new GoogleGenAI({
    apiKey: options.apiKey,
    httpOptions: { retryOptions: { attempts: 1 }, ...(options.baseUrl ? { baseUrl: options.baseUrl } : {}) },
  });

  return {
    async generateJson({ systemInstruction, parts, schema, timeoutMs }) {
      const controller = new AbortController();
      let timer: NodeJS.Timeout | undefined;
      const timedOut = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new ModelError('timeout'));
        }, timeoutMs);
      });

      const config: GenerateContentConfig = {
        systemInstruction,
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: toGeminiSchema(schema),
        abortSignal: controller.signal,
        // The SDK's own timeout sits just past ours, so a slow call is always reported as 'timeout', not 'api'.
        httpOptions: { timeout: timeoutMs + 1000, retryOptions: { attempts: 1 } },
      };
      if (options.thinkingLevel) config.thinkingConfig = { thinkingLevel: ThinkingLevel[options.thinkingLevel] };

      try {
        // The race guarantees we return on time even if the SDK ignores the abort signal.
        const response = await Promise.race([
          ai.models.generateContent({
            model: options.modelId,
            contents: [{ role: 'user', parts: toParts(parts) }],
            config,
          }),
          timedOut,
        ]);

        const blockReason = response.promptFeedback?.blockReason;
        if (blockReason && blockReason !== BlockedReason.BLOCKED_REASON_UNSPECIFIED) throw new ModelError('blocked');

        const candidate = response.candidates?.[0];
        if (!candidate) throw new ModelError('empty');
        if (candidate.finishReason && BLOCKED_FINISH.has(candidate.finishReason)) throw new ModelError('blocked');
        if (candidate.finishReason === FinishReason.MAX_TOKENS) throw new ModelError('truncated');

        const text = (candidate.content?.parts ?? [])
          .filter((p) => typeof p.text === 'string' && !p.thought)
          .map((p) => p.text)
          .join('')
          .trim();
        if (!text) throw new ModelError('empty');

        try {
          return JSON.parse(text) as unknown;
        } catch {
          throw new ModelError('invalid_json');
        }
      } catch (err) {
        if (err instanceof ModelError) throw err;
        if (controller.signal.aborted) throw new ModelError('timeout');
        if (err instanceof ApiError) throw new ModelError('api', err.status);
        throw new ModelError('network');
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
