/**
 * Error codes, HTTP statuses and user-safe messages: PRD main section 7 and backend tab section 7.
 * Every error response has the shape { error: { code, message, retryable }, requestId? }.
 */

export type Lang = 'en' | 'pcm';
export type Localized = Record<Lang, string>;

type ErrorDef = { status: number; retryable: boolean; message: Localized };

export const ERRORS = {
  BAD_FILE_TYPE: {
    status: 415,
    retryable: false,
    message: {
      en: 'This file type is not supported. Use JPG, PNG or PDF.',
      pcm: 'We no fit read this kind file. Use JPG, PNG or PDF.',
    },
  },
  FILE_TOO_LARGE: {
    status: 413,
    retryable: false,
    message: {
      en: 'This file is too large.',
      pcm: 'This file too big.',
    },
  },
  UNREADABLE_IMAGE: {
    status: 422,
    retryable: true,
    message: {
      en: 'The photo is too blurry to read. Please retake it.',
      pcm: 'The picture no clear reach to read. Abeg snap am again.',
    },
  },
  WRONG_DOC_TYPE: {
    status: 422,
    retryable: false,
    message: {
      en: 'This does not look like the document type you chose.',
      pcm: 'This one no resemble the kind document wey you choose.',
    },
  },
  /** /api/compare only: more than 4 files. */
  TOO_MANY_FILES: {
    status: 413,
    retryable: false,
    message: {
      en: 'You can compare up to 4 documents at a time.',
      pcm: 'You fit compare only 4 documents at once.',
    },
  },
  /** /api/compare only: the files add up to more than 25 MB. */
  TOTAL_SIZE_EXCEEDED: {
    status: 413,
    retryable: false,
    message: {
      en: 'These files are too large together. The limit is 25 MB in total.',
      pcm: 'All these files together too big. E no suppose pass 25 MB.',
    },
  },
  RATE_LIMITED: {
    status: 429,
    retryable: true,
    message: {
      en: 'Too many requests. Please try again later.',
      pcm: 'Too many requests don come. Abeg try again later.',
    },
  },
  MODEL_FAILURE: {
    status: 502,
    retryable: true,
    message: {
      en: 'Something went wrong on our side. Please try again.',
      pcm: 'Something spoil for our side. Abeg try again.',
    },
  },
  REQUEST_EXPIRED: {
    status: 410,
    retryable: false,
    message: {
      en: 'This result has expired. Please upload the document again.',
      pcm: 'This result don expire. Abeg upload the document again.',
    },
  },
  INTERNAL_ERROR: {
    status: 500,
    retryable: true,
    message: {
      en: 'Something went wrong on our side. Please try again.',
      pcm: 'Something spoil for our side. Abeg try again.',
    },
  },
  /** Not in the PRD table: malformed body or docType/lang outside their enums (backend tab section 3, step 6). */
  BAD_REQUEST: {
    status: 400,
    retryable: false,
    message: {
      en: 'Something in the request is not right. Choose a document type and language, then try again.',
      pcm: 'Something no correct for the request. Choose document type and language, then try again.',
    },
  },
  NOT_FOUND: {
    status: 404,
    retryable: false,
    message: {
      en: 'This address does not exist.',
      pcm: 'This address no dey.',
    },
  },
} as const satisfies Record<string, ErrorDef>;

export type ErrorCode = keyof typeof ERRORS;

/** Message variants used for specific failures within one code. */
export const MESSAGES = {
  tooManyPages: {
    en: 'This PDF has too many pages. Upload a document of 4 pages or fewer.',
    pcm: 'This PDF get too many pages. Upload document wey no pass 4 pages.',
  },
  fileOver10Mb: {
    en: 'This file is too large. The limit is 10 MB.',
    pcm: 'This file too big. E no suppose pass 10 MB.',
  },
  explainBody: {
    en: 'The request must include a requestId and a language (en or pcm).',
    pcm: 'The request suppose get requestId and language (en or pcm).',
  },
  compareBody: {
    en: 'Send 2 to 4 files, each with a document type, and a language (en or pcm).',
    pcm: 'Send 2 to 4 files, each one with document type, and language (en or pcm).',
  },
  messageBody: {
    en: 'The request must include a requestId, at least one flag id from that result, a recipient, a channel, a tone and a language.',
    pcm: 'The request suppose get requestId, at least one flag id from that result, recipient, channel, tone and language.',
  },
} as const satisfies Record<string, Localized>;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly retryable: boolean;
  readonly localizedMessage: Localized;
  /** Optional machine-readable detail, such as the multer code (LIMIT_FILE_SIZE). Sent as error.reason. */
  readonly reason: string | undefined;

  constructor(code: ErrorCode, options: { message?: Localized; cause?: unknown; reason?: string } = {}) {
    super(code, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'AppError';
    this.code = code;
    this.status = ERRORS[code].status;
    this.retryable = ERRORS[code].retryable;
    this.localizedMessage = options.message ?? ERRORS[code].message;
    this.reason = options.reason;
  }
}

export type ErrorBody = {
  error: { code: ErrorCode; message: string; retryable: boolean; reason?: string };
  requestId?: string;
};

export function errorBody(
  code: ErrorCode,
  lang: Lang = 'en',
  requestId?: string,
  message: Localized = ERRORS[code].message,
  reason?: string,
): ErrorBody {
  const body: ErrorBody = { error: { code, message: message[lang], retryable: ERRORS[code].retryable } };
  if (reason) body.error.reason = reason;
  if (requestId) body.requestId = requestId;
  return body;
}

export function langOrDefault(value: unknown): Lang {
  return value === 'pcm' ? 'pcm' : 'en';
}
