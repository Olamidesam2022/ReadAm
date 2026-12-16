import multer from 'multer';
import { AppError, MESSAGES, type ErrorCode, type Localized } from './errors.js';

/**
 * Turns every multer (and busboy) upload error into an AppError with a specific message, and keeps the
 * multer code as `error.reason` in the JSON body so a client or log can tell the cases apart.
 * Error codes stay the ones the frontend already handles (FILE_TOO_LARGE, BAD_REQUEST, ...).
 */

type Route = 'analyze' | 'compare';

const FORM_LIMITS: Localized = {
  en: 'The upload form is not right. Send the file with only the document type and language.',
  pcm: 'The upload form no correct. Send only the file, document type and language.',
};

const MULTER_MESSAGES: Record<string, Localized> = {
  LIMIT_FIELD_VALUE: {
    en: 'A form field is too long. Send only the document type and language with the file.',
    pcm: 'One form field too long. Send only document type and language with the file.',
  },
  LIMIT_FIELD_KEY: {
    en: 'A form field name is too long.',
    pcm: 'One form field name too long.',
  },
  LIMIT_FIELD_COUNT: {
    en: 'The upload has too many form fields. Send only the document type and language with the file.',
    pcm: 'The upload get too many form fields. Send only document type and language with the file.',
  },
  LIMIT_PART_COUNT: FORM_LIMITS,
  MISSING_FIELD_NAME: FORM_LIMITS,
  INVALID_FIELD_NAME: FORM_LIMITS,
  LIMIT_FIELD_NESTING: FORM_LIMITS,
  LIMIT_FIELD_ARRAY_INDEX: FORM_LIMITS,
  STREAM_DESTROYED: {
    en: 'The upload stopped before it finished. Please try again.',
    pcm: 'The upload stop before e finish. Abeg try again.',
  },
};

const ONE_FILE: Localized = {
  en: 'Send exactly one file, in the form field named "file".',
  pcm: 'Send only one file, for the form field wey dem call "file".',
};

const NOT_A_FORM: Localized = {
  en: 'The upload could not be read. Send the file as multipart/form-data and try again.',
  pcm: 'We no fit read the upload. Send the file as multipart/form-data and try again.',
};

export function uploadError(err: unknown, route: Route): AppError {
  if (err instanceof multer.MulterError) {
    const reason = err.code;
    const make = (code: ErrorCode, message?: Localized) =>
      new AppError(code, { reason, cause: err, ...(message ? { message } : {}) });

    if (reason === 'LIMIT_FILE_SIZE') {
      return route === 'analyze' ? make('FILE_TOO_LARGE', MESSAGES.fileOver10Mb) : make('TOTAL_SIZE_EXCEEDED');
    }
    if (reason === 'LIMIT_FILE_COUNT') {
      return route === 'analyze' ? make('BAD_REQUEST', ONE_FILE) : make('TOO_MANY_FILES');
    }
    if (reason === 'LIMIT_UNEXPECTED_FILE') {
      return make('BAD_REQUEST', route === 'analyze' ? ONE_FILE : MESSAGES.compareBody);
    }
    return make('BAD_REQUEST', MULTER_MESSAGES[reason] ?? FORM_LIMITS);
  }
  // busboy: a body that is not valid multipart (no boundary, cut off, wrong content type).
  return new AppError('BAD_REQUEST', { reason: 'MALFORMED_MULTIPART', message: route === 'compare' ? MESSAGES.compareBody : NOT_A_FORM, cause: err });
}
