// Kayıt adımlarının tam boy sahneleri (kayıt tuvali, KayitProto panosu; proje sahibinin onayı,
// 1 Aralık): docs/design/kaynak/kayit/sahneler.cjs'in çizimleri, adımın her hâli için bir kez,
// react-native-svg'nin okuyabileceği düz SVG'ye çevrilir → apps/mobile/src/theme/signupScenes.generated.ts.
// Tuvalin hareket sınıfları, satır içi stiller, iç içe svg'ler ve filtreler atılır; tuvalin
// şablon delikleri ({{…}}, <sc-if>, <sc-for>) her hâlin değerleriyle doldurulur.
// `node --experimental-strip-types scripts/sistem/signupScenes.ts`; signupScenes.test.ts denetler.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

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

// react-native-svg: no nested svg (a buddy is drawn in its own 48 × 76 box from -10), no classes,
// styles, filters or events; the app's font by its registered name.
function native(svg: string): string {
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
  s = s
    .replace(/ (class|style|role|onClick|aria-label|aria-hidden)="[^"]*"/g, '')
    .replace(/ filter="url\(#[\w-]+\)"/g, '')
    .replace(/<filter [\s\S]*?<\/filter>/g, '')
    .replace(
      /font-family="Plus Jakarta Sans,sans-serif" font-weight="800"/g,
      'font-family="PlusJakartaSans_800ExtraBold"',
    )
    .replace(
      /font-family="Plus Jakarta Sans,sans-serif" font-weight="700"/g,
      'font-family="PlusJakartaSans_700Bold"',
    )
    .replace(/ paint-order="[^"]*"/g, '')
    .replace(/\s+/g, ' ')
    .replace(/> </g, '><');
  // Long numbers (a scale of 1.5416666…) at two places.
  s = s.replace(/(\d+\.\d{3,})/g, (n) => String(Math.round(Number(n) * 100) / 100));
  if (/\{\{|<sc-|class=|<svg[^>]*viewBox="0 -10/.test(s))
    throw new Error('signupScenes: left over');
  return s;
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
  const entries = Object.entries(states()).map(([key, [scene, ctx]]) => {
    const svg = native(fill(scenes[scene](), ctx));
    return `  ${key}: ${JSON.stringify(svg)},`;
  });
  return `// Generated by scripts/sistem/signupScenes.ts from docs/design/kaynak/kayit/sahneler.cjs. Do not\n// edit; run the script.\nexport const SIGNUP_SCENES = {\n${entries.join('\n')}\n} as const;\n\nexport type SignupSceneKey = keyof typeof SIGNUP_SCENES;\n`;
}

if (process.argv[1]?.endsWith('signupScenes.ts')) {
  const root = join(import.meta.dirname, '../..');
  writeFileSync(
    join(root, 'apps/mobile/src/theme/signupScenes.generated.ts'),
    signupScenesSource(root),
  );
}
