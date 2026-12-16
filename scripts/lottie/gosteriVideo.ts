// `pnpm lottie:gosteri-video`: a vertical promo (1080 × 1920, 30 fps, about 22 s) made from the
// Lottie showcase (gosteri.ts): the buddy's name, the eight feelings on four buddies, a jump, the
// heart, the shine, every ready look with confetti, then the logo card. Each piece plays its own
// Lottie frames in real time (lottie-web, goToAndStop), so nothing is redrawn and no frame jumps;
// the ground, the spring and the fonts are the app's (videoKit.ts). Writes
// scripts/lottie/out/skall-gosteri.mp4; `--stills 3,8` writes those moments as PNGs. The Lottie
// trial, docs/decisions/lottie-deneme.md.
import { parseArgs } from 'node:util';

import { duygular, kalabalik, kalp, parilti, zipla } from './gosteri.ts';
import { kankiLottie } from './kanki.ts';
import { baseCss, baseJs, catalog, player, record, TAVSAN } from './videoKit.ts';

const SECONDS = 22.4;
const byName = (n: string) => {
  const l = catalog.readyLooks.find((x) => x.name === n);
  if (!l) throw new Error(`no ready look ${n}`);
  return l.code;
};
const looks = catalog.readyLooks.map((l) => l.code);
// Four buddies for the feelings, two each in the library's order.
const FEEL = [TAVSAN, byName('Kedi kulağı'), byName('Gözlük'), byName('Uzaylı')];
const JUMP = [byName('Taç'), TAVSAN, byName('Kovboy')];
const SHINE = [byName('Melek'), byName('Büyücü'), byName('Süper kahraman')];
const names = Object.fromEntries(catalog.emotions.map((e) => [e.id, e.name]));

const data: Record<string, unknown> = {
  idle: kankiLottie(TAVSAN, 'tavsan'),
  kalp: kalp(TAVSAN).lottie,
  kalabalik: kalabalik(looks).lottie,
};
FEEL.forEach((c, i) => (data[`d${i}`] = duygular(c).lottie));
JUMP.forEach((c, i) => (data[`z${i}`] = zipla(c).lottie));
SHINE.forEach((c, i) => (data[`p${i}`] = parilti(c).lottie));
const feelings = catalog.emotions.map((e) => e.id);

const page = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss()}
.pc{position:absolute;transform-origin:50% 100%}
.lbl{position:absolute;text-align:center;font-weight:800;font-size:46px;letter-spacing:-.02em}
</style></head><body>
<div id="floor"></div>
<div id="stage" class="abs" style="width:1080px;height:1920px"></div>
<div id="night"></div>
<div id="end" class="abs" style="width:1080px;height:1920px"></div>
<script>${player()}</script>
<script>
${baseJs()}
const DATA=${JSON.stringify(data)};
const FEELINGS=${JSON.stringify(feelings)},NAMES=${JSON.stringify(names)};
const stage=document.getElementById('stage'),end=document.getElementById('end');
// A piece: its Lottie drawn \`scale\` times its size, centred on x, its top at y.
function piece(id,x,y,scale,parent){
  const d=DATA[id],el=document.createElement('div');el.className='pc';
  const w=d.w*scale,h=d.h*scale;el.style.cssText='width:'+w+'px;height:'+h+'px;left:'+(x-w/2)+'px;top:'+y+'px';
  (parent||stage).append(el);
  const a=lottie.loadAnimation({container:el,renderer:'svg',loop:true,autoplay:false,animationData:JSON.parse(JSON.stringify(d))});
  return {el,a,op:d.op,h};
}
// Plays from frame f0 at born (real time, 60 fps files), pops in, fades at gone.
function play(p,t,born,gone,f0,loop){
  const s=pop(t-born)*(gone===undefined?1:1-inout((t-gone)/.35));
  let f=(f0||0)+Math.max(0,t-born)*60;if(loop!==false)f=f%p.op;else f=Math.min(f,p.op-1);
  p.a.goToAndStop(f,true);
  p.el.style.opacity=clamp(s*3.3);p.el.style.transform='translateY('+((1-s)*p.h*.12)+'px) scale('+(.5+.5*s)+')';
  p.el.style.visibility=s<=0.001?'hidden':'visible';
}

// Scene 1, 0–2.4 s: the Tavşan buddy, the name.
const s1={k:piece('idle',540,560,3.2),a:text('h1','skall',260),b:text('p','Kankiler canlandı.',450)};
// Scene 2, 2.4–6.4 s: eight feelings, two on each of four buddies, each its file in real time from
// just before its feeling (the face shuts and opens into it), the feeling's name under it.
const SLOT=120,T2=2.4;
const feel=[0,1,2,3].map(i=>{const col=i%2,row=Math.floor(i/2);const x=270+col*540,y=340+row*700;
  const p=piece('d'+i,x,y,1);const l=document.createElement('div');l.className='lbl';l.style.cssText='left:'+(x-240)+'px;width:480px;top:'+(y+575)+'px';stage.append(l);
  return {p,l,f0:(1+2*i)*SLOT-8,first:FEELINGS[2*i],second:FEELINGS[2*i+1]};});
const s2={a:text('h2','Sekiz duygu.',200)};
// Scene 3, 6.4–9.4 s: three jumps, out of step.
const jumps=[0,1,2].map(i=>piece('z'+i,200+i*340,820,.78));
const s3={a:text('h2','Zıpla.',300)};
// Scene 4, 9.4–12.6 s: the heart.
const heart=piece('kalp',540,380,2.2);
const s4={a:text('h2','Kalbini göster.',240)};
// Scene 5, 12.6–15 s: the shine, one after another.
const shines=[0,1,2].map(i=>piece('p'+i,200+i*340,700,.78));
const s5={a:text('h2','Parla.',300)};
// Scene 6, 15–19 s: every ready look and the confetti.
const crowd=piece('kalabalik',540,560,1.45);
const s6={a:text('h2','Hep birlikte.',300)};
// Scene 7, 19 s on: the night, the mark, the name.
const logo=document.createElement('div');logo.innerHTML=LOGO;logo.className='abs';logo.style.cssText='left:240px;top:380px;width:600px;height:600px';end.append(logo);
const name=text('h1','skall',1000,end);name.style.color='#fff';
const line=text('p','Mekan içi sosyal oyun uygulaması',1180,end);line.style.cssText+='color:#fff;font-size:50px';
const fin=piece('idle',540,1500,2.4,end);
const night=document.getElementById('night');

window.render=function(t){
  play(s1.k,t,.1,2.1);show(s1.a,t,.35,2.1);show(s1.b,t,.7,2.1);
  feel.forEach((c,i)=>{const born=T2+.1+i*.08,gone=T2+3.8;play(c.p,t,born,gone,c.f0,false);
    const f=c.f0+Math.max(0,t-born)*60,which=f<(2+2*i)*SLOT?c.first:c.second;
    if(c.l.dataset.id!==which){c.l.dataset.id=which;c.l.textContent=NAMES[which];}
    // The name changes while the face is shut: a small pop each time.
    const since=(f<(2+2*i)*SLOT?f-(1+2*i)*SLOT:f-(2+2*i)*SLOT)/60;const u=pop(since);
    c.l.style.opacity=clamp(pop(t-born)*3)*(1-inout((t-gone)/.35));c.l.style.transform='scale('+(.7+.3*u)+')';});
  show(s2.a,t,T2+.05,T2+3.8);
  jumps.forEach((p,i)=>play(p,t,6.45+i*.12,9.15,i*18));show(s3.a,t,6.5,9.15);
  play(heart,t,9.45,12.35,0,false);show(s4.a,t,9.5,12.35);
  shines.forEach((p,i)=>play(p,t,12.65+i*.1,14.75,0,false));show(s5.a,t,12.7,14.75);
  play(crowd,t,15.05,18.8);show(s6.a,t,15.1,18.8);
  const r=inout((t-18.9)/.6)*Math.hypot(W,H);night.style.clipPath='circle('+r+'px at 540px 1700px)';
  end.style.opacity=clamp((t-19.3)/.3);
  const lp=pop(t-19.35);logo.style.transform='scale('+(.4+.6*lp)+')';logo.style.opacity=clamp(lp*3.3);
  name.style.opacity=out((t-19.7)/.5);name.style.transform='translateY('+((1-out((t-19.7)/.5))*40)+'px)';
  line.style.opacity=.75*out((t-20)/.5);line.style.transform='translateY('+((1-out((t-20)/.5))*40)+'px)';
  play(fin,t,20.3);
};
window.render(0);
</script></body></html>`;

const { values } = parseArgs({ options: { stills: { type: 'string' } } });
console.log(
  await record(page, {
    seconds: SECONDS,
    name: 'skall-gosteri',
    stills: values.stills,
    prefix: 'gosteri',
  }),
);
