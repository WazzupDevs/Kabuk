import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { APP_NAME } from './brand.ts';
import {
  dmContent,
  friendMatchContent,
  friendRequestContent,
  inviteContent,
  isDeviceKey,
  joinAcceptedContent,
  joinRequestContent,
  lockSummary,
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

  it('gives every push its own kind', () => {
    expect(pushes.map((p) => p.kind).sort()).toEqual([...PUSH_ICONS].sort());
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
    ];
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
