import sharp from 'sharp';
import { createApp, createCache, type AppContext } from '../src/app.js';
import { loadEnv } from '../src/env.js';
import { ModelError, type GenerateJsonRequest, type ModelClient } from '../src/llm/gemini.js';
import { createLogger } from '../src/logger.js';
import { ExplainOutputSchema } from '../src/schemas/explainOutput.js';
import { tenancyExtraction, sampleATenancyFields } from './samples.js';

export function testEnv(overrides: Record<string, string> = {}) {
  return loadEnv({
    NODE_ENV: 'test',
    GEMINI_API_KEY: 'test-key',
    LOG_LEVEL: 'info',
    TRUST_PROXY: 'false',
    RATE_LIMIT_PER_HOUR: '1000',
    FRONTEND_ORIGIN: 'https://readam.example',
    ...overrides,
  });
}

/** A logger whose output lines are kept in memory, so tests can search them. */
export function captureLogger() {
  const lines: string[] = [];
  const logger = createLogger('info', { write: (line: string) => void lines.push(line) });
  return { logger, lines };
}

type Step = unknown | Error | ((req: GenerateJsonRequest) => unknown);

export type FakeModelOptions = {
  /** Extraction replies, one per call; the last one repeats. */
  extract?: Step[];
  /** Explain replies, one per call; the last one repeats. Default: a valid reply built from the payload. */
  explain?: Step[];
  delayMs?: number;
};

/** Builds a valid explain reply from the payload the pipeline sends, like a well-behaved model would. */
export function validExplainReply(req: GenerateJsonRequest): unknown {
  const first = req.parts[0];
  const text = first && 'text' in first ? first.text : '';
  const json = text.slice(text.indexOf('<analysis>') + '<analysis>'.length, text.indexOf('</analysis>'));
  const payload = JSON.parse(json) as {
    language: string;
    flags: Array<{ id: string; defaultTitle: string; suggestedQuestion: string }>;
    checklist: Array<{ id: string; text: string }>;
  };
  const pcm = payload.language === 'Nigerian Pidgin';
  return {
    summary: pcm ? 'Dis na tenancy agreement.' : 'This is a tenancy agreement.',
    flags: payload.flags.map((f) => ({
      id: f.id,
      title: pcm ? `${f.defaultTitle} (pcm)` : f.defaultTitle,
      explanation: `${pcm ? 'Wetin e mean.' : 'What it means.'} Ask: ${f.suggestedQuestion}`,
    })),
    checklist: payload.checklist.map((c) => ({ id: c.id, text: pcm ? `${c.text} (pcm)` : c.text })),
  };
}

export function fakeModel(options: FakeModelOptions = {}) {
  const calls: GenerateJsonRequest[] = [];
  const counters = { extract: 0, explain: 0 };
  const client: ModelClient = {
    async generateJson(req) {
      calls.push(req);
      if (options.delayMs) await new Promise((r) => setTimeout(r, options.delayMs));
      const kind = req.schema === ExplainOutputSchema ? 'explain' : 'extract';
      const steps = kind === 'explain' ? (options.explain ?? [validExplainReply]) : (options.extract ?? [tenancyExtraction(sampleATenancyFields())]);
      const step = steps[Math.min(counters[kind]++, steps.length - 1)];
      if (step instanceof Error) throw step;
      return typeof step === 'function' ? (step as (r: GenerateJsonRequest) => unknown)(req) : structuredClone(step);
    },
  };
  return { client, calls, counters };
}

export const modelDown = () => new ModelError('api', 503);

export function buildTestApp(options: { env?: Record<string, string>; model?: FakeModelOptions } = {}) {
  const env = testEnv(options.env);
  const { logger, lines } = captureLogger();
  const model = fakeModel(options.model);
  const cache = createCache(env);
  const ctx: AppContext = { env, model: model.client, cache, logger };
  return { app: createApp(ctx), env, model, cache, logLines: lines };
}

// ---- files ----

export function makeJpeg(width = 800, height = 600): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: '#ffffff' } })
    .composite([
      {
        input: Buffer.from(
          `<svg width="${width}" height="${height}"><text x="40" y="80" font-size="36">TENANCY AGREEMENT</text></svg>`,
        ),
      },
    ])
    .jpeg()
    .toBuffer();
}

export function makePng(): Promise<Buffer> {
  return sharp({ create: { width: 300, height: 200, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .png()
    .toBuffer();
}

/** A small but valid PDF with the given number of pages. */
export function makePdf(pageCount: number): Buffer {
  const objects: string[] = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  const kids: number[] = [];
  let next = 4;
  for (let i = 0; i < pageCount; i++) {
    const pageId = next++;
    const contentId = next++;
    kids.push(pageId);
    const stream = `BT /F1 24 Tf 72 760 Td (Tenancy agreement page ${i + 1}) Tj ET`;
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  }
  objects[2] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${pageCount} >>`;

  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefAt = out.length;
  out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) out += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}
