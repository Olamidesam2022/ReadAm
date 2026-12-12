import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { ERRORS, type ErrorCode } from '../src/errors.js';
import { AnalyzeResponse, ErrorResponse, ExplainResponse } from '../src/schemas/contract.js';
import { buildFixtures } from './fixtureData.js';

/**
 * Writes openapi.json (OpenAPI 3.1) for Apidog, Postman or Swagger UI. Schemas come from the Zod
 * contract and examples from the generated fixtures, so the spec matches the live API.
 * Run with `npm run openapi`.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixtures = buildFixtures();
const fx = (path: string) => {
  const body = fixtures.get(path);
  if (body === undefined) throw new Error(`missing fixture ${path}`);
  return body;
};
const schema = (s: z.ZodType) => {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(s, { io: 'output' }) as Record<string, unknown>;
  return rest;
};

const errorExamples = (codes: ErrorCode[]) =>
  Object.fromEntries(
    codes.flatMap((code) => [
      [code, { summary: `${code} (English)`, value: fx(`errors/${code}.json`) }],
      [`${code}_pcm`, { summary: `${code} (Pidgin)`, value: fx(`errors/${code}.pcm.json`) }],
    ]),
  );

const errorResponse = (description: string, codes: ErrorCode[], extra: Record<string, unknown> = {}) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' }, examples: errorExamples(codes) } },
  ...extra,
});

const requestIdHeader = {
  'X-Request-Id': { description: 'The requestId of this request', schema: { type: 'string' } },
};

const spec = {
  openapi: '3.1.0',
  info: {
    title: 'ReadAm API',
    version: '1.0.0',
    description:
      'Explains tenancy agreements and receipts of sale. AI extracts, rules decide, AI explains. ' +
      'Response shapes follow PRD section 7. Errors are { error: { code, message, retryable }, requestId? }.',
  },
  servers: [{ url: 'http://localhost:8080', description: 'Local' }],
  tags: [{ name: 'ReadAm' }],
  paths: {
    '/health': {
      get: {
        tags: ['ReadAm'],
        operationId: 'health',
        summary: 'Health check',
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { status: { const: 'ok' } }, required: ['status'] },
                example: { status: 'ok' },
              },
            },
          },
        },
      },
    },
    '/api/analyze': {
      post: {
        tags: ['ReadAm'],
        operationId: 'analyze',
        summary: 'Analyse a document',
        description:
          'Validation order: rate limit (429), file present and non-empty (415), real type by magic bytes (415), ' +
          'size up to 10 MB (413), PDF up to 4 pages (413), docType and lang enums (400).',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file', 'docType', 'lang'],
                properties: {
                  file: { type: 'string', format: 'binary', description: 'JPG, PNG, HEIC/HEIF or PDF. Max 10 MB, max 4 pages.' },
                  docType: { type: 'string', enum: ['tenancy', 'sale'], example: 'tenancy' },
                  lang: { type: 'string', enum: ['en', 'pcm'], example: 'en' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Full result',
            headers: requestIdHeader,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AnalyzeResponse' },
                examples: {
                  flaggedTenancy: { summary: 'Flagged tenancy (sample A)', value: fx('flagged-tenancy.json') },
                  flaggedTenancyPcm: { summary: 'Flagged tenancy, Pidgin', value: fx('flagged-tenancy.pcm.json') },
                  flaggedSale: { summary: 'Flagged sale (sample C)', value: fx('flagged-sale.json') },
                  flaggedSalePcm: { summary: 'Flagged sale, Pidgin', value: fx('flagged-sale.pcm.json') },
                  cleanTenancy: { summary: 'Clean tenancy (sample E)', value: fx('clean-tenancy.json') },
                  partial: { summary: 'Partial result, poor read quality', value: fx('partial.json') },
                },
              },
            },
          },
          400: errorResponse('docType or lang outside its enum', ['BAD_REQUEST']),
          413: errorResponse('Over 10 MB or over 4 pages', ['FILE_TOO_LARGE']),
          415: errorResponse('Missing, empty, unsupported or corrupt file', ['BAD_FILE_TYPE']),
          422: errorResponse('Unreadable image or wrong document type', ['UNREADABLE_IMAGE', 'WRONG_DOC_TYPE']),
          429: errorResponse('Over the hourly limit', ['RATE_LIMITED'], {
            headers: { 'Retry-After': { description: 'Seconds until the limit resets', schema: { type: 'integer' } } },
          }),
          500: errorResponse('Unhandled error', ['INTERNAL_ERROR']),
          502: errorResponse('Model call failed or timed out', ['MODEL_FAILURE']),
        },
      },
    },
    '/api/explain': {
      post: {
        tags: ['ReadAm'],
        operationId: 'explain',
        summary: 'Re-explain a cached result in another language',
        description: 'Re-runs only the explain step. Results are kept for 10 minutes after /api/analyze.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['requestId', 'lang'],
                properties: {
                  requestId: { type: 'string', pattern: '^[A-Za-z0-9_-]+$', maxLength: 64 },
                  lang: { type: 'string', enum: ['en', 'pcm'] },
                },
              },
              example: { requestId: '{{requestId}}', lang: 'pcm' },
            },
          },
        },
        responses: {
          200: {
            description: 'Summary, flags and checklist in the requested language',
            headers: requestIdHeader,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ExplainResponse' },
                examples: {
                  tenancyPcm: { summary: 'Flagged tenancy, Pidgin', value: fx('explain/flagged-tenancy.pcm.json') },
                  tenancyEn: { summary: 'Flagged tenancy, English', value: fx('explain/flagged-tenancy.json') },
                },
              },
            },
          },
          400: errorResponse('Malformed body', ['BAD_REQUEST']),
          410: errorResponse('requestId no longer held in memory', ['REQUEST_EXPIRED']),
          429: errorResponse('Over the hourly limit', ['RATE_LIMITED']),
        },
      },
    },
  },
  components: {
    schemas: {
      AnalyzeResponse: schema(AnalyzeResponse),
      ExplainResponse: schema(ExplainResponse),
      ErrorResponse: {
        ...schema(ErrorResponse),
        properties: {
          ...(schema(ErrorResponse).properties as object),
          error: {
            type: 'object',
            required: ['code', 'message', 'retryable'],
            properties: {
              code: { type: 'string', enum: Object.keys(ERRORS) },
              message: { type: 'string' },
              retryable: { type: 'boolean' },
            },
          },
        },
      },
    },
  },
};

writeFileSync(join(root, 'openapi.json'), `${JSON.stringify(spec, null, 2)}\n`);
console.log('Wrote openapi.json');
