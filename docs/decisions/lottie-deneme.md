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
