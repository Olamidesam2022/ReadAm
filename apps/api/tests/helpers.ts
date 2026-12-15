import sharp from 'sharp';
import { createApp, createCache, type AppContext } from '../src/app.js';
import { loadEnv } from '../src/env.js';
import { ModelError, type GenerateJsonRequest, type ModelClient } from '../src/llm/model.js';
import { createLogger } from '../src/logger.js';
import { CompareExplainOutputSchema } from '../src/pipeline/compareExplain.js';
import { MessageOutputSchema } from '../src/pipeline/message.js';
import type { CompareDocType } from '../src/schemas/fields.js';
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
  /** Compare explain replies. Default: a valid reply built from the payload. */
  compareExplain?: Step[];
  /** Message replies. Default: a valid reply built from the payload. */
  message?: Step[];
  delayMs?: number;
};

type ModelCallKind = 'extract' | 'explain' | 'compareExplain' | 'message';

/** The JSON a pipeline step put between <tag> and </tag> in its first text part. */
export function payloadOf<T>(req: GenerateJsonRequest, tag: string): T {
  const first = req.parts[0];
  const text = first && 'text' in first ? first.text : '';
  return JSON.parse(text.slice(text.indexOf(`<${tag}>`) + tag.length + 2, text.indexOf(`</${tag}>`))) as T;
}

/** The document type an extraction call is for, read from the prompt sent with the images. */
export function extractionDocType(req: GenerateJsonRequest): CompareDocType {
  const first = req.parts[0];
  const text = first && 'text' in first ? first.text : '';
  if (text.includes('power of attorney')) return 'authority_letter';
  if (text.includes('survey plan')) return 'survey_plan';
  if (text.includes('receipt of sale')) return 'sale';
  return 'tenancy';
}

/** An extraction step that answers by document type: compare extracts in parallel, so call order is not fixed. */
export const extractByType =
  (replies: Partial<Record<CompareDocType, unknown | Error>>) =>
  (req: GenerateJsonRequest): unknown => {
    const reply = replies[extractionDocType(req)];
    if (reply instanceof Error) throw reply;
    if (reply === undefined) throw new Error(`no fake extraction for ${extractionDocType(req)}`);
    return structuredClone(reply);
  };

export function validCompareExplainReply(req: GenerateJsonRequest): unknown {
  const payload = payloadOf<{
    language: string;
    documents: Array<{ flags: Array<{ id: string; defaultTitle: string; suggestedQuestion: string | null }> }>;
    comparisons: Array<{ id: string; defaultTitle: string; defaultExplanation: string }>;
    checklist: Array<{ id: string; text: string }>;
  }>(req, 'comparison');
  const pcm = payload.language === 'Nigerian Pidgin';
  return {
    summary: pcm ? 'Dis na comparison.' : 'This is a comparison.',
    flags: payload.documents.flatMap((d) =>
      d.flags.map((f) => ({
        id: f.id,
        title: pcm ? `${f.defaultTitle} (pcm)` : f.defaultTitle,
        explanation: `${pcm ? 'Wetin e mean.' : 'What it means.'} Ask: ${f.suggestedQuestion ?? 'Can you explain?'}`,
      })),
    ),
    comparisons: payload.comparisons.map((c) => ({
      id: c.id,
      title: pcm ? `${c.defaultTitle} (pcm)` : c.defaultTitle,
      explanation: c.defaultExplanation,
    })),
    checklist: payload.checklist.map((c) => ({ id: c.id, text: pcm ? `${c.text} (pcm)` : c.text })),
  };
}

export function validMessageReply(req: GenerateJsonRequest): unknown {
  const payload = payloadOf<{
    channel: string;
    recipientName: string | null;
    topics: Array<{ title: string; suggestedQuestion: string | null }>;
  }>(req, 'request');
  const asks = payload.topics.map((t) => t.suggestedQuestion ?? `Can you explain the ${t.title.toLowerCase()}?`);
  return {
    subject: payload.channel === 'email' ? 'Questions about the agreement' : null,
    body: `Hello${payload.recipientName ? ` ${payload.recipientName}` : ''}. ${asks.join(' ')} Thank you.`,
  };
}

const DEFAULT_STEPS: Record<Exclude<ModelCallKind, 'extract'>, Step[]> = {
  explain: [(req: GenerateJsonRequest) => validExplainReply(req)],
  compareExplain: [validCompareExplainReply],
  message: [validMessageReply],
};

function callKind(req: GenerateJsonRequest): ModelCallKind {
  if (req.schema === ExplainOutputSchema) return 'explain';
  if (req.schema === CompareExplainOutputSchema) return 'compareExplain';
  if (req.schema === MessageOutputSchema) return 'message';
  return 'extract';
}

/** Builds a valid explain reply from the payload the pipeline sends, like a well-behaved model would. */
export function validExplainReply(req: GenerateJsonRequest): unknown {
  const payload = payloadOf<{
    language: string;
    flags: Array<{ id: string; defaultTitle: string; suggestedQuestion: string }>;
    checklist: Array<{ id: string; text: string }>;
    keyDates: Array<{ id: string; label: string }>;
  }>(req, 'analysis');
  const pcm = payload.language === 'Nigerian Pidgin';
  return {
    keyDates: payload.keyDates.map((k) => ({ id: k.id, label: pcm ? `${k.label} (pcm)` : k.label })),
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
  const counters: Record<ModelCallKind, number> = { extract: 0, explain: 0, compareExplain: 0, message: 0 };
  const client: ModelClient = {
    async generateJson(req) {
      calls.push(req);
      if (options.delayMs) await new Promise((r) => setTimeout(r, options.delayMs));
      const kind = callKind(req);
      const steps = kind === 'extract' ? (options.extract ?? [tenancyExtraction(sampleATenancyFields())]) : (options[kind] ?? DEFAULT_STEPS[kind]);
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
