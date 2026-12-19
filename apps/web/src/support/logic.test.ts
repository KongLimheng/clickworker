import { describe, expect, it } from 'vitest';

import {
  SUPPORT_FALLBACK_ANSWER,
  SUPPORT_TOPICS,
  parseSupportState,
  searchSupportTopics,
  serializeSupportState,
  supportReply,
} from './logic';

describe('support widget logic', () => {
  it('searches topics by title and keywords', () => {
    expect(searchSupportTopics('')).toHaveLength(SUPPORT_TOPICS.length);
    const payout = searchSupportTopics('payout');
    expect(payout[0]?.id).toBe('rewards-payouts');
    const reset = searchSupportTopics('reset password');
    expect(reset[0]?.id).toBe('account-login');
    expect(searchSupportTopics('qxzvblorp')).toEqual([]);
  });

  it('returns canned answers and a contact fallback for unmatched questions', () => {
    const reply = supportReply('How do I unlock a resume?');
    expect(reply.topic?.id).toBe('unlock-resumes');
    expect(reply.answer).toContain('5');
    const fallback = supportReply('quantum flux capacitor');
    expect(fallback.topic).toBeNull();
    expect(fallback.answer).toBe(SUPPORT_FALLBACK_ANSWER);
  });

  it('round-trips the persisted read state safely', () => {
    expect(parseSupportState(null)).toEqual({ greetDismissed: false, hasOpened: false });
    expect(parseSupportState('not json')).toEqual({ greetDismissed: false, hasOpened: false });
    const state = { greetDismissed: true, hasOpened: true };
    expect(parseSupportState(serializeSupportState(state))).toEqual(state);
    expect(parseSupportState(JSON.stringify({ greetDismissed: 'yes', hasOpened: 1 }))).toEqual({
      greetDismissed: false,
      hasOpened: false,
    });
  });
});
