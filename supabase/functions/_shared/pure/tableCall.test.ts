import { describe, expect, it } from 'vitest';

import { callStands, tableCalling, toTableCall, withCalls } from './tableCall.ts';

describe('toTableCall', () => {
  it('keeps the lobby tag only when it is one', () => {
    const row = {
      room_id: 'r',
      called_at: '2026-12-12T10:00:00Z',
      ends_at: '2026-12-12T10:15:00Z',
    };
    expect(toTableCall({ ...row, game_tag: 'tabu' }).gameTag).toBe('tabu');
    expect(toTableCall({ ...row, game_tag: 'vampir?' }).gameTag).toBeNull();
    expect(toTableCall({ ...row, game_tag: null })).toEqual({
      roomId: 'r',
      gameTag: null,
      calledAt: row.called_at,
      endsAt: row.ends_at,
    });
  });
});

describe('callStands and tableCalling', () => {
  const now = Date.parse('2026-12-12T10:10:00Z');
  it('stands until its end', () => {
    expect(callStands({ endsAt: '2026-12-12T10:15:00Z' }, now)).toBe(true);
    expect(callStands({ endsAt: '2026-12-12T10:10:00Z' }, now)).toBe(false);
  });
  it('calls only in the lobby', () => {
    const at = '2026-12-12T10:15:00Z';
    expect(tableCalling({ visibility: 'open', call_ends_at: at }, now)).toBe(true);
    expect(tableCalling({ visibility: 'private', call_ends_at: at }, now)).toBe(false);
    expect(tableCalling({ visibility: 'open', call_ends_at: null }, now)).toBe(false);
    expect(tableCalling(null, now)).toBe(false);
  });
});

describe('withCalls', () => {
  const rows = [{ at: '2026-12-12T10:05:00Z' }, { at: '2026-12-12T10:01:00Z' }];
  const call = (calledAt: string) => ({ calledAt });
  it('puts each call before the first older row, newest first', () => {
    const out = withCalls(rows, (r) => r.at, [
      call('2026-12-12T10:00:00Z'),
      call('2026-12-12T10:03:00Z'),
      call('2026-12-12T10:06:00Z'),
    ]);
    expect(out).toEqual([
      call('2026-12-12T10:06:00Z'),
      rows[0],
      call('2026-12-12T10:03:00Z'),
      rows[1],
      call('2026-12-12T10:00:00Z'),
    ]);
  });
  it('leaves the rows alone without calls', () => {
    expect(withCalls(rows, (r) => r.at, [])).toEqual(rows);
  });
});
