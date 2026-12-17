# Supabase Security Advisor uyarıları (17 Aralık 2026)

0.17.0 üretime itildikten sonra panelin Security Advisor'ı şunları gösterdi.

- **Security Definer View, `public.my_join_requests` (CRITICAL):** bilinçliydi ve sızıntı yoktu; istekçi `join_requests`'i okuyamaz (kural 5), görünüm yalnız kendi isteklerini red ve zaman aşımı aynı görünecek biçimde verir. Uyarıyı kapatmak için okuma `private.my_join_requests()` (security definer) fonksiyonuna taşındı, görünüm `security_invoker` oldu; telefonun gördüğü ve kurulu build'lerin okuduğu yer değişmedi (`20270118090000_security_advisor.sql`). Kapı: `indexes.test.ts` → `views`.
- **Duplicate Index, `friend_presses`:** `to_user_id` üzerinde iki indeks vardı (yabancı anahtar indeksi ve yeniden adlandırmadaki `friend_presses_to_idx`); eskisi silindi. Kapı: `indexes.test.ts` → `duplicate indexes`.
- **Signed-In Users Can Execute SECURITY DEFINER Function:** bilinçli. Kural 1'in istemciye açık okuma RPC'leridir (`dm_messages_page`, `explore_venues`, `my_*`, `remote_match_for`, `venue_*` …); her biri `auth.uid()` ile süzer, yalnız okur, `set search_path = ''`. Yeni fonksiyon varsayılan olarak kapalıdır (`20270102090000_function_default_privileges.sql`). Uyarı kalır.
- **Leaked Password Protection Disabled:** giriş yalnız telefonla (SMS kodu); parola yok. Etkisi yok, uyarı kalır.
