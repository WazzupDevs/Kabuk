---
paths:
  - 'supabase/**'
  - 'content/**'
---

# Sunucu ve ortak kod

Değişmez kurallar 1, 2, 7, 8 ve 9'un tam metni, sonra yığın ve kod kuralları. Komşu dosyalar: `gizlilik.md` (4, 5, 6, 11, 12), `oyun.md` (3), `kilit-sirasi.md` (10). Bir SQL ya da Edge Function işi bunlardan birine dokunuyorsa o dosya da okunur.

## Kural 1

İstemci hiçbir tabloya doğrudan yazmaz. Tüm yazmalar Edge Function üzerinden yapılır. Dosya yüklemesi yalnızca bir Edge Function'ın tek yol için verdiği süreli imzalı URL'e yapılır ve aynı fonksiyonun `commit` eylemiyle kayda geçer; `storage.objects` üzerinde istemci politikası yoktur. İstemci okumaları RLS ile sınırlıdır. İstemcinin çağırdığı security definer RPC'ler yalnızca okur ve `set search_path = ''` ile tanımlanır. Yazan security definer fonksiyonlar istemciye kapalıdır (yalnızca service role).

## Kural 2

Her tabloda RLS açıktır. Yeni tablo, politikalarıyla aynı migration'da gelir.

## Kural 7

Metin eşleştirme ve küfür filtresi (oda sohbeti, mekan sohbeti, semt sohbeti, DM, biyografi, görünen ad, Kibrit sorusu; Kibrit sorusunda iletişim bilgisi ve kullanıcı adı da reddedilir, K-86) yalnızca `supabase/functions/_shared/pure/trText.ts` ve `pure/profanity.ts` üzerinden yapılır. Bu dosyalar bağımlılıksız saf TypeScript'tir, mobil uygulama ve Edge Function aynı dosyayı kullanır. Değişiklikte testler de güncellenir.

## Kural 8

Service role anahtarı mobil koda asla girmez.

## Kural 9

Realtime kanalları özeldir (`private: true`, sunucu yayınları dahil). Abone olma ve yayın yetkisi `realtime.messages` üzerindeki RLS politikalarıyla (`private.realtime_topic_allowed`) verilir. Yeni kanal türü politikasıyla birlikte gelir. Hiçbir Realtime yükü profil kimliği taşımaz (`rooms`'a profil kolonu eklenmez).

- Oda kanalları (`room:`, `messages:`, `game:`, `presence:`): masanın o anki kişileri abone olur; masadan çıkanın erişimi hemen kapanır.
- Masa kanalı (`session:`): yalnızca o check-in abone olur. Lobi kanalı: mekanda check-in'i olanlar abone olur. İkisinde yalnızca sunucu yayın yapar.
- `inbox:{user_id}` (yalnızca sahibi abone olur) ve `dm:{thread_id}` (konuşmanın iki üyesi): yalnızca sunucu yayın yapar.
- `venue_chat:{venue_id}`: o mekanda check-in'i olanlar abone olur (bir üniversitenin yerleşkesinde: o üniversitenin herhangi bir yerleşkesinde check-in'i olanlar); yalnızca sunucu, veri içermeyen yayın yapar ve üniversitenin sohbetinde yayını bütün yerleşkelerin konularına gönderir. Mekan akışının değişikliği de aynı konuda, veri içermeyen `venue_post` olayıyla duyurulur; yeni kanal türü yoktur.
- `district_chat:{room_id}`: yalnızca o semt odasında açık oturumu (ek süre dahil) olanlar abone olur; oturum kapanınca erişim hemen kapanır. Yalnızca sunucu, veri içermeyen yayın yapar.
- `game_team:{channel_id}`: Signum'da takım başına rastgele kimlikli kanal. Yalnızca o takımın güncel oyuncuları (süren oyunda, masada, etkin check-in'le) abone olur; yalnızca sunucu, veri içermeyen yayın yapar. Takımdan biri oyundan çıkınca kimlik yenilenir; çıkanın açık aboneliğine bir daha yayın gitmez.
- `match:{match_id}` (Uzak Masa): eşleşmenin iki masasının o anki kişileri abone olur; yalnızca sunucu, veri içermeyen yayın yapar (yalnız eşleşmenin oyunu başlayınca, değişince ve bitince).
- `dm_typing:{thread_id}`: istemcinin yayın yaptığı tek kanal. Konuşmanın iki üyesi (arkadaşken ve aralarında engel yokken) abone olur ve yayın yapar, başka kimse yapamaz; olay `typing`, yük boş, alıcı yükü okumaz, hiçbir şey saklanmaz.

## Yığın ve komutlar

- `supabase/`: Postgres + PostGIS + RLS, Realtime, Edge Functions (Deno), pg_cron. Edge Function bağımlılıkları `supabase/functions/_shared/deps.ts` içinde sabit sürümlü `npm:` import'larıdır (import map yok). Deno 24 saatten yeni sürümleri reddeder; yeni yayımlanmış bir sürüme hemen geçme.
- `pnpm test:integration` — `supabase/tests/**`, yerel stack'e karşı (önce `pnpm supabase start`, `pnpm db:reset` ve `pnpm supabase functions serve`); ayrıntı `docs/OPS.md`
- `pnpm supabase start` / `pnpm supabase stop` — `config.toml` değişince stop + start gerekir. İlk seferde `cp supabase/.env.example supabase/.env` (`config.toml`'daki `env()` değerleri; yerel placeholder'lar)
- `pnpm db:reset` — yerel DB'yi sıfırlar: migration'lar + `supabase/seeds/*.sql`, ardından `supabase/local/secrets.sql` (yerel dev sırları; script yerel olmayan DB'ye uygulamayı reddeder). Çıplak `supabase db reset` Vault anahtarını kurmaz.
- `pnpm supabase functions serve` — Edge Function'ları yerelde çalıştırır
- `pnpm gen:types` — çalışan yerel DB'den `supabase/functions/_shared/pure/database.ts` üretir; her migration'dan sonra çalıştır
- `pnpm seed` — `content/*.json` değişince çalıştırılır; ayrıntı `docs/OPS.md`.
- Üretilen dosyalar elle düzenlenmez ve adı değiştirilmez; kaynağı değişince betiği çalıştırılır: `supabase/seeds/content-<id>.sql`, `_shared/pure/capsuleCatalog.ts`, `giftCatalog.ts`, `tableIcons.ts` ve `scripts/seed/signumWidths.generated.ts` (`pnpm seed`), `_shared/pure/database.ts` (`pnpm gen:types`).
- Yerel test numaraları (`config.toml` → `[auth.sms.test_otp]`): `+905550000001` … `+905550000012` (on ikisi dolu bir masa, `MAX_TABLE_PHONES`; `supabase/tests/tableModel.test.ts`), kod `123456`

## Kod kuralları

- Uygulama adı tek yerde: `supabase/functions/_shared/pure/brand.ts` → `APP_NAME`. Mağaza ve başlatıcı adı `app.json` → `name`'dedir (`app.config.ts` hiçbir `.ts` dosyası import etmez: Node 22.18'den eskisi onu yükleyemez; `scripts/app-name.test.ts` ikisinin eşit olduğunu denetler), `tr.ts`'teki marka metni, push başlıkları ve yasal sayfalar (`{{APP_NAME}}`) oradan okur. Paket kimliği (`app.kabuk.mobile`) ayrıdır; Play'e ilk AAB yüklendikten sonra değiştirilemez.
- `any` yok. Veritabanı tipleri `pnpm gen:types` (`supabase gen types`) ile tek dosyaya üretilir: `supabase/functions/_shared/pure/database.ts`. Mobil uygulama bunu alias ile okur, kopya tutulmaz.
- Paylaşılan kod `supabase/functions/_shared/pure/` altındadır. Mobil `@shared/*` alias'ı yalnızca bu klasörü gösterir. `pure/` içine Deno API'si (`Deno.*`), `npm:`/`jsr:`/URL import'u ya da herhangi bir dış bağımlılık giremez; göreli import'lar `.ts` uzantısıyla yazılır.
- İş mantığı `pure/` modüllerindedir ve vitest ile test edilir. Edge Function handler'ları incedir: girdi doğrulama, yetki, veritabanı çağrısı, yanıt.
- Tek test çatısı vitest'tir. `deno test` ve jest-expo kullanılmaz.
- Edge Function başına tek endpoint, `action` alanıyla yönlendirme, zod (v4) ile girdi doğrulama, tek tip hata formatı: `{ error: { code, message } }`. İstemci yalnızca native uygulama olduğu için CORS başlıkları eklenmez.
- İçerik (kartlar, mekanlar, küfür listesi) `content/` altında JSON olarak durur ve seed script'iyle yüklenir. Koda gömülmez.
- Hata raporuna (Sentry) ve analitiğe (PostHog) yalnızca kullanıcı id'si gider; telefon, konum, yazılan metin, istek gövdesi ve URL sorgu dizesi `_shared/pure/errorReporting.ts` ile telefondan çıkmadan silinir. Event kataloğu ve izinli özellikler `_shared/pure/analytics.ts`'te.
- 5xx sonrası yalnızca `_shared/pure/apiRetry.ts` → `IDEMPOTENT_CALLS` listesindeki çağrılar 500 ms bekleyip bir kez daha gönderilir; diğerleri (DM gönderme, istek, oda kurma…) asla tekrar gönderilmez. Ölçüt okuma değil idempotentliktir. Her girdinin yanında onu iki kez gönderen entegrasyon testinin adı yazılıdır; yeni girdi böyle bir testle gelir (`apiRetry.test.ts` denetler).
