# Kapsül hareketinin çizim yöntemi (sürüyor)

**Soru (proje sahibi, 3–4 Aralık 2026):** sohbetlerde hareketli kapsül yüzleri ve süslü balonlar için konan sınırlar (ekranda en çok 4 hareketli yüz, `lib/faceMovers.ts`; en çok 6 hareketli balon, `ChatBubble.tsx` → `SKIN_MOVERS`; kaydırırken hepsi durur, `chatScrolling.ts`) görünüşü bozuyor. Hedef: ekrandaki her yüz ve balon, kaydırırken de hareket etsin ve akıcı olsun. Yöntem ne gerekiyorsa o: başka modüle geçmek dahil ("bir yöntemin fanatiği olmaya gerek yok").

## Bugünkü yol

Yüz ve balon aynı katmandan geçer (`components/FxSvg.tsx`): çizim bir kez katmanlara ayrılır, her katman bir kez çizilir (`CachedSvg`, yamalı react-native-svg'nin paylaşılan resmi), hareket eden katman native sürücüde taşınır; kırpık içindeki hareket (glint, scan, shift) resimlerin sırayla gösterilmesidir. Saat başına bir sayaç bütün ekrana yeter.

## Ölçüm sahnesi

- `masa:///gorsel?durum=olcum/kalabalik` (`features/design/gorsel/kalabalikFixture.tsx`): gerçek mekan sohbeti ekranı, ağsız; 30 anonim kişi, 60 mesaj. `olcum/kalabalik` yüzler ve süslü balonlar (her üç kişiden biri tam sette); `-yuz` yalnız hareketli yüzler; `-sade` hiçbir şey hareket etmez. Bu durumlar `live`: görsel kapının hareket kapatması uygulanmaz; kapı onları çekmez.
- `&sinir=0`: sohbetin hareket sınırları kapalı (`lib/motionLimits.ts`; yalnız bu rota açar).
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

## Yön (öneri, ölçülecek)

Bir yüzü ve bir balonu birkaç hazır resimle çizmek: her katman bir kez resme çevrilir (Skia ekransız yüzeyde, `makeImageSnapshot`), ekranda tek resim görünümü olarak durur ve native sürücüde taşınır; kırpık içi hareket hazır kare şeridinden gösterilir (Telegram'ın hareketli emoji yöntemi). Hedef: yüz başına yüzlerce nesne yerine katman sayısı kadar (3–6) görünüm; sınırların kalkması. Adaylar ve ölçüm aynı sahnede, aynı tablo.
