/**
 * Gemini's `streamGenerateContent?alt=sse` replies as `data: {json}` lines. This is the one parser
 * for them: feed it text in arbitrary slices (a line may be cut anywhere) and it reports each
 * text piece as its line completes.
 */

/** The text of the first candidate part in a Gemini response body, or '' when it has none. */
export function candidateText(data: unknown): string {
  if (typeof data !== 'object' || data === null) return '';
  const candidates = (data as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates)) return '';
  const parts = (candidates[0] as { content?: { parts?: unknown } } | undefined)?.content?.parts;
  if (!Array.isArray(parts)) return '';
  const text = (parts[0] as { text?: unknown } | undefined)?.text;
  return typeof text === 'string' ? text : '';
}

export interface SseTextParser {
  /** Adds the next slice of the stream */
  push: (chunk: string) => void;
  /** Handles a final line that had no trailing newline */
  end: () => void;
}

export function createSseTextParser(onText: (piece: string) => void): SseTextParser {
  let buffer = '';

  const handleLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data: ')) return;
    let data: unknown;
    try {
      data = JSON.parse(trimmed.slice(6));
    } catch {
      // A malformed event (or the keep-alive) carries no text; the rest of the stream is fine
      return;
    }
    const piece = candidateText(data);
    if (piece) onText(piece);
  };

  return {
    push(chunk) {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(handleLine);
    },
    end() {
      const rest = buffer;
      buffer = '';
      handleLine(rest);
    },
  };
}
