export const docFlagId = (docIndex: number, id: string): string => `d${docIndex}:${id}`;

export const baseFlagId = (id: string): string => id.slice(id.lastIndexOf(':') + 1);
