# Kapsül hareketinin çizim yöntemi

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

## Stres testi: çizim yolları yan yana (4–5 Aralık, emülatör, release ölçüm yapısı)

Sahne `olcum/stres-<yol>-<adet>` (`features/design/gorsel/stres/`): 1, 10, 25, 50 ve 100 hareketli kapsül (kalabalık sahnenin görünüşleri, 56 dp), kayan ızgara. Yollar:

- `svg`: bugünkü yol (FxSvg); `&resim=1` ile katmanlar hazır resim.
- `skia`: her kapsül kendi Skia tuvali (profilin yolu, `SkiaWhole`).
- `tek`: bütün kapsüller tek Skia tuvalinde, her karede UI iş parçacığında yeniden kaydedilir.
- `yerel`: her kapsül bir yerel görünüm (`skall-glass` → `CapsuleSpriteView.kt`). Katman resimleri bir kez yapılıp paylaşılır; her hareketli katman kendi `RenderNode`'unda bir kez kaydedilir. Karede yalnız düğüm özellikleri (öteleme, dönme, ölçek, saydamlık) değişir. Eğme açık API'de olmadığından 2 × 2 kısım iki düğüme bölünür (döndür · ölçekle · döndür). Tek Choreographer saati var, ekran dışındaki kapsül atlanır.

Ana iş parçacığının kendi işi, p90 (ms), boşta / kaydırırken:

| Adet | svg            | svg + resim | skia      | tek       | yerel     |
| ---- | -------------- | ----------- | --------- | --------- | --------- |
| 1    | 15 / 12        | 9 / 13      | 60 / 70   | 70 / 66   | 2,7 / 5,8 |
| 10   | 45 / 27        | 23 / 26     | 129 / 134 | 77 / 76   | 5,1 / 8,2 |
| 25   | donar (3 kare) | 87 / 58     | 239 / 244 | 98 / 101  | 4,0 / 7,1 |
| 50   | ekran açılmadı | 128 / 98    | 428 / 471 | 116 / 122 | 4,3 / 7,2 |
| 100  | ekran açılmadı | açılmadı    | 0 kare    | 160 / 159 | 5,7 / 11  |

- Yerel yolda maliyet kapsül sayısıyla neredeyse büyümüyor. Öteki her yol kapsül başına doğrusal büyüyor:
  - Skia tuvali kapsül başına yaklaşık 8 ms.
  - Tek tuval kapsül başına yaklaşık 1 ms ve 40 ms taban.
  - SVG 25'te donuyor; 0,3 sn arayla iki karede 25 kapsülün hiçbiri değişmedi.
- Hareket doğrulaması: yerelde 0,3 sn arayla 25 kapsülün 22–23'ü değişti (değişmeyenler o anda dinlenme anında).
- Çizim iş parçacığı emülatörde GPU hattıdır, yalnız sıralama içindir. Yerelde 25 kapsülde 75–80 ms, 100'de 120 ms (taban yaklaşık 65 ms; tek tuvalde 20–30 ms, çünkü Skia kendi yüzeyini ana iş parçacığında çiziyor). Kapsül başına GPU maliyeti telefonda ölçülmeli.

Yerel yolun ince ayarları (aynı yapı, p90, boşta / kaydırırken; çizim p50):

| Ayar                                         | 25 kapsül, ana | 25, çizim | 100 kapsül, ana | 100, çizim |
| -------------------------------------------- | -------------- | --------- | --------------- | ---------- |
| Temel                                        | 3,4 / 6,4      | 80        | 6,2 / 12,7      | 119        |
| `kirp`: saydam kenarı kırpılmış resim        | 4,5 / 5,1      | 75        | 5,5 / 10,3      | 90         |
| `kirp` + `birles`: sabit katmanlar tek resim | 3,2 / 5,0      | 73        | 6,5 / 9,9       | 91         |
| + `fps=60`: saat en çok 60                   | 3,7 / 5,3      | 72        | 5,6 / 7,1       | 91         |
| + `bir`: karede tek görünüm geçersiz kılınır | 4,4 / 5,5      | 75        | 6,2 / 9,2       | 94         |

- Kırpma, 100 kapsülde çizim iş parçacığını %25 hafifletiyor. Birleştirme ölçülebilir fark yapmıyor.
- `fps=60` bu emülatörün ekranı 60 Hz olduğundan yalnız 120 Hz telefonda anlam taşır.
- `bir` ana iş parçacığında fark yapmıyor: görünüm başına geçersiz kılma zaten ucuz.

Gerçek sohbet ekranı (kalabalık, sınırlar kapalı `&sinir=0`, 30 kişi, ana iş parçacığı p90, boşta / kaydırırken):

| Sahne                                   | Bugünkü yol | Yüzler yerel (`&yerel=1&kirp=1&birles=1`) |
| --------------------------------------- | ----------- | ----------------------------------------- |
| Hareketsiz kapsüller (karşılaştırma)    | 3,1 / 8,8   |                                           |
| Hareketli yüzler                        | 72 / 30     | **4,0 / 15,7**                            |
| Yüzler ve süslü balonlar (balonlar SVG) | 152 / 124   | 53 / 40                                   |

- Yerelde kalan kaydırma maliyeti, ekrana giren satırın kapsülünün o karede kurulmasıdır: JSON okuma, düğümlerin kaydı, birleştirmede yazılımla çizim. Bu iş arka plana ve önceden okumaya alınacak.
- Balonlar henüz bugünkü yolda. Kalan 40–53 ms onların.

**Sonuç:** en iyi yol yerel oynatıcı (RenderNode). Kapsül sayısından bağımsız olarak ana iş parçacığını 16 ms'nin çok altında tutan tek yol bu. Skia (kapsül başına ya da tek tuval), hazır resim ve SVG 10–25 kapsülde bütçeyi aşıyor. Sıradaki adım: balonları ve profil/Süsle kapsülünü aynı oynatıcıya almak, kurulum işini ana iş parçacığından çıkarmak, telefonda (120 Hz) GPU ve pil ölçümü.

## Karar: yerel oynatıcı her yerde (4 Aralık, proje sahibinin kararı: önce "bağla" sohbetlere, sonra "bu yolla başla" her yere)

- Oynatıcı `src/components/capsulePlayer/` altındadır (`NativeFx.tsx`, `scene.ts`); Kotlin tarafı `CapsuleSpriteView.kt`.
- Android 10 (API 29) ve üstünde hareketli her çizim oynatıcıyladır: `FxSvg` hareketli çizimi kendisi oynatıcıya verir (sohbet yüzleri, balon süsleri, masa, Profil'in kimlik kartı, Süsle'nin büyük kapsülü, hediye kartı). Hangi ekranda hareket olduğu değişmedi (`FxMoves`, `fxMotion.tsx`). Oynatıcıda sınır yoktur, kaydırırken de oynar; yalnız ekrandakini oynatır, ekran öne değilken durur (`useLoopActive`).
- Android 7–9'da, iOS'ta, hareketi azalt açıkken ve kurulu derlemede modül yokken (OTA güvenliği) bugünkü yol ya da durgun resim geçerlidir.
- Katalogdaki her hareketli aksesuar ve balon süsü oynatıcıda hareket eder (`src/theme/capsulePlayer.test.ts`).
- Resimler: Skia ayrı bir worklet iş parçacığında çizer (`capsule-sprites`), pikseller (PNG değil) JS'ten yerel tarafa geçer (`putSpritePixels`), kırpma yerelin kendi iş parçacığındadır. İlk denemede resimler JS'te çizilip PNG'ye çevriliyordu: yeni görünüşte JS 56 dp'de ortalama 85 ms, 240 dp'de 647 ms (en kötü 1,4 sn) kilitleniyordu (`olcum/buyuk`). Şimdi JS kilitlenmez; 25 farklı kapsül 1,8 sn'de hazır, o arada durgun resim görünür. Resim gelmeden çizilen görünüm resim gelince kendini yeniden çizer; kullanılmayan resimler bir saniye sonra, 240'ı aşınca bırakılır.
- Ölçüm yolu: `&yerel=0` oynatıcıyı kapatır.
- Ölçüm (4 Aralık, release ölçüm derlemesi, emülatör yeni başlatılmış; çizim iş parçacığı ms, p50 / p90; zemin başta ve sonda ölçüldü, ikisi aynı):

  | Sahne                          | Zemin (`kalabalik-sade`) | Önceki hâl | Oynatıcı |
  | ------------------------------ | ------------------------ | ---------- | -------- |
  | yalnız yüzler, beklerken       | 15 / 16                  | 25 / 36    | 24 / 26  |
  | yalnız yüzler, kaydırırken     | 25 / 27                  | 25 / 39    | 24 / 26  |
  | yüz + süslü balon, beklerken   | 15 / 16                  | 40 / 46    | 24 / 35  |
  | yüz + süslü balon, kaydırırken | 25 / 27                  | 41 / 56    | 29 / 40  |

  Ana iş parçacığı oynatıcıyla her sahnede p90 ≤ 5 ms (önceki hâlde 8–10). Kaydırırken yüzlerin payı sıfırdır; süslü balonlarla +5 / +13 ms kalır (önceki +16 / +29). Hiçbir şey hareket etmeyen sohbet bu emülatörde kaydırırken 25 ms'dir: 16 ms'ye kalan fark kapsüllerden değil, ekranın geri kalanından ya da emülatörün çeviri katmanından gelir. Telefonda, 120 Hz'de, pilde ve iOS'ta ölçüm yok; Süsle ve hediye ekranı emülatörde açılamadığı için görüntüyle doğrulanmadı.

## Kalan döngüler (9 Aralık, proje sahibinin kararı: "hepsini taşı")

4 Aralık kararı "hareketli her çizim oynatıcıda" diyordu, ama yalnız kapsüller ve balon süsleri taşınmıştı. Boşta duran ekranların sürekli çizmesinin kaynağı kalan süs döngüleriydi ("Çizdireni bul" okumaları, 8 Aralık): her hareketli parça ayrı görünüm, React Native'in native sürücüsü her karede her birini tek tek günceller. Hareketi durdurmak çözüm değildir (proje sahibi, 8 Aralık: yan sayfanın döngüsünü durduran deneme geri alındı); hareket aynı kalır, onu yürüten yol değişir.

İki parça, ikisi de kapsüllerin saatinde (`SpriteClock`):

- **Sahne** (`capsulePlayer/NativeFx.tsx` → `NativeScene`): yalnız SVG katmanlarından oluşan çizim tek görünümdür; katmanların resmi Skia'da ayrı iş parçacığında bir kez yapılır, hareketli katman oynatıcının düğümüdür. Boş, hata ve çevrimdışı hâllerinin sahneleri (`aura/EmptyScene.tsx`).
- **Döngü** (`capsulePlayer/NativeLoop.tsx`, yerelde `LoopView.kt`): içinde ne olursa olsun (çizim, kanki, yıldızlar, yazı) tek bir görünümü taşır, döndürür, ölçekler, soldurur; hareket bir kez verilir (`loopKit.ts` → `loopMove`), oynarken JavaScript'te hiçbir şey çalışmaz ve animasyon grafiği yoktur. Ekran dışında saatten çıkar. Çizilen şey (zemin, köşe, kırpma) `NativeLoop`'un içindeki görünümdedir, kendisinde değil.
- Oynatıcının olmadığı yerde (iOS, Android 9 ve öncesi, 0.17.0'dan eski derleme) `NativeLoop` aynı hareketi native sürücüde tek saatle yürütür; `EmptyScene` eski yolundadır.
- Saat ortaktır: döngü ekrana geldiği anda değil, saatin o anki yerinden başlar; başlangıç gecikmesi (`delay`) saatteki faz olur.

Taşınanlar (9 Aralık): boş hâl sahneleri, uzay sahnesi, kankinin süzülmesi ve gölgesi (`Buddy`), canlılık noktası, ışık süzmesi (`LiveShine`), Keşfet kartlarının desenleri ve parıltısı (`DriftPattern`, `LogoPattern`, `HoloSheen`), set balonunun sallanan süsü (`Swing`), onay sahnesi (`DialogScene`), hediye kartının paketleri ve "açılabilir" rozeti, paket halkasının süzülmesi.

Taşınanlar (10 Aralık, proje sahibinin kararı: "ilk tablo, yazıyor noktaları ve yüz ışığı, tek seferde"): Süsle'nin süzülen sahnesi ve gölgesi (`Float.tsx`; düşme yayı dıştaki görünümde kalır), Süsle zemini ve halkaları (`AuraBackdrop.tsx`, `auraLoops.ts`), Geçit zemini (`GecitGround.tsx`), Semt ve Geçit sahneleri (kilit, damlalar, bank noktaları, bekleme halkası), hediye yıldızları, Akış'ın ifade yüzleri ve kalbi (`FeedArt.tsx`), karşılama sahnesi (`IntroStage.tsx`: kankiler, yıldızlar, lamba), kayıt sahneleri (`SignupMotion.tsx`), "yazıyor" noktaları, kalemi ve klavye kankisi, yüz ışığı (`FaceSheen`).

Süsle ve Geçit zemini eskiden bütün ekranı kaplayan tek Skia tuvaliydi ve her karede yeniden çizilirdi. Şimdi her öğe bir kez çizilen durağan resimdir (küçük Skia tuvali ya da gradyanlı görünüm), oynatıcı onu taşır, döndürür, ölçekler ve soldurur. Görünüşte bilinen farklar: Süsle'de dışarı giden halkanın çizgisi ölçekle kalınlaşır (3 yerine yaklaşık 2 ile 5 arası), gökkuşağı ve ışıldayan halka küçük çizilip büyütülür, zerre parıltısı ve halka bulanıklığı gradyandır, zemin merkezi süzülmeyi izlemez (en çok 4 pt); Geçit'te ışık çizgileri tek renk çubuktur ve soluşu çizginin başındaki değerden okunur, girdap halkaları yarı boyda çizilir.

Döngünün görünürlük denetimi (10 Aralık): `LoopView` ekranda olup olmadığını kendi kutusundan soruyordu; kendi hareketi onu taşıyıcısının kenarından dışarı çıkarınca (ekrandan çıkan ışık çizgisi) saatten düşüyor ve onu geri getirecek olan saat olduğu için orada kalıyordu. Artık taşıyıcısına sorar; boyu sıfır olan taşıyıcı (dönme noktası) atlanır.

`loopMove` iki şey kazandı: dikey ölçek (`scaleY`) ve hareket sayfasının eğrileri için dört sayılı bezier.

Taşınmayanlar ve sebebi: yükleme ve bekleme işaretleri (`Mark`, `CapsuleWave`, `ButtonWait`, `Skeleton`, `PullScroll`, `CapsuleRefresh`: yalnız beklerken döner; proje sahibinin kararı, 10 Aralık), bağlantı uyarısı, sohbetteki tepki çubuğunun yüzleri (yalnız çubuk açıkken), oyunlar (oyun ekranları değişecek). Denenmeyen: Android 9 ve öncesinde ve iOS'ta yedek yol (native driver) altında Süsle'nin SVG kapsülü.

Ölçüm: telefonda yapılacak (kare süresi; kare sayısı hareket varken sıfıra inmez).

İlk derlemede iki hata (9 Aralık, telefonda görüldü):

- **Uzay kartı bembeyazdı.** `LoopView` bir `ExpoView`, o da `LinearLayout`'tur: çocuklarını kendisi yeniden yerleştirdi, ilk yıldız kartın tamamını kapladı. `onLayout` boş, `onMeasure` verilen boyu alır; çocukların yeri React'indir. İçinde React çocuğu taşıyan her yerel görünümde aynısı gerekir.
- **Bilet kapsülü ve boş hâl sahneleri kayboluyordu** (bilet bu işten önce de; ilk açılışta gelir, ekranlar arası geçişten ya da uygulamadan çıkıp dönmekten sonra boş görünüm kalır). Sebep (10 Aralık, emülatörde yeniden üretildi): Android bir `RenderNode`'un kaydını, görünümü pencereden çıkınca, pencere gizlenince ya da bellek geri istenince atar, çizdiği düğümlerinkini de; oynatıcı kaydı bir kez yapıp `hasDisplayList()`'e bakmadan çiziyordu. Şimdi her çizimde ve saatin her adımında bakar (`CapsuleSpriteView` → `recorded`), atılmışsa yeniden kaydeder (resimler yeniden yapılmaz, yalnız kayıt). Ayrıca önlem (`NativeFx.tsx` → `checked`): ayrı iş parçacığının resmi gelmediyse ya da boşsa aynı resim JavaScript iş parçacığında çizilir; kare sayacı bunu yazar ("Kapsül resmi: … yeniden çizildi, … yapılamadı").

Emülatörde görüntüyle doğrulandı (9 Aralık, release derlemesi, hareket açık): uzay kartı, boş Mesajlar sahnesi, bilet kapsülü.

Ölçüm (10 Aralık, Android 17 emülatörü, release ölçüm yapısı, Süsle açık dururken 8 sn): eski yol ortanca kare 250 ms (65 kare), yeni yol 77 ile 89 ms (134 ile 143 kare). Tane dokusu düz karışımla ve daha hafif çizilir (GRAIN_PLAIN); solan döngü ara katman açmaz (LoopView.hasOverlappingRendering). Geçit zemini ve Akış'ın ifade yüzleri cihazda görülmedi (kapı durumu yok).
