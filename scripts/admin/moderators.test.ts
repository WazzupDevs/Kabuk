import { describe, expect, it } from 'vitest';

import { parseModeratorCommand } from './moderators.ts';

const ID = '0b9a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d';

describe('parseModeratorCommand', () => {
  it('reads list, add and remove', () => {
    expect(parseModeratorCommand(['list'])).toEqual({ kind: 'list' });
    expect(parseModeratorCommand(['add', ID])).toEqual({ kind: 'add', userId: ID });
    expect(parseModeratorCommand(['remove', ID.toUpperCase()])).toEqual({
      kind: 'remove',
      userId: ID,
    });
  });

  it('refuses anything else', () => {
    expect(parseModeratorCommand([])).toBeNull();
    expect(parseModeratorCommand(['list', ID])).toBeNull();
    expect(parseModeratorCommand(['add'])).toBeNull();
    expect(parseModeratorCommand(['add', 'not-an-id'])).toBeNull();
    expect(parseModeratorCommand(['add', ID, 'x'])).toBeNull();
    expect(parseModeratorCommand(['ban', ID])).toBeNull();
  });
});
