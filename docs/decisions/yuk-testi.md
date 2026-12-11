# Yük testi (8 Aralık 2026, proje sahibinin isteği)

Lansman öncesi soru: sunucu aynı anda kaç kişiyi kaldırır? 9 Kasım'daki kota tahmini (`docs/PROGRESS.md` → "Canlı öncesi denetim") ölçüm değildi. `pnpm load` bunu ölçer.

## Ne yapar

`scripts/load/run.ts` (plan ve karar `plan.ts`, testli). Her hesap bir telefondur. Her biri:

- kendi istemcisini ve tek Realtime bağlantısını açar,
- mekana check-in yapar; lobi (`venue:`), oturum (`session:`) ve gelen kutusu (`inbox:`) kanallarına abone olur, lobi değişince masaları yeniden okur,
- masaya oturur: ilk kişi masayı lobide kurar, diğerleri "Katıl" ister, sahip kabul eder,
- masanın kanallarına girer (`room:` ve `messages:` Postgres Changes, `presence:`),
- uygulamanın yaptığı gibi her `ROOM_CHECK_SECONDS`'ta masanın durumunu okur, her yeni mesajda mesaj sayfasını yeniden okur,
- `CHAT_EVERY_SECONDS`'ta bir masa sohbetine yazar,
- süre bitince masadan ve mekandan ayrılır.

Masalar `RAMP_SECONDS` boyunca eşit aralıkla gelir; mekandaki kişi sayısı düzenli artar. Rapor:

- adım adım gecikme tablosu (medyan ve p90),
- mesajın gönderilmesinden ilk telefona varmasına kadar geçen süre,
- 30 sn'lik dilimlerde mekandaki kişi, bağlantı, çağrı ve hata sayısı,
- hata türleri.

Bir dilimde hata oranı `STOP_ERROR_RATE`'i geçerse yeni gelişler durur; o an mekandaki kişi sayısı **kırılma noktası** olarak yazılır.

## Hesaplar

- Yük hesapları ayrı bir numara aralığındadır: `+90 555 97 xxxxx` (`plan.ts` → `loadPhone`). Test botları `+90 555 99`, yerel test numaraları `+90 555 000 00xx`'tir.
- Hesaplar Auth admin API'siyle açılır ve parolayla giriş yapar. Parola her koşuda yeniden üretilir ve hiçbir yere yazılmaz. SMS gönderilmez, kod tutulmaz.
- Bu yüzden betik `SUPABASE_SECRET_KEY` ister: `pnpm admin:*` gibi, yalnız kabukta ortam değişkeni olarak, hiçbir dosyaya yazılmadan. Yerelde anahtar `supabase status`'tan okunur.
- Hesaplar koşudan sonra kalır, bir sonraki koşu onları yeniden kullanır. `pnpm load cleanup` hepsini "Hesabımı sil" gibi siler (`scripts/admin/account.ts` → `deleteAccount`).

## Nerede koşar

Yalnız yerel stack'te ve barındırılan dev projesinde koşar; başka adresi reddeder. **Üretim projesinde asla koşmaz.**

- **Dev projesi Free plandadır.** Ölçtüğü şey Free'nin sınırlarıdır: eşzamanlı 200 Realtime bağlantısı, saniyede 100 Realtime mesajı, en küçük veritabanı. Üretim Pro plandadır; üretimin kapasitesi için ya Pro'da geçici bir yük projesi kurulur (para kararı, proje sahibinin) ya da dev projesinin sonucu Pro'nun sınırlarıyla yorumlanır.
- **Auth'un giriş hız sınırı:** barındırılan projede IP başına giriş sınırı vardır (panel → Authentication → Rate Limits). Yüzlerce hesap tek makineden giriş yapacağı için koşudan önce dev projesinde bu sınır geçici olarak yükseltilir. Yükseltilmezse ilk dakikalarda `auth/password: 429` hataları görülür; bunlar sunucunun kapasitesini değil sınırı ölçer.
- **Yerel sonuç kapasite söylemez:** yerel stack tek makinedir. Yerel koşu yalnız betiğin çalıştığını doğrular.

## Önerilen sıra (dev projesi)

1. `USERS=20 MINUTES=2`: akışın çalıştığını gör.
2. `USERS=100`, `USERS=200`, `USERS=300`: Free'nin 200 bağlantı sınırının nerede düştüğünü ve veritabanının ondan önce zorlanıp zorlanmadığını gör.
3. Sonuçları bu dosyaya ekle: tarih, hedef, kişi sayısı, kırılma noktası, en yavaş adım.

## Sonuçlar

| Tarih         | Hedef       |   Kişi | Kırılma | Not                                              |
| ------------- | ----------- | -----: | ------- | ------------------------------------------------ |
| 8 Aralık 2026 | yerel stack | 12, 60 | yok     | Betik doğrulandı, hata 0. Kapasite ölçümü değil. |

İlk bulgu (8 Aralık, yerel): lobi değişince (masa kuruldu, doldu, kapandı) mekandaki **herkes** `venue_tables`'ı yeniden okur (`features/rooms/queries.ts` → `useBroadcast(…lobbyChanged, refetch)`; betik de aynısını yapar). 60 kişide 1,5 dakikada 3.591 okuma: yük mekandaki kişi sayısının karesiyle büyür. Bir mekanda yüzlerce kişi olacaksa ilk darboğaz adayı budur.

## Lobi okuması (11 Aralık 2026)

İlk bulgunun ikisi birden uygulandı (`_shared/pure/rooms.ts` → `lobbyReadDelay`, testli; uygulamada `features/rooms/queries.ts` → `useVenueTables`; `pnpm load` aynısını yapar):

- **Yalnız Mekan ekrandayken okunur.** Başka sekmede ya da masanın ekranındaki telefon `lobby_changed`'i duyunca yalnız lobiyi eskimiş sayar; Mekan'a dönünce bir kez okur. Mekandakilerin çoğu masadadır, onlar artık okumaz.
- **Yayılır ve birleşir.** Mekan ekrandaysa okuma 0,3 ile 1,5 sn arası rastgele bekler; beklerken duyulan değişiklikler aynı okumaya girer, aynı mekanın bütün ekranları (lobi, başlık, simge seçimi) tek okuma yapar. İki okuma arasında en az 3 sn vardır.
- Kişinin kendi eylemi (masa kurma, istek, simge) lobiyi beklemeden okur; uygulama öne gelince okuma (`refetchOnWindowFocus`) değişmedi.

Sonuç: bir telefonun lobi okuması değişiklik sayısından bağımsız olarak en çok 3 sn'de birdir ve yalnız Mekan'a bakan telefonlar okur. Bedel: başkasının masası lobide en geç 1,5 sn (yoğunlukta 3 sn) sonra görünür. Ölçüm bir sonraki dev projesi koşusunda tabloya eklenir.

## Kapsamda olmayanlar

Oyunlar (Sprengja için `pnpm latency:sprengja` var), mekan sohbeti, DM, semt sohbeti ve fotoğraf yükleme. Kapasiteyi en çok zorlayan şey masa ve Realtime olduğu için ilk sürüm onları ölçer; gerekirse eklenir.
