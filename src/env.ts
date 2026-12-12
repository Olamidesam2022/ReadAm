import { z } from 'zod';

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: positiveInt(8080),

  /** Server only. Never sent to the client or written to logs. */
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  MODEL_ID: z.string().trim().min(1).default('gemini-3.8-flash'),
  /** Optional Gemini thinking level (MINIMAL, LOW, MEDIUM, HIGH). Unset = model default. */
  MODEL_THINKING_LEVEL: z.enum(['MINIMAL', 'LOW', 'MEDIUM', 'HIGH']).default('LOW'),

  /** Comma-separated list. The PRD expects exactly one: the frontend origin. */
  FRONTEND_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),

  RATE_LIMIT_PER_HOUR: positiveInt(10),
  EXPLAIN_RATE_LIMIT_PER_HOUR: positiveInt(60),
  RESULT_TTL_SECONDS: positiveInt(600),
  RESULT_CACHE_MAX: positiveInt(500),
  MODEL_TIMEOUT_MS: positiveInt(25_000),
  REQUEST_TIMEOUT_MS: positiveInt(45_000),

  /** Express "trust proxy" value. 1 = one proxy hop (Render, Railway). Use "false" when exposed directly. */
  TRUST_PROXY: z.string().trim().default('1'),
  /** Variance-of-Laplacian blur threshold for photos. 0 disables the pre-model blur check. */
  BLUR_THRESHOLD: z.coerce.number().min(0).default(0),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type Env = z.infer<typeof EnvSchema> & { frontendOrigins: string[] };

/** Parses environment variables. Empty strings count as unset, so `.env` placeholders fall back to defaults. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ''),
  );
  const parsed = EnvSchema.safeParse(cleaned);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${problems}`);
  }
  return {
    ...parsed.data,
    frontendOrigins: parsed.data.FRONTEND_ORIGIN.split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean),
  };
}

/** Converts TRUST_PROXY into the value Express expects. */
export function trustProxyValue(raw: string): boolean | number | string {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
}
