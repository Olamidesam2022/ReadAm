export const MOCK_SCENARIOS = [
  'FLAGGED_TENANCY',
  'FLAGGED_SALE',
  'CLEAN',
  'PARTIAL',
  'EMPTY_FLAGS',
  'EMPTY_CHECKLIST',
  'SLOW',
  'SLOW_NOTICE',
  'TIMEOUT',
  'BAD_FILE_TYPE',
  'FILE_TOO_LARGE',
  'TOO_MANY_PAGES',
  'UNREADABLE_IMAGE',
  'WRONG_DOC_TYPE',
  'RATE_LIMITED',
  'MODEL_FAILURE',
  'REQUEST_EXPIRED',
  'INTERNAL_ERROR',
  'INVALID_RESPONSE',
  'NETWORK_ERROR',
  'EXPLAIN_FAIL',
  'CAMERA_DENIED',
  'COPY_FAIL',
  'OFFLINE',
] as const;

export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export function isMockScenario(value: string): value is MockScenario {
  return (MOCK_SCENARIOS as readonly string[]).includes(value);
}
