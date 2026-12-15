/** Browsers cut off long utterances, so nothing longer than this is spoken in one go. */
const MAX_CHARS = 220;

// "Mr E. Okon" and "No. 4" are not the end of a sentence.
const ABBREVIATION = /(?:^|[\s("“])(?:Mr|Mrs|Ms|Dr|Prof|Chief|Engr|Barr|Alh|St|No|Nos|Ltd|Co|vs|etc|[A-Z])\.$/;

function splitLong(sentence: string): string[] {
  const parts: string[] = [];
  let rest = sentence;
  while (rest.length > MAX_CHARS) {
    const window = rest.slice(0, MAX_CHARS);
    const comma = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; '), window.lastIndexOf(': '));
    const space = window.lastIndexOf(' ');
    const at = comma > MAX_CHARS * 0.4 ? comma + 2 : space > 0 ? space + 1 : MAX_CHARS;
    parts.push(rest.slice(0, at));
    rest = rest.slice(at);
  }
  if (rest) parts.push(rest);
  return parts;
}

/** Splits text into sentences. Joining the result gives back exactly the same text. */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let current = '';
  for (const piece of text.match(/[^.!?]*[.!?]+["'”’)]*\s*|[^.!?]+$/g) ?? [text]) {
    current += piece;
    // A break needs a space after it, so "4.5" and "readam.ng" stay whole.
    if (/\s$/.test(piece) && !ABBREVIATION.test(current.trimEnd())) {
      sentences.push(current);
      current = '';
    }
  }
  if (current) sentences.push(current);
  return sentences.flatMap(splitLong).filter((s) => s.length > 0);
}
