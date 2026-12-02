# Akış: yanıtlar sayfası

Proje sahibinin onayı, 2 Aralık 2026 (ifade tuvali, https://claude.ai/artifact/K8tckBaJ1Pq6otXtRhu6Cb, "Akış · Yanıtlar (bugün ve öneri)" panosu).

Proje sahibi Yanıtlar ekranının eleştirisini istedi; önerilen yedi maddenin hepsi onaylandı:

1. Gönderi ve yanıtlar ayrışır: gönderi büyük (fotoğraf 48, metin 20), altında çizgi ve "N yanıt" başlığı; yanıtlar küçük fotoğraflı (32), ince bir çizgiyle birbirine bağlı.
2. Yanıtlar eskiden yeniye sıralanır; "Daha eskiler" en üstte, yeni yanıt en altta.
3. Yazma alanı sayfanın altında, klavyenin üstünde; yanıt yerinde yazılır, ayrı yazma sayfası açılmaz. Gönderinin yanıt düğmesi bu alana odaklanır.
4. Kendi gönderinin ve yanıtının adının yanında "sen".
5. Sağdaki ifadeler yalnız başka biri de ifade verdiyse görünür; okuyanın da ifadesi varsa "Sen ve N kişi". Akışın kendi satırı değişmedi (toplam sayı).
6. Yanıt yokken "Henüz yanıt yok · İlk yanıtı sen yaz." kartı.
7. Zaman yazıyla ("20 saat önce") ve başlık "Fırat'ın gönderisi".

Uygulama: `app/(app)/venue-feed/[postId].tsx`, `features/venueFeed/ReplyBar.tsx` (sohbetlerin mesaj çubuğu, `Composer`), `PostRow` → `thread`. Akış, gönderi yazma ve alıntı sayfası değişmedi.

## Yanıta yanıt (2 Aralık)

Proje sahibi yanıta yanıtı istedi; iki yoldan (aynı listede kime yanıt verdiği belli / iç içe dallanan) birincisini seçti ve tuvaldeki "Akış · Yanıta yanıt (öneri)" panosunu onayladı.

- Liste dallanmaz: yanıt yine gönderiye yazılır ve eskiden yeniye listenin sonuna girer; `answer_id` yalnız aynı gönderinin bir yanıtını gösterir.
- Yanıtlanan yanıt okuyana sayfanın zaten gösterdiği gibi gider (görünen ad ve metin); göremiyorsa yalnız "artık yok".
- Bildirim yok; @ ile bahsetme önceden gizlilik yüzünden reddedilmişti.
- Şerit, sohbetlerdeki yanıt şeridinin görünüşündedir; sohbetlerin ortak şeridi "Yanıtlanan: Ad" dediği için akış kendi şeridini çizer ("Ece'ye yanıt"), sohbetlerin şeridi değişmedi.

Uygulama: migration `20261229090000_venue_feed_answers.sql`, `venue-feed` → `answerOf`, `features/venueFeed/answerTarget.ts`, `ReplyBar`, `PostRow` → `onAnswer`.

## Akışta yanıt yok (2 Aralık)

Proje sahibi: akışta gönderinin altındaki son yanıt kutusu (1 Aralık, 6A) alıntı kartıyla aynı görünüyordu; ana akışta yanıtlar görünmesin. Kutu kaldırıldı; gönderinin yanıt düğmesi ve sayısı kaldı. Sunucu son yanıtı hâlâ gönderiyor (`lastReply`), uygulama çizmiyor.

## Akış: sıkı üst ve tutarlılık (2 Aralık)

Proje sahibi akış ekranının eleştirisinden alıntı kartı (2) dışındaki maddeleri istedi; tuvaldeki "Akış · sıkı üst ve tutarlılık (öneri)" panosunu onayladı.

- Akışta mekan adı ve "Mekandasın" tek küçük satır (`VenueNameRow` → `compact`); yazma alanının altındaki "Akışta herkes profiliyle yazar." notu kalktı. Masalar görünümü değişmedi.
- Akışta zaman yazıyla, "önce" olmadan ("22 saat"); Yanıtlar sayfası "önce" ile.
- Kendi gönderinin adının yanında "sen" akışta da.
- Sağdaki ifadeler yalnız başkası da verdiyse; senin de varsa "Sen ve N kişi". Alıntı kartı ile düğmeler arası 10.
- Mekan başlığı kayarken logo ilk yarıda silinir, ad ikinci yarıda gelir (ikisi üst üste görünüyordu).
- İfadeler satırda durağan ve bir boy küçük (16, 18); yalnız uzun basış çubuğunda kendi duygusuyla oynar, dönme yok.

## Masalar / Akış anahtarı (2 Aralık)

Proje sahibi anahtarın daha ince olmasını istedi; tuvaldeki altı seçenekten C'yi (başlık sözcükleri) seçti ve sayfanın sağa sola kaydırmayla da değişmesini istedi. `features/venue/ViewSwitch.tsx`, `motion/SwipeViews.tsx` (yalnız yana kaydırma tutar, yukarı aşağı kaydırma sayfanındır; hareketi azaltta kayma yok), değerler `theme/venue.ts` → `viewSwitch`, `swipe`.

## Yazma alanı (2 Aralık)

Proje sahibi akıştaki yazma alanının daha zarif olmasını istedi; tuvaldeki altı seçenekten C'yi (gönderi taslağı: kutu yok, fotoğraf ve "Mekanda neler oluyor?", altında ince çizgi) seçti ve sayfa kayınca üstte bir yazma düğmesi istedi: alan yapışık anahtarın altına girince anahtarın sağında yeşil "Yaz" belirir (`motion/ScrollShow.tsx`).

Aynı gün proje sahibi bu anahtarı Keşfet (Mekan | Semt, Semt'in önünde canlılık noktası), Aktiviteler (Etkinlikler | Geçmiş) ve Mesajlar'a (Sohbetler | İstekler, İstekler'in sayacıyla) da istedi; üçünde de sayfa sağa sola kaydırılınca sekme değişir (Mesajlar'da arama açıkken kaymaz). Profil'in Kapsülün | Gönderiler'i ve Ayarlar'daki seçimler (Oyunlara katılım, Görünüm) eski hapta kaldı.

Aynı gün: sekmeler arası kaydırma ekranın her yerinde tutar (boş alan dahil, `SwipeScope`) ve her sekme kendi kaldığı yerden devam eder (sayfanın konumu sekme başına saklanır, `SwipeViews` → ekranın `jump`'ı). Keşfet, Aktiviteler ve Mesajlar'da başlık ve sekme anahtarı sabit durur (büyük başlığın kayıp sönmesi bu üç ekranda yok).

## Yan yana sayfalar ve X'teki gibi davranışlar (2 Aralık)

Proje sahibi sekmeler arası kaydırmanın X'teki gibi olmasını istedi: Mekan, Keşfet, Aktiviteler ve Mesajlar'da sekmeler yan yana çizilir, her sayfanın kendi kaydırması vardır (`motion/TabPager.tsx`, `components/PageScroll.tsx`, Screen → `paged`). Ardından önerilen beş davranışın hepsini istedi:

- Akış yalnız ekrana yakın gönderileri çizen listedir (`components/PageList.tsx`); eski gönderiler sona yaklaşınca kendiliğinden gelir, hata olursa altta "Tekrar dene".
- Kişinin kendi yeni gönderisi en üstte görünür ve sayfa oraya gider.
- Sekme sözcükleri parmakla birlikte aydınlanıp söner (`TabWord`).
- Açık sekmenin sözcüğüne ya da alttaki sekme simgesine yeniden basmak sayfayı en üste götürür.
- Android geri tuşu ikinci sekmede önce ilk sekmeye döner (`lib/usePagerScreen.ts`).
