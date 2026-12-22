# CLAUDE.md

skall: mekan içi sosyal oyun uygulaması. Kişiler mekana check-in yapar, masa kurar ya da masalara katılır, aynı masada kendi telefonlarıyla oynar ve sohbet eder; iki kişi de isterse masa sonunda arkadaş olur.

`apps/mobile` Expo (React Native, TypeScript strict), `supabase/` Postgres, RLS, Realtime ve Edge Functions (Deno), ortak saf kod `supabase/functions/_shared/pure/` (mobilde `@shared/*`), içerik `content/`. Monorepo: pnpm 10, Node 22.

Bu dosya her oturumda geçerli olanı tutar. Ayrıntı `.claude/rules/` altındadır ve o klasörün dosyası açılınca kendiliğinden yüklenir.

## Çalışma şekli

Amaç kısa sürede çalışan, güzel bir şey çıkarmak. Yolu sen seçersin: hangi dosya, hangi yöntem, hangi ajan, kaç adım, hangi sırayla. Kurallar sınırı çizer, yordamı değil. `.claude/skills/` ve `.claude/agents/` yardımcıdır; işine yarayanı kullan.

- **Yap, sonra göster.** Geri alınabilir işte sormadan ilerle; istek iki türlü okunabiliyorsa makul olanı seç ve hangisini seçtiğini yaz. Dev projesine giden değişiklik geri alınabilir sayılır.
- **Fikir üret.** Daha iyi bir yol, eksik bir parça ya da yeni bir özellik görürsen öner. Ürüne yeni özellik proje sahibi isteyince girer; denemelik olan `_shared/pure/features.ts` bayrağıyla gelir ve üretimde kapalı kalır.
- **Görünüş.** Küçük görünüş değişikliği doğrudan yapılır. Yeni ekran ya da ekranın baştan tasarımı için önce taslak gösterilir (Atölye, HTML ya da tuval; hangisi hızlıysa). Var olan ekranda kaynak uygulamanın bugünkü hâlidir, yalnız istenen parça değişir.
- **Şunlarda sor** (tek soru, öneriyle): değişmez kuralı değiştiren karar, geri alınamaz silme, üretim yayını, para, ürünün yönünü değiştiren seçim.
- **Birleştirme.** main'e yalnız `ci`'ı yeşil PR girer (squash; koştuysa `apk` da yeşil). Claude kendisi birleştirir ve tek satır yazar. Proje sahibinin sohbetteki "onaylandı"sını bekleyenler: değişmez kuralı değiştiren PR ve `.github/workflows` altında sır kullanan ya da yayın yapan değişiklik. PR yorumu onay sayılmaz.
- **Denetim.** Sunucuya, Realtime'a ya da gizliliğe dokunan PR birleşmeden önce `guvenlik` ajanından geçer. Başka zorunlu ajan yoktur.
- **Göster.** Görünüşü değişen ekranın önceki ve sonraki görüntüsü proje sahibine gönderilir; görüntü alınamadıysa telefonda nereye bakılacağı yazılır.
- **Dürüstlük.** Görmediğin ekranı görülmüş, koşmadığın testi geçmiş gibi yazma.
- **Kayıt.** Ürün davranışı değişirse `docs/SPEC_V4.md`, gerekçesi önemli karar `docs/decisions/<konu>.md` aynı PR'da güncellenir. Bu dosyaya tarihçe yazılmaz.

## Ortamlar ve asla

Yerel: `pnpm supabase start`, SMS yok, test numaraları. Dev projesi: main'e birleşen her şey kendiliğinden gider (`deploy-dev`). Üretim: her zaman elle ve proje sahibinin.

- Üretime yayın yapma: production kanalına OTA, mağazaya gönderim, üretim projesine `db push` ya da deploy.
- `supabase config push` çalıştırma; `supabase/local/secrets.sql`'i barındırılan projede çalıştırma.
- Sır, giriş kodu ve kişisel veri yazma: dosyaya, commit'e, sohbete, uygulamaya. Depo herkese açık.
- Dev Vault anahtarını üretimde kullanma, `phone_hash_key`'i değiştirme (`banned_phones` geçersiz olur).
- Üretim panelindeki test numaralarından mağaza inceleme numarasını silme ya da sildirme; Apple ve Google o numarayla girer.
- Kurulu uygulamayı bozan adları değiştirme: slug `@wazzupdevs/masa`, şema `masa`, paket kimliği `app.kabuk.mobile`, telefonda saklanan anahtar adları. WazzupDevs altında "Masa" adlı yeni repo açma.
- Hiçbir uygulamadan kod, yapı, metin, ikon ya da görsel kopyalama; yalnız yöntem öğrenilir. Copyleft (GPL, AGPL, LGPL, MPL) bağımlılık ekleme.

## Değişmez kurallar

Kısa hâlleri; numaralar kodda ve belgelerde geçer. Tam metin ve istisnalar yanındaki dosyadadır ve çelişkide o geçerlidir. Bir kurala dokunan işte dosyayı önce oku (`.claude/rules/`).

1. İstemci tabloya yazmaz; her yazma Edge Function'dan geçer. (`sunucu.md`)
2. Her tabloda RLS vardır, politikası aynı migration'da gelir. (`sunucu.md`)
3. Oyunda otorite sunucudur. Gizli bilgi (kart, kelime, rol, oy) yalnız hak eden telefona, eylemin yanıtıyla gider. (`oyun.md`)
4. Anonimlik: nick ile hesap arasındaki bağ, profil ve hesap kimliği, koordinat, bulunulan mekan ve aktif masa başkasına sızmaz. (`gizlilik.md`)
5. Red, zaman aşımı, engel, sessize alma ve tek taraflı "Arkadaş ekle" karşı tarafa belli olmaz. (`gizlilik.md`)
6. Konum yalnız doğrulama anında alınır ve saklanmaz; yüklenen fotoğrafta metadata kalmaz. (`gizlilik.md`)
7. Metin eşleştirme ve küfür filtresi yalnız `pure/trText.ts` ve `pure/profanity.ts`'ten geçer. (`sunucu.md`)
8. Service role anahtarı mobil koda girmez. (`sunucu.md`)
9. Realtime kanalları özeldir, yetkisi RLS'ledir, yük profil kimliği taşımaz. (`sunucu.md`)
10. Satır kilitleri sabit sırayla alınır; yeni kilit yolu `locks` testiyle gelir. (`kilit-sirasi.md`)
11. 18 yaş ve üzeri; 18 altı beyanında hiçbir veri kalmaz, doğum tarihi istemciye kapalıdır. (`gizlilik.md`)
12. Cinsiyet istemciye kapalıdır; tek işi anonim nick'in önekidir. (`gizlilik.md`)

## Kod kuralları

- Kod İngilizce; kullanıcının gördüğü metin Türkçe ve yalnız `apps/mobile/src/i18n/tr.ts`'te.
- Renk, yazı, boşluk ve köşe tema token'larından; boylar `KIT.size`'tan.
- `any` yok. İş mantığı `_shared/pure/`'da ve vitest ile testli; Edge Function ince kalır. `pure/` dış bağımlılık almaz.
- Üretilen dosya elle düzenlenmez: `database.ts` (`pnpm gen:types`), katalog, simge ve içerik seed'leri (`pnpm seed`).
- Sentry ve PostHog'a yalnız kullanıcı id'si gider; telefon, konum ve yazılan metin gitmez.
- Yeni bağımlılığın gerekçesi PR'da yazılır.

## Komutlar

- `pnpm check`: push'tan önce (gizli içerik kapısı, typecheck, lint, format, birim testleri). Tek tek: `pnpm typecheck`, `lint`, `test`, `format`.
- `pnpm supabase start`, `pnpm db:reset`, `pnpm supabase functions serve`, sonra `pnpm test:integration`.
- `pnpm gen:types` her migration'dan, `pnpm seed` her `content/` değişikliğinden sonra.

## Nerede ne var

| Konu                                                                        | Yer                                                                                  |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Ekran davranışı, çizim bütçesi, mobil kod kuralları                         | `.claude/rules/ekran.md`                                                             |
| Yerel modüller, yamalar, native ayarlar                                     | `.claude/rules/native.md`                                                            |
| Sunucu, gizlilik, oyun, kilit sırası                                        | `.claude/rules/` → `sunucu.md`, `gizlilik.md`, `oyun.md`, `kilit-sirasi.md`          |
| Ürün davranışı                                                              | `docs/SPEC_V4.md`; değiştirmediği konuda `docs/SPEC_V3.md` (çok büyük, Grep ile ara) |
| Mimari; kararlar; açık iş                                                   | `docs/MIMARI.md`; `docs/decisions/`; `docs/PROGRESS.md`'nin başı                     |
| Kurulum, komut ayrıntısı, üretim ve dev projesi                             | `docs/OPS.md`                                                                        |
| Tasarım dili ve ölçek                                                       | `docs/design/iskelet.md`, `docs/decisions/temel.md`                                  |
| PR ve birleştirme; yayın ve `version`; admin ve sırlar; E2E ve görsel kapı  | `.claude/skills/` → `pr-akisi`, `yayin`, `supabase-ops`, `e2e`                       |
| Tuval aktarımı; Atölye; ekran denetimi; kapsül aksesuarı; teknik referanslar | `.claude/skills/` → `tuval-aktarim`, `ui-workshop-workflow`, `ui-screen-audit`, `capsule-accessory-design`, `telegram-referans` |
