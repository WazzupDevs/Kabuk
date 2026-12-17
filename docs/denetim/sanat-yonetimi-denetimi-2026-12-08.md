# Sanat yönetimi denetimi (8 Aralık 2026)

Proje sahibinin 8 Aralık talimatına göre (yeni tasarım dili yok; ana uygulama, kapsül evreni ve oyun evreni üç uyumlu katman; ortak token ve bileşen; efekt yerine kompozisyon) tasarım sisteminin bugünkü hâli denetlendi. Hiçbir kod değişmedi.

Yöntem: bütün denetim **koddan**dır (Grep sayımları ve ilgili satırlar); hiçbir ekran görüntüsüne bakılmadı. Kapsül ve oyun katmanını iki salt okunur ajan taradı (`capsule-art-studio`, `ui-ux-studio`); raster resimlerde ölçü alınmadı, o satırlar **çıkarım**dır. Ekranların görünüş bulguları için üç gün önceki tarama geçerlidir: `arayuz-taramasi-2026-12-05.md` (46 kapı görüntüsü, kararları verilmiş); burada tekrar edilmedi.

Önem: **P1** katmanın kuralını bozan ayrışma, **P2** tutarsızlık, **P3** cila.

## 1. Özet

| Katman       | Durum                                                                                                                                                                             |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ana uygulama | Token disiplini sağlam: ekranlarda sabit yazı boyu 0, keyfi sınıf değeri 0, sabit köşe 2 satır, tema dışı renk yalnız birkaç dosyada. Açık kalan: eski bileşenler ve efekt sayısı |
| Kapsül       | Tek kitaplık var ama kapsülü çizen dört ayrı kaynak daha var; ikisi kitaplığı çağırmadan aynı ölçüleri elle tekrarlıyor                                                           |
| Oyunlar      | Renk ve yazı tipi temiz (hepsi temadan). Ölçü ölçek dışı; dört oyun aynı düğmeyi, başlığı ve süre göstergesini ayrı ayrı çiziyor                                                  |

## 2. Ana uygulama

### 2.1 Birden çok ekrana yayılan

| #   | Önem | Ne                                                                                                                                                                                                                                                                                                                                                       | Yön                                                                                              |
| --- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| U1  | P2   | Eski `Avatar` hâlâ 9 dosyada, yenisi `Face` ile yan yana: `district/room.tsx`, `features/chat/ChatPanel.tsx`, `checkin/IdentitySheet.tsx`, `district/People.tsx`, `friends/MasaRequests.tsx`, `friends/RequestList.tsx`, `games/TurnReady.tsx`, `rooms/IncomingRequest.tsx`, `rooms/RoomPeople.tsx`                                                      | Hepsi `Face`; `Avatar` kalkar                                                                    |
| U2  | P2   | Eski `Banner` 13 dosyada (check-in, semt odası, nokta, mekan sohbeti, akış, şikâyet, kimlik sayfası, gönderen profili, mekan başlığı)                                                                                                                                                                                                                    | Kitteki uyarı parçasıyla aynı mı bakılır; iki ayrı görünüşse tek parçaya iner                    |
| U3  | P2   | Bölüm başlığı hâlâ iki tür: `eyebrow` 7 ekranda (Aktiviteler, Keşfet, Mesajlar, Süsle, semt kapalı, semt kapısı, semt açık), ötekiler `sectionHead` (5 Aralık O2 kararı: hepsi `sectionHead`)                                                                                                                                                            | O2 tamamlanır                                                                                    |
| U4  | P2   | Tüm aksesuarlar'ın üst barı hâlâ elle (`profile/accessories.tsx` → `BarBack`); 5 Aralık O7 kararı `PageTop`                                                                                                                                                                                                                                              | O7 tamamlanır                                                                                    |
| U5  | P2   | Gradyan 38 dosyada (hepsi `gradientStyle` ile, kurala uygun). Talimatın "gereksiz gradyan" ölçütüyle hangilerinin kalacağı karar ister: sistem parçaları (üst bar, sekme çubuğu, yapışan alan, perde) işlevsel; kartlar (`EventCard`, `DistrictCard`, `VenuePill`, `TableCard`, `VenueChatCard`, `GiftCard`, `ProfileCover`, `ProfileFace`) süs olabilir | Kartlar tek tek görüntüyle elenir                                                                |
| U6  | P2   | Sürekli dönen hareket 30 dosyada. Bekleme ve canlılık göstergeleri işlevsel (`Loader`, `TypingDots`, `LiveDot`, `ButtonWait`, `Skeleton`); süs olanlar: `HoloSheen`, `LiveShine`, `DriftPattern`, `LogoPattern`, `Float`, `Swing`, `SpaceScene` (2), `AuraBackdrop`, `GecitGround`, `district/parts.tsx` (4)                                             | Süs olanlar ekranda görünmezken duruyor mu ölçülür; gereksiz olan kalkar (pil ve kare)           |
| U7  | P3   | Cam ve bulanıklık kodu duruyor ama kapalı: `LiquidGlass`, `FrostIn`, `Dissolve`, `buttonGlass.ts` (`TAB_BAR_GLASS = false`, `BUTTON_FROST.on = false`)                                                                                                                                                                                                   | Talimat cam istemiyor; geri açılmayacaksa kod ve yerel görünüm sökülür                           |
| U8  | P3   | Tema klasöründe 96 dosya; çoğu tek ekranın değer tablosu (`activities.ts`, `explore.ts`, `dm.ts`, `gifts.ts`, …). Değerler ekranın dışında ama "ortak token" değil: ekrana özel değer tema dosyasına taşınmış                                                                                                                                            | Ekran tablolarındaki boy, köşe ve boşluk ölçekle karşılaştırılır (bu denetimde tek tek açılmadı) |
| U9  | P3   | Ölçek dışı değerler ortak temada: `auraKit.ts` yazı 32 ve 40 (ölçek 30'da biter), `aura.ts` köşe 38 ve 40, `riso.ts` köşe 22, `signup.ts` köşe 18                                                                                                                                                                                                        | Bilerek mi bakılır; değilse ölçeğe iner                                                          |
| U10 | P3   | Elle gölge 7 dosyada (ortak `shadowParts` yerine): `gifts/SetCard.tsx` (2), `gifts/parts.tsx`, `gifts/StarBurst.tsx`, `onboarding/SignupField.tsx`, `checkin/SpotPicker.tsx`, `account/GenderChoice.tsx`, `components/CodeInput.tsx`                                                                                                                     | Ortak gölge                                                                                      |

### 2.2 Ekran ekran

| Ekran                    | Bulgular                                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keşfet                   | U3 (`eyebrow`); `VenuePill` ve `VenueTicket` gradyanı ve tema dışı renk kodu (`VenueTicket.tsx`) (U5)                                                                              |
| Mekan, lobi              | `rooms/Lobby.tsx` yarım adım boşluk (2 satır); `TableCard`, `PosterCard` gradyan ve parıltı (U5); `RoomPeople`, `IncomingRequest` eski `Avatar` (U1)                               |
| Mekan sohbeti ve akış    | Eski `Banner` (U2); `VenueChatCard` gradyan ve üç platform dalı                                                                                                                    |
| Mesajlar, DM             | U3 (`eyebrow`); `InboxRows.tsx` ve `ChatBubble.tsx` içinde tema dışı renk kodu; `ChatBubble` sürekli hareket (1)                                                                   |
| Aktiviteler              | U3; `EventCard`, `SetBalloon` gradyan; `setCard/yilbasiScene.ts` içinde gömülü renk (üretilmiş sahne)                                                                              |
| Profil                   | `ProfileCover`, `ProfileFace` gradyan; `ProfileCard.tsx` yarım adım boşluk; `profile/capsule.tsx` sabit süre 320 ms (`MOTION` dışı)                                                |
| Tüm aksesuarlar          | U4 (elle üst bar)                                                                                                                                                                  |
| Hediye                   | En çok efekt burada: `GiftCard`, `OpenedCard`, `PackBackdrop`, `PackRing`, `StarBurst`, `stage.tsx` (gradyan, parıltı, patlama); `parts.tsx` sabit köşe 1 ve 3; elle gölge 4 (U10) |
| Semt                     | U3 (4 yerde); `district/parts.tsx` dört sürekli hareket; `People.tsx`, `room.tsx` eski `Avatar`; `DistrictCard` gradyan                                                            |
| Check-in, nokta          | Eski `Banner`; `SpotPicker` elle gölge; `IdentitySheet` eski `Avatar`                                                                                                              |
| Kayıt                    | `SignupField`, `CodeInput`, `GenderChoice` elle gölge; `signup.ts` köşe 2 ve 18; sahne kankisi ortak çizimden ayrı (K3, aşağıda)                                                   |
| Ayarlar                  | `SettingsParts.tsx` içinde tema dışı renk kodu                                                                                                                                     |
| İstekler, masa istekleri | `RequestList`, `MasaRequests` eski `Avatar`                                                                                                                                        |
| Alt sayfa, menü          | `SheetCard.tsx`, `motion/Menu.tsx` içinde tema dışı renk kodu                                                                                                                      |

Temiz çıkanlar: sabit yazı boyu (0 satır), keyfi sınıf değeri (0), `Alert.alert` (0, O4 tamam), eski `ScreenHeader` (yalnız Atölye'de, O9 tamam), `borderRadius: 999` (0, O10 tamam).

## 3. Kapsül katmanı

Ortak anatomi (kodda tek gerçek, `theme/capsuleDrawing.js`): 48×66 alan, gövde 28×56 köşe 14, sağda düz gölge bandı (opaklık .12), vizör 20×11, göz yarıçapı 2.1, kontur yok.

| #   | Önem | Kaynak                                                                                            | Ortak anatomiden farkı                                                                                                                               | Kanıt   |
| --- | ---- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| K1  | P1   | `theme/capsules.ts` → `capsuleSvg` (28 anonim avatar)                                             | Kitaplığı çağırmıyor; aynı gövde, vizör, göz ve gölge sayılarını elle tekrarlıyor, alanı 48×58 (alt 6 birim kırpık). Biri değişirse sessizce ayrışır | koddan  |
| K2  | P1   | Oyun resimleri (`assets/vampir`, `krot`, `signum`, `kaupholl` altındaki `cizgi/`)                 | Kalın siyah kontur, gövde oranı farklı, gölge bandı yok, yüz kaşla çizili. Talimatın "oyunlar ortak anatomiden sapmaz" maddesiyle doğrudan çelişir   | çıkarım |
| K3  | P2   | Kayıt sahneleri (`docs/design/kaynak/kayit/sahneler.cjs`)                                         | Göz 2.9 (kitaplık 2.1), gözde parıltı ve ışık çizgisi, ayak gölgesi, kendi kolları ve aksesuarları                                                   | koddan  |
| K4  | P2   | Riso kankiler (`assets/riso/buddies`, `assets/games/kinshi/kk-*`; Kinshi, Kibrit, Sprengja, Krot) | Yarım ton doku, siyah kontur, gölge yerine dikiş çizgisi                                                                                             | çıkarım |
| K5  | P2   | İfade yüzleri (`feedFaces.generated.ts`)                                                          | Gövde yerine disk, gölge yarım ay                                                                                                                    | koddan  |
| K6  | P2   | Duygular (`emotes.generated.ts`)                                                                  | Göz 3.1 ve parıltı (temel 2.1)                                                                                                                       | koddan  |
| K7  | P2   | Boş hâl ve bekleme sahneleri (`emptyScenes.ts`, `waits.ts`)                                       | Kol kalınlığı 5 (kayıt sahnesinde 8); renk tabloları kitaplığın renklerinin elle kopyası                                                             | koddan  |
| K8  | P3   | Gölgelendirme                                                                                     | Dört yöntem: düz bant, yarım ay, dikiş, hiç                                                                                                          | karışık |

Kararı olanlar (bilerek): riso kankiler (`aura-v65-riso.md`), Vampir çizgi köy (`vampir-cizgi-koy.md`, K-91), ifade yüzleri (`akis-ifade-alinti.md`), kayıt sahneleri (`kayit-sahneleri.md`). Kararı bulunamayan: K1 ve K3'ün göz boyu.

## 4. Oyun katmanı

| Oyun     | Renk    | Ölçek dışı ölçü      | Efekt                               | Ortak parça                                             |
| -------- | ------- | -------------------- | ----------------------------------- | ------------------------------------------------------- |
| Kaupholl | temadan | ~98 satır (köşe 18)  | gradyan 1                           | Kendi sahnesi, başlığı, düğmesi, süresi; `StageFit` yok |
| Krot     | temadan | ~110 (köşe 25 satır) | gradyan 1, gölge 8, bulanıklık 1    | Kendi sahnesi ve düğmesi; `StageFit` var                |
| Signum   | temadan | ~120 (köşe 26)       | gradyan 1                           | Kendi sahnesi, düğmesi, skoru; `StageFit` yok           |
| Vampir   | temadan | ~73 (köşe 14)        | gradyan 1, bulanık panel 6, konfeti | Kendi sahnesi ve düğmesi; `StageFit` yok                |
| Kibrit   | temadan | ~1                   | gölge 7, gradyan 1                  | `StageFit`; kendi süresi                                |
| Kinshi   | temadan | ~11                  | gölge 6                             | `StageFit`; kendi süresi ve skoru                       |
| Sprengja | temadan | ~1                   | gradyan 2, gölge 8, bulanıklık 2    | `StageFit`                                              |

| #   | Önem | Ne                                                                                                                            | Yön                                                     |
| --- | ---- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| G1  | P2   | Aynı düğme (`StickerBtn`) dört oyunda ayrı kopya (`KauphollStage:352`, `KrotStage:466`, `SignumStage:472`, `VampirStage:834`) | Tek oyun düğmesi, görünüşü oyunun temasından            |
| G2  | P2   | Başlık şeridi ve etiket (`Hud`, `PillSticker`) dört kopya                                                                     | Ortak parça                                             |
| G3  | P2   | Süre göstergesi beş ayrı çizim (`CoinTimer`, iki `TimerPill`, `PlayTimer`, `ClockPill`)                                       | Tek süre parçası; görünüş oyundan                       |
| G4  | P2   | Skor üç ayrı çizim (iki `ScoreChips`, `TeamScore`)                                                                            | Birleşir                                                |
| G5  | P2   | Köşe ölçeği dışı 17 ayrı değer (en çok 18, sonra 10, 14, 8, 3); en çok Kaupholl, Signum, Krot                                 | En yakın ölçek değeri (görünüşü değiştirir, onay ister) |
| G6  | P2   | Boşluk: yaklaşık 164 satırda ölçek dışı değer (en sık 10 ve 6)                                                                | Ölçeğe eşleme (görünüşü kaydırır, onay ister)           |
| G7  | P2   | Dört süre dosyada yerel sabit (`GameBits:14-16`, `VampirParts:130`), `gameMotion.ts` dışında                                  | `gameMotion.ts`'e taşınır (görünüş değişmez)            |
| G8  | P2   | Dört oyun `StageFit` kullanmıyor: "süre, istem ve düğmeler kaydırmadan görünür" kuralı her birinde ayrı sağlanıyor            | Telefonda 320 dp ve büyük yazıda bakılır                |
| G9  | P3   | Gölge iki yoldan: Kibrit `boxShadow`, ötekiler `shadowParts`                                                                  | Tek yol                                                 |
| G10 | P3   | Bulanık panel yalnız Vampir'de (6 kullanım)                                                                                   | Kare süresi telefonda ölçülür                           |
| G11 | P3   | Kinshi'de hareketi azaltta atlanmayan hareket olabilir (`KinshiParts`)                                                        | Bakılır (çıkarım)                                       |

Bilerek: oyun yazısı Plus Jakarta Sans (`yazi-inter.md`); her oyunun kendi sanatı (`kaupholl-salon.md`, `krot-bahce.md`, `signum-firtina-limani.md`, `vampir-cizgi-koy.md`, `kibrit.md`); Sprengja'da süre gizli (K-85).

## 5. Android ve iOS

| #   | Ne                                                                                                               | Sonuç                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| A1  | Hareketli kapsül Android 10 ve üstünde yerel oynatıcıda (`CapsuleSpriteView`), iOS'ta ve eski Android'de `FxSvg` | İki ayrı çizim yolu; aynı göründüğü iOS'ta hiç doğrulanmadı |
| A2  | Dış gölge Android'de yerel (`ShadowView`), iOS'ta başka yol (`NativeShadow.tsx` platform dalı)                   | Gölgenin yumuşaklığı iki platformda farklı olabilir         |
| A3  | Bildirim görünüşü, kısayollar, SMS kodu okuma yalnız Android                                                     | Bilerek                                                     |
| A4  | Alt sayfa sistemin kendi sayfası (bu dalda, birleşmedi)                                                          | iOS'ta görünüşü denenmedi                                   |
| A5  | iOS build'i henüz alınmadı; görsel kapı ve E2E yalnız Android                                                    | "İki platformda tutarlı" maddesi bugün doğrulanamıyor       |

## 6. Kapsam kaydı

`e2e/visual/kapsam.json`: 406 satırın 304'ü `eski`, 46'sı `goruntuyle-dogrulandi`, 38'i `yazildi`, 18'i `cizilmeyecek`. Panoların dörtte üçü bugünkü uygulamayla karşılaştırılmış değil.

## 7. Talimatla var olan kuralın çeliştiği yer

Talimat "HTML panellerini ve ortak CSS dosyalarını temel referans kabul et" diyor. `CLAUDE.md` (19 ve 20 Kasım kararı) ise ölçü, köşe, yazı stili ve ortak parçanın çiziminin koddaki ortak temelden geldiğini, pano ile temel çelişirse temelin geçerli olduğunu; var olan ekranın görünüşünün kaynağının uygulamanın kendisi olduğunu (8 Kasım) söylüyor. Hangisinin geçerli olduğu proje sahibine soruldu.

## 8. Görülmeyenler

- Hiçbir ekran görüntüsü alınmadı; efektlerin "gereksiz" olup olmadığı (U5, U6) yalnız görüntüyle karar verilir.
- Raster kapsül resimleri ölçülmedi (K2, K4).
- Tema klasöründeki ekran tabloları tek tek ölçekle karşılaştırılmadı (U8).
- iOS'ta hiçbir şey görülmedi.
