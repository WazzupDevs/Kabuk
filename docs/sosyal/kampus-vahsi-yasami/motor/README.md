# Kampüs Vahşi Yaşamı: video motoru

Bölümün tamamı tek bir JSON dosyasında yazılır (`bolumler/<id>.json`). Aynı dosyayı üç taraf okur:

- **Plaka:** ChatGPT görseli. Her plakanın istemi dosyada (`plakalar[].istem`).
- **Kankiler:** 3D. Kil kankiler Blender'da başka bir yerel oturumda çizilir. Riso yolu bu klasördeki Three.js çizicisidir (`riso/`). Her iki yol da her çekimdeki her oyuncu için bir saydam klip çıkarır.
- **Montaj:** `montaj.mjs` (ffmpeg). Plaka, klipler, kamera, odak, anlatıcı, müzik ve efektler birleşir; çıktı 1080x1920 mp4 olur ve kalite kontrolünden geçer.

Seri kuralları için `../README.md`'ye bakın. Ekrana yazı basılmaz.

## Bölüm dosyası

Sürelerin hepsi saniyedir. Çekim içindeki süreler (`kamera`, `odak`, `eylemler`) çekimin başından sayılır; anlatıcı ve efekt süreleri videonun başından sayılır. Konumlar plaka karesinde 0–1 arasıdır ve sol üstten ölçülür.

| Alan                       | Ne                                                                                                                                                                                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `surum`, `id`, `baslik`    | Biçim sürümü (1), dosya adlarında kullanılan kimlik, bölüm adı                                                                                                                                            |
| `tarz`                     | `kil` ya da `riso`                                                                                                                                                                                        |
| `aciklama`                 | Paylaşım açıklaması ve yoruma soru (ekrana basılmaz)                                                                                                                                                      |
| `cikti`                    | Varsayılan `{ genislik: 1080, yukseklik: 1920, fps: 24 }`. Kamera kare kare ilerlesin isteniyorsa `kamera_fps: 12` eklenir                                                                                |
| `kalite`                   | Varsayılan `{ sure: [15, 25], lufs: -14, lufs_tolerans: 1, tepe_db: -1, donma_sn: 1 }`                                                                                                                    |
| `plakalar[]`               | `id`, `dosya`, ChatGPT için `istem`                                                                                                                                                                       |
| `kankiler[]`, `nesneler[]` | Oyuncu tanımı: `id`, `renk`, `aksesuar`, `kaynak` (referans görsel). Nesne kanki değildir (ör. telefon)                                                                                                   |
| `cekimler[]`               | Sırayla oynar, aralarında kesme olur. Alanları: `id`, `plaka`, `sure`, `kamera`, `odak`, `bulaniklik`, `on_katman`, `oyuncular`                                                                           |
| `kamera[]`                 | `{ t, zum, merkez: [x, y], egri? }`. `zum` 1 ise plakanın tamamı görünür, 1,1 ise %10 yakın olur. Anahtarlar arasında yumuşak geçiş yapılır; `egri: "dogrusal"` ile geçiş doğrusal olur                   |
| `odak[]`                   | `{ t, hedef, gecis? }`. `hedef` değeri `plaka` ya da bir oyuncunun `id`'si olur. Odaktaki katman nettir, öteki katmanlar bulanıklaşır (plaka 6, kanki 4; çekimde `bulaniklik: { plaka: 3 }` gibi değişir) |
| `on_katman`                | İsteğe bağlı, alfalı PNG (ör. odak dışı yaprak): `{ dosya, bulaniklik }`. Kameradan sonra eklendiği için yakınlaşmada büyümez                                                                             |
| `oyuncular[]`              | `{ id, konum: [x, y] (ayağın yeri), boy (gövdenin kare yüksekliğine oranı), yon (derece; + kankinin sağına), klip?, eylemler[] }`. `klip` verilmezse `klipler/<çekim>-<oyuncu>.webm` kullanılır           |
| `eylemler[]`               | `{ t, eylem, sure?, ... }`. `t` saniyede 12 kareye denk gelmelidir (çeyrek saniyeler uyar)                                                                                                                |
| `anlatici.satirlar[]`      | `{ id, t, metin, tahmini_sure, dosya? }`. `dosya` verilmezse `ses/<id>.wav` kullanılır. Satır bir sonraki satırdan önce bitmelidir                                                                        |
| `muzik`                    | `{ dosya, ses_db, giris, cikis, kisma_orani }`. Müzik anlatıcının altında kendiliğinden kısılır                                                                                                           |
| `efektler[]`               | `{ t, dosya, ses_db? }`                                                                                                                                                                                   |

### Eylemler

Saniyede 12 kare, stop-motion. Ezilme 0,88 ile 1,08 arasında kalır.

| Eylem      | Alanlar                                                         | Ne olur                                                                                                               |
| ---------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `zipla`    | `sure`, `yukseklik` (gövde eni), `hedef?`, `hedef_boy?`, `don?` | Hazırlık ezilmesi, havada duraksama, inişte iki kare ezik kalma. `hedef` varsa oraya zıplar, `don` kadar havada döner |
| `don`      | `aci`, `sure`                                                   | Yere basarken verilen açıya döner (0: kameraya bakar)                                                                 |
| `goz_kirp` | `sure?` (0,17)                                                  | İki kare göz kapanır                                                                                                  |
| `sallan`   | `sure`, `genlik` (derece), `tekrar`                             | Tabanı üstünde sağa sola sallanır                                                                                     |
| `egil`     | `aci`, `sure`                                                   | Öne ya da yana eğilip geri gelir                                                                                      |
| `isik`     | `sure`                                                          | Yalnız nesnelerde kullanılır: ekran yanar                                                                             |

### Klip sözleşmesi (Blender ve riso yolu)

- Her oyuncunun her çekimi ayrı bir klip olur: 1080x1920, saniyede 12 kare, saydam arka plan. Klip plaka karesine hizalanır: kanki, karede `konum` ve `boy` neredeyse orada durur. Kamera hareketi klibe girmez, montaj ekler.
- Biçim: VP9 alfalı `.webm` ya da ProRes 4444 `.mov`. Klibin süresi çekimin süresine eşittir.
- Yere düşen gölge klibin içindedir; böylece kanki plakaya yapıştırılmış gibi durmaz.

## Komutlar

```bash
node docs/sosyal/kampus-vahsi-yasami/motor/montaj.mjs docs/sosyal/kampus-vahsi-yasami/motor/bolumler/yalniz-kanki.json --denetle
```

```bash
node docs/sosyal/kampus-vahsi-yasami/motor/montaj.mjs docs/sosyal/kampus-vahsi-yasami/motor/bolumler/yalniz-kanki.json --taslak
```

```bash
node docs/sosyal/kampus-vahsi-yasami/motor/montaj.mjs docs/sosyal/kampus-vahsi-yasami/motor/bolumler/yalniz-kanki.json
```

- `--denetle` dosyayı denetler ve eksik dosyaları listeler.
- `--taslak` eksik klibi ve sesi atlar. Kalite kontrolünden kalsa bile çıkış kodu 0 olur.
- Seçeneksiz çalıştırınca eksik dosya da, kalan kontrol de hata sayılır.

Çıktılar `bolumler/cikti/<id>.mp4` ve `<id>-rapor.json` dosyalarıdır. Plakalar, klipler, sesler ve çıktılar repoya girmez (`.gitignore`).

Kalite kontrolünün baktıkları:

- boyut, kare hızı ve süre
- ses izinin olması
- **ilk kare:** kara, beyaz ya da düz olmamalı
- **donmuş kare:** görüntü 1 saniyeden uzun hiç değişmemeli
- **ses yüksekliği:** -14 ±1 LUFS, gerçek tepe ≤ -1 dBTP (ses iki geçişte -14 LUFS'e getirilir)
- her anlatıcı satırı bir sonraki satırdan önce bitmeli

Gerekenler: Node 22, ffmpeg ve ffprobe (6 ya da üstü, libvpx ile).

## Riso yolu (`riso/`)

Arka plan ChatGPT'nin riso plakasıdır ve değiştirilmez. Kanki Three.js'te 3D kurulur ve plakanın üstüne basılır. Varsayılan ölçüler `docs/design/kaynak/kapsul`'dan alınır. Hedef görseli olan bir sahne bunları `riso.olcu` ile hedefe göre değiştirebilir:

- gövde boyu enin 2 katı
- vizör enin %71'i; gözler vizör yüksekliğinin %38'i, düz ve koyu
- dikiş soldan %71'de
- pembe koni şapka: tabanı enin %57'si, 9° sağa yatık, iki sarı şerit, mor top

Sahne renk değil mürekkep yoğunluğu çizer. Son işlem dört mürekkebi (teal, fluo pembe, sarı, lacivert) plakanın kendi renklerine çarparak basar:

- Tram ekrana sabittir. Kanki, plakadaki sandalye ve masalar gibi birbirine bağlanan hücrelerle basılır (hücre aralığı 8 px). Zemine düşen gölge, zemin gibi 7 px aralıklı noktalarla basılır. İkisi de plakadan ölçüldü.
- Her mürekkebin sabit bir kayması vardır. Kâğıt dokusu plakadan gelir.
- Işık soldan gelir. Gövdenin sol yanı seyrek noktalıdır; sağ kenarı ve alt kısmı sık noktalıdır ve lacivert alır.
- Dolu alanlar (kontur) tramsız basılır. Kanki ince lacivert konturludur; dışında soluk pembe bir saçak vardır.
- Gölge: hedef görsel varsa onun gölgesi ölçülür ve damga olarak basılır (`riso/golge-damga.mjs`; karartma = 1 − hedef / plaka). Damga tabana yapışık başlar, en koyu yeri tabanın dibidir. Hedef yoksa ayağın altında geniş bir temas lekesi ile ışık yönünde zemine düşen gövde izdüşümü kullanılır. İki durumda da kanki zıplayınca gölge küçülür ve açılır.

Her kare zamanın saf fonksiyonudur; kareden kareye titreme yoktur.

Klip plakanın kendi çözünürlüğünde çizilir ve gölgesi plakaya basılmış olarak klibe girer. Bu yüzden klip yalnız kendi plakasıyla kullanılır. Montaj klibi plakayla aynı biçimde ölçekler. Sahneye özgü ayarlar bölüm dosyasının `riso` alanında durur:

- `egim`: kameranın zemine bakış açısı (derece)
- `olcu`: kankinin ölçüleri, gövde eni biriminde (`govde`, `vizor`, `goz`, `dikis`, `sapka`; varsayılanlar `riso/sahne.js` → `OLCU`). Şapka eğik bir konidir: `kayma` tepeyi sağa kaydırır.
- `golge`: hedeften ölçülmüş damga: `{ dosya, kutu: [x, y, en, boy], ayak: [x, y], birim }`. `birim`, hedefte gövde eninin piksel karşılığıdır.
- `isik`, `temas`: damga yokken düşen gölgenin ışık yönü ve temas lekesi

```bash
npm install --prefix docs/sosyal/kampus-vahsi-yasami/motor/riso
```

Gölge damgası (bir kez, hedef görselden):

```bash
cd docs/sosyal/kampus-vahsi-yasami/motor && node riso/golge-damga.mjs bolumler/plakalar/riso-sahne.png bolumler/plakalar/riso-plaka.png bolumler/plakalar/hedef-kanki-maske.png bolumler/plakalar/riso-golge.png 520 1196 420 110
```

Tek kare (`--kare <sn>`), hedefle karşılaştırma ve maske örtüşmesi (ham ve delikleri doldurulmuş maskeyle):

```bash
node docs/sosyal/kampus-vahsi-yasami/motor/riso/render.mjs docs/sosyal/kampus-vahsi-yasami/motor/bolumler/riso-test.json test --kare 0
```

```bash
cd docs/sosyal/kampus-vahsi-yasami/motor && node riso/karsilastir.mjs bolumler/plakalar/riso-plaka.png bolumler/klipler/test-yalniz-kare.png bolumler/plakalar/riso-sahne.png bolumler/plakalar/hedef-kanki-maske.png bolumler/cikti/kare
```

Klip (`--mov` ile ProRes 4444 de yazılır) ve montaj:

```bash
node docs/sosyal/kampus-vahsi-yasami/motor/riso/render.mjs docs/sosyal/kampus-vahsi-yasami/motor/bolumler/riso-test.json test
```

```bash
node docs/sosyal/kampus-vahsi-yasami/motor/montaj.mjs docs/sosyal/kampus-vahsi-yasami/motor/bolumler/riso-test.json
```

Deneme müziği yer tutucudur:

```bash
ffmpeg -f lavfi -i "aevalsrc=0.12*sin(2*PI*110*t)*(0.6+0.4*sin(2*PI*0.25*t))+0.08*sin(2*PI*164.8*t):s=48000:d=8" -ac 2 docs/sosyal/kampus-vahsi-yasami/motor/bolumler/ses/muzik-deneme.wav
```

Bilinen sınır: montajdaki kamera yakınlaşması plakayı ve klibi birlikte büyütür. Tram ikisinde de aynı oranda büyür, bu yüzden kanki plakadan ayrılmaz. Sonuç, basılı bir kâğıdın filmle çekilmesi gibi görünür.
