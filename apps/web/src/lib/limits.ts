/**
 * Upload limits, matching apps/api. The API's 12 MB UPLOAD_HARD_LIMIT only lets it answer with a
 * clean error; 10 MB is the real limit.
 */
export const MAX_FILE_MB = 10;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
export const MAX_PAGES = 4;
export const MAX_COMPARE_TOTAL_MB = 25;
export const MAX_COMPARE_TOTAL_BYTES = MAX_COMPARE_TOTAL_MB * 1024 * 1024;
export const MAX_RAW_IMAGE_BYTES = 50 * 1024 * 1024;
