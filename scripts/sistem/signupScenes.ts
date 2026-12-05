// Kayıt adımlarının tam boy sahneleri (kayıt tuvali, KayitProto panosu; proje sahibinin onayı,
// 1 Aralık): docs/design/kaynak/kayit/sahneler.cjs'in çizimleri, adımın her hâli için bir kez,
// react-native-svg'nin okuyabileceği düz SVG'ye çevrilir → apps/mobile/src/theme/signupScenes.generated.ts.
// Tuvalin satır içi stilleri, iç içe svg'ler ve filtreler atılır; yazılar yola çevrilir (yazı tipi
// çalışma anında yüklendiği için react-native-svg bulamaz); tuvalin şablon delikleri ({{…}},
// <sc-if>, <sc-for>) her hâlin değerleriyle doldurulur. Tuvalin sürekli hareketlerinden
// (kankilerin sallanması, ışıkların yanıp sönmesi, neon, balon…) sahnenin kendi küçük resimleri
// olarak ayrılır: sahne duruk kalır, bu parçalar uygulamada bütün olarak oynatılır.
// `node --experimental-strip-types scripts/sistem/signupScenes.ts`; signupScenes.test.ts denetler.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { type Font, readFont, textPath } from './glyphPath.ts';
import {
  type Box,
  boxOf,
  IDENTITY,
  type Matrix,
  multiply,
  type Node,
  parseSvg,
  serialize,
  transformOf,
} from './svgDom.ts';

export type SignupMoveKind =
  'bob' | 'sigh' | 'balloon' | 'bulb' | 'swing' | 'steam' | 'neon' | 'pulse' | 'twinkle';

type Scenes = Record<
  'welcome' | 'consents' | 'phone' | 'codeBg' | 'name' | 'birth' | 'gender' | 'photo' | 'under',
  () => string
>;

type Value = string | number | boolean | readonly Record<string, string | number>[];
type Context = Record<string, Value>;

// "a.b" in the context: the flat key first ("not.both"), then the dotted path.
function look(ctx: Context, path: string): Value | undefined {
  if (path in ctx) return ctx[path];
  return undefined;
}

function truthy(v: Value | undefined): boolean {
  return v !== undefined && v !== false && v !== 0 && v !== '';
}

// The canvas's template: loops, branches, then holes.
function fill(src: string, ctx: Context): string {
  let out = src.replace(
    /<sc-for list="\{\{(\w+)\}\}" as="(\w+)"[^>]*>([\s\S]*?)<\/sc-for>/g,
    (_, list: string, as: string, body: string) => {
      const items = look(ctx, list);
      if (!Array.isArray(items)) return '';
      return items
        .map((item: Record<string, string | number>) =>
          body.replace(new RegExp(`\\{\\{${as}\\.(\\w+)\\}\\}`, 'g'), (_m, k: string) =>
            String(item[k] ?? ''),
          ),
        )
        .join('');
    },
  );
  out = out.replace(
    /<sc-if value="\{\{([\w.]+)\}\}"[^>]*>([\s\S]*?)<\/sc-if>/g,
    (_, key: string, body: string) => (truthy(look(ctx, key)) ? body : ''),
  );
  return out.replace(/\{\{([\w.]+)\}\}/g, (_, key: string) => {
    const v = look(ctx, key);
    if (v === undefined || Array.isArray(v)) throw new Error(`signupScenes: no value for ${key}`);
    return String(v);
  });
}

// Fonts for the scenes' own words (glyphPath.ts).
type Fonts = Record<string, Font>;

function loadFonts(root: string): Fonts {
  const dir = join(root, 'node_modules/@expo-google-fonts/plus-jakarta-sans');
  const read = (folder: string, name: string) =>
    readFont(new Uint8Array(readFileSync(join(dir, folder, `PlusJakartaSans_${name}.ttf`))));
  return { '800': read('800ExtraBold', '800ExtraBold'), '700': read('700Bold', '700Bold') };
}

function attrOf(attrs: string, name: string): string | undefined {
  return new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)?.[1];
}

// react-native-svg: no nested svg (a buddy is drawn in its own 48 × 76 box from -10), no text in a
// font it cannot find (the words become shapes). Step one: the structure; classes and styles stay,
// the moving parts are cut out by them (cutLayers).
function structure(svg: string, fonts: Fonts): string {
  let s = svg;
  // The canvas's rising reactions only move: still, they would hang at the scene's top.
  s = s.replace(/<g class="floatUp"[^>]*><g transform="[^"]*">[\s\S]*?<\/g><\/g>/g, '');
  // A curtain moved by the canvas's style: its offset becomes a transform.
  s = s.replace(
    /style="[^"]*transform:translateX\(([-\d.]+)px\)[^"]*"/g,
    'transform="translate($1 0)"',
  );
  // The buddies' boxes.
  s = s.replace(
    /<svg viewBox="0 -10 48 76" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="[\d.]+"[^>]*>([\s\S]*?)<\/svg>/g,
    (_, x: string, y: string, w: string, body: string) =>
      `<g transform="translate(${x} ${y}) scale(${Number(w) / 48}) translate(0 10)">${body}</g>`,
  );
  // The words as shapes.
  s = s.replace(/<text ([^>]*)>([^<]*)<\/text>/g, (_, attrs: string, text: string) => {
    const font = fonts[attrOf(attrs, 'font-weight') ?? '800'];
    if (!font) throw new Error('signupScenes: no font for a text');
    const d = textPath(font, {
      text,
      x: Number(attrOf(attrs, 'x') ?? 0),
      y: Number(attrOf(attrs, 'y') ?? 0),
      size: Number(attrOf(attrs, 'font-size') ?? 16),
      letterSpacing: Number(attrOf(attrs, 'letter-spacing') ?? 0),
      anchor: (attrOf(attrs, 'text-anchor') as 'start' | 'middle' | 'end' | undefined) ?? 'start',
    });
    const cls = attrOf(attrs, 'class');
    const ink = attrOf(attrs, 'fill') ?? '#000000';
    return `<path d="${d}" fill="${ink}"${cls ? ` class="${cls}"` : ''}/>`;
  });
  return s;
}

// Step two: what react-native-svg cannot read goes.
function native(svg: string): string {
  let s = svg
    .replace(/ (class|style|role|onClick|aria-label|aria-hidden)="[^"]*"/g, '')
    .replace(/ filter="url\(#[\w-]+\)"/g, '')
    .replace(/<filter [\s\S]*?<\/filter>/g, '')
    .replace(/ paint-order="[^"]*"/g, '')
    .replace(/\s+/g, ' ')
    .replace(/> </g, '><');
  // Long numbers (a scale of 1.5416666…) at two places.
  s = s.replace(/(\d+\.\d{3,})/g, (n) => String(Math.round(Number(n) * 100) / 100));
  if (/\{\{|<sc-|class=|<text|<svg[^>]*viewBox="0 -10/.test(s))
    throw new Error('signupScenes: left over');
  return s;
}

// The canvas's CSS loops that are kept (KayitProto's keyframes; the owner: "o ekranların hepsinde
// animasyonlar var"), by class: how long a loop lasts and its delay. The rest (the drift and sway
// the canvas never styled, the confetti, the windows' flicker, the blink) stay still.
type Move = { kind: SignupMoveKind; ms: number; delay: number; origin?: [number, number] };

function moveOf(node: Node): Move | null {
  const cls = (node.attrs.class ?? '').split(/\s+/);
  const style = node.attrs.style ?? '';
  const styled = Math.round(Number(/animation-delay:([\d.]+)s/.exec(style)?.[1] ?? 0) * 1000);
  const has = (c: string) => cls.includes(c);
  const origin = /transform-origin:([\d.]+)px ([\d.]+)px/.exec(style);
  if (has('bob')) {
    const n = cls.find((c) => /^b[123]$/.test(c));
    return { kind: 'bob', ms: 2800, delay: n ? Number(n[1]) * 300 : 0 };
  }
  if (has('sigh')) return { kind: 'sigh', ms: 3400, delay: 0 };
  if (has('balloon')) return { kind: 'balloon', ms: 4000, delay: styled };
  if (has('bulb')) return { kind: 'bulb', ms: 1800, delay: styled };
  if (has('swing')) {
    return {
      kind: 'swing',
      ms: 4000,
      delay: has('s2') ? 1200 : 0,
      origin: origin ? [Number(origin[1]), Number(origin[2])] : [0, 0],
    };
  }
  if (has('steam')) return { kind: 'steam', ms: 2200, delay: 0 };
  if (has('neon')) return { kind: 'neon', ms: 4000, delay: 0 };
  if (has('pulse')) return { kind: 'pulse', ms: 2400, delay: has('p2') ? 1000 : 0 };
  if (has('tw')) {
    return { kind: 'twinkle', ms: 2400, delay: has('tw2') ? 800 : has('tw3') ? 1500 : 0 };
  }
  return null;
}

type Item = { node: Node; parent: Node; m: Matrix; box: Box | null; move: Move | null };

function collect(node: Node, m: Matrix, items: Item[]): void {
  if (node.tag === 'defs') return;
  for (const child of node.children) {
    const move = moveOf(child);
    if (move || ['rect', 'circle', 'ellipse', 'path'].includes(child.tag)) {
      items.push({ node: child, parent: node, m, box: boxOf(child, m), move });
    } else {
      collect(child, multiply(m, transformOf(child.attrs.transform)), items);
    }
  }
}

const overlaps = (a: Box, b: Box) =>
  a[0] < b[2] - 1 && a[2] > b[0] + 1 && a[1] < b[3] - 1 && a[3] > b[1] + 1;

type Layer = {
  kind: SignupMoveKind;
  ms: number;
  delay: number;
  box: Box;
  origin?: [number, number];
  svg: string;
};

const isIdentity = (m: Matrix) => m.every((v, i) => v === IDENTITY[i]);

// The moving parts of a scene, cut out of it in the order they were drawn, each drawn once in its
// own small picture and moved whole. A part something still is drawn over stays in the scene (it
// would come out over that thing otherwise).
function cutLayers(svg: string): { still: string; layers: Layer[] } {
  const root = parseSvg(svg);
  const items: Item[] = [];
  collect(root, IDENTITY, items);
  const live = new Set(items.filter((i) => i.move && i.box));
  for (let changed = true; changed;) {
    changed = false;
    items.forEach((item, at) => {
      if (!live.has(item) || !item.box) return;
      const mine = item.box;
      const blocked = items.slice(at + 1).some((later) => {
        if (live.has(later) || !later.box || !overlaps(mine, later.box)) return false;
        const ink = later.node.attrs.fill ?? '';
        return !ink.includes('fade') && Number(later.node.attrs.opacity ?? 1) > 0.3;
      });
      if (blocked) {
        live.delete(item);
        changed = true;
      }
    });
  }
  const defs = root.children.find((c) => c.tag === 'defs');
  const wrap = (item: Item): Node =>
    isIdentity(item.m)
      ? item.node
      : { tag: 'g', attrs: { transform: `matrix(${item.m.join(' ')})` }, children: [item.node] };
  // The bulbs of one delay are one picture.
  const groups: { move: Move; items: Item[] }[] = [];
  for (const item of items) {
    const move = item.move;
    if (!live.has(item) || !move) continue;
    const same =
      move.kind === 'bulb'
        ? groups.find((g) => g.move.kind === 'bulb' && g.move.delay === move.delay)
        : undefined;
    if (same) same.items.push(item);
    else groups.push({ move, items: [item] });
  }
  const layers: Layer[] = groups.map(({ move, items: part }) => {
    let box: Box | null = null;
    for (const it of part) {
      const b = it.box as Box;
      box = box
        ? [
            Math.min(box[0], b[0]),
            Math.min(box[1], b[1]),
            Math.max(box[2], b[2]),
            Math.max(box[3], b[3]),
          ]
        : b;
    }
    const r = (v: number) => Math.round(v * 100) / 100;
    const b = box as Box;
    const x0 = r(b[0] - 2);
    const y0 = r(b[1] - 2);
    const w = Math.max(1, r(b[2] + 2 - x0));
    const h = Math.max(1, r(b[3] + 2 - y0));
    const body = part.map((it) => serialize(wrap(it))).join('');
    const uses = body.includes('url(#') && defs ? serialize(defs) : '';
    const xml = `<svg width="${w}" height="${h}" viewBox="${x0} ${y0} ${w} ${h}">${uses}${body}</svg>`;
    return {
      kind: move.kind,
      ms: move.ms,
      delay: move.delay,
      box: [x0, y0, w, h],
      origin: move.origin,
      svg: xml,
    };
  });
  for (const item of items) {
    if (live.has(item)) item.parent.children = item.parent.children.filter((c) => c !== item.node);
  }
  return { still: serialize(root), layers };
}

const BLANK_SCREENS = {
  wScreen0: '#5CB8FF',
  wScreen1: '#FF5C93',
  wScreen2: '#4FD1A5',
  wScreen3: '#F2B53A',
};
const CREW = {
  'crew.k0': '',
  'crew.k1': '',
  'crew.k2': '',
  'crew.k3': '',
  'crew.p0': '',
  'crew.p1': '',
  'crew.p2': '',
  'crew.p3': '',
};

// Each scene, each state the step shows.
function states(): Record<string, [keyof Scenes, Context]> {
  const consents = (n: 0 | 1 | 2): Context => ({
    c1: n >= 1,
    c2: n >= 2,
    both: n === 2,
    'not.both': n !== 2,
    doorFill: n === 2 ? '#FFE7A8' : n === 1 ? '#B9744A' : '#7A3A44',
    doorSpill: n === 2 ? '#FFE7A8' : '#E8DCCB',
    ropeSag: n === 2 ? 420 : 372,
  });
  // The phone: 0 digits, some, most, the whole number (the tower's lights and the signal).
  const phone = (level: 0 | 1 | 2 | 3): Context => {
    const digits = [0, 4, 8, 10][level] ?? 0;
    const ok = level === 3;
    return {
      towerTop: ok ? '#0E8745' : digits ? '#F2B53A' : '#B9C7BD',
      rungs: [200, 160, 120, 80, 40].map((y, i) => ({
        y,
        c: digits >= (i + 1) * 2 ? '#0E8745' : '#D6E6DA',
      })),
      towerWave: '',
      towerOp: digits >= 5 ? 1 : 0,
      towerOp2: ok ? 1 : 0,
      signalOp: ok ? 1 : digits ? 0.35 : 0,
      pKanki: '',
      phoneOk: false,
    };
  };
  return {
    welcome: ['welcome', { ...BLANK_SCREENS, ...CREW, says: [] }],
    consents0: ['consents', consents(0)],
    consents1: ['consents', consents(1)],
    consents2: ['consents', consents(2)],
    phone0: ['phone', phone(0)],
    phone1: ['phone', phone(1)],
    phone2: ['phone', phone(2)],
    phone3: ['phone', phone(3)],
    code: ['codeBg', { kodKanki: '' }],
    name: ['name', { neonColor: '#FF5C93', brushCls: '', nKanki: '' }],
    birth: ['birth', { bKanki: '', lit: false }],
    birthLit: ['birth', { bKanki: '', lit: true }],
    genderOpen: ['gender', { curL: -112, curR: 112, gPicked: false }],
    genderShut: ['gender', { curL: 0, curR: 0, gPicked: true }],
    photo: [
      'photo',
      { hasPhoto: false, flash: false, camCls: '', bulbFill: '#F2B53A', fKanki: '' },
    ],
    photoTaken: [
      'photo',
      { hasPhoto: true, flash: false, camCls: '', bulbFill: '#F2B53A', fKanki: '' },
    ],
    under: ['under', {}],
  };
}

export function signupScenesSource(root: string): string {
  const require = createRequire(import.meta.url);
  const scenes = require(join(root, 'docs/design/kaynak/kayit/sahneler.cjs')) as Scenes;
  const fonts = loadFonts(root);
  const cut = Object.entries(states()).map(([key, [scene, ctx]]) => ({
    key,
    ...cutLayers(structure(fill(scenes[scene](), ctx), fonts)),
  }));
  const entries = cut.map(({ key, still }) => `  ${key}: ${JSON.stringify(native(still))},`);
  // A moving part shared by several states is written once.
  const names = new Map<string, string>();
  const consts: string[] = [];
  const lists = cut.map(({ key, layers }) => {
    const refs = layers.map((l) => {
      const body = JSON.stringify({ ...l, svg: native(l.svg) });
      let name = names.get(body);
      if (!name) {
        name = `L${names.size}`;
        names.set(body, name);
        consts.push(`const ${name}: SignupLayer = ${body};`);
      }
      return name;
    });
    return `  ${key}: [${refs.join(', ')}],`;
  });
  const kinds =
    "'bob' | 'sigh' | 'balloon' | 'bulb' | 'swing' | 'steam' | 'neon' | 'pulse' | 'twinkle'";
  return (
    `// Generated by scripts/sistem/signupScenes.ts from docs/design/kaynak/kayit/sahneler.cjs. Do not\n// edit; run the script.\n` +
    `export const SIGNUP_SCENES = {\n${entries.join('\n')}\n} as const;\n\nexport type SignupSceneKey = keyof typeof SIGNUP_SCENES;\n\n` +
    `// A scene's moving parts (the canvas's loops), each its own picture: its box in the board, how it\n// moves, and where it turns.\nexport type SignupLayer = {\n  kind: ${kinds};\n  ms: number;\n  delay: number;\n  box: readonly [number, number, number, number];\n  origin?: readonly [number, number];\n  svg: string;\n};\n\n` +
    `${consts.join('\n')}\n\nexport const SIGNUP_LAYERS: Record<SignupSceneKey, readonly SignupLayer[]> = {\n${lists.join('\n')}\n};\n`
  );
}

if (process.argv[1]?.endsWith('signupScenes.ts')) {
  const root = join(import.meta.dirname, '../..');
  writeFileSync(
    join(root, 'apps/mobile/src/theme/signupScenes.generated.ts'),
    signupScenesSource(root),
  );
}
