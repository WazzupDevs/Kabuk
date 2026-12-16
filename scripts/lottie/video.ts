// `pnpm lottie:video`: a short vertical promo (1080 × 1920, 30 fps, about 16 s) made from the
// buddies' Lottie files (scripts/lottie/kanki.ts, every ready look of content/capsule-catalog.json)
// and the app's own design: the aura scene's ground and glows (theme/aura.ts → AURA.scene), the
// pop spring (MOTION.springs.pop), the logo (scripts/icon/mark.ts → splashSvg), Inter. Every frame
// is drawn by Chromium from the time alone (lottie-web, goToAndStop), so the video is the same
// each run; ffmpeg writes scripts/lottie/out/skall-tanitim.mp4 (H.264). The Lottie trial,
// docs/decisions/lottie-deneme.md.
import { parseArgs } from 'node:util';

import { kankiLottie } from './kanki.ts';
import { baseCss, baseJs, catalog, H, player, record, TAVSAN, W } from './videoKit.ts';

const SECONDS = 16;
const looks = catalog.readyLooks.map((l) => l.code);
const data = Object.fromEntries(looks.map((code) => [code, kankiLottie(code, code)]));

const page = `<!doctype html><html><head><meta charset="utf-8"><style>
${baseCss()}
</style></head><body>
<div id="floor"></div>
<div id="stage" class="abs" style="width:${W}px;height:${H}px"></div>
<div id="night"></div>
<div id="end" class="abs" style="width:${W}px;height:${H}px"></div>
<script>${player()}</script>
<script>
const DATA=${JSON.stringify(data)};
${baseJs()}
const TAVSAN=${JSON.stringify(TAVSAN)},LOOKS=${JSON.stringify(looks)};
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

const { values } = parseArgs({ options: { stills: { type: 'string' } } });
console.log(await record(page, { seconds: SECONDS, name: 'skall-tanitim', stills: values.stills }));
