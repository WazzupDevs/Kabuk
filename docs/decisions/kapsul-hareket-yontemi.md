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

## Kare süresi (4 Aralık, `scripts/perf/olcum-kare.ps1`)

Hedef her ekranda kare başına en çok 16 ms (proje sahibi). Bu emülatörün tabanı: Android'in Ayarlar uygulaması kaydırırken ortanca 18 ms; altına inilemez, karşılaştırma ona göredir.

| Sahne (10 sn dokunmadan)        | Kare | Ortanca | GPU ortanca | Yavaş UI karesi |
| ------------------------------- | ---- | ------- | ----------- | --------------- |
| Hareketsiz kapsüller            | 608  | 23 ms   | 18 ms       | 0               |
| Hareketli yüzler, bugünkü sınır | 271  | 85 ms   | 12 ms       | 266             |
| Tam sahne, resim, sınırsız      | 62   | 350 ms  | 16 ms       | 62              |

- Hareketsiz sahne de saniyede 60 kare çizer: üst bardaki canlılık noktası (`motion/LiveDot.tsx`) sürekli döner; kare tabana yakındır.
- Hareketli sahnelerde GPU değil UI iş parçacığı geç kalır (simpleperf): zamanın %58'i cam hedefinin (`GlassTargetView.onDescendantInvalidated`) her değişen görünüm için penceredeki yeri baştan bulmasıdır; geri kalanı React Native'in native sürücüsünün her hareketli görünümü her karede tek tek güncellemesi (`PropsAnimatedNode.updateView` → `ViewManager.updateProperties`, dönüşümün bütün alanlarını yeniden yazar). Geliştirme yapısı hata ayıklanabilir olduğundan Java büyük ölçüde yorumlayıcıda çalışır; mutlak süreler release'te daha kısadır, oranlar aynı kalır.
- Cam düzeltmesi: değişiklikler kare boyunca toplanır, kare çizilmeden önce bir kez tartılır; o karede yeniden çizilecek cam kalmadıysa hiç bakılmaz.

## Release ölçümü (4 Aralık, `scripts/perf/olcum-release.ps1`)

Yerel release yapısı (`app.kabuk.mobile.olcum`, cam düzeltmesi içinde; ayrı kimlik, geliştirme uygulamasına dokunmaz). Çizim iş parçacığının süresi emülatörde çoğunlukla GPU'nun ana makineye giden hattıdır (`goldfish_pipe`, profilin üçte ikisi) ve telefonu temsil etmez; ana iş parçacığının kendi işi (kareye başlamasından çizime devrine) gerçek işlemcidedir:

| Sahne                           | Boşta p50 / p90 | Kaydırırken p50 / p90 |
| ------------------------------- | --------------- | --------------------- |
| Hareketsiz kapsüller            | 0,6 / 1,3 ms    | 2,0 / 3,9 ms          |
| Hareketli yüzler, bugünkü sınır | 2,6 / 4,2 ms    | 4,9 / 14,5 ms         |
| Her şey hareketli, SVG          | 17 / 54 ms      | 19 / 39 ms            |
| Her şey hareketli, hazır resim  | 11 / 16 ms      | 15 / 30 ms            |

16 ms'lik karede ana iş parçacığına düşen pay yaklaşık yarısıdır. Hazır resim görünüm sayısını düşürür ama her hareketli katman yine ayrı bir görünümdür ve React Native her karede her birini ayrı günceller; sınırlar kalkınca bu yük bütçeyi aşar.

## Bütün ekranlar (4 Aralık, 78 kapı durumu, hareket açık: `&canli=1`)

Görsel kapı hareketi durdurur (tutarlı görüntü için); ölçümde `&canli=1` ekranı uygulamadaki gibi oynatır. Ana iş parçacığının kendi işi, en kötü %10:

- 70 ekran boşta 5 ms'nin, kaydırırken 6 ms'nin altında: bütçe içinde.
- Kendi profilin: boşta 79 ms, kaydırırken 21 ms. Yükün üçte ikisi büyük kapsülün Skia tuvalinin her karede ana iş parçacığında yeniden çizilmesi (`RNSkPictureView` → `renderToCanvas`).
- Sohbet, hareketli yüzler (bugünkü sınırla): kaydırırken 43 ms.
- DM, tepkili: kaydırırken 9 ms.
- Ekranların çoğu boşta da her kare çizer (sürekli dönen döngüler); çizim süresi emülatörde telefonu temsil etmez, sıralama için: DM (230–270 ms), kayıt/telefon (330), kayıt/cinsiyet (170) ve kendi profilin (160) öteki ekranların (35–50) birkaç katı.
- Sekiz durum (form ve alt sayfalar) hiç kare çizmedi: durgun ve kaymıyor.

## Öneri

Sınırlar ancak hareket React Native'in görünüm başına güncellemesinden çıkınca kalkar: her kapsülü (yüz ya da balon) tek bir yerel görünüm çizer; katmanların hazır resimlerini kendi `onDraw`'ında, her karede yalnız dönüşüm ve saydamlık hesaplayarak çizer, ekrandaki bütün çizimler tek saatle ilerler (Telegram'ın hareketli emoji yöntemi). Resimler bugünkü hazır resim yolundan gelir (dosyaya yazılıp paylaşılır). Aynı görünüm profil ve Süsle'deki Skia tuvalinin de yerini alır (kendi profilin). Telefonda doğrulanır.
