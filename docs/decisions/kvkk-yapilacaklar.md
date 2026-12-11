# KVKK: açık işlerin son durumu ve proje sahibinin yapılacakları (11 Aralık 2026)

Kaynak: `kvkk-saklama.md` ve `yasal-metinler.md` → açık işler. Metinlerin söylediği her saklama süresi koddaki işle karşılaştırıldı.

## Kodda doğrulananlar (değişiklik gerekmedi)

| Metnin söylediği                         | Koddaki karşılığı                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| Check-in ve masa kayıtları 90 gün        | `20270108090000_checkin_retention.sql` (10 dakikada bir)                  |
| Giriş ve bağlantı kayıtları en çok 2 yıl | `20270109090000_auth_audit_retention.sql` (saatlik)                       |
| Şikayetler 30 gün                        | `private.delete_old_reports`                                              |
| Mesaj önceki hâlleri 7 gün               | `20261218090000_dm_message_versions.sql`                                  |
| Pilot mekan başvurusu en çok 1 yıl       | `scripts/site/worker.ts` → `cleanup`, `VENUE_KEEP_DAYS = 365` (günlük)    |
| Site IP özeti en çok 3 gün               | `RATE_KEEP_DAYS = 1` (metinden kısa, uyumlu)                              |
| Moderasyon kaydı 2 yıl                   | `private.delete_old_moderation_actions` (`20270110090000_moderation.sql`) |

## Metinde eksik, öneri (uygulanmadı: yasal metnin anlamı değişir, onay sürümü artar)

Gizlilik politikası §3 tablosunda ve KVKK aydınlatma §2 ile §5'te moderatör kaydı (`moderation_actions`: hangi moderatör, hangi şikayet ve hesap üzerinde ne yaptı, 2 yıl) yazmıyor. Moderasyon yayına çıkmadan önce "Güvenlik kayıtları" satırına ve §5'e "moderatör işlem kayıtları 2 yıl" eklenmesi önerilir. Eklenirse `consent.ts` onay sürümü artırılır ve `legal-docs.ts` yeniden çalıştırılır. Bu karar Gökay'ındır.

## Gökay'ın yapacakları (panel, sözleşme)

1. **PostHog:** Project settings → IP saklamayı kapat ("Discard client IP data") ve veri saklamayı 1 yıla çek (metin "en fazla 1 yıl" diyor). Üretim projesinde yap.
2. **Sentry:** Settings → Security & Privacy → "Prevent Storing of IP Addresses" aç; veri saklama 90 gün (metin "en fazla 90 gün" diyor).
3. **Standart sözleşme (SCC):** Kurul'un ilan ettiği standart sözleşme metnini Supabase, Expo, PostHog, Sentry ve Cloudflare/Resend ile imzala (çoğunun DPA sayfasında hazır eki var). İmzadan sonra 5 iş günü içinde Kurul'a bildir (Kişisel Veri Bildirim Sistemi, KVBS).
4. **Veri sorumlusu adı:** `supabase/functions/_shared/pure/legalEntity.ts` içindeki ad, KEP ve adres alanları boşsa doldur; dolunca "taslak" notu kendiliğinden kalkar.
5. **Play Console:** çocuk güvenliği iletişim noktasını gir (`cocuk-guvenligi.md` adresiyle aynı).
6. **Şikayetler 24 saat:** uygulama içi moderasyon yayına girince kuyruğa günde en az bir kez bak (App Store 1.2).

## Hukukçuya sorulacaklar

- 5651 yer sağlayıcılık bildirimi ve trafik kaydı yükümlülüğü.
- Anonim nick önekinin cinsiyeti açık etmesi (6701 sayılı Kanun, ayrımcılık yasağı) ve m. 5/2-c dayanağı.
- Kapatılan hesabın telefon özetinin saklama süresi.
- Moderatör kaydının 2 yıllık süresinin ve yukarıdaki eklemenin yeterliliği.
- Yaş doğrulama (5651 ek m. 4, e-Devlet belirteci): teknik kılavuz çıkınca kayıt akışına eklenir; takip için ayrı iş.
