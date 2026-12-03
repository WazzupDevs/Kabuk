# Kapsül hareketinin çizim yöntemi (sürüyor)

**Soru (proje sahibi, 3–4 Aralık 2026):** sohbetlerde hareketli kapsül yüzleri ve süslü balonlar için konan sınırlar (ekranda en çok 4 hareketli yüz, `lib/faceMovers.ts`; en çok 6 hareketli balon, `ChatBubble.tsx` → `SKIN_MOVERS`; kaydırırken hepsi durur, `chatScrolling.ts`) görünüşü bozuyor. Hedef: ekrandaki her yüz ve balon, kaydırırken de hareket etsin ve akıcı olsun. Yöntem ne gerekiyorsa o: başka modüle geçmek dahil ("bir yöntemin fanatiği olmaya gerek yok").

## Bugünkü yol

Yüz ve balon aynı katmandan geçer (`components/FxSvg.tsx`): çizim bir kez katmanlara ayrılır, her katman bir kez çizilir (`CachedSvg`, yamalı react-native-svg'nin paylaşılan resmi), hareket eden katman native sürücüde taşınır; kırpık içindeki hareket (glint, scan, shift) resimlerin sırayla gösterilmesidir. Saat başına bir sayaç bütün ekrana yeter.

## Ölçüm sahnesi

- `masa:///gorsel?durum=olcum/kalabalik` (`features/design/gorsel/kalabalikFixture.tsx`): gerçek mekan sohbeti ekranı, ağsız; 30 anonim kişi, 60 mesaj. `olcum/kalabalik` yüzler ve süslü balonlar (her üç kişiden biri tam sette); `-yuz` yalnız hareketli yüzler; `-sade` hiçbir şey hareket etmez. Bu durumlar `live`: görsel kapının hareket kapatması uygulanmaz; kapı onları çekmez.
- `&sinir=0`: sohbetin hareket sınırları kapalı (`lib/motionLimits.ts`; yalnız bu rota açar). `&resim=1`: hazır resim yolu (aşağıda).
- Betikler: `scripts/perf/olcum-temiz.ps1` (temiz açılış, görünüm sayısı ve bellek), `scripts/perf/olcum-kalabalik.ps1` (10 sn durgun ve 12 kaydırma; `gfxinfo`).
- Metro üretim modunda: `EXPO_PUBLIC_APP_ENV=e2e` ve `expo start --no-dev --minify` (kapı rotası yalnız test yapısında açılır).

## Bulgular (4 Aralık, emülatör skall-1, 4 GB)

| Sahne (aynı 60 mesaj)              | Android görünümü | Yerel bellek |
| ---------------------------------- | ---------------- | ------------ |
| Normal ekran (Mekan)               | 487              | 560 MB       |
| Hareketsiz kapsüller               | 2.078            | 564 MB       |
| Hareketli yüzler, bugünkü sınır    | 5.542            | 644 MB       |
| Hareketli yüzler, sınırsız         | 11.664           | 765 MB       |
| Yüzler ve süslü balonlar, bugünkü  | 9.711            | 699 MB       |
| Yüzler ve süslü balonlar, sınırsız | 14.730           | 780 MB       |

- react-native-svg çizimin her öğesini (yol, grup, kırpık) ayrı bir Android nesnesi olarak tutar; resmi paylaşılsa da nesneler her yüz için kurulur ve bellekte durur. Hareketli bir yüz katman başına bir SVG ağacı demektir; kırpık içi hareket resim başına bir ağaç daha (denetim M1-10: yüz başına yaklaşık 19 `SvgView`).
- Kare süreleri bu emülatörde karşılaştırılamaz: hareketsiz sahnede bile kare 77–200 ms (makinenin GPU çevirisi). Akıcılık gerçek telefonda ölçülür; emülatörde yalnız yapısal ölçüler (görünüm, bellek) güvenilir.

## Deneme: hazır resim (4 Aralık)

Her katman bir kez resme çevrilir (Skia ekransız yüzeyde, `makeImageSnapshot`, PNG), ekranda tek resim görünümü (RN `Image`) olarak durur ve native sürücüde bugünkü gibi taşınır (`components/RasterSvg.tsx` → `FxPicture`; `FxSvg`'nin bütün katmanları, balon şeritleri ve ad işareti). Yalnız ölçüm rotasında `&resim=1` ile açılır; uygulamada kapalı. Hareket, katman ayrımı ve saatler aynı kaldı; değişen yalnız resmin nasıl çizildiği.

| Sahne (sınırsız, `&sinir=0`)    | SVG (bugünkü) | Hazır resim | Yerel bellek (SVG → resim) |
| ------------------------------- | ------------- | ----------- | -------------------------- |
| Hareketli yüzler                | 8.003–11.664  | 1.450–2.100 | 765 → 626–641 MB           |
| Yüzler ve süslü balonlar        | 5.424–14.730  | 2.683       | 785–797 → 663 MB           |
| Karşılaştırma: hareketsiz sahne | 2.078         |             | 564 MB                     |

- Görünüm sayısı SVG'de koşudan koşuya çok oynuyor (liste kaç satırı kurduğuna göre); resimde sabit. Sınırsız hareketli tam sahne, resimle hareketsiz sahneye yakın maliyette.
- Görüntü: yüzler, şimşek gibi yanıp sönen katmanlar ve set balonları doğru çiziliyor (expo-image saydamlığı hareket eden üst görünümde göstermedi; RN `Image` gösteriyor).
- Açık kalanlar: resim ilk açılışta bir kare geç gelir (boş yer, sonra resim; önceden okuma `readFxAhead` bu yola bağlanmadı); kırpık içi hareketin kareleri de ayrı resim; resmin yapılma süresi gerçek telefonda ölçülmeli. Akıcılık (kare süresi) emülatörde ölçülemiyor.

## Öneri

Hazır resim yolu kalıcı yol olsun ve sohbetteki sınırlar (`FACE_MOVERS`, `SKIN_MOVERS`, kaydırırken durma) kalksın; önce gerçek telefonda kaydırırken kare süresi ve ilk açılış gecikmesi ölçülür. Kalıcı hâle gelirken: önceden okuma resim yoluna bağlanır, resimler dosyaya yazılıp (base64 yerine) paylaşılır.
