import type { z } from 'zod';

/**
 * The provider-neutral model interface. The pipeline, the routes and the tests depend only on this,
 * so the provider (Meta or Gemini) is chosen in server.ts and nothing else sees SDK or wire types.
 */

export type ModelPart = { text: string } | { jpeg: Buffer };

export type GenerateJsonRequest = {
  systemInstruction: string;
  parts: ModelPart[];
  /** Output schema. Sent to the provider for constrained decoding; the caller still validates with Zod. */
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
