import { z } from 'zod';

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: positiveInt(8080),

  MODEL_PROVIDER: z.enum(['meta', 'gemini']).default('meta'),
  MODEL_API_KEY: z.string().trim().min(1).optional(),
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  MODEL_ID: z.string().trim().min(1).optional(),
  MODEL_REASONING_EFFORT: z.enum(['minimal', 'low', 'medium', 'high', 'xhigh', 'max']).default('low'),
  MODEL_THINKING_LEVEL: z.enum(['MINIMAL', 'LOW', 'MEDIUM', 'HIGH']).default('LOW'),

  FRONTEND_ORIGIN: z.string().trim().min(1).default('http://localhost:5173'),

  RATE_LIMIT_PER_HOUR: positiveInt(10),
  EXPLAIN_RATE_LIMIT_PER_HOUR: positiveInt(60),
  COMPARE_RATE_LIMIT_PER_HOUR: positiveInt(5),
  MESSAGE_RATE_LIMIT_PER_HOUR: positiveInt(30),
  RESULT_TTL_SECONDS: positiveInt(600),
  RESULT_CACHE_MAX: positiveInt(500),
  MODEL_TIMEOUT_MS: positiveInt(25_000),
  REQUEST_TIMEOUT_MS: positiveInt(45_000),
  COMPARE_TIMEOUT_MS: positiveInt(100_000),

  TRUST_PROXY: z.string().trim().default('1'),
  BLUR_THRESHOLD: z.coerce.number().min(0).default(0),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export const DEFAULT_MODEL_IDS = { meta: 'muse-spark-1.3', gemini: 'gemini-3.8-flash' } as const;

export type Env = Omit<z.infer<typeof EnvSchema>, 'MODEL_ID'> & { MODEL_ID: string; frontendOrigins: string[] };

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

export function trustProxyValue(raw: string): boolean | number | string {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
}
