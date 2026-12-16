// `pnpm lottie:video`: a short vertical promo (1080 × 1920, 30 fps, about 16 s) made from the
// buddies' Lottie files (scripts/lottie/kanki.ts, every ready look of content/capsule-catalog.json)
// and the app's own design: the aura scene's ground and glows (theme/aura.ts → AURA.scene), the
// pop spring (MOTION.springs.pop), the logo (scripts/icon/mark.ts → splashSvg), Inter. Every frame
// is drawn by Chromium from the time alone (lottie-web, goToAndStop), so the video is the same
// each run; ffmpeg writes scripts/lottie/out/skall-tanitim.mp4 (H.264). The Lottie trial,
// docs/decisions/lottie-deneme.md.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { splashSvg } from '../icon/mark.ts';

import { kankiLottie } from './kanki.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const require = createRequire(import.meta.url);

const W = 1080;
const H = 1920;
const FPS = 30;
const SECONDS = 16;

const catalog = JSON.parse(readFileSync(join(root, 'content', 'capsule-catalog.json'), 'utf8')) as {
  readyLooks: { name: string; code: string }[];
};
const TAVSAN = 'c:krem e:koyu h:tavsan';
const looks = catalog.readyLooks.map((l) => l.code);
const data = Object.fromEntries(looks.map((code) => [code, kankiLottie(code, code)]));

const font = (file: string) =>
  readFileSync(join(root, 'apps', 'mobile', 'assets', 'fonts', file)).toString('base64');
const player = readFileSync(require.resolve('lottie-web/build/player/lottie_svg.min.js'), 'utf8');

// theme/aura.ts → AURA.scene.light and MOTION.springs.pop, BRAND.ink (brand.ts).
const SCENE = {
  top: '#E7F5EA',
  bottom: '#FCF1F7',
  glows: [
    'radial-gradient(90% 80% at 15% 0%, rgba(30,216,115,.40), transparent 70%)',
    'radial-gradient(80% 80% at 95% 10%, rgba(255,159,192,.45), transparent 70%)',
    'radial-gradient(70% 60% at 50% 110%, rgba(255,208,138,.45), transparent 70%)',
  ],
  shadow: 'rgba(4,73,35,.24)',
};
const POP = { stiffness: 260, damping: 17, mass: 1 };
const INK = '#14112B';

const page = `<!doctype html><html><head><meta charset="utf-8"><style>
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
</style></head><body>
<div id="floor"></div>
<div id="stage" class="abs" style="width:${W}px;height:${H}px"></div>
<div id="night"></div>
<div id="end" class="abs" style="width:${W}px;height:${H}px"></div>
<script>${player}</script>
<script>
const DATA=${JSON.stringify(data)};
const LOGO=${JSON.stringify(splashSvg(600))};
const W=${W},H=${H},TAVSAN=${JSON.stringify(TAVSAN)},LOOKS=${JSON.stringify(looks)};
const P=${JSON.stringify(POP)};
// The pop spring from 0 to 1 (Reanimated's model: mass, stiffness, damping), closed form.
function pop(t){if(t<=0)return 0;const w=Math.sqrt(P.stiffness/P.mass),z=P.damping/(2*Math.sqrt(P.stiffness*P.mass)),wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t));}
const clamp=(v)=>Math.max(0,Math.min(1,v));
const out=(u)=>1-Math.pow(1-clamp(u),3);
const inout=(u)=>{u=clamp(u);return u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;};
const stage=document.getElementById('stage'),end=document.getElementById('end');
// A buddy: its Lottie, its shadow; drawn \`h\` tall with its feet at (x, y).
function buddy(code,x,y,h,offset,parent){
  const w=h*64/84,el=document.createElement('div');el.className='k';
  const sh=document.createElement('div');sh.className='sh';
  (parent||stage).append(sh,el);
  const a=lottie.loadAnimation({container:el,renderer:'svg',loop:true,autoplay:false,animationData:JSON.parse(JSON.stringify(DATA[code]))});
  return {el,sh,a,x,y,h,w,offset};
}
function place(b,t,born,gone){
  const s=pop(t-born)*(gone===undefined?1:1-inout((t-gone)/.35));
  const f=(t*60+b.offset)%156;b.a.goToAndStop(f,true);
  // The float's height now (the file's own curve, sine both ways), for the shadow under the feet.
  const u=f<78?f/78:(156-f)/78,rise=(1-Math.cos(Math.PI*u))/2;
  // The capsule's foot is 80 of the figure box's 84 units down (16 of room above, 4 below).
  const top=b.y-b.h*80/84;
  b.el.style.cssText='width:'+b.w+'px;height:'+b.h+'px;left:'+(b.x-b.w/2)+'px;top:'+top+'px;transform:translateY('+((1-s)*b.h*.2)+'px) scale('+(.4+.6*s)+');opacity:'+clamp(s*3.3);
  const sw=b.w*.42;b.sh.style.cssText='width:'+sw+'px;height:'+(b.h*.05)+'px;left:'+(b.x-sw/2)+'px;top:'+(b.y-b.h*.025)+'px;opacity:'+(clamp(s*3.3)*(1-.3*rise))+';transform:scaleX('+(1-.14*rise)+')';
}
// A table: the glass card the buddies stand behind (their feet out of sight).
function tableAt(x,y,w,h){const d=document.createElement('div');d.className='table';d.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';stage.append(d);return d;}
// A card for the grid: the buddy stands in it, cut at the card's foot.
function card(x,y,w,h){const d=document.createElement('div');d.className='card';d.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';stage.append(d);return d;}
function text(cls,str,y){const d=document.createElement('div');d.className='t '+cls;d.textContent=str;d.style.top=y+'px';stage.append(d);return d;}
function show(d,t,born,gone){const u=out((t-born)/.5),v=gone===undefined?1:1-inout((t-gone)/.35);d.style.opacity=u*v*(d.classList.contains('p')?.8:1);d.style.transform='translateY('+((1-u)*40)+'px)';}

// Scene 1, 0–4 s: the Tavşan buddy alone, the name.
const s1={k:buddy(TAVSAN,540,1640,940,0),t:tableAt(150,1400,780,320),a:text('h1','skall',300),b:text('p','Mekana gel, masaya otur.',490)};
// Scene 2, 4–8.5 s: a full table, twelve.
const twelve=LOOKS.filter(c=>c!==TAVSAN).slice(0,11).concat([TAVSAN]);
const back=[0,1,2,3,4,5].map(i=>buddy(twelve[i],150+i*156,1230,330,i*31));
const front=[6,7,8,9,10,11].map(i=>buddy(twelve[i],140+(i-6)*160,1420,380,i*31));
const table=tableAt(70,1300,940,220);
const s2={a:text('h2','Aynı masada',300),b:text('h2','herkes kendi',390),c:text('h2','telefonuyla oynar.',480)};
// Scene 3, 8.5–12.5 s: every ready look.
const grid=LOOKS.map((c,i)=>{const col=i%5,row=Math.floor(i/5),n=row===5?LOOKS.length-25:5;const cx=540+(col-(n-1)/2)*196,top=420+row*240;const box=card(cx-90,top,180,220);const b=buddy(c,90,262,300,(i*37)%156,box);b.box=box;return b;});
const s3={a:text('h2','Kankini süsle.',300)};
// Scene 4, 12.5–16 s: the night, the mark, the name.
const logo=document.createElement('div');logo.innerHTML=LOGO;logo.className='abs';logo.style.cssText='left:240px;top:380px;width:600px;height:600px';end.append(logo);
const name=document.createElement('div');name.className='t h1';name.textContent='skall';name.style.cssText+='color:#fff;top:1000px';end.append(name);
const line=document.createElement('div');line.className='t p';line.textContent='Mekan içi sosyal oyun uygulaması';line.style.cssText+='color:#fff;top:1180px;font-size:50px';end.append(line);
const fin=buddy(TAVSAN,540,2000,560,40,end);
const night=document.getElementById('night');

window.render=function(t){
  place(s1.k,t,.15,3.75);show(s1.a,t,.45,3.75);show(s1.b,t,.9,3.75);
  back.forEach((b,i)=>place(b,t,4.1+i*.07,8.2));front.forEach((b,i)=>place(b,t,4.35+i*.07,8.2));
  const tb=out((t-4)/.4)*(1-inout((t-8.2)/.35));table.style.opacity=tb;table.style.transform='translateY('+((1-tb)*30)+'px)';
  const t1=out((t-.05)/.45)*(1-inout((t-3.75)/.35));s1.t.style.opacity=t1;s1.t.style.transform='translateY('+((1-t1)*30)+'px)';
  show(s2.a,t,4.3,8.2);show(s2.b,t,4.45,8.2);show(s2.c,t,4.6,8.2);
  grid.forEach((b,i)=>{place(b,t,8.6+i*.045,12.3);const s=pop(t-8.5-i*.045)*(1-inout((t-12.3)/.35));b.box.style.opacity=clamp(s*3.3);b.box.style.transform='scale('+(.6+.4*s)+')';});show(s3.a,t,8.7,12.3);
  // The night comes up from the floor as a circle.
  const r=inout((t-12.4)/.6)*Math.hypot(W,H);night.style.clipPath='circle('+r+'px at 540px 1700px)';
  end.style.opacity=clamp((t-12.8)/.3);
  const lp=pop(t-12.85);logo.style.transform='scale('+(.4+.6*lp)+')';logo.style.opacity=clamp(lp*3.3);
  show(name,t,13.2);show(line,t,13.5);name.style.opacity=out((t-13.2)/.5);line.style.opacity=.75*out((t-13.5)/.5);
  place(fin,t,13.8);
};
window.render(0);
</script></body></html>`;

const { chromium } = await import('playwright');
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await tab.setContent(page);
await tab.evaluate(() => document.fonts.ready);
// `--stills 2,6.5`: only those moments, as PNGs beside the video (for a quick look).
const { values } = parseArgs({ options: { stills: { type: 'string' } } });
if (values.stills) {
  for (const t of values.stills.split(',').map(Number)) {
    await tab.evaluate((s) => (window as unknown as { render(t: number): void }).render(s), t);
    await tab.screenshot({ path: join(here, 'out', `kare-${t}.png`) });
  }
  await browser.close();
  process.exit(0);
}
const outPath = join(here, 'out', 'skall-tanitim.mp4');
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
const frames = SECONDS * FPS;
for (let i = 0; i < frames; i++) {
  await tab.evaluate((t) => (window as unknown as { render(t: number): void }).render(t), i / FPS);
  const png = await tab.screenshot({ type: 'png' });
  if (!ffmpeg.stdin.write(png)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
  if (i % 60 === 0) console.log(`${i}/${frames}`);
}
ffmpeg.stdin.end();
await new Promise<void>((ok, fail) =>
  ffmpeg.on('close', (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg ${code}`)))),
);
await browser.close();
console.log(`${outPath.slice(root.length + 1)}`);
