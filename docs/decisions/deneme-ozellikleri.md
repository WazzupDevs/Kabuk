# Deneme özellikleri (13 Aralık 2026)

Proje sahibinin kararı (13 Aralık 2026, sohbette): yol haritası, rakip analizi ve özellik keşfi
konuşmalarında çıkan yeni özellikler dev build'de denenmek üzere getirilir; beğenilmeyen kolayca
kaldırılır. Bu yüzden her yeni özellik kendi bayrağının arkasındadır.

## Kural

- Bayrak listesi tek yerde: `supabase/functions/_shared/pure/features.ts` → `FEATURES`.
- Uygulama: test build'lerinde (preview kanalı, geliştirme) her bayrak açık, üretim build'inde ve E2E
  APK'sında (görsel kapının görüntüleri değişmesin) hepsi kapalı (`src/lib/features.ts` → `FEATURE_BUILD`, `useFeature`). Test build'inde Ayarlar →
  Test sürümü → Deneme özellikleri her birini yalnız o telefonda kapatır.
- Sunucu: bayrağın arkasındaki eylem yerel stack'te ve dev projesinde çalışır, pilotta
  `feature_off` döner (`_shared/features.ts` → `requireFeature`).
- Özelliği tutmak: bayrağı kaldırmak (kod her yerde çalışır), ürün belgesinde kalıcı bölüm.
  Özelliği bırakmak: `FEATURES`'tan anahtarı ve onu okuyan kodu silmek; migration'ı olan özellikte
  tabloyu düşüren yeni migration.
- Tasarım kapısı: bayrak arkasındaki ekran parçaları var olan parçalarla yapılır ve üretimde
  görünmez; proje sahibi dev build'de görüp tutarsa kalıcı görünüş Atölye'den geçer.
- Değişmez kurala dokunan özellik yine sohbetteki "onaylandı"yla birleşir.

## Özellikler

| Anahtar          | Ne                                                                                | Sunucu                     |
| ---------------- | --------------------------------------------------------------------------------- | -------------------------- |
| `home_widget`    | Ana ekranda kanki: kapsül telefonun ana ekranında                                 | yok (yeni build)           |
| `daily_question` | Mekan sohbetinin yazma alanının üstünde günün sorusu                              | yok (Sohbet destesi)       |
| `venue_week`     | Mekan sayfasında bu hafta en çok oynanan oyunlar                                  | toplu sayı                 |
| `capsule_marks`  | Masa sonunda birlikte oynanana olumlu iz (Kanki izleri)                           | yeni tablo                 |
| `remote_table`   | Uzak Masa: başka mekandaki masayla Signum (Faz 1)                                 | iki tablo, `remote`        |
| `draw_buddy`     | Kankimi Çiz: gizli kankiyi anlat, aynısını yap                                    | `kankiciz`                 |
| `shared_kanki`   | Ortak kanki: DM'de iki arkadaşın kimyasından doğan kanki (`ortak-kanki.md`)       | yeni tablo, `dm`           |
| `phone_to_phone` | Telefondan telefona: yan yana iki telefon tek sahne                               | `ping` saati döner         |
| `venue_buddy`    | Mekanın kankisi ve tek kişilik Saklambaç                                          | tek evet/hayır okuma       |
| `time_capsule`   | Zaman kapsülü: mekana bırakılan isimsiz itiraf, soru, tahmin (`zaman-kapsulu.md`) | beş tablo, `venue-capsule` |

## Ana ekranda kanki (`home_widget`, 22 Aralık)

- Widget çizmez: dört pozun resmini uygulama Skia ile bir kez yapar (`features/capsule/homePoses.ts`,
  `homeWidget.ts`), yerel modül `skall-widget` saatine göre birini gösterir. Böylece kapsülün çizimi
  tek yerde kalır ve arka planda uygulama uyanmaz.
- Saat değişimi kesin olmayan ve telefonu uyandırmayan alarmladır; ekran kapalıyken geçen saat,
  telefon açılınca birkaç dakika gecikebilir. Alarmı silen telefonlar için dört saatte bir yenilenir.
- Bayrak kapalıyken bileşen de kapalıdır (`setEnabled`): widget telefonun listesinde görünmez,
  eklenmiş olanı Android kaldırır. Üretimde bu yüzden hiç görünmez.
- `version` artmaz: modülün hepsi `modules/` altındadır, uygulama onu isteğe bağlı okur; modülü
  olmayan build'e giden OTA'da özellik görünmez.
- Uyarı ("ana ekranını gören anonim kapsülü tanıyabilir") Ayarlar'da onaydır; telefonun widget
  listesinden ekleyene yalnız widget'ın açıklamasında yazar (Android 12 ve üstü). Daha eski
  telefonda o yoldan ekleyen görmez: kabul edilen risk.
- iOS ayrı iştir (WidgetKit uzantısı, App Group, yeni imza profili; `expo-widgets` yalnız iOS'u
  destekler) ve denenecek iPhone gelince ele alınır.

## Uzak Masa (`remote_table`, 14 Aralık)

Proje sahibinin onayladığı tasarım: her masa bir takım, masa içi yüz yüze, masalar arasında yalnız
oyun hamleleri. En küçük sunucu yolu seçildi: oyun ev sahibi masada (`remote_matches.room_b`, büyük
`id`) yaşar, misafir masanın kişileri o oyunun `game_players`'ında Pembe takımdır; Signum'un motoru
değişmedi, yalnız koltuk okuması (`signum_seat_read`), yazma kilidi (`private.signum_phone`) ve takım
kanalı (`signum_team_member`) misafiri kabul eder. Misafir ev sahibi masanın satırını okuyamaz:
açık oyun durumu `remote_match_for` ile, değişiklik haberi `match:{id}` konusundaki veri içermeyen
yayınla gelir. Kabul edilen artık: açık durumdaki koltuklarda öbür masanın oturum kimlikleri durur
(profil kimliği, hesap ve ad değil). Hazır tepkiler Faz 1'e girmedi.

Güvenlik denetiminden sonra (14 Aralık):

- Kilit (kural 10): kapanan masa eşleşmeyi kilitsiz okur; kapanan misafir önce ev sahibi masayı,
  sonra `remote_matches`'i, kapanan ev sahibi yalnız `remote_matches`'i kilitler (iki masa aynı anda
  kapanınca kilitlenme yok). Misafirin masadan kalkması `room_members`'tan sonra ev sahibi masayı
  kilitler; bu kural 10'da yazılı istisnadır ve yalnız ev sahibi eşleşmenin oyununu oynarken olur.
- Tek oyun (kural 3): ev sahibi eşleşmenin oyununu oynarken misafir masaya oyun ya da oyun öncesi
  sayfası yazan her yol (`rooms` tetikleyicisi) ve misafir masanın girdiği ya da aldığı masa
  birleşmesi (`join_requests` tetikleyicisi) `game_in_progress` alır.
- Engel (kural 5): arama eşleşmeden önce, başlatma da iki masayı kilitledikten sonra iki masanın
  kişileri arasındaki engele yeniden bakar; başlatmada engel `room_not_available`'dır.
- Okuma (kural 4): misafirin Signum okuması yalnız eşleşmenin oyunu sürerken ya da yeni bitmişken
  (oyun öncesi sayfası açılmadan) geçer; ev sahibinin oyun öncesi sayfası misafire açılmaz.
- Yayın: `match:{id}` yalnız eşleşmenin oyunu başlayınca, değişince ve bitince yayınlanır.

## Mekanın kankisi (`venue_buddy`, 22 Aralık)

Proje sahibi fikri (öneri belgesi F2) ve oynanabilir taslağı onayladı. Kararlar:

- Uyku ve uyanıklık telefonda, kişinin lobide zaten gördüğü masalardan çıkar; yeni bilgi gitmez.
- "Coştu" sunucudan tek evet ya da hayırdır. Eşik iki oyundur (mekanın haftasındaki gibi, tek masanın
  tek oyunu söylenmez) ve saat son dolu on dakikada biter: cevabın değiştiği an bir masanın oyununun
  bittiği anı söylemez. Check-in'i olmayan her zaman "hayır" alır. Lobisi boş görünen kişide kanki
  hep uyur ve çıkarıldığı masanın oyunları sayılmaz: ondan gizlenen masayı kanki ele vermez (kural 5).
- Saklambaç masa oyunu değildir: skoru, ödülü ve rakibi yoktur, bu yüzden tur telefonda kurulur
  (kural 3 masanın oyunları içindir).
- Kankinin adı `tr.ts`'teki listenin uzunluğuna bağlıdır; liste değişirse mekanların kankilerinin adı
  değişir.

## Telefondan telefona (`phone_to_phone`, 22 Aralık)

Proje sahibi fikri seçti (22 Aralık, F3): masadaki telefonlar yan yana tek sahne olur, kankiler birinden
öbürüne atlar. Önce küçük bir senkron denemesi yapılır, devamına onun sonucuna göre karar verilir.

- Telefonlar birbirine bağlanmaz ve bir şey göndermez. Her biri saatini sunucununkine göre ayarlar
  (`_shared/pure/clockSync.ts`: `ping` art arda sorulur, en çabuk dönen yanıt tutulur) ve sahnenin o
  andaki hâlini çizer (`src/lib/seamScene.ts`: sahne yalnız ortak saatin fonksiyonudur). Geç kalan kare
  atlanır, gecikme birikmez. Masa, Realtime kanalı ve tablo yoktur; değişmez kurallara dokunmaz.
- Yer: Ayarlar → Test sürümü → "Telefondan telefona dene". Kişi telefonun tarafını (solda, sağda) seçer.
- Sayaç görünümü iki telefonda ortak saati yazar; tek fotoğraftaki iki sayının farkı kaymadır.
  "Geri al" ve "İleri al" o telefonu 10 ms kaydırır.
- Sahnedeki iki kanki sabit çizimdir; kimsenin kendi kapsülü görünmez (kural 4).
- Bakılacak: kayma kaç ms, sahnede göze batıyor mu, farklı ağlarda (biri Wi-Fi, biri mobil veri) büyüyor
  mu. Denemeye girmeyenler: ikiden çok telefon, masadan başlatma, kendi kankin, video ve paylaşma.
