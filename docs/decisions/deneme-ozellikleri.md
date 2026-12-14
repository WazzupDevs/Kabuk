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

| Anahtar          | Ne                                                      | Sunucu               |
| ---------------- | ------------------------------------------------------- | -------------------- |
| `daily_question` | Mekan sohbetinin yazma alanının üstünde günün sorusu    | yok (Sohbet destesi) |
| `venue_week`     | Mekan sayfasında bu hafta en çok oynanan oyunlar        | toplu sayı           |
| `capsule_marks`  | Masa sonunda birlikte oynanana olumlu iz (Kanki izleri) | yeni tablo           |
| `night_card`     | Masadan kalkınca paylaşılabilir gece özeti              | yok, native build    |
| `remote_table`   | Uzak Masa: başka mekandaki masayla Signum (Faz 1)       | iki tablo, `remote`  |

## Gece Kartı (`night_card`)

- "Mekandan ayrıl"dan sonra, check-in'in başından beri en az bir oyun bitmişse, sekmelerin üstünde
  alt sayfada 9:16 hikâye kartı açılır; oyun yoksa hiçbir şey çıkmaz.
- Kartta yalnız kişinin kendisi: kendi kapsülü, gecenin oyunları (kaç kez), kazandıkları, yeni kanki
  sayısı (o geceki kayıtlarda karşılıklı arkadaş olunanlar; sıfırsa yazılmaz) ve skall.world. Başka
  hiç kimsenin adı, yüzü ya da takma adı karta girmez.
- Mekanın adı yalnız kişi alt sayfadaki anahtarı açarsa kartta görünür; varsayılan kapalı.
- Veri telefonda, kişinin kendi satırlarından okunur (`game_results`, `my_history_friends` ve kendi
  `play_history`'si; `_shared/pure/nightCard.ts`); sunucu değişikliği yok.
- Paylaşma resmi Skia ile görünümden alır, önbelleğe yazar ve sistemin paylaşma sayfasını açar
  (`expo-sharing`, `expo-file-system`): yeni native build ister. Eski build'de paylaşma modülü
  yoktur; kart açılır ama "Paylaş" yerine yeni sürüm notu görünür.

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
