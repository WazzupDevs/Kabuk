# skall

skall, mekan içi sosyal oyun uygulamasıdır. Kişiler bir mekana check-in yapar, masa kurar ya da açık bir masaya katılır, aynı masada kendi telefonlarıyla oynar ve sohbet eder. İki kişi isterse masa sonunda arkadaş olur.

Uygulama adı skall'dur (0.4.0 öncesi "Kabuk", kod içi çalışma adı "Masa"). Repo `WazzupDevs/Kabuk`, Expo slug'ı `@wazzupdevs/masa`, paket kimliği `app.kabuk.mobile`.

## Yeni geliştirici için başlangıç

1. Önce ürünü anla: [`docs/SPEC_V4.md`](docs/SPEC_V4.md) (Faz 4, güncel ürün belgesi) ve onun değiştirmediği konular için [`docs/SPEC_V3.md`](docs/SPEC_V3.md).
2. Sonra mimariyi oku: [`docs/MIMARI.md`](docs/MIMARI.md). Katmanları, veri akışını, kilit sırasını ve yerel modülleri orada bulursun.
3. Kurallar: [`CLAUDE.md`](CLAUDE.md). Değişmez kurallar, gizlilik kuralları, kod kuralları ve çalışma şekli burada. Bu belgeyle çelişen bir durumda `CLAUDE.md` geçerlidir.
4. Kararların gerekçesi: [`docs/decisions/`](docs/decisions/) (konu başına kısa dosyalar). Eski kararlar ve tarihçe [`docs/arsiv/`](docs/arsiv/) altındadır.

## Gereksinimler

- Node 22 (`.nvmrc`), pnpm 10
- Docker (yerel Supabase için)
- Android geliştirme için Expo development build (Expo Go ile çalışmaz; yerel modüller var)

## Kurulum ve sık kullanılan komutlar

```bash
pnpm install
pnpm check            # push öncesi tek komut: gizli içerik kapısı, typecheck, lint, format, test
pnpm test             # birim testleri (vitest)
pnpm supabase start   # yerel Supabase (ilk seferde: cp supabase/.env.example supabase/.env)
pnpm db:reset         # migration'lar + seed + yerel sırlar
pnpm gen:types        # yerel DB'den tip dosyasını üretir; her migration'dan sonra
pnpm test:integration # yerel stack'e karşı entegrasyon testleri
pnpm seed             # content/*.json değişince
```

Tam komut listesi ve tek seferlik kurulumlar (barındırılan dev projesi, üretim projesi, Sentry, analitik, mobil cihaz, test APK'sı) [`docs/OPS.md`](docs/OPS.md) içindedir.

Yerel test numaraları `+905550000001` ile `+905550000012` arasındadır, kod `123456`'dır. SMS yerelde gönderilmez.

## Ortamlar

| Ortam                    | Kullanım                             | Not                                                  |
| ------------------------ | ------------------------------------ | ---------------------------------------------------- |
| Yerel                    | CI, entegrasyon testleri, geliştirme | `pnpm supabase start`; yalnızca test numaraları      |
| Barındırılan dev projesi | Cihaz testleri                       | `main`'e birleşmede `deploy-dev` ile güncellenebilir |
| Üretim projesi           | Pilot ve Play                        | Yayın her zaman elle ve proje sahibinin kararıyla    |

## Depo yapısı

| Klasör                             | İçerik                                                                      |
| ---------------------------------- | --------------------------------------------------------------------------- |
| `apps/mobile/`                     | Expo (expo-router) uygulaması ve yerel modüller (`modules/`)                |
| `supabase/`                        | Migration'lar, Edge Function'lar, seed'ler, entegrasyon testleri            |
| `supabase/functions/_shared/pure/` | Mobil ile sunucunun ortak, bağımlılıksız saf TypeScript kodu                |
| `content/`                         | Kartlar, mekanlar, küfür listesi, kapsül kataloğu (JSON, seed ile yüklenir) |
| `scripts/`                         | Admin, seed, yük ve gecikme testleri, görsel doğrulama, yayın betikleri     |
| `e2e/`                             | Uçtan uca testler (Maestro) ve görsel kapı kapsam kaydı                     |
| `docs/`                            | Ürün belgeleri, kararlar, tasarım, operasyon                                |
| `.github/workflows/`               | CI, E2E, APK, dev ve üretim yayını                                          |

## Katkı ve birleştirme

- `main`'e yalnızca `ci` kontrolü yeşil PR girer. Doğrudan push yoktur.
- Dal, PR ve birleştirme akışı `.claude/skills/pr-akisi` içindedir.
- Yayın kuralı (`version`, OTA ya da yeni build, zorunlu güncelleme) `.claude/skills/yayin` içindedir.

## Lisans ve gizlilik

Depo herkese açıktır. Sır, anahtar, kişisel veri ve kullanıcı verisi repoya girmez. Gizli içerik kapısı (`pnpm guard:secrets`) bunu push öncesi denetler. Gizlilik kuralları `CLAUDE.md` içindedir.
