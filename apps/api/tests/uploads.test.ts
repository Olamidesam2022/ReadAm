import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_FILE_BYTES, MAX_FILE_MB } from '../src/pipeline/validate.js';
import { UPLOAD_HARD_LIMIT } from '../src/routes/analyze.js';
import { ErrorResponse } from '../src/schemas/contract.js';
import { buildTestApp, makeJpeg, makePdf } from './helpers.js';

let jpeg: Buffer;
beforeAll(async () => {
  jpeg = await makeJpeg();
});

function expectUploadError(res: request.Response, status: number, code: string, reason: string) {
  expect(res.status).toBe(status);
  const body = ErrorResponse.parse(res.body);
  expect(body.error).toMatchObject({ code, reason });
  expect(body.error.message.length).toBeGreaterThan(10);
}

const base = (app: Parameters<typeof request>[0]) => request(app).post('/api/analyze');

describe('upload limits', () => {
  it('allows 10 MB per file (2 MB of slack for the magic-byte check)', () => {
    expect(MAX_FILE_MB).toBe(10);
    expect(MAX_FILE_BYTES).toBe(10 * 1024 * 1024);
    expect(UPLOAD_HARD_LIMIT).toBe(12 * 1024 * 1024);
  });

  it('accepts a 9.5 MB phone-sized JPEG (size check only, the fake model reads it)', async () => {
    const { app } = buildTestApp();
    const padded = Buffer.concat([jpeg, Buffer.alloc(Math.floor(9.5 * 1024 * 1024) - jpeg.length)]);
    const res = await base(app).attach('file', padded, 'photo.jpg').field('docType', 'tenancy').field('lang', 'en');
    expect(res.status).not.toBe(413);
  });

  it('accepts a 4-page PDF', async () => {
    const { app } = buildTestApp();
    const res = await base(app).attach('file', makePdf(4), 'lease.pdf').field('docType', 'tenancy').field('lang', 'en');
    expect(res.status).toBe(200);
  });
});

describe('multer errors have a clear JSON body', () => {
  it('LIMIT_FILE_SIZE -> 413 FILE_TOO_LARGE, in Pidgin when lang comes first', async () => {
    const { app } = buildTestApp();
    const res = await base(app).field('lang', 'pcm').attach('file', Buffer.alloc(UPLOAD_HARD_LIMIT + 1), 'big.jpg');
    expectUploadError(res, 413, 'FILE_TOO_LARGE', 'LIMIT_FILE_SIZE');
    expect(res.body.error.message).toContain('10 MB');
  });

  it('LIMIT_FILE_COUNT -> 400 BAD_REQUEST', async () => {
    const { app } = buildTestApp();
    const res = await base(app).attach('file', jpeg, 'a.jpg').attach('file', jpeg, 'b.jpg');
    expectUploadError(res, 400, 'BAD_REQUEST', 'LIMIT_FILE_COUNT');
  });

  it('LIMIT_UNEXPECTED_FILE -> 400 BAD_REQUEST', async () => {
    const { app } = buildTestApp();
    const res = await base(app).attach('photo', jpeg, 'a.jpg');
    expectUploadError(res, 400, 'BAD_REQUEST', 'LIMIT_UNEXPECTED_FILE');
  });

  it('LIMIT_FIELD_VALUE -> 400 BAD_REQUEST', async () => {
    const { app } = buildTestApp();
    const res = await base(app).field('docType', 'x'.repeat(2000)).attach('file', jpeg, 'a.jpg');
    expectUploadError(res, 400, 'BAD_REQUEST', 'LIMIT_FIELD_VALUE');
  });

  it('LIMIT_FIELD_COUNT -> 400 BAD_REQUEST', async () => {
    const { app } = buildTestApp();
    let req = base(app);
    for (let i = 0; i < 11; i++) req = req.field(`f${i}`, 'x');
    expectUploadError(await req, 400, 'BAD_REQUEST', 'LIMIT_FIELD_COUNT');
  });

  it('LIMIT_PART_COUNT -> 400 BAD_REQUEST', async () => {
    const { app } = buildTestApp();
    let req = base(app);
    for (let i = 0; i < 13; i++) req = req.field('lang', 'en');
    const res = await req;
    expect(res.status).toBe(400);
    expect(['LIMIT_PART_COUNT', 'LIMIT_FIELD_COUNT']).toContain(res.body.error.reason);
  });

  it('a cut-off multipart body -> 400 BAD_REQUEST MALFORMED_MULTIPART', async () => {
    const { app } = buildTestApp();
    const res = await base(app)
      .set('Content-Type', 'multipart/form-data; boundary=XYZ')
      .send('--XYZ\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\n\r\nabc');
    expectUploadError(res, 400, 'BAD_REQUEST', 'MALFORMED_MULTIPART');
  });

  it('compare: LIMIT_FILE_COUNT -> 413 TOO_MANY_FILES', async () => {
    const { app } = buildTestApp();
    let req = request(app).post('/api/compare');
    for (let i = 0; i < 5; i++) req = req.attach('files', jpeg, `${i}.jpg`);
    expectUploadError(await req, 413, 'TOO_MANY_FILES', 'LIMIT_FILE_COUNT');
  });
});
