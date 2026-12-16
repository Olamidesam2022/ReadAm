import type { z } from 'zod';

export type ModelPart = { text: string } | { jpeg: Buffer };

export type GenerateJsonRequest = {
  systemInstruction: string;
  parts: ModelPart[];
  schema: z.ZodType;
  timeoutMs: number;
};

export interface ModelClient {
  generateJson(request: GenerateJsonRequest): Promise<unknown>;
}

export type ModelErrorKind = 'timeout' | 'api' | 'blocked' | 'empty' | 'truncated' | 'invalid_json' | 'network';

export class ModelError extends Error {
  constructor(
    readonly kind: ModelErrorKind,
    readonly status?: number,
  ) {
    super(`model_${kind}`);
    this.name = 'ModelError';
  }
}
