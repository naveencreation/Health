import fs from 'fs';
import path from 'path';
import { AI_CONFIG } from '../AIConfig';

const rulesText = fs.readFileSync(path.join(__dirname, '../../../../../firestore.rules'), 'utf8');

/** The message-list cap inside `function <name>(...) { ... data.messages.size() <= N ... }`. */
function messagesCap(validator: string): number {
  const start = rulesText.indexOf(`function ${validator}(`);
  if (start < 0) throw new Error(`validator ${validator} not found in firestore.rules`);
  const m = /messages is list && data\.messages\.size\(\) <= (\d+)/.exec(rulesText.slice(start));
  if (!m) throw new Error(`no messages size cap in ${validator}`);
  return Number(m[1]);
}

describe('AI_CONFIG', () => {
  it('persists no more chat messages than firestore.rules accepts', () => {
    expect(AI_CONFIG.MEMORY.MAX_PERSISTED_MESSAGES).toBe(messagesCap('isValidRecentChatDoc'));
  });

  it('keeps the local daily cap between its warning and the Google ceiling', () => {
    const { DAILY_QUOTA_SAFETY_LIMIT, DAILY_QUOTA_WARNING_THRESHOLD, GOOGLE_FREE_DAILY_REQUESTS } =
      AI_CONFIG.RATE_LIMIT;
    expect(DAILY_QUOTA_WARNING_THRESHOLD).toBeLessThan(DAILY_QUOTA_SAFETY_LIMIT);
    expect(DAILY_QUOTA_SAFETY_LIMIT).toBeLessThan(GOOGLE_FREE_DAILY_REQUESTS);
  });
});
