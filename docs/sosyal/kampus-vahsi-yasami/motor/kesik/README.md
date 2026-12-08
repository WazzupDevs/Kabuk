# Kâğıt kesik + riso yolu

Mekan, eşyalar ve kankiler düz vektör kâğıt parçalarından çizilir; riso bütün kareye bir kez uygulanır. Yapay zekâ görseli ya da plaka kullanılmaz.

- `geometri.js`: şekil araçları ve tohumlu kâğıt kenarı (kenar şeklin kendi uzayında pürüzlenir, kareden kareye kaynamaz).
- `parcalar.js`: kanki (uygulamanın çizim ölçüleri: gövde 28 × 56, koyu yan şerit, vizör, gözler, parti şapkası), tepsi, çay bardağı, simit, masa, sandalye, telefon, saksı, pencere, lamba. Tonlar dört mürekkebin yoğunluğudur: teal, pembe, sarı, lacivert.
- `sahne.js`: mekan + bölüm + zaman → ekran katmanları. Pozlar saniyede 12; seksek (çömelme, uzama, konma ezilmesi, toparlanma), göz kırpma, gecikmeli şapka sallanması, anahtar kareler; plan içinde yavaş itme.
- `baski.js`: katmanlar mürekkep yoğunluğu olarak çizilir (her katmanın altına küçük lacivert kâğıt gölgesi), sonra tek riso geçişi: 9 px hücreli tram, mürekkep başına sabit baskı kayması, kâğıt dokusu. Tram ekrana sabittir; aynı poz aynı kareyi verir.
- `mekanlar/*.json`: mekan (bantlar, nesneler; masa `koltuklar` ve `ustunde` ile).
- Bölüm: `../bolumler/bos-sandalye.json` (planlar, kamera, `poz`, `seksek`, `anahtarlar`, `gizle`).

```bash
node kesik/render.mjs bolumler/bos-sandalye.json --kare 1.5,8.5,14
```

```bash
node kesik/render.mjs bolumler/bos-sandalye.json --video
```

`--video` ham (`-crf 12`) ve Instagram benzeri (`-b:v 3500k`) iki mp4 yazar; 12 poz/sn, 24 fps kap.
