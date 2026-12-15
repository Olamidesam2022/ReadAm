import { z } from 'zod';

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: positiveInt(8080),

  /** Which model API to call. */
  MODEL_PROVIDER: z.enum(['meta', 'gemini']).default('meta'),
  /** Meta Model API key (MODEL_PROVIDER=meta). Server only. Never sent to the client or written to logs. */
  MODEL_API_KEY: z.string().trim().min(1).optional(),
  /** Gemini API key (MODEL_PROVIDER=gemini). Server only. Never sent to the client or written to logs. */
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  /** Unset = the provider's default: muse-spark-1.3 for meta, gemini-3.8-flash for gemini. */
  MODEL_ID: z.string().trim().min(1).optional(),
  /** Meta reasoning effort. Higher is slower and costs more output tokens. */
  MODEL_REASONING_EFFORT: z.enum(['minimal', 'low', 'medium', 'high', 'xhigh', 'max']).default('low'),
  /** Gemini thinking level. */
  MODEL_THINKING_LEVEL: z.enum(['MINIMAL', 'LOW', 'MEDIUM', 'HIGH']).default('LOW'),

  /** Comma-separated list. The PRD expects exactly one: the frontend origin. */
  FRONTEND_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),

  RATE_LIMIT_PER_HOUR: positiveInt(10),
  EXPLAIN_RATE_LIMIT_PER_HOUR: positiveInt(60),
  /** /api/compare runs up to 4 extractions per request, so it has its own, tighter limit. */
  COMPARE_RATE_LIMIT_PER_HOUR: positiveInt(5),
  MESSAGE_RATE_LIMIT_PER_HOUR: positiveInt(30),
  RESULT_TTL_SECONDS: positiveInt(600),
  RESULT_CACHE_MAX: positiveInt(500),
  MODEL_TIMEOUT_MS: positiveInt(25_000),
  REQUEST_TIMEOUT_MS: positiveInt(45_000),
  /** Whole-request budget for /api/compare. The client waits 120 s after the upload. */
  COMPARE_TIMEOUT_MS: positiveInt(100_000),

  /** Express "trust proxy" value. 1 = one proxy hop (Render, Railway). Use "false" when exposed directly. */
  TRUST_PROXY: z.string().trim().default('1'),
  /** Variance-of-Laplacian blur threshold for photos. 0 disables the pre-model blur check. */
  BLUR_THRESHOLD: z.coerce.number().min(0).default(0),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export const DEFAULT_MODEL_IDS = { meta: 'muse-spark-1.3', gemini: 'gemini-3.8-flash' } as const;

export type Env = Omit<z.infer<typeof EnvSchema>, 'MODEL_ID'> & { MODEL_ID: string; frontendOrigins: string[] };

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
    MODEL_ID: parsed.data.MODEL_ID ?? DEFAULT_MODEL_IDS[parsed.data.MODEL_PROVIDER],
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
