import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { tr } from '../../i18n/tr';
import { hoursText, poseLook, posesKey, poseSvg, WIDGET_HOURS, WIDGET_POSES } from './homePoses';

const LOOK = 'c:pembe e:klasik m:kahkaha n:can h:kulaklik';
const res = resolve(import.meta.dirname, '../../../modules/skall-widget/android/src/main/res');

describe('the capsule on the home screen', () => {
  it('sleeps bare, wakes, puts half on, then the whole look', () => {
    expect(poseLook(LOOK, 'sleep')).toBe('c:pembe');
    expect(poseLook(LOOK, 'wake')).toBe('c:pembe e:uykulu');
    expect(poseLook(LOOK, 'dressing')).toBe('c:pembe e:klasik m:kahkaha n:can');
    expect(poseLook(LOOK, 'ready')).toBe(LOOK);
  });

  it('keeps a skin on and takes the other pack accessories off to sleep', () => {
    expect(poseLook('c:mor e:klasik x:ormanteni x:buyucutakimi', 'sleep')).toBe(
      'c:mor x:ormanteni',
    );
  });

  it('draws every pose in the widget’s box, asleep with closed eyes', () => {
    for (const pose of WIDGET_POSES) {
      const svg = poseSvg(LOOK, pose);
      expect(svg).toMatch(/^<svg\b[^>]*viewBox="-8 -12 64 64"/);
      expect(svg).not.toContain('data-fx');
    }
    expect(poseSvg(LOOK, 'sleep')).toContain('cp-z');
    expect(poseSvg(LOOK, 'ready')).not.toContain('cp-z');
  });

  it('gives hours in order from midnight, each with a pose and a ground the widget has', () => {
    const from = WIDGET_HOURS.map((h) => h.from);
    expect(from[0]).toBe(0);
    expect(from).toEqual([...from].sort((a, b) => a - b));
    expect(new Set(WIDGET_HOURS.map((h) => h.pose))).toEqual(new Set(WIDGET_POSES));
    for (const h of WIDGET_HOURS) {
      expect(existsSync(resolve(res, `drawable/skall_kanki_${h.ground}.xml`))).toBe(true);
    }
    expect(hoursText()).toBe(
      '0:ready:night,2:sleep:day,17:wake:evening,18:dressing:evening,20:ready:night',
    );
  });

  it('is drawn again only for another look', () => {
    expect(posesKey(LOOK)).toBe(posesKey(` ${LOOK} `));
    expect(posesKey(LOOK)).not.toBe(posesKey('c:mor e:klasik'));
  });

  it('says in the phone’s widget list what tr.ts says', () => {
    const xml = readFileSync(resolve(res, 'values/skall_kanki.xml'), 'utf8');
    expect(xml).toContain(`<string name="skall_kanki_name">${tr.homeWidget.name}</string>`);
    expect(xml).toContain(`<string name="skall_kanki_about">${tr.homeWidget.about}</string>`);
  });
});
