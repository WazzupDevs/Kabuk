# Çalıştırma ayrıntıları (OPS)

Tek seferlik kurulumlar ve komutların ayrıntısı. Günlük kurallar `CLAUDE.md`'de, tekrarlanan prosedürler `.claude/skills/` altında. Bölüm atıfları (ör. "Test APK'sı", "Neyi ne zaman yayınlamalı") `CLAUDE.md` → "Nerede ne var" tablosuyla bulunur.

Node 22, pnpm 10, Docker (yerel Supabase için). Supabase CLI ve Deno root devDependency'dir; global kurulum gerekmez.

## Komutların ayrıntısı

- `pnpm test:integration` — `supabase/tests/**`, yerel stack'e karşı (önce `pnpm supabase start`, `pnpm db:reset` ve `pnpm supabase functions serve`). Mekan testleri gerçek veri değil `supabase/tests/fixtures/venues.ts` kullanır. Koşu boyunca tüm pg_cron işleri durdurulur (`supabase/tests/globalSetup.ts`), testler iş fonksiyonlarını doğrudan çağırır; koşu yarıda öldürülürse sonraki koşu ya da `pnpm db:reset` işleri geri açar. Yerel `functions serve` isolate'i CPU süresi 1 sn'yi geçince ya da açıldıktan 200 sn sonra emekliye ayırır ve o an gelen isteği fonksiyon çalışmadan reddeder (`WorkerAlreadyRetired`). Red istemciye iki biçimde varır: serve'ün bilinen 500 gövdesi ya da hiç yanıt gelmemesi (`supabase/tests/refusal.ts`). `supabase/tests/local.ts` bu ikisinde isteği bir kez tekrarlar. Gövdesiz 503 de emeklilik anında gelir ama fonksiyon çalıştıktan sonra; yalnızca iki kez gönderilince aynı sonucu verdiği testle kanıtlı çağrılar (`_shared/pure/apiRetry.ts` → `IDEMPOTENT_CALLS`) bir kez tekrarlanır, diğerleri testi düşürür. Kong'un `503 {"message":"name resolution failed"}`ı serve'ün konteyneri yokken gelir, fonksiyon çalışmamıştır (`no-runtime`): `local.ts` `ping` yanıt verene kadar en çok 60 sn bekler, sonra çağrıyı bir kez daha gönderir; bekleme bir kez boşa çıkarsa aynı test dosyasında bir daha beklemez. Her biri fonksiyon ve action adıyla uyarı olarak yazılır; CI iş özetinde toplam, tekrarlanan sayısı ve çağrı başına tür ve tekrar görünür, `no-runtime` ayrıca koşuda uyarı (annotation) olarak. Diğer her 5xx ve ikinci denemede gelen red testi düşürür; 10 sn içinde yanıt gelmeyen istek de iki denemeden sonra testi düşürür. Hata hangi fonksiyonda ve hangi action'da takıldığını söyler. CI'da serve kendiliğinden durursa (18 ve 19 Ekim: konteyner `exit 135`, SIGBUS, birkaç saniyede öldü ve geri gelmedi) `scripts/ci/functions-serve.sh` onu yeniden başlatır: işte en çok iki kez, üçüncüde testleri durdurur ve iş düşer; CHECKIN_SKIP_LOCATION adımının bilerek durdurması sayılmaz. Her duruş saatiyle iş özetinde ve koşuda uyarı olarak; o anki disk, `/dev/shm`, bellek ve `docker stats` `functions-logs` artifact'ında (`serve-state/crash-<n>.txt`; artifact duruş olunca iş yeşil olsa da yüklenir). CI düştüğünde functions.log'un tamamı da oradadır.
- `pnpm seed` — `content/*.json` → `supabase/seeds/content-<id>.sql` (tek dosya, commit'lenir; içerik değişince adı değişir, eskisi silinir). Neden: Supabase CLI bir seed yolunu barındırılan projede yalnızca bir kez çalıştırır; aynı yolun içeriği değişince `db push --include-seed` yalnızca hash'i günceller, SQL'i atlar. Yeni ad, içerik değişikliğinin her push'ta gerçekten uygulanmasını sağlar (`scripts/seed/build.ts`). Dosyayı elle düzenleme, adını değiştirme; `content/` değişince `pnpm seed` çalıştır. `scripts/seed/build.test.ts` klasörde tek dosya olduğunu ve güncel içerikle aynı olduğunu denetler: iki dal da `pnpm seed` çalıştırdıysa birleşmede iki dosya kalır, test düşer, birleşmede `pnpm seed` yeniden çalıştırılır. Her mekanda `kind` zorunlu: `venues-pilot.json` ve `venues-test.json` → `cafe`, `venues-campus.json` → `campus` (`_shared/pure/venueKind.ts`). Kafe türündeki mekanda `category` elle yazılır: `kafe`, `cay_bahcesi` ya da `yemek`; yoksa `kafe` (Keşfet listesi; kampüste yok). `content/venues-test.json` boşsa atlanır (bkz. "Saha testi mekanı"). `content/venues-campus.json`: sınırı ve noktaları olan mekanlar (kampüs; `docs/SPEC_V3.md` §4.1); poligon ve noktalar seed'de doğrulanır, geçersizse `pnpm seed` durur. Nokta eklemek yalnızca JSON + seed. `pnpm seed` ayrıca `content/capsule-catalog.json` ile `content/profanity-tr.json` → `capsuleNick`'ten `_shared/pure/capsuleCatalog.ts`'i üretir (kapsül kataloğu ve nick'te üretilmeyen kısaltmalar ve sayılar, `docs/SPEC_V4.md` §4.D); uygulama ve sunucu aynı dosyayı okur, `scripts/seed/capsule.test.ts` güncel içerikle aynı olduğunu denetler. Elle düzenlenmez. Masa simgeleri (`content/table-icons.json`, K-45) aynı yolla `_shared/pure/tableIcons.ts`'e üretilir ve seed'le `public.table_icons`'a yüklenir (`scripts/seed/tableIcons.test.ts`)
- `pnpm fetch:venues` — OpenStreetMap Overpass API'den Beylikdüzü kafeleri ve nargile kafeleri → `content/venues-pilot.json`. Sonucu elle kontrol et (`isActive: false` ile kapat; tekrar çekişte korunur), sonra `pnpm seed`. `overpass-api.de` erişimi gerekir.
- `pnpm functions:deploy` — `config.toml`'daki bütün `[functions.*]` fonksiyonlarını bağlı projeye tek komutla yayınlar; sonda bağlı projeyi ve sayıyı yazar. Bağlı proje yoksa durur (bkz. "main'den dev projesine yayın" adım 5).
- `pnpm site:build` — `docs/legal/*.md` → `site/` (git'e girmez): gizlilik politikası, KVKK aydınlatma metni, kullanım koşulları, hesap silme sayfası. Uygulama adı `{{APP_NAME}}` yer tutucusundan gelir. Yayın: aşağıda "Yasal sayfalar (skall.world)".
- `pnpm store:screenshots <klasör> [çıktı]` (klasör: bir koşunun açık tema artifact'larının indirildiği yer, `gh run download <koşu> -p 'e2e-run-light-*' -D <klasör>`) — Play telefon görselleri (1080×1920, 9:16) → `dist/store-screenshots/`. Hangi ekranlar ve başlıklar: `docs/store/screenshots.json`. Tema ya da ad değişince yeniden çalıştırılır.
- `pnpm icons` — uygulama ikonu skall işaretinden: `scripts/icon/mark.ts` ("skall Logo Sistemi": kapsül 80 × 240, ikinci kapsül 52 sağa 60 aşağı, kesişim; renkler orada) → `apps/mobile/assets/icon/*.png`: temalı ikon için tek renk katman, bildirim ikonu (küçük boy çizimi), sistem açılış ekranı görseli (288 dp tuval, işaret 137 dp, zemin `#14112B` açık ve koyu modda; `app.json` → `imageWidth: 288`; "skall Hareket" → "Sistem açılış ekranı"); `mark.test.ts` ölçüleri ve `app.json` ile eşleşmeyi denetler. Uygulama içinde işaret, dört yükleme göstergesi, Mekan sekmesinin işareti ve yazı logosu görsel değil, View ve react-native-svg ile çizilir (`src/components/Mark.tsx`, `Loader.tsx`, `src/components/Wordmark.tsx`; geometri ve hareket `src/theme/markMotion.ts`, renkler `src/theme/brand.ts`, `mark.ts` ile eşitliği testli). İkon ailesi `scripts/icon/glyphs.ts` → `apps/mobile/assets/glyph/*.png` (rozetler, kilit, oyun glifleri ve masa avatarları: beyaz, 1x/2x/3x, uygulama `tintColor` ile boyar) ve önizleme `dist/icon-preview/index.html` (48/72/96/192 px, açık/koyu duvar kağıdı, daire/squircle/yuvarlak kare, Android 13 temalı). Başlatıcı simgesi (`icon.png`, `play-512.png`, uyarlanabilir ön ve arka katman) Aura v78'in riso C çizimidir (pano UygulamaSimgesi, 3 Kasım): tasarımdan gelen PNG'ler olduğu gibi durur, betik onları üretmez; Play 512 Play Console'a elle yüklenir. Bildirim çubuğu simgeleri tür başına `scripts/icon/bildirim/<tür>.svg` (pano BildirimSimgeleri) → `apps/mobile/assets/notification/drawable-<yoğunluk>/ic_bildirim_<tür>.png` (24–96 px, beyaz alfa; `app.config.ts` → `withNotificationIcons`, `docs/SPEC_V4.md` §4.S). Renk ya da çizim değişince çalıştır; ikon native alandır: `app.json` → `version` artır ve yeni build.

## Barındırılan dev projesi kurulumu (tek seferlik)

1. **Supabase:** yeni proje aç (bölge: Frankfurt `eu-central-1`). Proje ref'ini not et.
2. `pnpm supabase login` ve `pnpm supabase link --project-ref <ref>`
3. **Vault anahtarı:** `openssl rand -hex 32` ile üret, parola yöneticisine kaydet, SQL Editor'da çalıştır:
   `select vault.create_secret('<anahtar>', 'phone_hash_key');`
   Anahtar asla değişmez (rotasyon yok; değişirse `banned_phones` geçersiz olur). `supabase/local/secrets.sql`'i barındırılan projede asla çalıştırma.
4. `pnpm supabase db push --include-seed --skip-vault` — migration'lar + `supabase/seeds/*.sql` (takma ad kelimeleri, mekanlar; tekrar çalıştırılabilir). Yerel sırlar seed yolunda değildir, buradan barındırılan projeye gidemez.
5. `pnpm supabase functions deploy` — tüm fonksiyonlar. `verify_jwt = false` ayarı `config.toml`'dan gelir; token'ı fonksiyon kendisi doğrular.
6. **SMS: dev projesinde yok.** Twilio hesabı açılmaz. Telefonla giriş yalnızca panele girilen test numaralarıyla çalışır (7. adım ve aşağıda "Barındırılan projede SMS'siz giriş"). Phone sağlayıcısını açmak için panel sağlayıcı alanlarını ister: Twilio Verify seçili kalır, kutularda sahte değerler durur; hiçbir SMS gönderilmez. Gerçek SMS yalnızca pilot (üretim) projesinde Netgsm kancasıyla gider (aşağıda "Üretim Supabase projesi").
7. **Supabase paneli → Authentication:**
   - Sign In / Providers → **Email: kapalı**. **Phone: açık**, SMS sağlayıcı **Twilio Verify** (kutularda sahte değerler, 6. adım), telefonla kayıt açık.
   - Phone → test numaraları: `905550000001=<kod>` (yalnızca dev projesinde; pilot projesinde olmaz). Dev kodu panelde ve parola yöneticisinde durur, repoya yazılmaz (depo herkese açık).
   - Rate Limits: saatlik SMS **100**; aynı numaraya tekrar gönderim aralığı **60 sn**.
   - Hooks → **Before User Created** → Postgres → şema `private`, fonksiyon `before_user_created`.
   - **Realtime → Settings → Allow public access: kapalı.** Tüm kanallar özeldir; kimin abone olup yayın yapacağına `realtime.messages` politikaları karar verir.
8. **Mobil:** `cp apps/mobile/.env.example apps/mobile/.env`; URL `https://<ref>.supabase.co`, anahtar Settings → API Keys'teki publishable key.
9. Sonraki değişikliklerde: "main'den dev projesine yayın" (aşağıda).

## Yasal sayfalar (skall.world)

`https://skall.world/` web sitesi ve yasal sayfalar tek yerden yayınlanır. Site `web/` klasöründedir (ana sayfa, 404, betikler, görseller; tasarımından geldiği gibi, Prettier ve ESLint dışında). Gizlilik politikası, KVKK aydınlatma metni, kullanım koşulları, topluluk kuralları, çocuk güvenliği standartları ve hesap silme sayfası `docs/legal/*.md`'den üretilir; Play gizlilik politikası, hesap silme ve çocuk güvenliği standartları için web bağlantısı ister. `pnpm site:build` ikisini `site/`'e koyar; yasal sayfaların listesi `yasal.html`'dir (sitenin altbilgisi ona bağlanır). Yayın Cloudflare'den, repo gizliyken de ücretsiz (`docs/decisions/yasal-sayfalar-skall-world.md`). Veri sorumlusunun adı, KEP ve posta adresi tek yerdedir: `supabase/functions/_shared/pure/legalEntity.ts`; ad boşken her sayfada ve uygulamada taslak notu durur, ad yazılınca kendiliğinden kalkar. Uygulama aynı metinleri gösterir: bir metin değişince repo kökünde `node --experimental-strip-types scripts/site/legal-docs.ts` (`apps/mobile/src/i18n/legalDocs.generated.ts`; test eşitliği denetler) ve metnin anlamı değiştiyse `consent.ts`'te onay sürümü artar (`docs/decisions/yasal-metinler.md`).

1. Tek seferlik: Cloudflare paneli → **Workers & Pages → skall** (skall.world'ü taşıyan Worker; adı `wrangler.jsonc` → `name` ile aynı) → **Settings → Builds → Git repository → Connect**: `WazzupDevs/Kabuk`, dal `main`.
   - Build command: `pnpm install --frozen-lockfile && pnpm site:build`
   - Deploy command: `npx wrangler deploy` (ayarlar `wrangler.jsonc`'te: `site/` statik, bulunmayan adres `404.html`)
   - Ortam değişkeni: `NODE_VERSION` = `22`
   - Yalnızca site değişince derlesin: **Build watch paths** → Include: `web/*`, `docs/legal/*`, `scripts/build-site.ts`, `scripts/site/*`, `scripts/site/d1/*`, `supabase/functions/_shared/pure/brand.ts`, `supabase/functions/_shared/pure/legalEntity.ts`, `wrangler.jsonc`.
2. Bağlayınca ilk derleme main'den yayınlar; alan adı aynı Worker'da kaldığı için taşıma yoktur. Elle yükleme (zip) bundan sonra yapılmaz: bir sonraki birleşme onu ezer.
3. Adresler: `https://skall.world/` (web sitesi), `/mekanlar` (mekan sahipleri), `/yasal.html` (yasal sayfalar), `/gizlilik-politikasi.html`, `/kvkk-aydinlatma-metni.html`, `/kullanim-kosullari.html`, `/topluluk-kurallari.html`, `/cocuk-guvenligi.html`, `/hesap-silme.html`.
4. Uygulama metinleri kendi içinde gösterir; `EXPO_PUBLIC_PRIVACY_URL` kullanılmaz (12 Kasım).
5. Yerelde bakmak için `pnpm site:build` ve `site/index.html`'i tarayıcıda aç. Site değişikliği: dosyalar `web/`'e, PR, birleşince Cloudflare kendisi yayınlar.

- Eski GitHub Pages yayını (`wazzupdevs.github.io/Kabuk`) kaldırıldı (9 Kasım); repo Settings → Pages kapalı tutulur.

## skall.world formları (kampüs oylaması, mekan başvurusu)

Aynı Worker `/api/*`'de çalışır (`scripts/site/worker.ts`, kurallar `forms.ts`, şema `scripts/site/d1/`); veriler Cloudflare D1'de (`docs/decisions/skall-world-formlar.md`). Sırlar repoya girmez. Eksikken site açılır, formlar "şu an alamıyoruz" der.

Tek seferlik (proje sahibi):

1. **D1:** Cloudflare paneli → Storage & Databases → D1 → Create → ad `skall-site`. Database ID'yi `wrangler.jsonc` → `database_id`'ye yaz (gizli değil; PR'la).
2. **Şema:** bilgisayarda repo kökünde `npx wrangler login`, sonra `npx wrangler d1 migrations apply skall-site --remote`. Yeni migration geldiğinde aynı komut.
3. **Turnstile:** panel → Turnstile → Add widget: ad `skall.world`, hostname `skall.world`, mod Managed. Site Key ve Secret Key'i al.
4. **Resend:** resend.com'da hesap (ücretsiz plan) → Domains → `skall.world` ekle (bölge Ireland `eu-west-1`; yasal metinler bunu yazar), verdiği DNS kayıtlarını Cloudflare DNS'e gir (Zoho'nun MX'ine dokunmaz; Resend `send.skall.world` alt alanını kullanır), doğrulanınca API Keys → Create (yalnızca Sending access).
5. **Worker ayarları:** Workers & Pages → skall → Settings → Variables and Secrets:
   - Text: `TURNSTILE_SITE_KEY` = Site Key
   - Secret: `TURNSTILE_SECRET_KEY` = Secret Key, `IP_SALT` = rastgele uzun dize (`openssl rand -hex 32`; değişirse yalnız günlük sayaçlar sıfırlanır), `RESEND_API_KEY` = Resend anahtarı
   - İsteğe bağlı Text: `MAIL_FROM` (varsayılan `skall <bildirim@skall.world>`)
6. Sonraki main yayını (ya da Deployments → Retry) Worker'ı ayarlarla açar. Deneme: ana sayfada bir okula oy, `/mekanlar`'da başvuru; `support@skall.world`'e e-posta gelmeli.

Yönetim (D1 konsolu: panel → D1 → skall-site → Console):

- Bekleyen okullar: `select s.id, s.name, s.created_at, count(v.device_hash) as oy from schools s left join votes v on v.school_id = s.id where s.status = 'pending' group by s.id order by oy desc;`
- Onay: `update schools set status = 'approved' where id = <id>;` · Red: `... set status = 'rejected' ...` (başvurana fark görünmez, oyu listede sayılmaz).
- Ad düzeltme: `update schools set name = '<ad>' where id = <id>;` (`name_key` aynı kalır). Aynı okulun iki satırı: oyları birine taşı (`update votes set school_id = <asıl> where school_id = <kopya>;`) ve kopyayı reddet.
- Listeye okul ekleme: `insert into schools (name, name_key, status, created_at) values ('<ad>', '<anahtar>', 'approved', datetime('now'));` (anahtar `forms.ts` → `schoolKey`: küçük harf, ı→i, harf ve rakam dışı boşluk).
- Mekan başvuruları: `select * from venue_applications order by created_at desc;` (`emailed_at` boşsa e-posta gitmemiştir). Bir yıldan eskiler her gece kendiliğinden silinir; silme talebinde `delete from venue_applications where id = <id>;`.

## Üretim Supabase projesi (tek seferlik)

Pilot ve Play kullanıcıları için ayrı proje. Pilotun baştan sona yayın sırası, Windows cmd komutlarıyla: `docs/PILOT_RELEASE.md`. Kurulum dev projesiyle aynı sıradadır (yukarıdaki "Barındırılan dev projesi kurulumu"); farklar:

| Konu                              | Dev projesi                                                                                          | Üretim projesi                                                                                                                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test numaraları                   | `905550000001=<kod>` ve saha testi numaraları (kodlar panelde ve parola yöneticisinde, repoda değil) | **Yalnızca tek, kalıcı inceleme hesabı:** bir numara, tahmin edilemez 6 haneli kod. Kod yalnızca Play Console → Uygulama erişimi'nde durur (aşağıda "İnceleme hesabı")                   |
| E2E botu (#19)                    | `scripts/e2e/bot-table.ts` bu projeyi kabul eder                                                     | **Reddedilir:** bot yalnızca yerel stack'i ve dev projesinin adresini kabul eder; üretim adresi listeye eklenmez                                                                         |
| SMS                               | **Yok:** yalnızca test numaraları; Twilio kutularında sahte değerler                                 | **Netgsm, Send SMS Hook** (`docs/SPEC_V3.md` §2.3): `SMS_PROVIDER` ve Netgsm sırları, panelde kanca açık; Twilio kutularında sahte değerler; saatlik SMS sınırı 100, aynı numaraya 60 sn |
| Vault anahtarı (`phone_hash_key`) | Dev anahtarı                                                                                         | **Yeni ve farklı** anahtar (`openssl rand -hex 32`), parola yöneticisinde; asla değişmez                                                                                                 |
| `MIN_APP_BUILD`                   | Ayarsız (kapı açık)                                                                                  | İlk production AAB yüklendikten sonra o build'in versionCode'u; eski ya da preview build'ler (aynı sayaç, küçük numara) kapıda kalır. Yeni sürümle birlikte artırılır                    |
| Plan                              | Free (yedek yok, duraklatılabilir)                                                                   | **Pro** (günlük yedek 7 gün, duraklatma yok)                                                                                                                                             |
| Realtime → Allow public access    | Kapalı                                                                                               | **Kapalı** (aynı)                                                                                                                                                                        |
| Seed                              | Test mekanı olabilir                                                                                 | `db push --include-seed`'den önce `content/venues-test.json` boş ya da her mekanı `isActive: false` olmalı; yoksa test mekanı üretimde görünür                                           |
| Mobil ortam                       | EAS `preview` → dev URL ve anahtar                                                                   | EAS `production` → üretim URL'i ve publishable key; `EXPO_PUBLIC_POSTHOG_KEY` (üretim PostHog projesi), `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_CONTACT_EMAIL` |
| Fonksiyon sırları                 | Üretimde zorunlu                                                                                     | `POSTHOG_PERSONAL_API_KEY` ve `POSTHOG_PROJECT_ID` (üretim PostHog projesi; hesap silmede kişi silme)                                                                                    |

Sıra:

1. Yeni proje (Frankfurt `eu-central-1`) ve **Pro plana al** (panel → Organization → Billing). Gerekçe: Free planda otomatik yedek yok ve düşük aktivitede proje haftalık duraklatılır (https://supabase.com/docs/guides/platform/free-project-pausing); Pro'da günlük yedekler 7 gün saklanır (https://supabase.com/docs/guides/platform/backups) ve hesap silme sayfası bu süreyi söyler. Dev projesi Free kalır.
2. `pnpm supabase link --project-ref <üretim ref>`. Dev ve üretim arasında geçerken her komuttan önce `pnpm supabase migration list`'in hangi projeye bağlı olduğunu kontrol et; bitince dev'e geri bağla.
3. Vault anahtarı (yukarıdaki tabloya göre yeni), sonra `db push --include-seed --skip-vault` (seed notu tabloda) ve 21 fonksiyonun deploy'u ("main'den dev projesine yayın" adım 5).
4. Panel → Authentication: Email kapalı, Phone açık (Twilio kutularında sahte değerler; SMS'i Netgsm kancası gönderir, `docs/SPEC_V3.md` §2.3), test numarası yalnızca inceleme hesabı, Rate Limits, Hooks → Before User Created → `private.before_user_created` ve Send SMS Hook.
5. Panel → Realtime → Settings → Allow public access **kapalı**.
6. `pnpm supabase secrets set POSTHOG_PERSONAL_API_KEY=… POSTHOG_PROJECT_ID=…`. `MIN_APP_BUILD` ilk production AAB'den sonra. `TMDB_API_KEY` (profilde film, `docs/SPEC_V4.md` §4.AH; themoviedb.org → Ayarlar → API; panelde Edge Functions → Secrets'tan da girilir; yoksa film araması `media_unavailable` döner).
7. EAS `production` ortam değişkenleri (tabloda), sonra `eas build --profile production`.

- Asla: `supabase config push`, `supabase/local/secrets.sql`, secret key'i bir dosyaya yazmak, dev Vault anahtarını üretimde kullanmak.

Play inceleme hesabının kodu ve değiştirilmesi: `.claude/skills/supabase-ops` → "İnceleme hesabı".

## SMS kodunu otomatik okuma (`SMS_APP_HASH`, 0.16.0)

Android giriş kodunu SMS'ten izinsiz okur (SMS Retriever, `modules/skall-auth`): Google Play services uygulamaya yalnız sonu o build'in 11 karakterlik uygulama koduyla biten mesajı verir. Sunucu kodu `SMS_APP_HASH` sırrından ekler (`_shared/pure/sms.ts` → `otpMessage`); sır yoksa ya da 11 karakterlik bir kod değilse mesaj eskisi gibi gider ve kod elle yazılır.

- Kod imza sertifikasına bağlıdır: Play'den inen uygulamanınki Play'in uygulama imzalama sertifikasından çıkar (Play Console → Uygulama bütünlüğü → Uygulama imzalama → `deployment_cert.der`), preview APK'sınınki başkadır. Hesap: `SHA-256("app.kabuk.mobile <sertifikanın onaltılık hâli>")`, ilk 9 bayt base64, ilk 11 karakter (uygulamada `SkallAuth.smsHash()` aynısını verir).
- Yalnız üretim projesinde: `pnpm supabase secrets set SMS_APP_HASH=<kod>`, sonra `sms` fonksiyonu yayınlanır. Dev projesinde SMS yoktur, sır tanımlanmaz. Netgsm şablonu değişiyorsa (mesajın sonuna kod eklendi) şablon onayı yenilenir.
- Play Integrity: build yalnız belirteci veren yerel kodu taşır; sunucu denetimi Play Console'un Google Cloud projesine bağlanmasından sonra ayrı işle gelir.

## Firebase ile SMS girişi (`login`, `docs/decisions/firebase-sms.md`)

Sunucu hazır, varsayılan kapalı (`LOGIN_MODE` yokken uygulama bugünkü kod girişini gösterir). Açmak için, önce dev projesinde, sonra üretimde:

1. **Firebase konsolu** (push için açılan proje): Blaze plan ve Cloud Billing'de bütçe uyarısı (ör. 5, 20, 50 $); Authentication → Sign-in method → Phone açık; Identity Platform'a yükselt; Settings → SMS region policy → Allow → yalnız `TR`; Android uygulamasına Play imza sertifikasının ve preview APK anahtarının SHA-1 ve SHA-256'sı; yeni `google-services.json` EAS'taki `GOOGLE_SERVICES_JSON`'a. iOS için: Firebase'e iOS uygulaması (`app.kabuk.mobile`) eklenir, `GoogleService-Info.plist` EAS'ta dosya türünde `GOOGLE_SERVICE_INFO_PLIST` değişkenine yüklenir (git'e girmez), Apple Developer'da alınan APNs kimlik doğrulama anahtarı (.p8) Firebase → Project settings → Cloud Messaging → Apple app configuration'a yüklenir. Bu dosya varken iOS build dinamik framework'le derlenir; ilk iOS build düşerse değişken kaldırılır, iOS kod girişine döner.
2. **Servis hesabı:** Google Cloud → IAM → yalnız "Firebase Authentication Admin" rolüyle hesap, JSON anahtarı. Sır kabukta verilir, dosyaya yazılmaz:
   ```
   pnpm supabase secrets set FIREBASE_PROJECT_ID=masa-41092 FIREBASE_SERVICE_ACCOUNT="$(cat anahtar.json)" LOGIN_BRIDGE_KEY="$(openssl rand -hex 32)"
   ```
   `LOGIN_BRIDGE_KEY` her projede ayrıdır; değişirse yalnız o an süren girişler düşer.
   Anahtar yoksa giriş çalışır ama Firebase kullanıcısı silinmez.
3. **Supabase paneli → Authentication → Hooks → Send SMS** açık ve `sms` fonksiyonunu gösterir (üretimde zaten açık; dev projesinde `docs/SPEC_V3.md` §2.3'teki gibi açılır, `SMS_PROVIDER` tanımlanmaz: köprü dışındaki numaralara SMS gitmez). Rate Limits → saatlik SMS sınırı beklenen saatlik giriş sayısının üstüne (ör. 1000).
4. **Test numaraları:** Supabase panelinin test numaraları Firebase açıkken de kod girişinde kalır: numaralar `OTP_TEST_PHONES` sırrına virgülle yazılır (`pnpm supabase secrets set OTP_TEST_PHONES="+905…,+905…"`; kodlar yalnız panelde), `REVIEW_PHONE` kendiliğinden kod girişindedir. Uygulama numarayı `login { mode, phone }`'a sorar; listedeki numara SMS'siz panelin koduyla, diğerleri Firebase'den gerçek SMS'le girer. Listeye yazılmayan panel numarası Firebase açıkken giremez (kanca çağrılmaz; `login` günlüğünde `login: no bridge code`, uygulamada önce genel hata, aynı kodla yeniden denenince "Kod hatalı"): Firebase'le girecek gerçek bir numara panelin test listesinde durmaz. Kod hiçbir dosyaya yazılmaz. Mod sorusu oturumsuzdur ve bir numaranın listede olduğunu söyler: üretimde `OTP_TEST_PHONES` boş kalır, inceleme numarası `+90555000…` gibi sıralı bir diziden değil tahmin edilemez bir numaradan seçilir (sıralı numara birkaç bin denemeyle bulunur, sonra sabit kodu denenir).
5. **Yayın:** önce Firebase girişli build (0.17.0 ve sonrası; `google-services.json` EAS'ta olmalı, yoksa build kod girişinde kalır) kurulur. Sonra `pnpm supabase functions deploy login sms` ve `pnpm supabase secrets set LOGIN_MODE=firebase`. Eski build'ler (0.16.x) ve Firebase dosyası olmadan alınmış build'ler kod girişini kullandığı için açıkken giremez: üretimde `MIN_APP_BUILD` yeni build'e çekilir. Bu açıkken SMS kancası köprü dışındaki kod isteklerine SMS göndermez (açık anahtarla kod isteyip birinin numarasına tekrar gönderim sınırı koymak ya da SMS ücreti yazdırmak olmaz). Geri dönüş: `pnpm supabase secrets unset LOGIN_MODE`; uygulama build atmadan kod girişine döner.

### Auth'un açık ucunu kapatmak (captcha)

Yalnız `LOGIN_MODE=firebase` iken ve telefonlardaki sürüm `login { action: 'code' }`'u bildikten sonra (OTA yeter). Gerekçe: `docs/decisions/giris-guvenligi.md`.

1. Cloudflare paneli → Turnstile → Add widget: ad `skall-auth`, hostname `skall.world`, mod Managed. Uygulamada görünmez; yalnız gizli anahtarı kullanılır.
2. Supabase paneli → Authentication → Attack Protection → **Enable Captcha protection** → Turnstile, gizli anahtar. Anahtar hiçbir dosyaya yazılmaz.
3. Rate Limits → saatlik SMS sınırı yüksek kalır (Firebase modunda SMS ücreti yazmaz; girişli bir hesap sayacı düşürebilir). Auth günlüğünde `over_sms_send_rate_limit` görülürse artırılır.
4. Denetim: açık anahtarla `/auth/v1/otp` isteği `captcha_failed` döner; uygulamadan Firebase ile ve inceleme numarasıyla giriş çalışır.

Kod girişine dönmeden (`LOGIN_MODE` kaldırılmadan) önce captcha kapatılır, yoksa kimse kod isteyemez.

Panelde ayrıca **Phone → Enable phone confirmations** açık durur (iki projede de): kapalıyken Auth numarayı kod sormadan onaylar ve herkes her numarayla hesap açabilir.

## Başlangıç profili (`apps/mobile/assets/baseline-prof.txt`, 0.16.0)

Açılışta ve ilk ekranlarda çalışan Java ve Kotlin kodunun listesi (React Native'in ve modüllerin kodu; JS'i etkilemez): build araçları APK'nın profiline çevirir, Play'den inmeyen kurulumda `profileinstaller` kurar (`app.config.ts` → `withBaselineProfile`). Elle düzenlenmez; native bağımlılıklar çok değişince yeniden alınır:

1. Yerel ölçüm derlemesi küçültme kapalı alınır (sınıf adları özgün kalsın): `gradlew.bat assembleRelease -PreactNativeArchitectures=x86_64 -Pandroid.enableMinifyInReleaseBuilds=false -Pandroid.enableShrinkResourcesInReleaseBuilds=false -x lintVitalAnalyzeRelease` ve emülatöre kurulur (`app.kabuk.mobile.olcum`).
2. Uygulama birkaç kez soğuk açılır, ekranlar gezilir; `adb root`, `adb shell killall -s SIGUSR1 app.kabuk.mobile.olcum`, `adb shell pm dump-profiles --dump-classes-and-methods app.kabuk.mobile.olcum`, dosya `/data/misc/profman/` altından çekilir.
3. Yalnız sınıf satırları ve `S` (açılış) işaretli yöntemler tutulur; `androidx/` satırları atılır (o kitaplıklar kendi profilini taşır).

## Push (isteğe bağlı; hesaplar olmadan build kırılmaz)

- Expo proje id'si (`@wazzupdevs/masa`) `app.config.ts`'te sabit (`EAS_PROJECT_ID`); push token kaydı ve OTA onu kullanır. Ortam değişkeninden okunmaz (bkz. `docs/arsiv/DECISIONS.md` → "EAS proje kimliği").
- `GOOGLE_SERVICES_JSON`: Firebase'in `google-services.json` yolu (varsayılan `apps/mobile/google-services.json`, git'e girmez). Dosya yoksa Android build'e eklenmez. FCM V1 anahtarı Expo paneline yüklenir.
- Gönderim Expo push API'si ile yapılır, sunucuda anahtar gerekmez.

## Hata raporlama (Sentry)

- `EXPO_PUBLIC_SENTRY_DSN` (EAS ortam değişkeni ya da mobil `.env`); yoksa hiçbir şey gönderilmez. Kullanıcı kimliği olarak yalnızca kullanıcı id'si gider. Telefon, konum, yazılan metin, istek gövdesi ve URL sorgu dizesi `_shared/pure/errorReporting.ts` ile telefondan çıkmadan silinir.
- Kaynak haritası yüklemesi kapalı (`SENTRY_DISABLE_AUTO_UPLOAD=true`, `eas.json`): üretimdeki JS hataları küçültülmüş satırlarla gelir. Açmak (proje sahibi, bir kez):
  1. Sentry → Settings → Auth Tokens → **Organization token** (kapsam: kaynak haritası yükleme). Token hiçbir dosyaya yazılmaz.
  2. `apps\mobile`'da: `npx eas-cli env:create --environment production --name SENTRY_AUTH_TOKEN --value <token> --visibility secret`; aynısı `SENTRY_ORG` ve `SENTRY_PROJECT` için `--visibility plaintext` (Sentry'deki kuruluş ve proje adları).
  3. Ayrı bir PR: `eas.json` → `production.env`'den `SENTRY_DISABLE_AUTO_UPLOAD` kalkar. Token yokken kaldırılırsa production build'i düşer; bu yüzden 1–2 önce.
  4. OTA'lar da haritalı gitsin diye `eas update`'ten sonra `npx sentry-expo-upload-sourcemaps dist` (aynı ortam değişkenleriyle).
- Edge Function'dan gelen her 5xx Sentry'ye `function` (ör. `rooms/create`) ve `status` etiketleriyle gider; istek ve yanıt gövdesi gitmez. Yalnızca `_shared/pure/apiRetry.ts` → `IDEMPOTENT_CALLS` listesindeki çağrılar 5xx sonrası 500 ms bekleyip bir kez daha gönderilir; diğerleri (DM gönderme, istek, oda kurma…) asla tekrar gönderilmez. Ölçüt okuma değil idempotentliktir: iki kez gönderilince bir kez gönderilmiş gibi aynı durum ve yanıt. Her girdinin yanında onu iki kez gönderen entegrasyon testinin adı yazılıdır; `apiRetry.test.ts` bu testlerin var olduğunu denetler. Yeni girdi, böyle bir testle birlikte gelir.
- Her rota grubunun `_layout.tsx`'i `RouteError`'ı `ErrorBoundary` olarak dışa verir: beyaz ekran yerine kısa bir mesaj, "Tekrar dene" ve "Ana ekrana dön".

## Analitik, yasal metinler, mağaza (M7)

- Mobil `.env` (hepsi isteğe bağlı): `EXPO_PUBLIC_POSTHOG_KEY` (yoksa analitik hiçbir şey yapmaz), `EXPO_PUBLIC_POSTHOG_HOST` (varsayılan AB), `EXPO_PUBLIC_CONTACT_EMAIL` (yoksa `legalEntity.ts`'teki adres).
- Fonksiyon sırları (hesap silmede PostHog kişi silme; yoksa atlanır, bu yüzden üretimde zorunludur: yasal metinler silindiğini söylüyor): `pnpm supabase secrets set POSTHOG_PERSONAL_API_KEY=… POSTHOG_PROJECT_ID=…` (`POSTHOG_HOST` isteğe bağlı). `pnpm admin:ban` aynı değişkenleri ortamdan okur.
- Event kataloğu ve izinli özellikler: `_shared/pure/analytics.ts`. PostHog'a yalnızca kullanıcı id'si gider.
- Yasal metinler `docs/legal/` (`docs/decisions/yasal-metinler.md`), mağaza metinleri `docs/store/listing-tr.md`, EAS profilleri `apps/mobile/eas.json`.

## Mobil (Android fiziksel cihaz, USB hata ayıklama açık)

1. `apps/mobile/.env` barındırılan dev projesini göstermeli (yukarıdaki 8. adım).
2. `pnpm --filter mobile android` — `expo run:android`, dev build'i derleyip cihaza kurar (Android SDK + JDK 17 gerekir)
3. Sonraki çalıştırmalarda `pnpm --filter mobile start` — Metro'yu dev client için başlatır

## Test APK'sı (`preview` profili): alma ve paylaşma

Dev client olmadan, tek başına çalışan bir Android APK'sı. Arkadaşa link ile gönderilir, USB ve Metro gerekmez. `EXPO_PUBLIC_*` değerleri yerel `.env`'den değil EAS ortam değişkenlerinden gelir: `.env` git'e girmediği için EAS'a yüklenmez.

1. **Expo hesabı** (ücretsiz) aç. `eas-cli` bağımlılık değildir, `pnpm dlx` ile çalıştırılır: `cd apps/mobile && pnpm dlx eas-cli login`
2. **Proje:** `@wazzupdevs/masa`; id `app.config.ts`'te sabit, `eas init` ve kabukta `EAS_PROJECT_ID` gerekmez. Başka bir Expo hesabına taşınırsa `pnpm dlx eas-cli init` ile yeni id alınır ve `app.config.ts`'teki sabit değiştirilir.
3. **Ortam değişkenleri** (`preview` ortamı; bir kez, değer değişince tekrar):
   ```
   pnpm dlx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co --visibility plaintext
   pnpm dlx eas-cli env:create --environment preview --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <publishable key> --visibility plaintext
   ```
   İsteğe bağlı: `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_CONTACT_EMAIL`. Kontrol: `pnpm dlx eas-cli env:list --environment preview`. Publishable key zaten uygulamanın içindedir, gizli değildir. **Secret key asla eklenmez.**
4. **Build:** `pnpm dlx eas-cli build --platform android --profile preview`. İlk seferde Android keystore'u EAS'ın üretmesini kabul et (sonraki APK'lar aynı anahtarla imzalanır, üstüne kurulur). Ücretsiz planda kuyrukla birlikte 15–40 dk sürebilir.
5. **Paylaşma:** Build bitince CLI bir `expo.dev/.../builds/<id>` linki ve QR kodu verir; sonra `pnpm dlx eas-cli build:list` ya da expo.dev'deki proje sayfasından da bulunur. Linki arkadaşına gönder. Android'de linki Chrome'da açar, **Install** ile APK'yı indirir, "bilinmeyen uygulamaları yükleme" iznini Chrome'a verir ve kurar. Play Protect uyarısında "Yine de yükle" seçilir.
6. **Güncelleme:** kod ya da `EXPO_PUBLIC_*` değişince yeni build gerekir (değerler build anında pakete girer). Yeni APK eskisinin üstüne kurulur, oturum korunur. Sunucu değişiklikleri (migration, fonksiyon) yeni APK gerektirmez.
7. Bildirimler bu APK'da da çalışır (bkz. "Push"). Uygulama bildirim iznini ister; izin verilmezse push token kaydedilmez ve uygulama bildirimsiz çalışır.

## Barındırılan projede SMS'siz giriş (test numaraları)

Dev projesinde girişin tek yolu budur (orada SMS yok): gerçek ya da uydurma numaralarla, SMS gönderilmeden, sabit kodla giriş yapılır.

1. Supabase paneli → **Authentication → Sign In / Providers → Phone**.
2. **Test Phone Numbers and OTPs** alanına numara=kod çiftlerini virgülle yaz. Numara `+` olmadan, ülke koduyla: `<numara>=<kod>,<numara>=<kod>` (ör. `90532…=` ve altı haneli kod; gerçek çifti hiçbir dosyaya yazma).
3. **Test OTPs Valid Until:** testten sonraki güne bir tarih ver; o tarihten sonra bu çiftler çalışmaz.
4. Kaydet. Uygulamada numarayı her zamanki gibi gir (`5xx xxx xx xx`), SMS gelmez; kodu elle gir.

- Kodu `123456` gibi tahmin edilebilir seçme: numarayı ve kodu bilen herkes o hesaba girebilir. Test bitince çiftleri sil.
- Test numarası ban kontrolünden ve 18+/onay akışından muaf değildir. Hesap silme ve `pnpm admin:ban` aynı şekilde çalışır.
- Phone sağlayıcısı açık olmalı. Panel sağlayıcı alanlarını ister: Twilio kutularına sahte değerler yazılır (dev projesinde Twilio yok); test numaralarına SMS gönderilmez.
- Gerçek numara şart değil: dev projesindeki `905550000001=<kod>` gibi uydurma numaralar da aynı yolla çalışır. Dev kodu panelde ve parola yöneticisinde durur, repoya yazılmaz.

## Saha testi mekanı (`content/venues-test.json`)

Pilot listesinde olmayan bir yerde test için elle girilen mekan. Dosya boşsa (`"venues": []`) seed onu atlar.

1. Mekanın koordinatını haritadan al (Google Maps'te noktaya uzun bas; ilk sayı enlem `lat`, ikinci boylam `lng`) ve dosyaya yaz:
   ```json
   {
     "venues": [
       { "ref": "saha-1", "name": "Saha Testi", "kind": "cafe", "lat": 41.00123, "lng": 28.6421 }
     ]
   }
   ```
   `ref` kalıcı kimliktir (değiştirme; aynı `ref` güncellenir). `kind` zorunlu ve `cafe`. İsteğe bağlı: `city` (varsayılan İstanbul), `district` (varsayılan Test), `isActive`, `spots` (kampüsteki gibi noktalar, ör. `[{ "ref": "bahce", "name": "Bahçe" }]`; noktası olan mekanda check-in "Neredesin?" sorar, 300 m kuralı değişmez).
2. `pnpm seed`, sonra `pnpm supabase db push --include-seed --skip-vault` (yerelde `pnpm db:reset`). Seed dosyası (`supabase/seeds/`) commit'lenir, yani koordinat git'e girer: ev adresi değil mekan koordinatı kullan.
3. Check-in 300 m içinden çalışır. İki telefon da mekanın yakınında olmalı.
4. Test bitince mekanı silmek yerine `"isActive": false` yapıp tekrar seed et (seed yalnızca ekler ya da günceller, silmez), ya da listeyi boşalt ve mekanı panelden pasif yap.
5. Uçtan uca senaryo: `docs/FIELD_TEST.md`.

## Branch protection

- **Branch protection (tek seferlik, repo sahibi):** GitHub → repo Settings → Rules → Rulesets → New branch ruleset: ad "main", Enforcement: Active, Target branches: Include default branch. Kurallar: Restrict deletions, Block force pushes, Require a pull request before merging, **Require status checks to pass** → Add checks → `ci` (kaynak GitHub Actions; liste, workflow en az bir kez çalıştıktan sonra dolar). "Require branches to be up to date before merging" **kapalı** kalır: açıkken her PR'a main birleştirilmeden birleşme olmaz ve yukarıdaki "main'i PR'a birleştirmek" kuralı işlemez. Bypass listesine kimse eklenmez.

## Gizli içerik kapısı

`pnpm guard:secrets` (`scripts/secret-guard.mjs`) Kaupholl'un gerçek sorularının, cevaplarının ve doğrulama dosyalarının, ayrıca erişim anahtarlarının bu herkese açık repoya girmesini durdurur. Gerçek sorular özel depolardadır (`WazzupDevs/kaupholl-sorular`, `WazzupDevs/kaupholl-kontrol`); burada yalnızca açıkça sahte örnek deste `content/kaupholl-questions.sample.json` durabilir (`"sample": true`, en çok 20 soru, her biri "Örnek soru" ile başlar).

- **Durdurulanlar:** `content/private/`, adında `kaupholl-questions` geçen ve örnek deste olmayan dosya, `kaupholl-sorular/`, `kaupholl-kontrol/`, `dogrulama/`, anahtar dosyaları (`.pem`, `.key`, `.p8`, `.p12`, `.pfx`, `.jks`, `.keystore`), `.env` ve `.env.*` (`.env.example` dışında); örnek deste dışında hem cevap (`answer` / `answer_scaled`) hem kaynak (`source`) taşıyan JSON, YAML ya da CSV satırları; Supabase secret key, `service_role` JWT'si (yerel demo anahtarı dışında), `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY` / `EXPO_TOKEN` ardından gerçek değer, özel anahtar blokları, GitHub, Sentry ve PostHog kişisel token'ları. Publishable / anon anahtar ve PostHog proje anahtarı istemci içindir, serbesttir.
- **Okunmadan geçen dosya yok:**
  - Yalnızca bilinen ikili biçimler ikili okunur: `png`, `jpg`/`jpeg`, `webp`, `gif`, `ttf`, `otf`, `woff`, `woff2`, `mp4`. Dosyanın baytları uzantısının biçimiyle başlamalıdır; başlamıyorsa `binary-mismatch`. İkili dosyanın baytlarında da anahtar aranır, çünkü metadata metin taşıyabilir.
  - Geri kalan her dosya metindir, NUL baytı olsa da. NUL'lü (ör. UTF-16) metin NUL'ler çıkarılarak bir kez daha aranır.
  - Metin 20 MB'a, ikili 50 MB'a kadar bütünüyle okunur. Daha büyük dosya (`unscannable-too-large`), okunamayan dosya (`unscannable-read-error`) ve submodule (`unscannable-submodule`) kapıyı düşürür. Yalnızca çalışma ağacında silinmiş dosya atlanır.
- **Çıktı** yalnızca dosya yolunu, kural adını ve kaç kez geçtiğini yazar; eşleşen değeri asla yazmaz.
- **İstisna:** `scripts/secret-guard.allow`, satır başına `yol kural parmakizi # gerekçe`. Yalnızca doğrulanmış sahte test verileri için.
  - Bir satır tek bir dosyada, tek bir kuralın tek bir eşleşen değerini muaf tutar. Parmakizi değerin SHA-256'sının ilk 16 onaltılık karakteridir; değerin kendisi saklanmaz.
  - Deste kurallarında parmakizi dosyanın tam içeriğinindir: sahte deste değişirse yeniden yakalanır.
  - Aynı dosyaya sonradan eklenen başka bir anahtar ya da başka bir kural yakalanır.
  - Yol kuralları ve okunamayan dosyalar hiçbir zaman muaf tutulamaz.
  - Biçimi bozuk, gerekçesiz, var olmayan dosyayı gösteren ya da artık hiçbir şeyle eşleşmeyen (kullanılmayan) satır kapıyı düşürür.
  - Parmakizini görmek için geliştirici makinesinde `node scripts/secret-guard.mjs --fingerprints` çalıştırılır. CI bu bayrağı kullanmaz; parmakizi yalnızca sahte değer için listeye yazılır.
- **Üç yerde çalışır:**
  - **CI**, `ci` → `checks`, her izlenen dosyada (`git ls-files`). Atlanamaz: `main`'in ruleset'i PR'ı ve `ci` kontrolünü zorunlu tutar, bypass listesi boştur (yukarıda "Branch protection").
  - **Git kancası**, hazırlanan dosyalarda. Klon başına bir kez açılır: `git config core.hooksPath .githooks`. `--no-verify` ile atlanır.
  - **Claude kancası** (`.claude/hooks/guard.mjs`), oturumların `git add` ve `git commit` komutlarını çalışmadan durdurur.
- **Ruleset denetimi:** kapının atlanamaz olması ruleset'e bağlıdır. Ruleset değişince ya da şüphede şu iki komutla bakılır. İlki `required_status_checks` içinde `ci`'ı ve `pull_request` kuralını göstermeli; ikincisi `"enforcement": "active"`, `"bypass_actors": []` göstermeli.

```bash
gh api repos/WazzupDevs/Kabuk/rules/branches/main
```

```bash
gh api repos/WazzupDevs/Kabuk/rulesets --jq '.[].id' | xargs -I{} gh api repos/WazzupDevs/Kabuk/rulesets/{} --jq '{name, enforcement, bypass_actors}'
```

- **Kalan risk:** kapıyı `ci.yml`'den ya da betikten kaldıran bir PR yine `ci`'dan geçebilir. Bu dosyalara dokunan PR'da kapının hâlâ koştuğuna birleştirmeden önce bakılır. Ruleset'i değiştirebilen repo yöneticisi kapıyı da kapatabilir.
