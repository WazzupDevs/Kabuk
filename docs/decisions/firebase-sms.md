# Firebase ile SMS girişi (köprü)

**Karar (proje sahibi, 16 ve 17 Aralık 2026):** Giriş SMS'ini Firebase gönderir; Netgsm ve Supabase'in yerleşik Twilio Verify'ı tek ayarla açılan yedek yol olarak kalır. Araştırma ve karşılaştırma: https://claude.ai/artifact/A1RoE7zUrSgfqW6Vx5tWg8

**Gerekçe:** Netgsm sözleşme ve "SKALL" başlığı için evrak istiyor; Firebase'de SMS başına 0,01 $ (Türkiye), günde ilk 10 ücretsiz, evrak yok. Ölçek büyüyüp şirket kurulunca Netgsm ana yol olabilir.

**Neden köprü:**

- Supabase üçüncü taraf girişi (tam Firebase Auth): kullanıcı kimliği uuid olmaktan çıkar; 159 `auth.uid()` ve 24 dosyada `auth.users` bağlantısı yeniden yazılırdı.
- Supabase özel OIDC (`signInWithIdToken`, `custom:`): Firebase numarayı `phone_number` adıyla verir, Supabase `phone` okur; `before_user_created` numarasız kaydı reddeder ve bugünkü hesaplar e-postayla eşleşmediği için yeni hesap açılırdı.
- Yönetici parolasıyla oturum: Supabase yönetici parola değişikliğinde kişinin bütün oturumlarını kapatır (`models.User.UpdatePassword`), kullanılamaz.

**Nasıl:** `login` fonksiyonu Firebase ID token'ını doğrular (Google'ın anahtarları, proje, `auth_time` son 10 dakika, yalnız `+905…`), `login_bridge_codes`'a numaranın SHA-256 anahtarıyla bir satır açar, Supabase'den kod ister (`signInWithOtp`). SMS kancası (`sms`) satırı görünce kodu oraya yazar ve SMS göndermez; `login` kodu okur, satırı siler, `verifyOtp` ile oturumu alır ve Firebase kullanıcısını siler. Hesap, `before_user_created` (Türk cep numarası, yasaklı numara), yasaklar ve oturumlar değişmez.

**Hangi giriş görünür:** `login { action: 'mode' }`; `LOGIN_MODE=firebase` ve `FIREBASE_PROJECT_ID` varsa `firebase`, yoksa `otp`. Varsayılan `otp`: bu değişiklik birleşince hiçbir şey değişmez.

**Kabul edilen sınırlar:**

- Aynı numaraya 60 sn içinde ikinci giriş `rate_limited` alır (Supabase'in tekrar gönderim aralığı).
- Köprü girişleri Supabase'in saatlik SMS sınırına sayılır; panelde yükseltilir (`docs/OPS.md` → Firebase ile SMS girişi).
- Panelin test numaralarına kanca çağrılmaz; Firebase yolunda o numaralar giremez (inceleme hesabı Firebase'in test numarasına taşınır).
