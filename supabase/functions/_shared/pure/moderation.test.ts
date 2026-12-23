import { describe, expect, it } from 'vitest';

import {
  evidenceMessages,
  evidenceProfile,
  hideTargetOf,
  moderationEvidence,
  photoDataUrl,
  reportedWroteNothing,
} from './moderation.ts';

describe('moderationEvidence', () => {
  it('drops every account, profile and check-in id and storage path, at any depth', () => {
    const snapshot = [
      {
        id: 'm1',
        body: 'merhaba',
        sender_alias: 'luna-ab12',
        sender_user_id: 'u1',
        session_id: 's1',
        reported: true,
        author: { public_id: 'p1', display_name: 'Ayşe', photo_path: 'p/x.jpg' },
      },
    ];
    expect(moderationEvidence(snapshot)).toEqual([
      {
        body: 'merhaba',
        sender_alias: 'luna-ab12',
        reported: true,
        author: { display_name: 'Ayşe' },
      },
    ]);
    expect(
      moderationEvidence({ reporter_id: 'u', reported_user_id: 'v', user_id: 'w', bio: 'x' }),
    ).toEqual({ bio: 'x' });
    expect(moderationEvidence({ cover_path: 'p/c.jpg', age: 25 })).toEqual({ age: 25 });
  });

  it("drops camel case ids, the venue and the reporter's own name as well", () => {
    expect(
      moderationEvidence({
        friendRequestId: 'f',
        userId: 'u',
        sessionIds: ['s'],
        publicId: 'p',
        photoPath: 'x',
        venueName: 'Kafe',
        venue_id: 'v',
        own_alias: 'luna-ab12',
        ownName: 'Ayşe',
        other_alias: 'terra-cd34',
        body: 'metin',
        identity: 'anon',
        paid: true,
      }),
    ).toEqual({ other_alias: 'terra-cd34', body: 'metin', identity: 'anon', paid: true });
  });

  it('keeps plain values and null as they are', () => {
    expect(moderationEvidence(null)).toBeNull();
    expect(moderationEvidence('x')).toBe('x');
    expect(moderationEvidence([1, null, 'a'])).toEqual([1, null, 'a']);
  });
});

describe('hideTargetOf', () => {
  const none = {
    target_type: 'profile',
    venue_post_id: null,
    venue_chat_message_id: null,
    district_chat_message_id: null,
    venue_capsule_id: null,
    venue_capsule_answer_id: null,
  };

  it('names the post or message a report points at', () => {
    expect(hideTargetOf({ ...none, venue_post_id: 'a' })).toEqual({ type: 'venue_post', id: 'a' });
    expect(hideTargetOf({ ...none, venue_chat_message_id: 'b' })).toEqual({
      type: 'venue_chat',
      id: 'b',
    });
    expect(hideTargetOf({ ...none, district_chat_message_id: 'c' })).toEqual({
      type: 'district_chat',
      id: 'c',
    });
  });

  it('names the capsule or the answer, never the capsule of an answer that is gone', () => {
    const capsule = { ...none, target_type: 'venue_capsule', venue_capsule_id: 'd' };
    expect(hideTargetOf(capsule)).toEqual({ type: 'venue_capsule', id: 'd' });
    const answer = { ...capsule, target_type: 'venue_capsule_answer' };
    expect(hideTargetOf({ ...answer, venue_capsule_answer_id: 'e' })).toEqual({
      type: 'venue_capsule_answer',
      id: 'e',
    });
    expect(hideTargetOf(answer)).toBeNull();
  });

  it('is null for a report about a profile, a table or a DM', () => {
    expect(hideTargetOf(none)).toBeNull();
  });
});

describe('photoDataUrl', () => {
  it('turns a bytea hex string into a JPEG data URL', () => {
    // "Man" → TWFu; "Ma" → TWE=; "M" → TQ==
    expect(photoDataUrl('\\x4d616e')).toBe('data:image/jpeg;base64,TWFu');
    expect(photoDataUrl('\\x4d61')).toBe('data:image/jpeg;base64,TWE=');
    expect(photoDataUrl('\\x4d')).toBe('data:image/jpeg;base64,TQ==');
    expect(photoDataUrl('\\xffd8ffe0')).toBe(
      `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64')}`,
    );
  });

  it('is null for nothing or a malformed value', () => {
    expect(photoDataUrl(null)).toBeNull();
    expect(photoDataUrl('')).toBeNull();
    expect(photoDataUrl('4d61')).toBeNull();
    expect(photoDataUrl('\\x4d6')).toBeNull();
    expect(photoDataUrl('\\xzz')).toBeNull();
  });
});

it('drops the reporter’s name from the messages, and keeps the others’', () => {
  expect(
    moderationEvidence([
      { from: 'reporter', alias: 'luna-ab12', body: 'Kaba söz' },
      { from: 'reported', alias: 'sol-1', body: 'Selam' },
    ]),
  ).toEqual([
    { from: 'reporter', body: 'Kaba söz' },
    { from: 'reported', alias: 'sol-1', body: 'Selam' },
  ]);
});

describe('evidenceMessages', () => {
  it('reads posts and messages whatever their snapshot calls the name and the text', () => {
    expect(
      evidenceMessages([
        { display_name: 'Ece', body: 'Selam', created_at: 'x', reported: false },
        { alias: 'luna-ab12', text: 'Kaba söz', reported: true },
        { nick: 'sol-1', content: 'Üçüncü' },
        { display_name: null, body: 'Anonim' },
      ]),
    ).toEqual([
      { who: 'Ece', text: 'Selam', reported: false, from: null },
      { who: 'luna-ab12', text: 'Kaba söz', reported: true, from: null },
      { who: 'sol-1', text: 'Üçüncü', reported: false, from: null },
      { who: null, text: 'Anonim', reported: false, from: null },
    ]);
  });

  it('says whose words they are, and when none is the reported person’s', () => {
    const mine = { from: 'reporter', body: 'Kaba söz' };
    const theirs = { from: 'reported', body: 'Selam' };
    const both = evidenceMessages([mine, theirs]);
    expect(both.map((m) => m.from)).toEqual(['reporter', 'reported']);
    expect(reportedWroteNothing(both)).toBe(false);
    expect(reportedWroteNothing(evidenceMessages([mine, { from: 'other', body: 'x' }]))).toBe(true);
    // A snapshot that does not say who wrote claims nothing.
    expect(reportedWroteNothing(evidenceMessages([{ body: 'x' }]))).toBe(false);
    expect(reportedWroteNothing([])).toBe(false);
  });

  it('leaves out what has no text and anything that is not a list', () => {
    expect(evidenceMessages([{ body: '  ' }, null, 3, { display_name: 'Ece' }])).toEqual([]);
    expect(evidenceMessages(null)).toEqual([]);
    expect(evidenceMessages({ body: 'x' })).toEqual([]);
  });
});

describe('evidenceProfile', () => {
  it('reads the name and the bio, nothing else', () => {
    expect(evidenceProfile({ display_name: 'Ece', bio: 'Merhaba', age: 24 })).toEqual({
      name: 'Ece',
      bio: 'Merhaba',
    });
    expect(evidenceProfile({ bio: 'Yalnız biyografi' })).toEqual({
      name: null,
      bio: 'Yalnız biyografi',
    });
  });

  it('is null without a name or a bio', () => {
    expect(evidenceProfile({ age: 24 })).toBeNull();
    expect(evidenceProfile(null)).toBeNull();
    expect(evidenceProfile([])).toBeNull();
  });
});
