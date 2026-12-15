import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildFixtures, errorStatuses } from '../scripts/fixtureData.js';
import { ERRORS } from '../src/errors.js';
import { AnalyzeResponse, ErrorResponse, ExplainResponse } from '../src/schemas/contract.js';

const root = join(import.meta.dirname, '..', 'fixtures');

function listJson(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listJson(full) : name.endsWith('.json') ? [full] : [];
  });
}

const onDisk = new Map(
  listJson(root).map((f) => [relative(root, f).replace(/\\/g, '/'), JSON.parse(readFileSync(f, 'utf8')) as unknown]),
);

describe('fixtures/', () => {
  it('is up to date with the code (run `npm run fixtures` if this fails)', () => {
    const expected = buildFixtures();
    expected.set('errors/statuses.json', errorStatuses);
    expect([...onDisk.keys()].sort()).toEqual([...expected.keys()].sort());
    for (const [path, body] of expected) expect(onDisk.get(path), path).toEqual(body);
  });

  it('has the four result scenarios in English and Pidgin', () => {
    for (const name of ['flagged-tenancy', 'flagged-sale', 'clean-tenancy', 'partial']) {
      for (const suffix of ['', '.pcm']) {
        const body = AnalyzeResponse.parse(onDisk.get(`${name}${suffix}.json`));
        expect(body.lang).toBe(suffix ? 'pcm' : 'en');
        ExplainResponse.parse(onDisk.get(`explain/${name}${suffix}.json`));
      }
    }
  });

  it('has one fixture per error code, in both languages', () => {
    for (const code of Object.keys(ERRORS)) {
      for (const suffix of ['', '.pcm']) {
        expect(ErrorResponse.parse(onDisk.get(`errors/${code}${suffix}.json`)).error.code).toBe(code);
      }
    }
  });

  it('partial result has more than 3 null fields (frontend shows the partial banner)', () => {
    const body = AnalyzeResponse.parse(onDisk.get('partial.json'));
    const nulls = Object.values(body.fields).filter((f) => typeof f === 'object' && f !== null && 'value' in f && f.value === null);
    expect(nulls.length).toBeGreaterThan(3);
    expect(body.readQuality).toBe('poor');
  });

  it('clean tenancy has no high flags', () => {
    const body = AnalyzeResponse.parse(onDisk.get('clean-tenancy.json'));
    expect(body.flags.filter((f) => f.severity === 'high')).toEqual([]);
  });
});
