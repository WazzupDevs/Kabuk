import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { APP_NAME } from './brand.ts';
import {
  dmContent,
  FEED_REACTION_NAMES,
  feedQuoteContent,
  feedReactionContent,
  feedReplyContent,
  friendMatchContent,
  friendRequestContent,
  inviteContent,
  isDeviceKey,
  joinAcceptedContent,
  joinRequestContent,
  lockSummary,
  newReportContent,
  PUSH_FORMAT,
  isExpoPushToken,
  dmPush,
  friendMatchPush,
  friendRequestPush,
  joinAcceptedPush,
  invitePush,
  joinRequestPush,
  PUSH_ICONS,
} from './push.ts';
import { VENUE_POST_REACTIONS } from './venueFeed.ts';

describe('isExpoPushToken', () => {
  it('accepts Expo push tokens only', () => {
    expect(isExpoPushToken('ExponentPushToken[abc123]')).toBe(true);
    expect(isExpoPushToken('ExpoPushToken[abc123]')).toBe(true);
    expect(isExpoPushToken('abc')).toBe(false);
    expect(isExpoPushToken('ExponentPushToken[]')).toBe(false);
  });
});

describe('push texts', () => {
  it('carries only the phone count, never a name (§4.E)', () => {
    expect(joinRequestPush(3).body).toBe('3 kişilik bir masa masana katılmak istiyor.');
    // Up to 12 phones, counted exactly; no headcount is declared any more.
    expect(joinRequestPush(7).body).toContain('7 kişilik');
    expect(joinRequestPush(1).body).toBe('Biri masana katılmak istiyor.');
    // The user never sees "oda" (docs/SPEC_V3.md §23.C): the table joins a table.
    expect(joinAcceptedPush()).toEqual({
      title: 'İsteğin kabul edildi',
      body: 'Masaya katılabilirsin.',
      kind: 'istek_kabul',
    });
  });

  it('say nothing about who wrote or asked, and nothing of the message', () => {
    // Only the screen a tap opens (docs/SPEC_V3.md §18.3), no id.
    expect(dmPush()).toEqual({
      title: 'skall',
      body: 'Yeni bir mesajın var',
      kind: 'dm',
      target: 'messages',
    });
    expect(friendRequestPush()).toEqual({
      title: 'skall',
      body: 'Yeni bir arkadaşlık isteğin var',
      kind: 'arkadas_istegi',
      target: 'notifications',
    });
    // K-70: no venue, no table, no name.
    expect(friendMatchPush()).toEqual({
      title: 'skall',
      body: 'Masada eklediğin biriyle arkadaş oldunuz',
      kind: 'arkadas_oldunuz',
      target: 'messages',
    });
  });
});

describe('push icons (Aura BildirimSimgeleri)', () => {
  const root = resolve(import.meta.dirname, '../../../..');
  const pushes = [
    joinRequestPush(3),
    joinAcceptedPush(),
    dmPush(),
    friendRequestPush(),
    friendMatchPush(),
    invitePush(),
  ];

  it('gives every push its own kind (the feed and a new report have none for an older app)', () => {
    const feed = ['akis_yanit', 'akis_alinti', 'akis_ifade', 'sikayet'];
    expect(pushes.map((p) => p.kind).sort()).toEqual(
      PUSH_ICONS.filter((k) => !feed.includes(k)).sort(),
    );
  });

  it('has a drawing and a PNG in every density for every kind, and nothing else', () => {
    const svgs = readdirSync(resolve(root, 'scripts/icon/bildirim')).map((f) => f.slice(0, -4));
    expect(svgs.sort()).toEqual([...PUSH_ICONS].sort());
    for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
      for (const kind of PUSH_ICONS) {
        const png = `apps/mobile/assets/notification/drawable-${d}/ic_bildirim_${kind}.png`;
        expect(existsSync(resolve(root, png)), png).toBe(true);
      }
    }
  });

  it('keeps kinds to the resource names the patched builder accepts', () => {
    // patches/expo-notifications@57.0.21.patch → [a-z_]{1,32}
    for (const kind of PUSH_ICONS) expect(kind).toMatch(/^[a-z_]{1,32}$/);
  });
});

describe('format 2: who and what (docs/SPEC_V4.md §4.AB)', () => {
  const photo = 'u/1/p.jpg';

  it('names the sender of a DM and carries the message, gathered per conversation', () => {
    const c = dmContent({
      threadId: 't1',
      senderName: 'Ece',
      photoPath: photo,
      text: 'geliyor musun?',
    });
    expect(c).toMatchObject({
      kind: 'dm',
      channel: 'messages',
      group: 'dm:t1',
      title: 'Ece',
      body: 'geliyor musun?',
      person: { name: 'Ece', photoPath: photo, anonymous: false },
      actions: ['reply', 'read'],
      ref: 't1',
      open: 'dm',
    });
    // The lock screen: neither the name nor the message.
    expect(c.lock).toEqual({ title: 'Yeni mesaj', body: '1 mesaj' });
  });

  it('shows a friend request as the bell does: from a chat with age and photo, from a table by its name only', () => {
    const chat = friendRequestContent({
      requestId: 'r1',
      fromChat: true,
      name: 'Zeynep',
      age: 24,
      photoPath: photo,
    });
    expect(chat).toMatchObject({
      title: 'Zeynep arkadaşlık isteği gönderdi',
      body: 'Sohbetten · 24',
      actions: ['accept', 'reject'],
      ref: 'r1',
      person: { photoPath: photo },
    });
    const table = friendRequestContent({
      requestId: 'r2',
      fromChat: false,
      name: 'kapsul-ab12',
      age: 30,
      photoPath: photo,
    });
    expect(table).toMatchObject({ body: 'Masadan', person: { photoPath: null } });
  });

  it('carries the invite’s table name and phones, never a venue, and both buttons', () => {
    const c = inviteContent({
      inviteId: 'i1',
      name: 'Ece',
      photoPath: null,
      tableName: 'Gece Kuşları',
      phones: 3,
    });
    expect(c.title).toBe('Ece seni masasına çağırıyor');
    expect(c.body).toBe('Gece Kuşları · 3 kişi · 2 dakika geçerli');
    expect(c.actions).toEqual(['join', 'decline']);
    expect(c.lock).toEqual({ title: 'Masa daveti', body: 'Bir arkadaşın seni masasına çağırıyor' });
  });

  it('shows a join requester as the request card does; the anonymous one by the nick, without a photo', () => {
    const profiled = joinRequestContent({
      requestId: 'j1',
      asMember: false,
      requester: { kind: 'profiled', name: 'Can', age: 26, photoPath: photo },
    });
    expect(profiled).toMatchObject({
      title: 'Can masana katılmak istiyor',
      body: '26 · Dokun, isteği gör',
      actions: ['open_table'],
      open: 'table',
    });
    const anonymous = joinRequestContent({
      requestId: 'j2',
      asMember: false,
      requester: { kind: 'anonymous', nick: 'kapsul-ab12' },
    });
    expect(anonymous).toMatchObject({
      title: 'kapsul-ab12 masana katılmak istiyor',
      body: 'Anonim · Dokun, isteği gör',
      person: { name: 'kapsul-ab12', photoPath: null, anonymous: true },
    });
    const table = joinRequestContent({
      requestId: 'j3',
      asMember: false,
      requester: { kind: 'table', tableName: 'Kuzey Masası', phones: 3 },
    });
    expect(table).toMatchObject({
      title: 'Kuzey Masası masana katılmak istiyor',
      body: '3 kişi · Dokun, isteği gör',
      person: null,
    });
    expect(table.lock.body).toBe('3 kişilik bir masa masana katılmak istiyor.');
    const member = joinRequestContent({
      requestId: 'j4',
      asMember: true,
      requester: { kind: 'anonymous', nick: 'kapsul-ab12' },
    });
    expect(member.title).toBe('kapsul-ab12 masanda olduğunu söylüyor');
    // No accept on the shade: the owner sees the requester first.
    for (const c of [profiled, anonymous, table, member]) expect(c.actions).not.toContain('accept');
  });

  it('names the friend of a match and the table that accepted', () => {
    expect(friendMatchContent({ key: 'k', name: 'Deniz', photoPath: null })).toMatchObject({
      title: 'Deniz ile arkadaş oldunuz',
      body: 'Masada ikiniz de birbirinizi eklediniz. Artık yazışabilirsiniz',
    });
    expect(joinAcceptedContent({ requestId: 'j', tableName: 'Gece Kuşları' })).toMatchObject({
      title: 'Gece Kuşları seni kabul etti',
      body: 'Masaya katıldın. Dokun, masayı aç',
      open: 'table',
    });
  });

  it('never repeats the app name in a title, and keeps every kind to an icon', () => {
    const all = [
      dmContent({ threadId: 't', senderName: 'Ece', photoPath: null, text: 'x' }),
      friendRequestContent({
        requestId: 'r',
        fromChat: true,
        name: 'Z',
        age: null,
        photoPath: null,
      }),
      friendMatchContent({ key: 'k', name: 'D', photoPath: null }),
      inviteContent({ inviteId: 'i', name: 'E', photoPath: null, tableName: null, phones: 2 }),
      joinRequestContent({
        requestId: 'j',
        asMember: false,
        requester: { kind: 'anonymous', nick: 'n' },
      }),
      joinAcceptedContent({ requestId: 'j', tableName: 'G' }),
      feedReplyContent({
        replyId: 'r',
        postId: 'p',
        ownerPostId: 'p',
        onReply: false,
        name: 'Ece',
        photoPath: null,
        text: 'x',
        ownerText: 'y',
      }),
      feedQuoteContent({
        quoteId: 'q',
        ownerPostId: 'p',
        name: 'Z',
        photoPath: null,
        text: 'x',
        ownerText: 'y',
      }),
      feedReactionContent({
        ownerPostId: 'p',
        postId: 'p',
        onReply: false,
        reactors: [{ name: 'E', photoPath: null, kind: 'haha' }],
        total: 1,
        ownerText: 'y',
      }),
      newReportContent({ openCount: 2 }),
    ].flatMap((c) => (c ? [c] : []));
    for (const c of all) {
      expect(c.title).not.toContain(APP_NAME);
      expect(PUSH_ICONS).toContain(c.kind);
    }
    expect(all.map((c) => c.kind).sort()).toEqual([...PUSH_ICONS].sort());
  });

  it('sums up the lock screen without names: what and how many', () => {
    const item = (group: string) =>
      dmContent({ threadId: group, senderName: 'A', photoPath: null, text: 'x' });
    const items = [item('a'), item('a'), item('b'), item('a')];
    expect(lockSummary(items).messages).toEqual({
      title: 'Yeni mesaj',
      body: '2 sohbette 4 mesaj',
    });
    expect(lockSummary([item('a')]).messages).toEqual({ title: 'Yeni mesaj', body: '1 mesaj' });
    const invite = inviteContent({
      inviteId: 'i',
      name: 'E',
      photoPath: null,
      tableName: 'G',
      phones: 2,
    });
    expect(lockSummary([invite]).table).toEqual(invite.lock);
  });

  it('takes only a device key of 32 random bytes', () => {
    expect(PUSH_FORMAT).toBe(2);
    expect(isDeviceKey('A'.repeat(43))).toBe(true);
    expect(isDeviceKey('A'.repeat(42))).toBe(false);
    expect(isDeviceKey(`${'A'.repeat(42)}=`)).toBe(false);
  });
});

describe('the feed (docs/SPEC_V4.md §4.Y)', () => {
  const reply = (onReply: boolean) =>
    feedReplyContent({
      replyId: 'r1',
      postId: 'p1',
      ownerPostId: onReply ? 'r0' : 'p1',
      onReply,
      name: 'Mert',
      photoPath: 'u/1.jpg',
      text: 'ben de oradayım, bekliyorum',
      ownerText: 'kapıda sıra var mı?',
    });

  it('says who replied to a post or to a reply, with the owner text under it', () => {
    expect(reply(false).title).toBe('Mert gönderine yanıt verdi');
    expect(reply(false).context).toBe('kapıda sıra var mı?');
    expect(reply(true).title).toBe('Mert yanıtına yanıt verdi');
    expect(reply(true).context).toBe('Sen: kapıda sıra var mı?');
    expect(reply(true).body).toBe('ben de oradayım, bekliyorum');
  });

  it('answers the reply from the shade and opens the post', () => {
    const c = reply(true);
    expect(c.actions).toEqual(['reply']);
    expect(c.ref).toBe('r1');
    expect(c.open).toBe('post');
    expect(c.post).toBe('p1');
    expect(c.channel).toBe('feed');
    expect(c.group).toBe('feed:r0');
  });

  it('says who quoted, and opens the quote', () => {
    const c = feedQuoteContent({
      quoteId: 'q1',
      ownerPostId: 'p1',
      name: 'Zeynep',
      photoPath: null,
      text: 'bunu herkes sormuş',
      ownerText: 'Bu akşam canlı müzik var mı?',
    });
    expect(c.title).toBe('Zeynep gönderini alıntıladı');
    expect(c.post).toBe('q1');
    expect(c.actions).toEqual([]);
  });

  const reactors = [
    { name: 'Mert', photoPath: 'm.jpg', kind: 'love' },
    { name: 'Ece', photoPath: null, kind: 'haha' },
  ];
  const reaction = (n: number, total: number, onReply = false) =>
    feedReactionContent({
      ownerPostId: 'p1',
      postId: 'p1',
      onReply,
      reactors: reactors.slice(0, n),
      total,
      ownerText: 'Bu akşam canlı müzik var mı?',
    });

  it('names one reaction, two people, or two and a count', () => {
    expect(reaction(1, 1)?.title).toBe('Mert gönderine Bayıldım bıraktı');
    expect(reaction(1, 1, true)?.title).toBe('Mert yanıtına Bayıldım bıraktı');
    expect(reaction(2, 2)?.title).toBe('Mert ve Ece gönderine ifade bıraktı');
    expect(reaction(2, 5)?.title).toBe('Mert, Ece ve 3 kişi gönderine ifade bıraktı');
    expect(reaction(1, 4)?.title).toBe('Mert ve 3 kişi gönderine ifade bıraktı');
    expect(reaction(0, 0)).toBeNull();
  });

  it('keeps one card per post, with the newest reactor and no venue', () => {
    const c = reaction(2, 5);
    expect(c?.group).toBe('reaction:p1');
    expect(c?.person?.name).toBe('Mert');
    expect(c?.lock).toEqual({ title: 'Akış', body: 'Gönderine ifade bırakıldı' });
  });

  it('names every reaction of the bar', () => {
    expect(Object.keys(FEED_REACTION_NAMES).sort()).toEqual([...VENUE_POST_REACTIONS].sort());
  });
});

describe('a new report (docs/SPEC_V4.md §4.AF)', () => {
  it('says only how many reports are open, in one card that opens the queue', () => {
    const c = newReportContent({ openCount: 3 });
    expect(c).toEqual({
      kind: 'sikayet',
      channel: 'moderation',
      group: 'moderation',
      title: 'Yeni şikayet',
      body: 'Kuyrukta 3 açık şikayet var',
      person: null,
      actions: [],
      ref: null,
      open: 'moderation',
      lock: { title: 'Moderasyon', body: 'Yeni şikayet' },
    });
  });

  it('never counts fewer than the report that sent it', () => {
    expect(newReportContent({ openCount: 0 }).body).toBe('Kuyrukta 1 açık şikayet var');
  });
});
