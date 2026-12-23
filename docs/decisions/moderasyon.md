# Uygulama içi moderasyon (10 Aralık 2026)

Karar (proje sahibi, sohbet): moderasyon uygulamanın içinden, moderatör yetkili hesapla yapılır. Seçenekler terminal komutları (bugünkü `admin:reports`, `admin:ban`, `admin:remove-photo`), küçük bir web paneli ve uygulama içi moderatördü; gönderiyi görüldüğü anda telefondan kaldırmak ve şikayetlere 24 saatte bakmak (App Store 1.2) en kolay uygulamada olduğu için bu seçildi. Terminal komutları yedek olarak kalır.

Önce eksikti: tek bir gönderiyi ya da mesajı elle kaldırma yolu (tek araç hesabı silmekti), yeni şikayetin haberi ve kimin neyi neden kaldırdığının kaydı (şikayet 30 günde silinince iz de gidiyordu).

İlk paket (sunucu): `moderators`, `moderation_actions` (2 yıl), `moderation` Edge Function (`me`, `queue`, `show`, `hide`, `remove-photo`, `ban`, `dismiss`), `pnpm admin:moderator`. Ayrıntı `docs/SPEC_V4.md` §4.AF.

Kural 4'e dokunur: moderatör şikayetin kanıtını (mesajlar, profil kopyası, fotoğraf kopyası) uygulamada görür. Kimlikler gitmez: kanıttan hesap, profil ve check-in kimliği ve depolama yolu çıkarılır, şikayet kendi kimliğiyle adlandırılır. Gizleme şikayetle gizlemenin aynısıdır (`hidden_at`), yazara bir şey gitmez.

Yeni şikayet bildirimi (13 Aralık): şikayet edenin dışındaki her moderatöre, yalnız açık şikayet sayısını taşıyan tek kart ("Kuyrukta 3 açık şikayet var"), telefonun yeni "Moderasyon" kanalında; basınca Şikayetler açılır. Kişi, neden ve içerik taşımaz: kilit ekranında ve Google'ın push sunucusunda bir şey söylemesin, kanıt yalnız uygulamada görülsün diye. Kanal Kotlin'de kurulduğu için sonraki native build'le çalışır; sunucu ve uygulama kodu önceden birleşebilir (eski build'de kart sessizce düşer). Ayrıntı `docs/SPEC_V4.md` §4.AF.

Açık: kuyruk ekranı ve menü satırı (Atölye taslağı ve onay), kayıt süresi ve gizlilik metnine eklenmesi için hukukçu görüşü (`yasal-metinler.md` → açık işler 5).
