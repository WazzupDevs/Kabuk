// Mekan akışı's reaction faces (ifade tuvali, Face panosu; the owner's call, 30 Kasım,
// docs/decisions/akis-ifade-alinti.md): the capsule buddies' own emotion faces from the drawing
// library (docs/design/kaynak/kapsul/kapsul-cizim-kutuphanesi.js), each filling a mustard round, and
// the heart in its own pink round → apps/mobile/src/theme/feedFaces.generated.ts, keyed like the
// server's reactions (supabase/functions/_shared/pure/venueFeed.ts → VENUE_POST_REACTIONS).
// `node --experimental-strip-types scripts/sistem/feedFaces.ts`; feedFaces.test.ts checks the file.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { VENUE_POST_REACTIONS } from '../../supabase/functions/_shared/pure/venueFeed.ts';

type Library = { pop: (looks: Record<string, string>, emotion: string) => string };

// The round's box from 0 (react-native-svg drew a clipped face larger under a shifted viewBox).
const VIEW = '0 0 30 30';
const SHIFT = 'translate(-9 -8)';
const BODY = '#F2B53A';
const HEART_ROUND = '#FF5C93';
const SHADE = '<path d="M24 8a15 15 0 0 1 0 30a11 15 0 0 0 0-30z" fill="#14112B" opacity="0.12"/>';

function heart(cx: number, cy: number, s: number, fill: string): string {
  return `<path d="M${cx} ${cy + 2.2 * s}C${cx - 3.4 * s} ${cy} ${cx - 2.6 * s} ${cy - 2.6 * s} ${cx} ${cy - 1 * s}C${cx + 2.6 * s} ${cy - 2.6 * s} ${cx + 3.4 * s} ${cy} ${cx} ${cy + 2.2 * s}Z" fill="${fill}"/>`;
}

// The small marks that stay inside the round (the library's own run outside it).
const MARKS: Record<string, string> = {
  asik: heart(32.6, 12.4, 0.7, '#FF4F8B') + heart(15.4, 12.6, 0.55, '#FF4F8B'),
  saskin:
    '<path d="M11.6 13.6l1.4 1.1M11.4 17.2h1.8M36.4 13.6l-1.4 1.1M36.6 17.2h-1.8" stroke="#FF8A1F" stroke-width="1.1" stroke-linecap="round"/>',
  kizgin:
    '<path transform="translate(-2.4 1.6)" d="M32.4 9.6q1.2 1.2 0 2.4M36.2 9.6q-1.2 1.2 0 2.4M33.1 8.9q1.2 1.2 2.4 0M33.1 12.7q1.2-1.2 2.4 0" stroke="#E0402C" stroke-width="1" fill="none" stroke-linecap="round"/>',
};

// The server's kinds and the library's emotions.
const EMOTION = {
  love: 'asik',
  haha: 'kahkaha',
  wow: 'saskin',
  cute: 'utangac',
  sad: 'uzgun',
  angry: 'kizgin',
} as const;

// The parts of each face that move on their own (the owner's call, 2 Aralık: the faces act out
// their feeling with the face itself, not by hopping or turning): the face's drawn parts after its
// shade, by their order in the library's drawing. Every part is a layer of its own over the rest.
const PARTS: Record<string, Record<string, number[]>> = {
  love: { eyeL: [1], eyeR: [2], blush: [4, 5], floatR: [6], floatL: [7] },
  haha: { eyes: [1], tears: [2, 3], mouth: [4, 5] },
  wow: { eyes: [1, 2, 3, 4], brows: [5], mouth: [6], marks: [7] },
  cute: { eyes: [1], blush: [2, 3, 4] },
  sad: { eyes: [1, 2], brows: [3], tear: [4], mouth: [5] },
  angry: { brows: [3], mouth: [4, 5], steam: [6] },
};

// Drops the library's animation classes: the app moves the whole face itself.
function still(svg: string): string {
  return svg.replace(/ class="[^"]*"/g, '');
}

export function feedFacesSource(root: string): string {
  const src = readFileSync(
    join(root, 'docs/design/kaynak/kapsul/kapsul-cizim-kutuphanesi.js'),
    'utf8',
  );
  // The library is a plain script.
  const LOOK = new Function(`${src};return LOOK`)() as Library;
  const looks = { c: 'hardal' };
  const layers: string[] = [];
  const entries = VENUE_POST_REACTIONS.map((kind) => {
    if (kind === 'like') {
      const drawing = `<svg viewBox="${VIEW}"><g transform="${SHIFT}"><circle cx="24" cy="23" r="15" fill="${HEART_ROUND}"/>${heart(24, 22.6, 2.7, '#FFFFFF')}</g></svg>`;
      return `  ${kind}: ${JSON.stringify(drawing)},`;
    }
    const emotion = EMOTION[kind];
    const pop = LOOK.pop(looks, emotion);
    const found = /<g class="cp-b">([\s\S]*?)<\/g><\/g>/.exec(pop)?.[1];
    if (!found) throw new Error(`kapsul-cizim-kutuphanesi: ${emotion} has another body`);
    const face = found.replace(/^<rect[^>]*\/><path[^>]*\/>/, '');
    const id = `ff-${kind}`;
    const drawing = still(
      `<svg viewBox="${VIEW}"><defs><clipPath id="${id}"><circle cx="15" cy="15" r="15"/></clipPath></defs><g clip-path="url(#${id})"><g transform="${SHIFT}"><circle cx="24" cy="23" r="15" fill="${BODY}"/>${SHADE}${face}${MARKS[emotion] ?? ''}</g></g></svg>`,
    );
    const elements = still(face + (MARKS[emotion] ?? '')).match(/<[a-z]+ [^>]*\/>/g) ?? [];
    const parts = PARTS[kind] ?? {};
    const taken = new Set(Object.values(parts).flat());
    const layer = (name: string, body: string, ground = '') =>
      `<svg viewBox="${VIEW}"><defs><clipPath id="${id}-${name}"><circle cx="15" cy="15" r="15"/></clipPath></defs><g clip-path="url(#${id}-${name})"><g transform="${SHIFT}">${ground}${body}</g></g></svg>`;
    const base = layer(
      'base',
      elements.filter((_e, i) => !taken.has(i)).join(''),
      `<circle cx="24" cy="23" r="15" fill="${BODY}"/>${SHADE}`,
    );
    const partLayers = Object.entries(parts).map(
      ([name, at]) =>
        `      ${name}: ${JSON.stringify(layer(name, at.map((i) => elements[i]).join('')))},`,
    );
    layers.push(
      `  ${kind}: {\n    base: ${JSON.stringify(base)},\n    parts: {\n${partLayers.join('\n')}\n    },\n  },`,
    );
    return `  ${kind}: ${JSON.stringify(drawing)},`;
  });
  return `// Generated by scripts/sistem/feedFaces.ts from the capsule drawing library. Do not edit; run the\n// script.\nexport const FEED_FACES = {\n${entries.join('\n')}\n} as const;\n\n// Each face in layers: the still rest and the parts that move on their own (FeedArt → FeedFace,\n// \`alive\`).\nexport const FEED_FACE_LAYERS: Record<string, { base: string; parts: Record<string, string> }> = {\n${layers.join('\n')}\n};\n`;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('feedFaces.ts')) {
  const root = process.cwd();
  writeFileSync(join(root, 'apps/mobile/src/theme/feedFaces.generated.ts'), feedFacesSource(root));
}
