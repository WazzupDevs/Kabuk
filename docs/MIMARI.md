# Mimari

Bu belge skall'un teknik yapısını anlatır: parçalar, veri akışı, güvenlik sınırları ve test yerleri. Ürün davranışı [`SPEC_V4.md`](SPEC_V4.md) içindedir; bu belge onu tekrarlamaz, ona bağlanır. Kurallar [`../CLAUDE.md`](../CLAUDE.md) içindedir ve burada anlatılanla çeliştiğinde o geçerlidir.

Belgedeki her iddia repodaki bir dosya, klasör ya da testten doğrulanmıştır. Bir yer değiştiyse önce kodu kontrol et, sonra bu belgeyi güncelle.

## 1. Genel resim

```
┌──────────────────────────┐        HTTPS (Edge Function)         ┌──────────────────────────────┐
│ Mobil uygulama           │ ─────────────────────────────────▶  │ Supabase Edge Functions (Deno)│
│ apps/mobile (Expo)       │                                     │ supabase/functions/<ad>/      │
│  - expo-router ekranları │ ◀──── Realtime (özel kanallar) ──── │  index.ts: girdi, yetki, yanıt│
│  - TanStack Query        │                                     └──────────────┬───────────────┘
│  - Zustand               │                                                    │ service role
│  - MMKV önbellek         │                                     ┌──────────────▼───────────────┐
│  - yerel modüller        │                                     │ Postgres 17 + PostGIS        │
└──────────────────────────┘                                     │ RLS, security definer,      │
                                                                  │ pg_cron, Realtime            │
                                                                  └──────────────────────────────┘
```

Temel ilke: istemci veritabanına doğrudan yazmaz. Her yazma bir Edge Function'dan geçer (CLAUDE.md, değişmez kural 1). İstemci okumaları RLS ile sınırlıdır.

## 2. Depo düzeni

| Yol                                              | Ne içerir                                                                                                                                                                                                                                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile/`                                   | Expo uygulaması. Ekranlar `app/`, iş ve arayüz kodu `src/`, yerel Kotlin modülleri `modules/`                                                                                                                                                                                       |
| `apps/mobile/app/`                               | expo-router rotaları: `(app)`, `(auth)`, `(onboarding)`, yasal sayfalar ve `gorsel.tsx`                                                                                                                                                                                             |
| `apps/mobile/src/features/`                      | Özellik klasörleri: `checkin`, `rooms`, `games`, `chat`, `dm`, `friends`, `venue`, `venueChat`, `venueFeed`, `district`, `explore`, `profile`, `gifts`, `notifications`, `push`, `auth`, `onboarding`, `launch`, `update`, `settings`, `account`, `activities`, `capsule`, `design` |
| `apps/mobile/src/lib/`                           | Önbellek (`kv.ts`, `queryPersist.ts`), API çağrısı (`api.ts`), analitik, hata raporu, titreşim, yeniden deneme yardımcıları                                                                                                                                                         |
| `apps/mobile/src/theme/`, `aura/`, `components/` | Tema token'ları, tasarım sistemi bileşenleri, aura tuvalinden gelen parçalar                                                                                                                                                                                                        |
| `apps/mobile/modules/`                           | `skall-glass` (cam ve gölge), `skall-auth` (SMS ve Play Integrity), `skall-push` (konuşma kısayolu), `skall-widget` (ana ekranda kanki)                                                                                                                                             |
| `supabase/migrations/`                           | Şema, RLS, fonksiyonlar, cron işleri. Tarih önekli, sırayla uygulanır                                                                                                                                                                                                               |
| `supabase/functions/`                            | Edge Function'lar, her biri bir klasör. Ortak kod `_shared/`                                                                                                                                                                                                                        |
| `supabase/functions/_shared/pure/`               | Mobil ile sunucunun ortak, bağımlılıksız TypeScript kodu: iş kuralları, metin filtresi, tipler                                                                                                                                                                                      |
| `supabase/tests/`                                | Yerel stack'e karşı entegrasyon testleri                                                                                                                                                                                                                                            |
| `supabase/seeds/`                                | `pnpm seed` üretimi SQL dosyaları (elle düzenlenmez)                                                                                                                                                                                                                                |
| `content/`                                       | Kartlar, mekanlar, küfür listesi, kapsül kataloğu, masa simgeleri. JSON, seed ile yüklenir                                                                                                                                                                                          |
| `scripts/`                                       | Admin betikleri (`admin-*.ts`), seed üretimi, yük ve gecikme testleri, görsel doğrulama, yayın                                                                                                                                                                                      |
| `e2e/`                                           | Uçtan uca testler ve görsel kapı kapsam kaydı (`e2e/visual/kapsam.json`)                                                                                                                                                                                                            |
| `patches/`                                       | `react-native-svg`, `react-native-skia` ve `expo-notifications` yamaları                                                                                                                                                                                                            |
| `docs/`                                          | Ürün belgeleri, kararlar (`decisions/`), tasarım (`design/`), operasyon (`OPS.md`)                                                                                                                                                                                                  |
| `.github/workflows/`                             | `ci.yml`, `e2e.yml`, `apk.yml`, `deploy-dev.yml`, `dev-live.yml`, `ota-production.yml`                                                                                                                                                                                              |

## 3. Mobil uygulama

- **Çatı:** Expo (development build, Expo Go değil), expo-router, TypeScript strict, React Compiler açık, NativeWind, Reanimated 4 (`react-native-worklets`), react-native-gesture-handler, react-native-keyboard-controller.
- **Veri:** TanStack Query sunucu durumunu tutar. Zustand küçük istemci durumu için kullanılır. `@supabase/supabase-js` Realtime ve oturum için.
- **Önbellek:** Açılış hızı için listeler MMKV'de (`lib/kv.ts`) durur; izin listesi dışında hiçbir şey tutulmaz (`lib/keptQuery.ts`). Çıkışta ve hesap değişince silinir. DM önbelleği ayrı ve aynı kurallara bağlıdır.
- **Harita:** `@maplibre/maplibre-react-native`. Kullanıcı konumu gösterilmez; konum yalnızca check-in doğrulaması için alınır (CLAUDE.md, kural 6).
- **Dış hizmetler:** Sentry (hata raporu) ve PostHog (analitik). İkisine de yalnızca kullanıcı kimliği gider; telefon, konum, metin ve istek gövdesi `_shared/pure/errorReporting.ts` ile silinir.
- **Yerel modüller:**
  - `skall-glass`: buzlu cam (`LiquidGlassView`), cam hedefi (`GlassTargetView`), dokuz parçalı gölge (`ShadowView`) ve kapsül oynatıcısı (`CapsuleSpriteView`). Canlı cam kapalıdır (`src/theme/glass.ts`, `TAB_BAR_GLASS = false`; karar `docs/decisions/cam-kapali.md`).
  - `skall-auth`: SMS Retriever ile giriş kodunu izinli biçimde okur ve Play Integrity belirteci verir. Mesaj hiçbir yere yazılmaz.
  - `skall-push`: DM için konuşma kısayolu yayınlar; gelen bildirimin grubunu uygulamaya bildirir.
  - `skall-widget`: ana ekran widget'ı (deneme özelliği `home_widget`); uygulamanın çizdiği kapsül resimlerini saatine göre gösterir.
- **Açılış:** `LaunchCurtain` sistem açılış ekranından devralır ve uygulamayı bekletmez. Sistem açılış ekranı en geç üç saniyede kapanır (`src/lib/launchGuard.ts`).
- **Çizim bütçesi:** Gereksiz yeniden çizim yasaktır. Menüler ve katmanlar `motion/menuLayer.tsx` içinde çizilir, ayrı Modal açılmaz (`docs/decisions/cizim-butcesi.md`).
- **Tasarım kaynağı:** Yeni görünüş Aura tuvalinden (`docs/design/aura/`), ortak ölçü ve bileşen kuralları `docs/decisions/temel.md` ve `docs/design/iskelet.md`'den gelir.

## 4. Sunucu

### 4.1 Edge Function'lar

`supabase/functions/` altında yirmi beş fonksiyon vardır: `account`, `chat`, `checkin`, `district`, `district-chat`, `dm`, `friends`, `gifts`, `kaupholl`, `kibrit`, `ping`, `profile`, `push`, `rooms`, `safety`, `sahtekar`, `signum`, `sms`, `sprengja`, `tabu`, `vampir`, `venue-chat`, `venue-feed`.

Her fonksiyon tek bir `index.ts` girişidir:

- Girdi `zod` (v4) ile doğrulanır.
- Yetki `_shared/auth.ts` üzerinden kontrol edilir.
- İş mantığı `_shared/pure/` içindeki saf modüllerdedir ve vitest ile test edilir.
- Hata yanıtı tek biçimdedir: `{ error: { code, message } }`.
- Eylem `action` alanıyla yönlendirilir.

Ortak yardımcılar `_shared/` altındadır: `broadcast.ts` (Realtime yayını), `push.ts` ve `pushContent.ts` (telefon bildirimleri), `inbox.ts`, `photos.ts` (imzalı yüklemeler), `posthog.ts`, `profanity.ts`, `testBots.ts`.

Bağımlılıklar `_shared/deps.ts` içinde sabit sürümlü `npm:` importlarıdır; import map yoktur.

### 4.2 `_shared/pure/`: ortak çekirdek

Bu klasör mobil uygulama ile sunucu tarafından aynı dosyayla kullanılır (`@shared/*` alias'ı). Kurallar:

- Deno API'si, `npm:`/`jsr:`/URL importu ve dış bağımlılık yoktur.
- Göreli importlar `.ts` uzantılıdır.
- Metin filtresi (`trText.ts`, `profanity.ts`) iki tarafta da aynıdır (kural 7).
- Üretilen dosyalar elle düzenlenmez: `database.ts` (`pnpm gen:types`), `capsuleCatalog.ts`, `giftCatalog.ts`, `tableIcons.ts` (`pnpm seed`).

### 4.3 Veritabanı

- Postgres 17 ve PostGIS. Migration'lar `supabase/migrations/` altında tarih önekiyle sıralıdır; şu an yaklaşık yüz on migration vardır.
- Her tabloda RLS açıktır. Yeni tablo, politikalarıyla aynı migration'da gelir (kural 2).
- İstemcinin çağırdığı `security definer` fonksiyonlar yalnızca okur ve `set search_path = ''` ile tanımlanır. Yazan `security definer` fonksiyonlar yalnızca service role'e açıktır (kural 1).
- Zamanlanmış işler `pg_cron` ile çalışır. Süresi dolan satırları `skip locked` ile seçer (ör. telefon bildirim kutusu, mekan akışı silme, check-in saklama süresi `docs/SPEC_V4.md` §4.AE).
- Oyun, eylem ve masa mantığı sunucuda: tur süresi, roller, eylem yetkisi ve skor fonksiyonlarla hesaplanır (kural 3).

### 4.4 Kilit sırası

Her veritabanı işlemi satır kilitlerini sabit bir sırayla alır; bu sıra deadlock'u önler. Ana sıra:

`profiles` → `table_sessions` → `rooms` → `room_members` → `join_requests` → `table_votes` → odanın satırları (`game_players` → `game_secrets`, …)

İki hesap arası işlerde: `play_history` → çift kilidi (`private.lock_pair`) → `friend_presses` → `friend_requests` → `friendships` → `dm_threads` → `dm_messages` → …

Tam liste ve her yolun testi kural 10'da yazılıdır (`.claude/rules/kilit-sirasi.md`). Yeni bir kilit alan yol, `locks` kalıbında bir testle gelir (ör. `supabase/tests/tableModel.test.ts`, `friends.test.ts`).

## 5. Gerçek zamanlı iletişim

Realtime kanalları özeldir (`private: true`). Abonelik ve yayın yetkisi `realtime.messages` üzerindeki RLS politikalarıyla (`private.realtime_topic_allowed`) verilir.

| Kanal                                      | Kimler abone olur                  | Kim yayın yapar                          |
| ------------------------------------------ | ---------------------------------- | ---------------------------------------- |
| `room:`, `messages:`, `game:`, `presence:` | Masanın o anki kişileri            | Sunucu                                   |
| `session:`                                 | Yalnızca o check-in                | Sunucu                                   |
| Lobi (`venue_tables`)                      | Mekanda check-in'i olanlar         | Sunucu                                   |
| `inbox:{user_id}`                          | Yalnızca sahibi                    | Sunucu                                   |
| `dm:{thread_id}`                           | Konuşmanın iki üyesi               | Sunucu                                   |
| `venue_chat:{venue_id}`                    | Mekanda check-in'i olanlar         | Sunucu (veri içermeyen yayın)            |
| `district_chat:{room_id}`                  | Semt odasında açık oturumu olanlar | Sunucu (veri içermeyen yayın)            |
| `game_team:{channel_id}`                   | Signum takımının güncel oyuncuları | Sunucu (veri içermeyen yayın)            |
| `dm_typing:{thread_id}`                    | Konuşmanın iki üyesi               | İstemci (yalnız `typing` olayı, boş yük) |

Hiçbir Realtime yükü profil kimliği taşımaz (kural 9). Veri içermeyen yayınlar yalnızca bir olay adı taşır; hangi verinin yenileneceği istemcinin kendi sorgusuyla belirlenir.

## 6. Kimlik ve gizlilik modeli

Bu bölüm kısa bir özettir. Ayrıntı kural 4 (`.claude/rules/gizlilik.md`) ve `docs/decisions/` altındaki kararlardadır.

- **Check-in kimliği:** Kişi bir mekana check-in yaptığında bir masa oturumu (`table_sessions`) açılır. Masa, oturum kimliğiyle çalışır; hesap kimliği istemciye gitmez.
- **Anonim ve profilli:** Anonim kişi kapsül avatar ve hesaba sabit bir nick ile görünür. Nick'in öneki cinsiyete göre belirlenir ve veritabanı kısıtıyla (`profiles_nick_prefix`) korunur. Profilli kişi profil fotoğrafı ile görünür.
- **Sınırlı alanlar:** Doğum tarihi, cinsiyet ve koordinat hiçbir kullanıcıya gitmez. Koordinat saklanmaz; yalnızca `venue_id` ve masanın nokta kimliği tutulur.
- **Engel:** Hesap bazlı, iki yönlü ve sessizdir (`private.is_blocked_between`). Görünürlük kimlik bazlıdır (`private.block_hides`).
- **Red ve sessizlik:** Reddedilen istek, istek sahibine bekleyen istekle aynı görünür. Bu kural API yanıtında da korunur.
- **Fotoğraflar:** İstemcide yeniden kodlanır, tüm metadata silinir; sunucu metadata içeren JPEG'i reddeder.
- **Moderasyon:** `moderators` tablosundaki hesaplar şikayetleri ve kanıtları görür; kanıttan kimlik ve konum çıkarılır (`_shared/pure/moderation.ts`). Her eylem `moderation_actions`'a yazılır.

## 7. Ortamlar ve yayın

| Ortam                    | Ne için                             | Nasıl güncellenir                                                 |
| ------------------------ | ----------------------------------- | ----------------------------------------------------------------- |
| Yerel                    | Geliştirme, CI entegrasyon testleri | `pnpm supabase start`, `pnpm db:reset`                            |
| Barındırılan dev projesi | Cihaz testleri                      | `deploy-dev` iş akışı (`DEPLOY_DEV_AUTO` açıkken main'e birleşme) |
| Üretim projesi           | Pilot ve Play                       | Elle, proje sahibinin kararıyla                                   |

Mobil yayın iki yoldan gider: OTA (`expo-updates`, `ota-production.yml`) ve yeni build (`apk.yml`, native değişiklikte). Sürüm kuralları `.claude/skills/yayin` içindedir. Zorunlu güncelleme `MIN_APP_BUILD` ile yönetilir.

Yerelde SMS gönderilmez; test numaraları (`+905550000001`–`+905550000012`) ve kod `123456` kullanılır (`config.toml` → `[auth.sms.test_otp]`).

## 8. CI ve kalite kapıları

`.github/workflows/ci.yml` üç iş çalıştırır:

- `changes`: PR'ın değiştirdiği dosyalara göre sonraki işlerin koşup koşmayacağını belirler.
- `checks`: gizli içerik kapısı, typecheck, lint, format, birim testleri.
- `integration`: yerel Supabase, migration sıfırlama, `functions serve` ve `pnpm test:integration`. Sunucuya ya da ortak koda dokunan PR'larda koşar.
- `ci`: yukarıdakilerin tek zorunlu kontrolüdür. `main`'e yalnızca yeşil `ci` ile girilir.

Diğer iş akışları: `e2e.yml` (uçtan uca, görsel kapı; gece ve etiketle), `apk.yml` (native derleme).

Kapsam kaydı (`e2e/visual/kapsam.json`), her ekranın görsel doğrulama durumunu tutar; birleşme şartı değildir (`docs/decisions/gorsel-dogrulama.md`).

## 9. Test katmanları

| Katman         | Nerede                                                        | Komut                               |
| -------------- | ------------------------------------------------------------- | ----------------------------------- |
| Birim          | `*.test.ts` (`scripts/`, `_shared/pure/`, `apps/mobile/src/`) | `pnpm test`                         |
| Tip denetimi   | Mobil, `_shared/pure`, Edge Function'lar (`deno check`)       | `pnpm typecheck`                    |
| Entegrasyon    | `supabase/tests/` (yerel stack)                               | `pnpm test:integration`             |
| Uçtan uca      | `e2e/` (Maestro)                                              | `e2e.yml` veya `.claude/skills/e2e` |
| Yük ve gecikme | `scripts/load`, `scripts/latency`                             | `pnpm load`, `pnpm latency`         |

## 10. Oyunlar

Masa oyunları yedi tanedir (`supabase/functions/`: `tabu`, `vampir`, `sahtekar`, `sprengja`, `kibrit`, `kaupholl`, `signum`); hepsi ortak masa çerçevesini kullanır. Oyun çerçevesi (`gameFrame`), masa kilidi altında oy, seçim ve başlatmayı yönetir. Her oyunun eylemleri tur ve adım indeksine bağlıdır; sunucu aynı adıma ikinci eylemi yok sayar. Kuralların tamamı kural 3 (`.claude/rules/oyun.md`) ve `docs/SPEC_V4.md` §4.F'dedir.

## 11. Yeni bir özellik eklerken

1. Ürün davranışını önce [`SPEC_V4.md`](SPEC_V4.md) içinde ara. Yoksa proje sahibine sor; kimsenin istemediği özellik eklenmez (CLAUDE.md).
2. Veri değişiyorsa migration yaz, RLS politikasını aynı migration'a koy, `pnpm gen:types` çalıştır.
3. Yazma Edge Function üzerinden olsun. Kilit alıyorsa kilit sırasına ekle ve `locks` testi yaz.
4. İş mantığı `_shared/pure/` içinde olsun ve birim testi ile gelsin.
5. Kullanıcıya görünen metin `apps/mobile/src/i18n/tr.ts` içinde olsun.
6. Kararın gerekçesi `docs/decisions/` altında kısa bir dosyaya girsin; `CLAUDE.md` yalnızca bugünkü kuralı tutar.
7. `pnpm check` yeşil olmadan push yapma.

## 12. Bilinen sınırlar

- Play Integrity belirteci şu an hiçbir çağrı tarafından istenmiyor; sunucu denetimi Play Console bağlantısıyla gelecek.
- Canlı cam kapalıdır; saydam düğmelerde de kapalıdır (`BUTTON_FROST.on = false`).
- Açılış ve çizim performansı yerel modüllere (`CapsuleSpriteView`, `ShadowView`) bağlıdır; Android 9 ve öncesinde kapsül hareketi yerel oynatıcıyı kullanmaz.

## İlgili belgeler

- [`../README.md`](../README.md): başlangıç ve komutlar
- [`../CLAUDE.md`](../CLAUDE.md): değişmez kurallar ve çalışma şekli
- [`SPEC_V4.md`](SPEC_V4.md), [`SPEC_V3.md`](SPEC_V3.md): ürün belgeleri
- [`OPS.md`](OPS.md): tek seferlik kurulum ve operasyon
- [`decisions/`](decisions/): konu başına kararlar
- [`skall-os/README.md`](skall-os/README.md): departmanlar ve talep yönlendirme
