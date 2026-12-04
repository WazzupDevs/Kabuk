import { describe, expect, it } from 'vitest';

import { type SpriteNode, spriteScene } from '../components/capsulePlayer/scene';
import { ACCESSORY_ART } from './capsuleAccessories';
import { lookPop } from './capsuleLook';
import { SET_BALLOONS } from './setBalloons';

// The native player (components/capsulePlayer, docs/decisions/kapsul-hareket-yontemi.md) draws every
// moving drawing of the app on Android 10 and later: each one must move there, none left still.
const moving = (nodes: readonly SpriteNode[]): number =>
  nodes.reduce(
    (n, node) => n + (node.k === 'move' ? 1 + moving(node.kids) : node.win === null ? 0 : 1),
    0,
  );

describe('the native player', () => {
  it('moves every accessory that moves', () => {
    let seen = 0;
    for (const id of Object.keys(ACCESSORY_ART)) {
      const xml = lookPop(`c:pembe e:koyu x:${id}`);
      if (!xml.includes(' data-fx="')) continue;
      seen += 1;
      for (const size of [32, 56, 240]) {
        const scene = spriteScene(xml, size, size, 3);
        expect(moving(scene.nodes), `${id} @${size}`).toBeGreaterThan(0);
      }
    }
    expect(seen).toBeGreaterThan(10);
  });

  it("moves every set balloon's moving ornament", () => {
    for (const [set, balloon] of Object.entries(SET_BALLOONS)) {
      for (const [corner, c] of Object.entries(balloon.corners)) {
        if (!c.svg.includes(' data-fx="')) continue;
        const scene = spriteScene(c.svg, c.w, c.h, 3);
        expect(moving(scene.nodes), `${set} ${corner}`).toBeGreaterThan(0);
      }
    }
  });
});
