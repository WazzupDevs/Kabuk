/* skall kanki atölyesi: kankini tasarla bölümü + kankilere dokununca zıplama. kanki.js'ten sonra yüklenir. Kayıt bu tarayıcıda saklanır. */
(function () {
  var ANAHTAR = 'skall-kanki';
  var sec = null;
  try { sec = JSON.parse(localStorage.getItem(ANAHTAR) || 'null'); } catch (e) { sec = null; }
  var kayitli = !!sec;
  if (!sec) { sec = {}; for (var k in KT.VARSAYILAN) sec[k] = KT.VARSAYILAN[k]; }
  var kat = 'bas';
  var ana = document.getElementById('kt-ana');
  var sek = document.getElementById('kt-sekmeler');
  var secenek = document.getElementById('kt-secenek');
  var durum = document.getElementById('kt-durum');
  var tasi = document.getElementById('kt-tasi');
  var kodYeri = document.getElementById('kt-kod');
  var resim = null; // kaydedilen kankinin paylaşılacak resmi (Promise<Blob>)

  // Paylaşılacak resim (1080 x 1350) tarayıcıda çizilir, hiçbir yere gönderilmez. Kod resimde yazmaz.
  var TABAN = { krem: '#B9A6FF', yesil: '#FFE9A8', pembe: '#C9F0DF', kehribar: '#DAD0FF', teal: '#FFD9A3', lavanta: '#FFF3D6' };
  function yukle(src) {
    return new Promise(function (tamam, olmadi) {
      var i = new Image(); i.onload = function () { tamam(i); }; i.onerror = olmadi; i.src = src;
    });
  }
  function resimCiz(s) {
    var svg = KT.svg(s, { id: 'kt-resim' }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" ');
    return Promise.all([
      yukle('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)), yukle('assets/wm-w2.webp'),
      document.fonts ? document.fonts.load('800 76px Poppins', 'Kankiş') : null, document.fonts ? document.fonts.load('600 40px Poppins', 'Kankiş') : null
    ]).then(function (p) {
      var c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
      var x = c.getContext('2d');
      x.fillStyle = '#031B0B'; x.fillRect(0, 0, 1080, 1350);
      x.beginPath(); x.arc(552, 502, 410, 0, 7); x.fillStyle = '#FF4F8B'; x.fill();
      x.beginPath(); x.arc(540, 490, 410, 0, 7); x.fillStyle = TABAN[s.renk] || TABAN.krem; x.fill();
      // kanki dairenin içinde durur, süsü üstten taşabilir
      x.save(); x.beginPath(); x.rect(0, 0, 1080, 490); x.arc(540, 490, 410, 0, Math.PI); x.clip();
      x.drawImage(p[0], 180, 110, 720, 960); x.restore();
      x.textAlign = 'center'; x.fillStyle = '#FFFFFF'; x.font = '800 76px Poppins, sans-serif';
      x.fillText('Kankimi yaptım.', 540, 1030);
      x.fillStyle = '#A3C2AA'; x.font = '600 40px Poppins, sans-serif';
      x.fillText('Seninki nasıl olurdu? skall.world', 540, 1098);
      var g = 220, y = g * p[1].naturalHeight / p[1].naturalWidth;
      x.drawImage(p[1], 540 - g / 2, 1180, g, y);
      return new Promise(function (tamam) { c.toBlob(tamam, 'image/png'); });
    });
  }
  // kaydedilen kankinin kodu ve resmi; seçim değişince yeniden kaydedilene kadar gizlenir
  function tasiGoster() {
    if (!tasi) return;
    var k = KT.kod(sec);
    kodYeri.textContent = k; kodYeri.setAttribute('aria-label', k.split('').join(' '));
    tasi.hidden = false;
    resim = resimCiz(sec); resim.catch(function () {});
  }
  function tasiGizle() { if (tasi) tasi.hidden = true; }
  function kopyala(yazi) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(yazi);
    return Promise.reject(new Error('pano yok'));
  }
  function indir(blob) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = 'skall-kankim.png'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }

  function haber(ad) { try { document.dispatchEvent(new CustomEvent(ad, { detail: sec })); } catch (e) {} }
  function zipla(el) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); setTimeout(function () { el.classList.remove('hop'); }, 650); }
  function ciz(hopla) {
    if (!ana) return;
    ana.innerHTML = KT.svg(sec, { id: 'kt-ana' });
    secenek.innerHTML = KT.secenekler(sec, kat);
    sek.innerHTML = KT.sekmeler(kat);
    if (hopla) zipla(ana);
  }
  // kaydedilen kanki alt bilgi rafına katılır (eşlikçi kanki de bu görünüşü alır)
  function yerlestir() {
    var raf = document.getElementById('alt-raf');
    if (raf) {
      var eski = raf.querySelector('.kt-raf'); if (eski) eski.remove();
      var s = document.createElement('span');
      s.className = 'kk dalga kt-raf'; s.innerHTML = KT.svg(sec, { id: 'kt-raf' });
      raf.insertBefore(s, raf.firstChild);
      if (raf.children.length > 8) raf.removeChild(raf.lastElementChild);
    }
  }
  if (ana) {
    sek.addEventListener('click', function (e) {
      var b = e.target.closest('.kt-sekme'); if (!b) return;
      kat = b.getAttribute('data-kat'); ciz(false);
      var y = sek.querySelector('[data-kat="' + kat + '"]'); if (y) y.focus();
    });
    secenek.addEventListener('click', function (e) {
      var b = e.target.closest('.kt-sec'); if (!b) return;
      sec[b.getAttribute('data-k')] = b.getAttribute('data-v'); ciz(true); tasiGizle(); haber('kanki-degisti');
      var y = secenek.querySelector('[data-v="' + b.getAttribute('data-v') + '"]'); if (y) y.focus();
      durum.textContent = 'Beğendiysen kaydet.';
    });
    document.getElementById('kt-rastgele').addEventListener('click', function () {
      sec.renk = KT.RENK[Math.floor(Math.random() * KT.RENK.length)].id;
      ['goz', 'bas', 'yuz', 'boyun'].forEach(function (k) { var l = KT.PARCA[k]; sec[k] = l[Math.floor(Math.random() * l.length)].id; });
      ciz(true); tasiGizle(); haber('kanki-degisti'); durum.textContent = 'Zar atıldı. Beğendiysen kaydet.';
    });
    document.getElementById('kt-kaydet').addEventListener('click', function () {
      try { localStorage.setItem(ANAHTAR, JSON.stringify(sec)); } catch (e) {}
      yerlestir(); tasiGoster(); zipla(ana); haber('kanki-kaydedildi');
      durum.textContent = 'Kankin kaydedildi. Artık sana bu görünüşüyle eşlik ediyor.';
    });
    if (tasi) {
      document.getElementById('kt-kopyala').addEventListener('click', function () {
        kopyala(kodYeri.textContent).then(function () { durum.textContent = 'Kod kopyalandı.'; },
          function () { durum.textContent = 'Kopyalanamadı. Kodu elle not et.'; });
      });
      document.getElementById('kt-paylas').addEventListener('click', function () {
        if (!resim) return;
        resim.then(function (blob) {
          var dosya = new File([blob], 'skall-kankim.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [dosya] })) {
            return navigator.share({ files: [dosya] }).catch(function (h) { if (h && h.name !== 'AbortError') indir(blob); });
          }
          indir(blob); durum.textContent = 'Resim indirildi.';
        }).catch(function () { durum.textContent = 'Resim hazırlanamadı. Yeniden kaydedip dene.'; });
      });
    }
    ciz(false);
    if (kayitli) { yerlestir(); tasiGoster(); durum.textContent = 'Kaydettiğin kanki yüklendi.'; }
  }
  // her kankiye dokununca zıplar
  document.addEventListener('click', function (e) {
    var k = e.target.closest('.s-kok .kk'); if (k) zipla(k);
  });
})();
