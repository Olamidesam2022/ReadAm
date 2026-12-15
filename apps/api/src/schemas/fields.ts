import { z } from 'zod';

/** Backend tab section 5: every text field is { value, confidence, sourceText }. */
export const TextField = z.object({
  value: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  sourceText: z.string().nullable(),
});

/** Signature fields are { present, confidence }. */
export const SignatureField = z.object({
  present: z.boolean(),
  confidence: z.number().min(0).max(1),
});

export const ReadQuality = z.enum(['good', 'poor', 'unreadable']);

export const DocType = z.enum(['tenancy', 'sale']);
export const LangSchema = z.enum(['en', 'pcm']);

export type TextField = z.infer<typeof TextField>;
export type SignatureField = z.infer<typeof SignatureField>;
export type DocType = z.infer<typeof DocType>;

export const text = (description: string) => TextField.describe(description);
export const signature = (description: string) => SignatureField.describe(description);
