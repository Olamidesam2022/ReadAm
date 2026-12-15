/**
 * Upload limits, matching apps/api. The API's 12 MB UPLOAD_HARD_LIMIT only lets it answer with a
 * clean error; 10 MB is the real limit.
 */
export const MAX_FILE_MB = 10;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
/** validate.ts MAX_PDF_PAGES. Photos combined into one PDF count too. */
export const MAX_PAGES = 4;
/** /api/compare: 2 to 4 files, 10 MB each, 25 MB in total. */
export const MAX_COMPARE_TOTAL_MB = 25;
export const MAX_COMPARE_TOTAL_BYTES = MAX_COMPARE_TOTAL_MB * 1024 * 1024;
/** A photo straight from a phone may be large: it is shrunk before upload, so allow more going in. */
export const MAX_RAW_IMAGE_BYTES = 50 * 1024 * 1024;
