import { candidateText, createSseTextParser } from '../sseParser';

const event = (text: string) =>
  `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`;

const collect = () => {
  const pieces: string[] = [];
  return { pieces, parser: createSseTextParser(piece => pieces.push(piece)) };
};

describe('createSseTextParser', () => {
  it('reports the text of each complete data line', () => {
    const { pieces, parser } = collect();
    parser.push(event('Hello ') + event('world'));
    expect(pieces).toEqual(['Hello ', 'world']);
  });

  it('joins a line that arrives in several slices', () => {
    const { pieces, parser } = collect();
    const line = event('split reply');
    parser.push(line.slice(0, 20));
    expect(pieces).toEqual([]);
    parser.push(line.slice(20));
    expect(pieces).toEqual(['split reply']);
  });

  it('ignores malformed events, comments and events without text', () => {
    const { pieces, parser } = collect();
    parser.push('data: {not json}\n: keep-alive\ndata: {"candidates":[]}\n');
    parser.push(event('ok'));
    expect(pieces).toEqual(['ok']);
  });

  it('end() handles a last line with no newline', () => {
    const { pieces, parser } = collect();
    parser.push(event('first').trimEnd());
    expect(pieces).toEqual([]);
    parser.end();
    expect(pieces).toEqual(['first']);
  });

  it('reads a whole non-streamed body the same way', () => {
    const { pieces, parser } = collect();
    parser.push(event('a') + event('b'));
    parser.end();
    expect(pieces.join('')).toBe('ab');
  });
});

describe('candidateText', () => {
  it('returns the first part of the first candidate', () => {
    expect(candidateText({ candidates: [{ content: { parts: [{ text: 'hi' }] } }] })).toBe('hi');
  });

  it.each([null, undefined, 'x', {}, { candidates: [] }, { candidates: [{ content: {} }] }])(
    'returns an empty string for %p',
    body => {
      expect(candidateText(body)).toBe('');
    }
  );
});
