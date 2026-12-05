# Arayüz taraması (5 Aralık 2026)

Kapsam: görsel kapının bütün `ekran/*` hâlleri (46), açık ve koyu temada, emülatörde çekildi ve tek tek bakıldı. Kapıda olmayan ekranlar koddan tarandı. Oyunlar kapsam dışında (proje sahibinin kararı).

Önem: **P2** gözle görülür bozukluk ya da tutarsızlık, **P3** cila. Kanıt: **görüldü** (kapı görüntüsü) ya da **koddan** (dosya:satır).

Kapının oturumu olmadığı için Hesap'ta telefon numarası ve Profili düzenle'de doğum tarihi boş görünüyor. Bunlar hata değil.

## 1. Birden çok ekrana yayılan sorunlar (temel aileyle uyumsuz)

| #   | Önem | Ne                                                                                                                                                                                                                                                                                     | Kanıt           | Yön                                                          |
| --- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------ |
| O1  | P2   | Kişi satırında yüz boyu ekrandan ekrana değişiyor: Arkadaşlar 48 (`profile/friends.tsx:161`, `KIT.size.av.row`), İstekler ve Masa istekleri 48 (`size="xl"`), mekan sohbeti alt sayfası 48, Bildirimler 44, yeni mesaj ve ortak arkadaş 40. Temel kişi satırı yüzünü 44 diyor.         | koddan          | Kişi satırları tek boya (44) alınır.                         |
| O2  | P2   | Bölüm başlıkları iki tür: Aktiviteler (`activities.tsx:387`) ve Bildirimler (`notifications.tsx:365`) küçük büyük harfli `eyebrow` (11/600), öteki ekranlar `sectionHead` (13/700). Ayarlar'da başlık koyu, Gizlilik ("Yasal") ve Bildirim ayarlarında açık ton.                       | koddan, görüldü | Hepsi `sectionHead`, tek ton.                                |
| O3  | P2   | Alt sayfa içinde "Kapat" düğmesi: Aktiviteler (`activities.tsx:339-425`, E2E testID için kalmış) ve mekan sohbeti (`venue-chat/index.tsx:528`). İskelet: alt sayfada Kapat ya da Tamam yok.                                                                                            | koddan          | Düğme kalkar; E2E dışarı dokunma ya da geri tuşuyla kapatır. |
| O4  | P2   | Şikâyet ve hata onayı iki biçimde: 5 yerde sistemin `Alert.alert` penceresi (`people/[publicId].tsx:149`, `RoomSafety.tsx:29`, `historyActions.tsx:64`, `SenderProfileScreen.tsx:96`, `messages/[threadId].tsx:310` ve `:391`, `InboxRows.tsx:74`), başka her yerde `flash` bildirimi. | koddan          | Hepsi `flash` (bilgi) ya da `confirm` (onay) olur.           |
| O5  | P2   | Üç dikey nokta mı, yatay mı: Mekan'ın sağ üst menüsü yatay "•••"; Masa, DM, semt ve profil dikey ⋮.                                                                                                                                                                                    | görüldü         | Mekan'da da ⋮.                                               |
| O6  | P2   | Gönder düğmesi iki biçimde: Mekan sayfasındaki sohbet kartının yazma alanında siyah yuvarlak yukarı ok; sohbetlerde kâğıt uçak.                                                                                                                                                        | görüldü         | Kâğıt uçak.                                                  |
| O7  | P2   | Profil alt sayfalarında üç ayrı üst bar: Kapsüller `PageTop` (`profile/capsules.tsx:43`); Arkadaşlar (`friends.tsx:56-67`) ve Süsle (`accessories.tsx:227`) elle kurulmuş geri düğmesi (`BarBack`).                                                                                    | koddan          | Hepsi `PageTop`.                                             |
| O8  | P2   | Metin "…" ile kesiliyor: Keşfet listesinde ve harita kartında mekan adları ("İstanbul Gelişim Ünive…"). `shortVenueName` (`features/explore/shortName.ts`) adı bilerek kısaltıp "…" ekliyor; kural "hiçbir metin … ile kesilmez".                                                      | görüldü         | Ad sığmazsa satır küçülür ya da iki satıra iner; "…" kalkar. |
| O9  | P3   | Eski bileşenler hâlâ kullanımda: `venue-chat/index.tsx:301` eski `ScreenHeader`; `venue-chat/index.tsx:478, 570, 584` eski `Avatar`.                                                                                                                                                   | koddan          | Yeni üst bar ve `Face`.                                      |
| O10 | P3   | Ölçek dışı değerler: `people/[publicId].tsx:261` `borderRadius: 999`; `profile/capsules.tsx:91,136` `gap-3`, `gap-1.5`; `spot.tsx:70` `gap-2.5`.                                                                                                                                       | koddan          | Token değerleri.                                             |
| O11 | P3   | Sayfa yüklenirken iki biçim: Hediye (`gifts.tsx:466,490`) ve Semt kapısı (`district/gate.tsx:246`) iskelet blok çiziyor, başka her ekran `EmptyState loading`.                                                                                                                         | koddan          | Bilerek yapıldıysa kalır; değilse `EmptyState loading`.      |
| O12 | P3   | İkon karışık: Ayarlar satırlarında dolu ve çizgi ikonlar yan yana.                                                                                                                                                                                                                     | görüldü         | Tek tür.                                                     |

## 2. Ekran ekran

### Kayıt

| #   | Önem | Ne                                                                                                                                                                                                                                                                                                          | Kanıt   | Yön                                                                                   |
| --- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------- |
| K1  | P2   | Sahne resimlerindeki yazılar hiç çizilmiyor: Yaş altı'nda pembe daire boş ("18+" yok), Onay'da tente tabelası ve kara tahta boş, Fotoğraf'ta "FOTO" bandı boş, Ad'da "MERHABA, BEN" yok. SVG `<text>` yazı tipi adıyla çiziliyor (`signupScenes.generated.ts`, `SignupScene.tsx`) ve yazı tipini bulamıyor. | görüldü | Yazılar yola (path) çevrilir ya da yazı tipi SVG'ye bağlanır. Telefonda da bakılmalı. |
| K2  | P2   | Cinsiyet: başlık "Cinsiyetin" yeşil tentenin ve süs ipinin üstüne biniyor (iki tema).                                                                                                                                                                                                                       | görüldü | Başlık sahnenin altına iner.                                                          |
| K3  | P2   | Metin sahnenin zemin bandına biniyor: Yaş altı'nda başlık, Fotoğraf'ta açıklama, Cinsiyet'te ilk seçenek.                                                                                                                                                                                                   | görüldü | Metin zeminin altında başlar.                                                         |
| K4  | P2   | Geri düğmesi Ad (4/7) ve Fotoğraf (7/7) adımlarında yok, ötekilerde var (M15-44, hâlâ geçerli).                                                                                                                                                                                                             | görüldü | Her adımda geri.                                                                      |
| K5  | P3   | Üç ayrı adım düzeni: tam sahne ve başlık (doğum, cinsiyet, fotoğraf), tutamaklı beyaz kart (onay, ad), telefon çerçevesinde kart (telefon).                                                                                                                                                                 | görüldü | Tek düzen (proje sahibinin seçimi).                                                   |
| K6  | P3   | Onay'da düğme "Devam et", ötekilerde "Devam"; "İkisini de okuman gerekir" iki kez yazıyor.                                                                                                                                                                                                                  | görüldü | "Devam"; tek uyarı.                                                                   |
| K7  | P3   | Doğum: Gün/Ay/Yıl kutularının çerçevesi ve yer tutucusu yok.                                                                                                                                                                                                                                                | görüldü | Temel alan biçimi.                                                                    |
| K8  | P3   | Fotoğraf: "Fotoğrafsız bitir" deklanşörün yanında çok küçük ve dengesiz.                                                                                                                                                                                                                                    | görüldü | Altında dolgusuz düğme.                                                               |
| K9  | P3   | Telefon: yer tutucu "5xx…" büyük ve yeşil, girilmiş değer gibi okunuyor.                                                                                                                                                                                                                                    | görüldü | Yer tutucu rengi soluk.                                                               |
| K10 | P3   | Telefon, koyu tema: sahne açık kalıyor (açık binalar ve tepeler).                                                                                                                                                                                                                                           | görüldü | Koyu sahne ya da sahnenin koyu karşılığı.                                             |

### Keşfet

| #   | Önem | Ne                                                                                                                                                              | Kanıt   | Yön                                 |
| --- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------- |
| E1  | P2   | Mekan adları "…" ile kesik (O8).                                                                                                                                | görüldü | O8.                                 |
| E2  | P3   | Mekan kartındaki canlılık dolgusunun sert dikey kenarı kart yazısının ortasından geçiyor (Bahçe Kafe, Sakarya; iki tema). `VenuePill.tsx` → `borderRightWidth`. | görüldü | Kenar çizgisi kalkar ya da yumuşar. |

### Mekan

| #   | Önem | Ne                                                                                                              | Kanıt   | Yön             |
| --- | ---- | --------------------------------------------------------------------------------------------------------------- | ------- | --------------- |
| M1  | P2   | Sağ üst menü yatay "•••" (O5).                                                                                  | görüldü | ⋮.              |
| M2  | P2   | Sohbet kartında yukarı ok gönder (O6).                                                                          | görüldü | Kâğıt uçak.     |
| M3  | P3   | "Masa kur" mor; dört düğme türünden biri değil (mor yalnız dolu masanın "Lobiye aç" ve "Davet et"inde istisna). | görüldü | Ana düğme türü. |

### Mesajlar ve Arşiv

| #   | Önem | Ne                                                                                                                                           | Kanıt   | Yön                                               |
| --- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------- |
| S1  | P3   | "Arşivlenenler" satırı: pembe okunmamış "2" ile gri toplam "12" yan yana; ikon avatarlardan daha içeride; ok tarihlerin sağ hizasında değil. | görüldü | Tek sayı (okunmamış); ikon ve ok satır hizasında. |
| S2  | P3   | İlk satırda sabitleme ikonunun solunda silik dikey izler.                                                                                    | görüldü | Telefonda bakılır, varsa kalkar.                  |
| S3  | P2   | Arşiv boş hâli ekranın üstünde; Mesajlar ve Sessize alınanlar boş hâli dikeyde ortada.                                                       | görüldü | Ortada.                                           |
| S4  | P3   | Arşiv başlığı boş ve dolu hâlde yer değiştiriyor (dolu hâlde "8 sohbet" alt başlığı).                                                        | görüldü | Başlık sabit yerde.                               |

### DM

| #   | Önem | Ne                                                                                 | Kanıt   | Yön                          |
| --- | ---- | ---------------------------------------------------------------------------------- | ------- | ---------------------------- |
| D1  | P3   | Kendi tepki çipinde ağır siyah çerçeve; koyu temada kendi balonların parlak beyaz. | görüldü | İnce vurgu; koyu balon tonu. |

### Profil

| #   | Önem | Ne                                                                                                                                      | Kanıt   | Yön                                 |
| --- | ---- | --------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------- |
| P1  | P2   | Kendi profilinde "Anonim mesaj balonun" satırı: etiket iki satıra bölünüyor, "Ninja balonu açık" sağ kenara değiyor.                    | görüldü | Kısa etiket ya da değer alt satıra. |
| P2  | P3   | Kapak üstündeki ⋮ çizilmiş güneşin ve ayın üstüne düşüyor (başkasının profili, mekan; iki tema).                                        | görüldü | Düğmenin arkasına hafif zemin.      |
| P3  | P2   | Profili düzenle: "Kapağı değiştir" resimli kapakta açık ve silik, renkli kapakta koyu; aynı düğme iki görünüşte, koyu temada okunmuyor. | görüldü | Tek görünüş, her kapakta okunur.    |
| P4  | P3   | Süsle seçenekleri: "Baş boş" etiketi nadirlik noktası olmadığı için komşularından yukarıda.                                             | görüldü | Nokta yokken de aynı hiza.          |
| P5  | P2   | Alt sayfaların üst barları farklı (O7).                                                                                                 | koddan  | O7.                                 |

### Ayarlar

| #   | Önem | Ne                                                                                | Kanıt   | Yön                       |
| --- | ---- | --------------------------------------------------------------------------------- | ------- | ------------------------- |
| A1  | P3   | Engellenenler: anonim nick ("terra-…") harfli avatarla görünüyor, kapsülle değil. | görüldü | Kapsül.                   |
| A2  | P3   | "Çıkış yap" hem Ayarlar'da hem Hesap'ta.                                          | görüldü | Tek yerde (öneri: Hesap). |
| A3  | P3   | Satır ikonları dolu ve çizgi karışık (O12); bölüm başlığı tonu farklı (O2).       | görüldü | O12, O2.                  |

### Semt

| #   | Önem | Ne                                                                                            | Kanıt   | Yön            |
| --- | ---- | --------------------------------------------------------------------------------------------- | ------- | -------------- |
| T1  | P3   | Semt boş hâlindeki öneri çipleri sağ kenarda sert kesiliyor, kenar solması yok (iskelet 3.4). | görüldü | Kenar solması. |
| T2  | P3   | Semt kapalı (`district/closed.tsx`) X ile çıkıyor, öteki semt ekranları geri okla.            | koddan  | Geri ok.       |

### Nokta seçimi

| #   | Önem | Ne                                                                                                          | Kanıt  | Yön                   |
| --- | ---- | ----------------------------------------------------------------------------------------------------------- | ------ | --------------------- |
| N1  | P2   | `spot.tsx:55,76-81` formdaki "Vazgeç" camlı düğme; dolgusuz olmalı. `checkin/spot.tsx`'teki aynı iş farklı. | koddan | Dolgusuz, ikisi aynı. |

### Belge

| #   | Önem | Ne                                                      | Kanıt  | Yön                |
| --- | ---- | ------------------------------------------------------- | ------ | ------------------ |
| B1  | P3   | `PageTop.tsx:14` yorumu eski boyu (46, 34/800) yazıyor. | koddan | Yorum güncellenir. |

## 3. Telefonda bakılacaklar

- Kayıt sahnelerindeki yazılar telefonda da yok mu (K1).
- Mesajlar ilk satırdaki silik izler (S2).
- Hediye ve Semt kapısı iskelet yüklemesi bilerek mi (O11).
- Mekan detayında geri düğmesinin hizası.
- Bildirim satırı düğmeleri 320 dp ve en büyük yazıda.
- Akışta gönderi yazma ekranının üst bar hizası.

## 4. Kapsanmayan

- Kapıda hiç çekilmeyen, yalnız koddan taranan: Aktiviteler, Bildirimler, Arkadaşlar, İstekler, Masa kur, mekan detayı, mekan sohbeti, akış (gönderi, yaz), Geçit, semt kapısı, hediye, check-in, OTP.
- Kapıda eksik çekilen: Semt "seçenekler" alt sayfası açılmadı; "Keşfet semt içerde" Mekan sekmesini gösterdi; sekme çubuğu kapıda çizilmiyor.
- Oyunlar (karar gereği).

## 5. Proje sahibinin kararları (5 Aralık)

Düzeltilecek (önerilen yönle): O1 (kişi yüzü 44), O2 (hepsi `sectionHead`, tek ton), O3 (alt sayfada Kapat kalkar), O4 (`Alert.alert` yerine `flash` / `confirm`), O5 (Mekan'da ⋮), O6 (kâğıt uçak), O7 (Kapsüller, Arkadaşlar, Süsle üstü aynı: `PageTop`), O9 (mekan sohbetinde yeni üst bar ve yüz), O10 ve B1 (görünmeyen temizlik), O11 (Hediye ve Semt kapısı `EmptyState loading`), O12 (Ayarlar ikonları çizgi).

Kayıt: K1 yazılar çıksın ve sahnelerin hareketleri açılsın; K2, K3, K4 önerildiği gibi; K5 bütün adımlar tam ekran resim düzeni; K6 "Devam" ve tek uyarı; K7 çerçeve ve ipucu; K8 "Fotoğrafsız bitir" deklanşörün altında dolgusuz düğme; K9 ipucu soluk gri, ayrıca numara alanına numara sığmıyor (yeni bulgu); K10 koyu temada sahne koyulaşır.

Öteki: E2 dolgunun kenarı yumuşak biter; S1 tek sayı (okunmamış) ve hiza; S3 Arşiv boş hâli ortada; S4 başlık sabit; D1 tepki çipi ve koyu temada kendi balonu yumuşar; P1 değer alt satıra; P2 kapak ⋮ düğmesine yarı saydam zemin; P3 "Kapağı değiştir" tek görünüş; P4 hiza; A1 kapsül; A2 "Çıkış yap" yalnız Ayarlar'da; T1 kenar solması; T2 geri ok; N1 iki nokta sayfasında dolgusuz Vazgeç.

Olduğu gibi kalacak: O8 (Keşfet'te "…" kısaltması), M3 ("Masa kur" mor).

Sıra: hepsi yapılır, sonunda tek seferde emülatörde gösterilir.
