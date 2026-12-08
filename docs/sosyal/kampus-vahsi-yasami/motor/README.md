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

Kanki Three.js'te 3D kurulur. Ölçüler `docs/design/kaynak/kapsul` ve `web/assets/kk-4957ac.webp` referansından alınır:

- gövde boyu enin 2 katı, vizör enin %71'i
- düz koyu gözler; dikiş soldan %71'de
- pembe koni şapka 9° sağa yatık, iki sarı şerit, mor top

Sahne renk değil mürekkep yoğunluğu çizer. Son işlem dört mürekkebi basar: teal, fluo pembe, sarı ve lacivert. Her mürekkebin ekrana sabit, kendi açısında bir tramı ve sabit bir katman kayması vardır. Üstüne kâğıt dokusu ve mürekkep benekleri gelir. Her kare zamanın saf fonksiyonudur; kareden kareye titreme yoktur.

```bash
npm install --prefix docs/sosyal/kampus-vahsi-yasami/motor/riso
```

```bash
node docs/sosyal/kampus-vahsi-yasami/motor/riso/render.mjs docs/sosyal/kampus-vahsi-yasami/motor/bolumler/riso-test.json test --plaka
```

```bash
node docs/sosyal/kampus-vahsi-yasami/motor/montaj.mjs docs/sosyal/kampus-vahsi-yasami/motor/bolumler/riso-test.json
```

`--plaka` yalnız deneme plakasını (`uret: "riso-kantin"`) çizer. Gerçek plaka ChatGPT'den gelir. Deneme müziği yer tutucudur:

```bash
ffmpeg -f lavfi -i "aevalsrc=0.12*sin(2*PI*110*t)*(0.6+0.4*sin(2*PI*0.25*t))+0.08*sin(2*PI*164.8*t):s=48000:d=8" -ac 2 docs/sosyal/kampus-vahsi-yasami/motor/bolumler/ses/muzik-deneme.wav
```

Bilinen sınır: montajdaki kamera yakınlaşması tramı da büyütür. Sonuç, basılı bir kâğıdın filmle çekilmesi gibi görünür. Tram son ekranda da sabit kalsın isteniyorsa riso işlemi kameradan sonra yapılmalıdır. Bunun için riso yolunda kamera da Three.js'e taşınmalı ve ChatGPT plakası mürekkeplere ayrılmalıdır.
