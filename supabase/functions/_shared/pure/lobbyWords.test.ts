import { describe, expect, it } from 'vitest';

import { checkLobbyWords, LOBBY_WORDS_MAX } from './lobbyWords.ts';
import { prepareTerms } from './profanity.ts';

const terms = prepareTerms(['orospu']);

describe('checkLobbyWords', () => {
  it('keeps one line of at most 40 characters', () => {
    expect(checkLobbyWords('  Kahve molası,\n sohbete bekleriz ', terms)).toEqual({
      ok: true,
      value: 'Kahve molası, sohbete bekleriz',
    });
    expect(checkLobbyWords(' \n ', terms)).toEqual({ ok: true, value: null });
    expect(checkLobbyWords('ş'.repeat(LOBBY_WORDS_MAX), terms).ok).toBe(true);
    expect(checkLobbyWords('ş'.repeat(LOBBY_WORDS_MAX + 1), terms)).toEqual({
      ok: false,
      reason: 'length',
    });
  });

  it('refuses contact details, usernames and profanity', () => {
    for (const raw of ['0532 123 45 67', 'yaz: @elif.kaya', 'insta: elifk', 'elif.com']) {
      expect(checkLobbyWords(raw, terms), raw).toEqual({ ok: false, reason: 'contact' });
    }
    expect(checkLobbyWords('orospu', terms)).toEqual({ ok: false, reason: 'profanity' });
  });
});
