// What the Lottie trial's promo videos share (video.ts, gosteriVideo.ts): the frame, the app's
// ground and colours, the fonts, the pop spring and easings for the page, the logo card, and the
// recorder (every frame drawn by Chromium from the time alone, piped to ffmpeg as H.264).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { splashSvg } from '../icon/mark.ts';

export const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, '..', '..');
const require = createRequire(import.meta.url);

export const W = 1080;
export const H = 1920;
export const FPS = 30;

// theme/aura.ts → AURA.scene.light and MOTION.springs.pop, BRAND.ink (brand.ts).
export const SCENE = {
  top: '#E7F5EA',
  bottom: '#FCF1F7',
  glows: [
    'radial-gradient(90% 80% at 15% 0%, rgba(30,216,115,.40), transparent 70%)',
    'radial-gradient(80% 80% at 95% 10%, rgba(255,159,192,.45), transparent 70%)',
    'radial-gradient(70% 60% at 50% 110%, rgba(255,208,138,.45), transparent 70%)',
  ],
  shadow: 'rgba(4,73,35,.24)',
};
export const POP = { stiffness: 260, damping: 17, mass: 1 };
export const INK = '#14112B';

export const catalog = JSON.parse(
  readFileSync(join(root, 'content', 'capsule-catalog.json'), 'utf8'),
) as {
  readyLooks: { name: string; code: string }[];
  emotions: { id: string; name: string }[];
};
export const TAVSAN = 'c:krem e:koyu h:tavsan';

const font = (file: string) =>
  readFileSync(join(root, 'apps', 'mobile', 'assets', 'fonts', file)).toString('base64');
export const player = (build = 'lottie_svg.min.js') =>
  readFileSync(require.resolve(`lottie-web/build/player/${build}`), 'utf8');

// The page's head: fonts, the ground, the text and the end card's styles.
export const baseCss = () => `
@font-face{font-family:Inter;font-weight:600;src:url(data:font/ttf;base64,${font('Inter_600SemiBold.ttf')})}
@font-face{font-family:Inter;font-weight:800;src:url(data:font/ttf;base64,${font('Inter_800ExtraBold.ttf')})}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
body{font-family:Inter;color:${INK};background:${SCENE.glows.join(',')},linear-gradient(${SCENE.top},${SCENE.bottom})}
.abs{position:absolute;left:0;top:0}
.k{position:absolute;transform-origin:50% 100%}
.sh{position:absolute;border-radius:50%;background:${SCENE.shadow}}
.t{position:absolute;left:0;right:0;text-align:center;letter-spacing:-.02em}
.h1{font-weight:800;font-size:150px;line-height:1}
.h2{font-weight:800;font-size:76px;line-height:1.08}
.p{font-weight:600;font-size:54px;line-height:1.2;opacity:.8}
#floor{position:absolute;left:-10%;right:-10%;top:1500px;height:600px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,.95),rgba(255,255,255,0))}
.card{position:absolute;overflow:hidden;border-radius:40px;background:rgba(255,255,255,.6);box-shadow:inset 0 0 0 3px rgba(255,255,255,.85)}
.table{position:absolute;border-radius:48px;background:#FFFFFF;box-shadow:0 30px 60px rgba(20,17,43,.12),inset 0 0 0 3px rgba(255,255,255,.9)}
#night{position:absolute;inset:0;background:${INK}}
`;

// The page's helpers: the pop spring (Reanimated's model, closed form), easings, text.
export const baseJs = () => `
const W=${W},H=${H};
const P=${JSON.stringify(POP)};
const LOGO=${JSON.stringify(splashSvg(600))};
function pop(t){if(t<=0)return 0;const w=Math.sqrt(P.stiffness/P.mass),z=P.damping/(2*Math.sqrt(P.stiffness*P.mass)),wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t));}
const clamp=(v)=>Math.max(0,Math.min(1,v));
const out=(u)=>1-Math.pow(1-clamp(u),3);
const inout=(u)=>{u=clamp(u);return u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;};
function text(cls,str,y,parent){const d=document.createElement('div');d.className='t '+cls;d.textContent=str;d.style.top=y+'px';(parent||document.getElementById('stage')).append(d);return d;}
function show(d,t,born,gone){const u=out((t-born)/.5),v=gone===undefined?1:1-inout((t-gone)/.35);d.style.opacity=u*v*(d.classList.contains('p')?.8:1);d.style.transform='translateY('+((1-u)*40)+'px)';}
`;

type Tab = {
  evaluate<R, A>(fn: (a: A) => R, arg: A): Promise<R>;
  screenshot(o?: { path?: string; type?: 'png' }): Promise<Buffer>;
};

// Opens the page, then either writes the moments in `stills` as PNGs (out/<prefix>-<t>.png) or
// records `seconds` of it to out/<name>.mp4.
export async function record(
  page: string,
  o: { seconds: number; name: string; stills?: string; prefix?: string },
): Promise<string> {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await tab.setContent(page);
  await tab.evaluate(() => document.fonts.ready, undefined);
  const render = (t: number) =>
    (tab as unknown as Tab).evaluate(
      (s: number) => (window as unknown as { render(t: number): void }).render(s),
      t,
    );
  if (o.stills) {
    for (const t of o.stills.split(',').map(Number)) {
      await render(t);
      await tab.screenshot({ path: join(here, 'out', `${o.prefix ?? 'kare'}-${t}.png`) });
    }
    await browser.close();
    return '';
  }
  const outPath = join(here, 'out', `${o.name}.mp4`);
  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      String(FPS),
      '-c:v',
      'png',
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '18',
      '-preset',
      'slow',
      '-movflags',
      '+faststart',
      outPath,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const frames = Math.round(o.seconds * FPS);
  for (let i = 0; i < frames; i++) {
    await render(i / FPS);
    const png = await tab.screenshot({ type: 'png' });
    if (!ffmpeg.stdin.write(png)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
    if (i % 60 === 0) console.log(`${i}/${frames}`);
  }
  ffmpeg.stdin.end();
  await new Promise<void>((ok, fail) =>
    ffmpeg.on('close', (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg ${code}`)))),
  );
  await browser.close();
  return outPath.slice(root.length + 1);
}
