// The teacher's side in a real browser: read an answer off the photo, correct it on screen, approve it and
// read the same sheet against it. Run: node bench/cevap.cjs [folder for screenshots]
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  { chromium } = require('playwright');
const page = path.join(__dirname, '../page'),
  shots = process.argv[2],
  TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const server = http.createServer((q, s) => {
  const f = path.join(page, q.url === '/' ? 'index.html' : path.basename(q.url.split('?')[0]));
  if (!fs.existsSync(f)) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': TYPE[path.extname(f)] });
  s.end(fs.readFileSync(f));
});
let bad = 0;
const check = (name, ok, note = '') => {
  if (!ok) bad++;
  console.log(ok ? 'GEÇTİ ' : 'KALDI ', name, note);
};
async function run(browser, base, phone) {
  const p = await browser.newPage({
      viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
      hasTouch: phone,
      deviceScaleFactor: 2,
    }),
    who = phone ? 'telefon: ' : 'bilgisayar: ',
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/fonts\./, (r) => r.abort());
  await p.goto(base + '#cevap');
  const rows = async () => (await p.locator('#lines').inputValue()).split('\n').filter(Boolean);
  const shot = (n) => shots && p.screenshot({ path: `${shots}/${phone ? 't' : 'b'}-${n}.png` });
  // Where a typed point sits on the sheet, in page pixels.
  const at = async (x, y) => {
    await p.locator('#ansSheet').scrollIntoViewIfNeeded();
    const b = await p.locator('#ansSheet').boundingBox(),
      W = +(await p.locator('#W').inputValue()),
      H = +(await p.locator('#H').inputValue());
    return [b.x + (x / W) * b.width, b.y + ((H - y) / H) * b.height];
  };
  const tap = async (x, y) => {
    const q = await at(x, y);
    await p.evaluate(([, v]) => v > innerHeight - 40 && scrollBy(0, v - innerHeight / 2), q);
    const r = await at(x, y);
    await (phone ? p.touchscreen.tap(...r) : p.mouse.click(...r));
  };

  await p.setInputFiles('#ansFile', path.join(__dirname, 'gercek/gipta-01.jpg'));
  await p.waitForFunction(
    () => /çıkarıldı/.test(document.getElementById('ansNote').textContent),
    null,
    {
      timeout: 90000,
    },
  );
  const first = await rows();
  check(who + 'fotoğraftan çizgi çıktı', first.length > 45, `${first.length} satır`);
  check(
    who + 'boyut kendiliğinden doldu',
    (await p.locator('#W').inputValue()) === '270' &&
      (await p.locator('#H').inputValue()) === '190',
  );
  await shot('okundu');

  // Delete one line, take it back, delete again.
  const edge = first.findIndex((l) => l === '135 95 55 95' || l === '55 95 135 95');
  await tap(95.5 + 10, 95);
  check(
    who + 'dokununca seçildi',
    (await p.locator('#ansSel h3').innerText()).startsWith(`${edge + 1}.`),
  );
  await shot('secili');
  await p.locator('#ansSel [data-del]').click();
  check(who + 'silindi', (await rows()).length === first.length - 1);
  await p.locator('#ansUndo').click();
  check(who + 'geri alındı', (await rows()).join() === first.join());

  // Draw one line, one circle and one arc on the empty corner.
  await p.locator('[data-tool=cizgi]').click();
  await p.locator('#ansSel [data-ty=eksen]').click();
  await tap(200, 40);
  await tap(240, 40);
  await p.locator('[data-tool=daire]').click();
  await p.locator('#ansSel [data-ty=""]').click();
  await tap(220, 65);
  await tap(230, 65);
  await p.locator('[data-tool=yay]').click();
  await tap(200, 20);
  await tap(220, 20);
  await tap(210, 30);
  const more = await rows();
  check(
    who + 'çizgi, daire ve yay eklendi',
    more.slice(-3).join(' | ') === '200 40 240 40 eksen | daire 220 65 10 | yay 210 20 10 0 180',
    more.slice(-3).join(' | '),
  );

  // Drag one end, change the kind, type a number.
  await p.locator('[data-tool=sec]').click();
  await tap(212, 40);
  if (!phone) {
    const a = await at(240, 40),
      b = await at(250, 40);
    await p.mouse.move(...a);
    await p.mouse.down();
    await p.mouse.move((a[0] + b[0]) / 2, a[1]);
    await p.mouse.move(...b);
    await p.mouse.up();
    check(who + 'uç sürüklendi', (await rows()).includes('200 40 250 40 eksen'));
  }
  await p.locator('#ansSel [data-ty=kesme]').click();
  check(
    who + 'tür değişti',
    (await rows()).some((l) => /^200 40 2[45]0 40 kesme$/.test(l)),
  );
  await p.locator('#ansSel input').first().fill('195');
  await p.locator('#ansSel input').first().press('Enter');
  check(
    who + 'sayı yazıldı',
    (await rows()).some((l) => /^195 40 2[45]0 40 kesme$/.test(l)),
  );
  for (let i = 0; i < 4; i++) await p.locator('#ansTurn').click();
  check(
    who + 'dört kez çevrilince aynı',
    (await rows()).length === more.length && (await p.locator('#W').inputValue()) === '270',
  );

  // Four turns leave the drawing as it was; drop what was added and approve.
  while ((await rows()).join() !== first.join()) await p.locator('#ansUndo').click();
  await p.locator('#ansSave').click();
  await p.setInputFiles('#file', path.join(__dirname, 'gercek/gipta-01.jpg'));
  await p.waitForFunction(() => document.querySelector('#side h2'), null, { timeout: 90000 });
  const n = await p.locator('#finds > li').count();
  check(who + 'aynı kağıt kendi cevabıyla okundu', n <= 12, `${n} bulgu`);
  await shot('kontrol');
  check(who + 'sayfa hatası yok', !errors.length, errors.join('; '));
  await p.close();
}
server.listen(0, async () => {
  const base = `http://localhost:${server.address().port}/`,
    b = await chromium.launch();
  try {
    await Promise.all([run(b, base, false), run(b, base, true)]);
  } catch (e) {
    bad++;
    console.log('KALDI ', e.message);
  }
  await b.close();
  server.close();
  process.exit(bad ? 1 : 0);
});
