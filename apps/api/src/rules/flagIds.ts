/**
 * In /api/compare, flag ids must be unique across documents, so each is prefixed with its
 * document's 0-based position: "d0:S-SIG-SELLER". The frontend strips the prefix the same way.
 */
export const docFlagId = (docIndex: number, id: string): string => `d${docIndex}:${id}`;

/** The rule id without any document prefix. */
export const baseFlagId = (id: string): string => id.slice(id.lastIndexOf(':') + 1);
