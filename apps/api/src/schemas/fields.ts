import { z } from 'zod';

export const TextField = z.object({
  value: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  sourceText: z.string().nullable(),
});

export const SignatureField = z.object({
  present: z.boolean(),
  confidence: z.number().min(0).max(1),
});

export const ReadQuality = z.enum(['good', 'poor', 'unreadable']);

export const DocType = z.enum(['tenancy', 'sale']);
export const CompareDocType = z.enum(['tenancy', 'sale', 'survey_plan', 'authority_letter']);
export const LangSchema = z.enum(['en', 'pcm']);

export type TextField = z.infer<typeof TextField>;
export type SignatureField = z.infer<typeof SignatureField>;
export type DocType = z.infer<typeof DocType>;
export type CompareDocType = z.infer<typeof CompareDocType>;

export const text = (description: string) => TextField.describe(description);
export const signature = (description: string) => SignatureField.describe(description);
