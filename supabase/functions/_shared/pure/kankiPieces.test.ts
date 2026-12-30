import { describe, expect, it } from 'vitest';

import { LOOK_MAX_LENGTH, LOOK_STORED_MAX, normalizeLook } from './capsule.ts';
import { accessoriesOf } from './gifts.ts';
import { KANKI_PIECES, KANKI_SLOTS, piecesOf, tidyPieces, withPieces } from './kankiPieces.ts';

describe('the 3D pieces of a look', () => {
  it('lists every piece once, with ids a look token can carry', () => {
    const ids = KANKI_SLOTS.flatMap((slot) => KANKI_PIECES[slot]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
  });

  it('keeps known pieces, one a slot, in the slots order', () => {
    expect(tidyPieces(['galaxy', 'top-hat', 'crown', 'yok', 'tie'])).toEqual([
      'top-hat',
      'tie',
      'galaxy',
    ]);
  });

  it('puts them in the code and reads them back, leaving the rest as it is', () => {
    const look = 'c:mor e:koyu h:kulaklik x:filiz k:crown';
    expect(piecesOf(look)).toEqual(['crown']);
    const next = withPieces(look, ['galaxy', 'witch']);
    expect(next).toBe('c:mor e:koyu h:kulaklik x:filiz k:witch k:galaxy');
    expect(piecesOf(next)).toEqual(['witch', 'galaxy']);
    expect(accessoriesOf(next)).toEqual(['filiz']);
    expect(withPieces(next, [])).toBe('c:mor e:koyu h:kulaklik x:filiz');
    expect(piecesOf(null)).toEqual([]);
  });

  // An app before the pieces reads the six slots alone.
  it('is not part of the canonical 2D code', () => {
    const code = normalizeLook('c:mor e:koyu');
    expect(normalizeLook(`${code} k:crown`)).toBe(code);
  });

  it('fits in the stored look at its longest', () => {
    const pieces = KANKI_SLOTS.reduce(
      (n, slot) => n + 3 + Math.max(...KANKI_PIECES[slot].map((id) => id.length)),
      0,
    );
    expect(LOOK_MAX_LENGTH + pieces).toBeLessThanOrEqual(LOOK_STORED_MAX);
  });
});
