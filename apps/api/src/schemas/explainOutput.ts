import { z } from 'zod';

/** What the explain model call must return (backend tab section 6). */
export const ExplainOutputSchema = z.object({
  summary: z.string().trim().min(1).max(2000),
  flags: z.array(
    z.object({
      id: z.string(),
      title: z.string().trim().min(1).max(120),
      explanation: z.string().trim().min(1).max(900),
    }),
  ),
  checklist: z.array(
    z.object({
      id: z.string(),
      text: z.string().trim().min(1).max(400),
    }),
  ),
  /** Translated key-date labels: one per supplied key date, same ids. An empty list if none were supplied. */
  keyDates: z
    .array(
      z.object({
        id: z.string(),
        label: z.string().trim().min(1).max(80),
      }),
    )
    .optional(),
});

export type ExplainOutput = z.infer<typeof ExplainOutputSchema>;
