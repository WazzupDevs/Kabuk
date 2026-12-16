import { describe, expect, it } from 'vitest';

import { WARDROBE, wardrobeRoom, wardrobeSvg } from './wardrobeScene';

describe('the wardrobe', () => {
  it.each(['light', 'dark'] as const)('%s: one well-formed picture, made once', (look) => {
    const svg = wardrobeSvg(look);
    expect(wardrobeSvg(look)).toBe(svg);
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).toContain(`viewBox="0 0 ${WARDROBE.width} ${WARDROBE.height}"`);
    expect(svg).not.toMatch(/undefined|NaN/);
    // Every gradient asked for is defined.
    const asked = [...svg.matchAll(/url\(#(\w+)\)/g)].map((m) => m[1]);
    for (const id of asked) expect(svg, id).toContain(`id="${id}"`);
    // The room round the picture is the picture's own wall.
    expect(svg).toContain(`fill="${wardrobeRoom(look)}"`);
  });

  it('the two themes do not share gradient names', () => {
    const ids = (look: 'light' | 'dark') =>
      [...wardrobeSvg(look).matchAll(/ id="(\w+)"/g)].map((m) => m[1]);
    expect(ids('light').filter((id) => ids('dark').includes(id))).toEqual([]);
  });
});
