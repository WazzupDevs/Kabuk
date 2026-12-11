# Kullanım rakamları (`pnpm admin:usage`)

Proje sahibinin isteği, 11 Aralık 2026: aktif kullanıcıyı, check-in'i ve pilot mekan başvurularını görebileceği bir yer (gelir kararları için).

- Biçim: terminal komutu `pnpm admin:usage`, öteki `admin:*` komutları gibi yalnız geliştirici makinesinde, `SUPABASE_URL` ve `SUPABASE_SECRET_KEY` ile. Uygulamada ekran yok; yeni web paneli, yeni sır ve yeni hizmet yok.
- Uygulamanın rakamları `public.admin_usage_stats` fonksiyonundan gelir (`20270111090000_usage_stats.sql`): yalnız okur, yalnız service role çağırır (kural 1), telefona kapalı. Yalnız sayı döner; hesap, kişi ve check-in kimliği dönmez. Mekan listesi mekan adını ve iki sayıyı taşır. Test botları (`private.test_bots`) hiçbir sayıya girmez. İnceleme hesabı (`REVIEW_PHONE`) ayrılmaz: numara yalnız sır olarak durur, veritabanı onu bilmez.
- Pencereler: son 24 saat, 7 gün, 30 gün; ayrıca son 8 hafta (pazartesi başlar, İstanbul saati; `--weeks 1-12`). Check-in bitişinden 90 gün sonra silindiği için (`private.checkin_keep`) 12 haftadan geriye bakılmaz.
- Aktif kişi: sunucunun gördüğü bir iş yapan hesap: check-in, semt oturumu ya da DM gönderme. Mekan sohbeti ve akış check-in ister, ayrıca sayılmaz. Hediye sayacındaki son giriş günü (`gift_progress.last_day`) kullanılmadı: kişi açık paketlerin her şeyine sahip olunca güncellenmez.
- Oynanan oyun: `game_results`'ta masa ve bitiş anı başına bir oyun. Kurulan masa: test botu olmayan bir hesabın kurduğu `rooms` satırı.
- Pilot mekan başvuruları skall.world'ün D1'inden (`venue_applications`) `npx wrangler d1 execute skall-site --remote` ile okunur; sorgu yalnız sayar (toplam, son 7 ve 30 gün, e-postası gitmemiş), ad, telefon ve e-posta okunmaz. Wrangler'a giriş yoksa ya da `--no-site` verilirse bu bölüm "okunamadı" der ya da çıkmaz; geri kalan rakamlar yine yazılır.
- Seçilmeyenler: PostHog panosu (istemci olayları, engellenebilir, test botlarını ayırmaz); uygulama içinde moderatör ekranı gibi bir ekran (yeni ekran tasarım kapısından geçer, istenmedi); haftalık otomatik rapor (sır kullanan bir iş akışı ister, proje sahibinin onayıyla eklenebilir).
