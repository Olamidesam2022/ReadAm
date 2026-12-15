import { pino, type DestinationStream, type Logger } from 'pino';

/**
 * Structured logger. Allowed in logs: requestId, docType, lang, step timings, error codes,
 * HTTP method, path and status. Never document text, names, file names or model output.
 */
export function createLogger(level: string, destination?: DestinationStream): Logger {
  const options = {
    level,
    base: { service: 'readam-api' },
    // A guard in case someone logs a whole request or file object by mistake.
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'body',
        'file',
        'buffer',
        'fields',
        'text',
        'originalname',
        '*.body',
        '*.file',
        '*.buffer',
        '*.fields',
        '*.originalname',
      ],
      censor: '[redacted]',
    },
  };
  return destination ? pino(options, destination) : pino(options);
}

export type { Logger };
