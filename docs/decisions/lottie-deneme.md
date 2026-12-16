# Lottie deneme (16 Aralık)

Proje sahibinin isteği: kapsül kankiler Lottie olarak oynatılabilir mi, ölçmek. Yalnız deneme; üretim arayüzüne girmez. Aynı dosya ileride uygulama, tanıtım videoları ve web sitesi için ortak kaynak olabilir.

- **Üretim:** `pnpm lottie` (`scripts/lottie/`) bir görünüm kodundan (`--look "c:krem e:koyu h:tavsan" --name tavsan`) `apps/mobile/assets/lottie/kanki-<ad>.json` ve tek dosyalık tarayıcı önizlemesi `scripts/lottie/out/kanki-<ad>.html` (lottie-web gömülü; depoya girmez) yazar. Çizim kaynağı yalnız okunur: `apps/mobile/src/theme/capsuleDrawing.js` → `svg()`. Görünüm kütüphanenin kendi katmanlarına bölünür, parçaların toplamı kütüphanenin çizimine harfi harfine eşit olmak zorundadır; her SVG şekli dönüşümleri noktalarına işlenmiş bir Lottie yoluna çevrilir. `--check` hareketsiz dosyayı kütüphanenin SVG'siyle Chromium'da yan yana çizip farklı pikselleri sayar: 28 hazır görünümün hepsinde 0.
- **Hareket:** 2,6 sn döngü, 60 fps (156 kare). Süzülme ve kırpma `MOTION.idle`'dan (`floatPx` 4, `floatMs` 1300, sinüs; `blinkMs` 160, gözler `EYE_LINE` 20,5 çevresinde `blinkClosed` 0,12'ye). Standarttan iki fark: kırpma her döngüde bir (standart 4–6 sn), süzülme 4 birim (84 birimlik figür kutusu 84 dp çizildiğinde 4 dp; daha büyük çizilen figür orantılı daha çok süzülür). Baş parçasının sallanması (±3°, başın üstündeki (24, 12) çevresinde, sinüs) standartta yok, denemenin değeri.
- **Oynatıcı:** yalnız Skia'nın Skottie'si (`@shopify/react-native-skia` 2.6.2; `libskottie` Android ve iOS'ta zaten bağlı, yeni build gerekmez). Uygulamaya yeni bağımlılık girmez; lottie-web yalnız `scripts` paketinin dev bağımlılığı.
- **Deneme ekranı:** Ayarlar → Test sürümü → Lottie deneme (`app/(app)/lottie-lab.tsx`, `src/features/design/lottieLab.tsx`; yalnız test sürümünde): 1 ya da 12 kanki (masa kapasitesi) tek Canvas'ta, her biri kendi animasyonu ve evresiyle, üstte JS ve ekran kare/sn sayacı (`FrameMeter`).
- **Kapsam dışı:** hediye aksesuarları (`x:`) ve deriler henüz çevrilmez (`parseLook` reddeder).
- Karar Belgesi'ne kayıt ("Lottie yalnız Skia/Skottie ile oynatılır; kanki Lottie dosyaları kanki tanımlarından script ile üretilir") proje sahibinin onayından sonra eklenir.

## Tanıtım videosu (16 Aralık)

`pnpm lottie:video` aynı üreteçten (`kankiLottie`) dikey tanıtım videosu yapar: 1080×1920, 30 fps, 16 sn, sessiz; `scripts/lottie/out/skall-tanitim.mp4` (repoya girmez). Kareler Chromium'da lottie-web ile tek tek çizilir, ffmpeg H.264'e çevirir. `--stills 2.5,11` yalnız o saniyelerin karesini yazar. Sahneler: Tavşan masada, 12 kanki aynı masada, 28 hazır görünüş, logo kartı. Müzik lisans yüzünden eklenmedi.

## Gösteri ve sınırlar (16 Aralık)

Proje sahibinin isteği: Lottie ile animasyonun sınırlarını zorlamak. `pnpm lottie:gosteri` (`scripts/lottie/gosteri.ts`, `probes.ts`, `gosteriBuild.ts`) gösteri dosyalarını ve özellik denemelerini yazar. Her birini lottie-web (Chromium) ve Skottie (CanvasKit 0.41: react-native-skia 2.6.2'nin web için getirdiği, uygulamanınkiyle aynı Skottie) ile çizip farklı pikselleri sayar, Skottie'nin kare süresini işlemcide ölçer. Tek dosyalık sayfa `scripts/lottie/out/gosteri/gosteri.html` olarak yazılır (depoya girmez).

- **Gösteri** (hepsi kütüphanenin çiziminden ve uygulamanın hareketlerinden):
  - **Sekiz duygu:** `LOOK.pop`'un duygu yüzleri ve süsleri; gövde hareketi `FEELING_MOVES` (`features/capsule/motion.ts`), her adım hareketin eğrisiyle; süsler aksesuar hareketleriyle (`capsuleFx.ts` → `FX`: `tw1`, `rise`, `rain`, `bob`). Editörün süs CSS'i repoda olmadığı için bu hareketler seçildi. Süsler yarım birimle hareket eder; `cp-d2` ve `cp-d3` döngünün üçte biri ve üçte ikisi gecikir (denemenin değerleri). Duygu değişirken yüz kırpma süresince kapanıp açılır. 28 hazır görünüşün hepsinde üretilir, dosya başına 62–68 KB.
  - **Esneyip zıplama:** ezilme ve uzama, kulakların gecikmesi, inişte gözlerin kapanması, yüksekliğe göre küçülen gölge, trim path toz çizgileri, `MOTION.springs.pop` yayıyla oturma.
  - **Çizilen kalp:** Aşık'ın kalbi trim path ile çizilir, yayla dolar, repeater ile kıvılcım atar, yükselip söner.
  - **Maskeli parıltı:** gradyanlı şerit gövdenin alfa maskesiyle kesilir.
  - **Kalabalık:** 28 hazır görünüş, her biri kendi döngüsünde bir precomp olarak; time remap ile farklı evrede; üstte 90 konfeti.
  - Beşinde de lottie-web ile Skottie arasındaki fark %0.
- **Bulunan tuzak:** sırası bozuk anahtar kareyi lottie-web yok sayar, Skottie ise bütün özelliği atar (zıplayan kanki küçük çizildi, time remap uygulanmadı). Üretilen her dosya yazılmadan önce `checkKeyframes` ile denetlenir (`lottie.test.ts`).
- **Sınırlar** (uygulama = Skottie):
  - **İkisinde de çalışır:** trim, repeater, gradyan (dolgu, çizgi), kesikli çizgi, yıldız, köşe yuvarlama, offset, pucker/bloat, maske, alfa ve parlaklık maskesi, bulanıklık, Fill efekti, karışım kipi, yol boyunca dönme, ebeveyn katman, resim (adıyla verilir).
  - **Yalnız uygulamada:** merge paths, maske yumuşatma, gölge efekti ve renk slotu. Slotla uygulama rengi çalışırken değiştirir (`setColorSlot`); Süsle'nin renk seçimi tek dosyayla yapılabilir.
  - **Yalnız web'de:** zig zag, ifadeler (expression). Uygulamada ifade motoru yok; anahtar kareye çevrilmeli.
  - **Farklı:** 3B katman (Skottie perspektifle, lottie-web düz çizer). Yazı iki oynatıcıda da çalışır: uygulamada yazı tipi adıyla verilir (`fName`), lottie-web harf aralığını farklı yapar.
  - **Pahalı:** parlaklık maskesi, ters maske, gölge ve bulanıklık işlemcide en yavaşlar (kare başına 2–8 ms, wasm). Telefonda GPU çizer, ölçüm cihazda yapılır.

## Gösteri videosu (16 Aralık)

`pnpm lottie:gosteri-video` (`scripts/lottie/gosteriVideo.ts`) gösteri dosyalarından ikinci dikey tanıtım videosunu yapar: 1080×1920, 30 fps, 22,4 sn, sessiz; `scripts/lottie/out/skall-gosteri.mp4` (repoya girmez). Sahneler: Tavşan, dört kankide sekiz duygu (her duygu adıyla), zıplama, kalp, parıltı, 28 hazır görünüş konfetiyle, logo kartı. Her parça kendi Lottie karelerini gerçek zamanda oynatır. İki video ortak sahne, yazı ve kayıt kodunu `scripts/lottie/videoKit.ts`'ten alır.
