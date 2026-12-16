import { z } from 'zod';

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
