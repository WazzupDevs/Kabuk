// Kampüs Vahşi Yaşamı montajı: plaka + saydam kanki klipleri + kamera (kırpmayla yakınlaşma) + odak
// + anlatıcı + müzik + efekt → 1080x1920 mp4, ardından kalite kontrolü (ilk kare, donmuş kare, ses yüksekliği).
// Kullanım: node montaj.mjs <bolum.json> [--taslak | --denetle]
//   --denetle: yalnız bölüm dosyasını denetler ve eksik dosyaları sayar, montaj yapmaz.
//   --taslak: eksik klip, anlatıcı, müzik ya da efekt uyarı olur ve atlanır; kalite hatası çıkış kodunu bozmaz.
// Çıktı: <bölüm klasörü>/cikti/<id>.mp4 ve <id>-rapor.json. Gerekenler: Node 22, ffmpeg ve ffprobe (6+).
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { bolumOku, eksikDosyalar } from './bolum.mjs';

const boyut = (dosya) =>
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=width,height',
    '-of',
    'csv=p=0',
    dosya,
  ])
    .toString()
    .trim()
    .split(',')
    .map(Number);

const [yol, ...bayrak] = process.argv.slice(2);
if (!yol) {
  console.error('kullanım: node montaj.mjs <bolum.json> [--taslak]');
  process.exit(2);
}
const taslak = bayrak.includes('--taslak');
const denetle = bayrak.includes('--denetle');
const { bolum: b, hata, kok, plakalar } = bolumOku(yol);
if (hata.length) {
  console.error('bölüm dosyası hatalı:\n- ' + hata.join('\n- '));
  process.exit(1);
}
const eksik = eksikDosyalar(b, plakalar);
const eksikSet = new Set(eksik.map(([, p]) => p));
for (const [tur, p] of eksik) console.warn(`eksik ${tur}: ${p}`);
if (denetle) {
  console.log(
    `bölüm dosyası geçerli: ${b.id}, ${b.cekimler.length} çekim, ${b._sure} sn, ${eksik.length} eksik dosya`,
  );
  process.exit(0);
}
if (eksik.some(([tur]) => tur === 'plaka') || (eksik.length && !taslak)) {
  console.error(
    taslak ? 'plaka olmadan montaj yapılmaz' : 'eksik dosya var (denemek için --taslak)',
  );
  process.exit(1);
}

const { genislik: W, yukseklik: H, fps: FPS } = b.cikti;
const kamFps = b.cikti.kamera_fps ?? FPS;
const is = join(kok, 'cikti', b.id);
rmSync(is, { recursive: true, force: true });
mkdirSync(is, { recursive: true });
const ff = (args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-y', '-v', 'error', ...args], {
    stdio: ['ignore', 'inherit', 'inherit'],
  });
const sure = (p) =>
  Number(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      p,
    ])
      .toString()
      .trim(),
  );
const ad = (s) => s.replace(/[^A-Za-z0-9]/g, '_');
const n = (x) => Number(x.toFixed(5)).toString();

// ---------- Kamera ve odak ----------
// Anahtarlar arası geçiş yumuşak (smoothstep) ya da "egri": "dogrusal".
function parcali(keys, deger, T) {
  let ifade = n(deger(keys[keys.length - 1]));
  for (let i = keys.length - 2; i >= 0; i--) {
    const [a, c] = [keys[i], keys[i + 1]];
    const p = `clip((${T}-${n(a.t)})/${n(Math.max(c.t - a.t, 1e-3))},0,1)`;
    const e = c.egri === 'dogrusal' ? p : `(${p}*${p}*(3-2*${p}))`;
    ifade = `if(lt(${T},${n(c.t)}),${n(deger(a))}+(${n(deger(c) - deger(a))})*${e},${ifade})`;
  }
  return ifade;
}

function kameraFiltresi(c) {
  const keys = [...c.kamera].sort((x, y) => x.t - y.t);
  const T = kamFps === FPS ? `(in/${FPS})` : `(floor(in*${kamFps}/${FPS})/${kamFps})`;
  const z = parcali(keys, (k) => k.zum, T);
  const cx = parcali(keys, (k) => k.merkez[0], T);
  const cy = parcali(keys, (k) => k.merkez[1], T);
  const L = `clip((${cx})*W-W/(2*(${z})),0,W-W/(${z}))`;
  const U = `clip((${cy})*H-H/(2*(${z})),0,H-H/(${z}))`;
  const R = `(${L})+W/(${z})`,
    A = `(${U})+H/(${z})`;
  const q = (s) => `'${s}'`;
  return `perspective=x0=${q(L)}:y0=${q(U)}:x1=${q(R)}:y1=${q(U)}:x2=${q(L)}:y2=${q(A)}:x3=${q(R)}:y3=${q(A)}:sense=source:eval=frame:interpolation=cubic`;
}

// Odak dışındaki katmanın bulanıklığı: plaka 6, kanki 4 (çekimde "bulaniklik" ile değişir).
function odakKomutlari(c, katmanlar) {
  const bul = (k) => c.bulaniklik?.[k] ?? (k === 'plaka' ? 6 : 4);
  const odak = [...c.odak].sort((x, y) => x.t - y.t);
  const sigma = (k, t) => {
    let onceki = odak[0].hedef,
      simdi = odak[0];
    for (const o of odak)
      if (o.t <= t) {
        if (o !== simdi) onceki = simdi.hedef;
        simdi = o;
      }
    const hedefDeger = (h) => (h === k ? 0 : bul(k));
    const gecis = simdi.gecis ?? 0.6;
    const p = simdi === odak[0] ? 1 : Math.min(1, (t - simdi.t) / gecis);
    const e = p * p * (3 - 2 * p);
    return hedefDeger(onceki) + (hedefDeger(simdi.hedef) - hedefDeger(onceki)) * e;
  };
  const satirlar = [];
  const son = new Map();
  for (let i = 0; i <= Math.round(c.sure * FPS); i++) {
    const t = i / FPS;
    const k = katmanlar
      .map((l) => [l, Math.round(sigma(l, t) * 100) / 100])
      .filter(([l, v]) => son.get(l) !== v)
      .map(([l, v]) => (son.set(l, v), `gblur@${ad(l)} sigma ${v}`));
    if (k.length) satirlar.push(`${n(t)} ${k.join(', ')};`);
  }
  return { metin: satirlar.join('\n') + '\n', ilk: (l) => sigma(l, 0) };
}

// ---------- Çekimler ----------
const parcalar = [];
for (const c of b.cekimler) {
  const plaka = plakalar.get(c.plaka);
  const girdiler = [
    '-loop',
    '1',
    '-framerate',
    String(FPS),
    '-t',
    String(c.sure),
    '-i',
    plaka._yol,
  ];
  const oyuncular = (c.oyuncular ?? []).filter((o) => !eksikSet.has(o._klip));
  for (const o of oyuncular) {
    if (extname(o._klip) === '.webm') girdiler.push('-c:v', 'libvpx-vp9'); // VP9 alfasını yalnız libvpx okur
    girdiler.push('-i', o._klip);
  }
  const katmanlar = ['plaka', ...oyuncular.map((o) => o.id)];
  const odak = odakKomutlari(c, katmanlar);
  const cmd = join(is, `odak-${c.id}.txt`);
  writeFileSync(cmd, odak.metin);
  const g = [];
  g.push(
    `[0:v]sendcmd=f='${cmd}',scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},format=rgba,gblur@plaka=sigma=${odak.ilk('plaka')}[s0]`,
  );
  // Riso klibi plakanın kendi çözünürlüğündedir (VP9 için çift sayıya doldurulmuş olabilir): önce plaka boyuna
  // kırpılır, sonra plakayla aynı biçimde ölçeklenip kırpılır. Öteki klipler (Blender) çıktı karesindedir.
  const [pw, ph] = boyut(plaka._yol);
  oyuncular.forEach((o, i) => {
    const [kw, kh] = boyut(o._klip);
    const yerlestir =
      kw - pw >= 0 && kw - pw <= 1 && kh - ph >= 0 && kh - ph <= 1
        ? `crop=${pw}:${ph}:0:0,scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}`
        : `scale=${W}:${H}:flags=lanczos`;
    g.push(
      `[${i + 1}:v]fps=${FPS},${yerlestir},format=rgba,gblur@${ad(o.id)}=sigma=${odak.ilk(o.id)}[k${i}]`,
    );
    g.push(`[s${i}][k${i}]overlay=0:0:format=auto[s${i + 1}]`);
  });
  let son = `s${oyuncular.length}`;
  if (c.on_katman && existsSync(c.on_katman._yol)) {
    girdiler.push(
      '-loop',
      '1',
      '-framerate',
      String(FPS),
      '-t',
      String(c.sure),
      '-i',
      c.on_katman._yol,
    );
    const i = oyuncular.length + 1;
    g.push(`[${son}]${kameraFiltresi(c)}[kam]`);
    g.push(
      `[${i}:v]scale=${W}:${H}:flags=lanczos,format=rgba,gblur=sigma=${c.on_katman.bulaniklik ?? 10}[on]`,
    );
    g.push(`[kam][on]overlay=0:0:format=auto,format=yuv420p[v]`);
  } else {
    g.push(`[${son}]${kameraFiltresi(c)},format=yuv420p[v]`);
  }
  const cikti = join(is, `cekim-${c.id}.mp4`);
  ff([
    ...girdiler,
    '-filter_complex',
    g.join(';'),
    '-map',
    '[v]',
    '-t',
    String(c.sure),
    '-r',
    String(FPS),
    '-c:v',
    'libx264',
    '-crf',
    '12',
    '-preset',
    'medium',
    cikti,
  ]);
  parcalar.push(cikti);
  console.log(`çekim ${c.id}: ${c.sure} sn, ${oyuncular.length} oyuncu`);
}
const liste = join(is, 'liste.txt');
writeFileSync(liste, parcalar.map((p) => `file '${p}'`).join('\n') + '\n');
const goruntu = join(is, 'goruntu.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', liste, '-c', 'copy', goruntu]);

// ---------- Ses: anlatıcı, müzik (anlatıcının altında kısılır), efektler; -14 LUFS ----------
const D = b._sure;
const sesGir = [];
const sesG = [];
const ms = (t) => Math.round(t * 1000);
const anlatici = b.anlatici.satirlar.filter((s) => !eksikSet.has(s._yol));
anlatici.forEach((s) => {
  sesGir.push('-i', s._yol);
  const i = sesGir.filter((x) => x === '-i').length - 1;
  sesG.push(
    `[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${ms(s.t)}|${ms(s.t)},volume=${s.ses_db ?? 0}dB[a${i}]`,
  );
});
const anlIdx = anlatici.map((_, i) => i);
const efektler = (b.efektler ?? []).filter((e) => !eksikSet.has(e._yol));
const efIdx = efektler.map((e) => {
  sesGir.push('-i', e._yol);
  const i = sesGir.filter((x) => x === '-i').length - 1;
  sesG.push(
    `[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${ms(e.t)}|${ms(e.t)},volume=${e.ses_db ?? -6}dB[a${i}]`,
  );
  return i;
});
const karisim = [];
if (anlIdx.length) {
  sesG.push(
    `${anlIdx.map((i) => `[a${i}]`).join('')}amix=inputs=${anlIdx.length}:normalize=0,asplit=2[anl][anlAnahtar]`,
  );
  karisim.push('[anl]');
}
const muzikVar = b.muzik?._yol && !eksikSet.has(b.muzik._yol);
if (muzikVar) {
  sesGir.push('-stream_loop', '-1', '-i', b.muzik._yol);
  const i = sesGir.filter((x) => x === '-i').length - 1;
  const giris = b.muzik.giris ?? 0.5,
    cikis = b.muzik.cikis ?? 1.5;
  sesG.push(
    `[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${D},volume=${b.muzik.ses_db ?? -18}dB,afade=t=in:d=${giris},afade=t=out:st=${Math.max(0, D - cikis)}:d=${cikis}[m0]`,
  );
  if (anlIdx.length)
    sesG.push(
      `[m0][anlAnahtar]sidechaincompress=threshold=0.02:ratio=${b.muzik.kisma_orani ?? 5}:attack=30:release=500[muz]`,
    );
  else sesG.push('[m0]anull[muz]');
  karisim.push('[muz]');
} else if (anlIdx.length) sesG.push('[anlAnahtar]anullsink');
efIdx.forEach((i) => karisim.push(`[a${i}]`));
const ham = join(is, 'ses-ham.wav');
if (karisim.length) {
  sesG.push(`${karisim.join('')}amix=inputs=${karisim.length}:normalize=0,apad,atrim=0:${D}[ses]`);
  ff([
    ...sesGir,
    '-filter_complex',
    sesG.join(';'),
    '-map',
    '[ses]',
    '-ar',
    '48000',
    '-ac',
    '2',
    ham,
  ]);
} else {
  console.warn('ses yok: sessiz iz konuldu');
  ff(['-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`, '-t', String(D), ham]);
}
const hedefLufs = b.kalite.lufs,
  tepe = b.kalite.tepe_db - 0.5;
const olcum = spawnSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-i',
    ham,
    '-af',
    `loudnorm=I=${hedefLufs}:TP=${tepe}:LRA=11:print_format=json`,
    '-f',
    'null',
    '-',
  ],
  { encoding: 'utf8' },
).stderr;
const j = JSON.parse(olcum.slice(olcum.lastIndexOf('{'), olcum.lastIndexOf('}') + 1));
const ses = join(is, 'ses.wav');
const sessiz = !Number.isFinite(Number(j.input_i));
if (sessiz) ff(['-i', ham, '-c', 'copy', ses]);
else
  ff([
    '-i',
    ham,
    '-af',
    `loudnorm=I=${hedefLufs}:TP=${tepe}:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,aresample=48000`,
    ses,
  ]);

const son = join(kok, 'cikti', `${b.id}.mp4`);
ff([
  '-i',
  goruntu,
  '-i',
  ses,
  '-map',
  '0:v',
  '-map',
  '1:a',
  '-c:v',
  'libx264',
  '-crf',
  '18',
  '-preset',
  'slow',
  '-pix_fmt',
  'yuv420p',
  '-profile:v',
  'high',
  '-r',
  String(FPS),
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-shortest',
  '-movflags',
  '+faststart',
  son,
]);
console.log('çıktı:', son);

// ---------- Kalite kontrolü ----------
const k = [];
const ekle = (ad_, gecti, deger, beklenen) => k.push({ kontrol: ad_, gecti, deger, beklenen });

const akis = JSON.parse(
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'stream=codec_type,width,height,r_frame_rate:format=duration',
    '-of',
    'json',
    son,
  ]).toString(),
);
const v = akis.streams.find((s) => s.codec_type === 'video');
const toplam = Number(akis.format.duration);
ekle('boyut', v.width === W && v.height === H, `${v.width}x${v.height}`, `${W}x${H}`);
ekle('kare hızı', v.r_frame_rate === `${FPS}/1`, v.r_frame_rate, `${FPS}/1`);
ekle(
  'süre',
  toplam >= b.kalite.sure[0] - 0.05 && toplam <= b.kalite.sure[1] + 0.05,
  `${toplam.toFixed(2)} sn`,
  `${b.kalite.sure[0]}–${b.kalite.sure[1]} sn`,
);
ekle(
  'ses izi',
  akis.streams.some((s) => s.codec_type === 'audio'),
  'var',
  'var',
);

// İlk kare: boş, kara ya da düz bir kare olmamalı.
const ilk = execFileSync('ffmpeg', [
  '-v',
  'error',
  '-i',
  son,
  '-frames:v',
  '1',
  '-vf',
  'scale=108:192,format=gray',
  '-f',
  'rawvideo',
  '-',
]);
const ort = ilk.reduce((a, x) => a + x, 0) / ilk.length;
const sap = Math.sqrt(ilk.reduce((a, x) => a + (x - ort) ** 2, 0) / ilk.length);
ekle(
  'ilk kare',
  ort > 10 && ort < 245 && sap > 6,
  `parlaklık ${ort.toFixed(0)}, sapma ${sap.toFixed(1)}`,
  'parlaklık 10–245, sapma > 6',
);

// Donmuş kare: görüntü belli süreden uzun hiç değişmiyorsa (stop-motion bekleme kısa olur).
const donma = spawnSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-i',
    son,
    '-vf',
    `freezedetect=n=-60dB:d=${b.kalite.donma_sn}`,
    '-an',
    '-f',
    'null',
    '-',
  ],
  { encoding: 'utf8' },
).stderr;
const donmalar = [
  ...donma.matchAll(/freeze_start: ([\d.]+)[\s\S]*?freeze_duration: ([\d.]+)/g),
].map((m) => `${Number(m[1]).toFixed(2)} sn'de ${Number(m[2]).toFixed(2)} sn`);
const acik = /freeze_start: ([\d.]+)(?![\s\S]*freeze_duration)/.exec(donma);
if (acik) donmalar.push(`${Number(acik[1]).toFixed(2)} sn'den sona kadar`);
ekle(
  'donmuş kare',
  donmalar.length === 0,
  donmalar.join('; ') || 'yok',
  `${b.kalite.donma_sn} sn'den uzun donma yok`,
);

// Ses yüksekliği (EBU R128) ve gerçek tepe.
const r128 = spawnSync(
  'ffmpeg',
  ['-hide_banner', '-nostats', '-i', son, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
  { encoding: 'utf8' },
).stderr;
const ozet = r128.slice(r128.lastIndexOf('Summary:'));
const I = Number(/I:\s+(-?[\d.]+|-inf) LUFS/.exec(ozet)?.[1]);
const TP = Number(/True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(ozet)?.[1]);
ekle(
  'ses yüksekliği',
  Math.abs(I - b.kalite.lufs) <= b.kalite.lufs_tolerans,
  Number.isFinite(I) ? `${I} LUFS` : 'sessiz',
  `${b.kalite.lufs} ±${b.kalite.lufs_tolerans} LUFS`,
);
ekle(
  'gerçek tepe',
  Number.isFinite(TP) ? TP <= b.kalite.tepe_db : !Number.isFinite(I),
  Number.isFinite(TP) ? `${TP} dBTP` : '-',
  `≤ ${b.kalite.tepe_db} dBTP`,
);

// Anlatıcı satırları birbirine ve sona taşmıyor.
anlatici.forEach((s, i) => {
  const bitis = s.t + sure(s._yol);
  const sonraki = anlatici[i + 1]?.t ?? D;
  ekle(
    `anlatıcı ${s.id}`,
    bitis <= sonraki + 0.05,
    `${s.t.toFixed(2)}–${bitis.toFixed(2)} sn`,
    `${n(sonraki)} sn'den önce biter`,
  );
});

const gecti = k.every((x) => x.gecti);
writeFileSync(
  join(kok, 'cikti', `${b.id}-rapor.json`),
  JSON.stringify({ bolum: b.id, cikti: son, taslak, eksik, gecti, kontroller: k }, null, 2) + '\n',
);
console.log('\nkalite kontrolü:');
for (const x of k)
  console.log(
    `${x.gecti ? 'geçti ' : 'KALDI '} ${x.kontrol.padEnd(16)} ${x.deger}  (beklenen: ${x.beklenen})`,
  );
console.log(gecti ? '\nhepsi geçti' : '\nkalan kontrol var');
if (!gecti && !taslak) process.exit(1);
