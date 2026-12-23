# Firebase ile SMS girişi (köprü)

**Karar (proje sahibi, 16 ve 17 Aralık 2026):** Giriş SMS'ini Firebase gönderir; Netgsm ve Supabase'in yerleşik Twilio Verify'ı tek ayarla açılan yedek yol olarak kalır. Araştırma ve karşılaştırma: https://claude.ai/artifact/A1RoE7zUrSgfqW6Vx5tWg8

**Gerekçe:** Netgsm sözleşme ve "SKALL" başlığı için evrak istiyor; Firebase'de SMS başına 0,01 $ (Türkiye), günde ilk 10 ücretsiz, evrak yok. Ölçek büyüyüp şirket kurulunca Netgsm ana yol olabilir.

**Neden köprü:**

- Supabase üçüncü taraf girişi (tam Firebase Auth): kullanıcı kimliği uuid olmaktan çıkar; 159 `auth.uid()` ve 24 dosyada `auth.users` bağlantısı yeniden yazılırdı.
- Supabase özel OIDC (`signInWithIdToken`, `custom:`): Firebase numarayı `phone_number` adıyla verir, Supabase `phone` okur; `before_user_created` numarasız kaydı reddeder ve bugünkü hesaplar e-postayla eşleşmediği için yeni hesap açılırdı.
- Yönetici parolasıyla oturum: Supabase yönetici parola değişikliğinde kişinin bütün oturumlarını kapatır (`models.User.UpdatePassword`), kullanılamaz.

**Nasıl:** `login` fonksiyonu Firebase ID token'ını doğrular (Google'ın anahtarları, proje, `auth_time` son 10 dakika, yalnız `+905…`), `login_bridge_codes`'a numaranın HMAC anahtarıyla bir satır açar, Supabase'den kod ister (`signInWithOtp`). SMS kancası (`sms`) satırı görünce kodu oraya yazar ve SMS göndermez; `login` kodu okur, satırı siler, `verifyOtp` ile oturumu alır ve Firebase kullanıcısını siler. Hesap, `before_user_created` (Türk cep numarası, yasaklı numara), yasaklar ve oturumlar değişmez.

**Hangi giriş görünür:** `login { action: 'mode' }`; `LOGIN_MODE=firebase` ve `FIREBASE_PROJECT_ID` varsa `firebase`, yoksa `otp`. Varsayılan `otp`: bu değişiklik birleşince hiçbir şey değişmez.

**Uygulama (0.17.0, 17 Aralık):** telefon ekranı `login { action: 'mode' }`'a sorar; `firebase` ise kodu Firebase gönderir (`@react-native-firebase/auth` 26.4.2, `verifyPhoneNumber`; 27, Firebase Android 35'in Kotlin 2.4 ile derlenmiş kitaplığını istediği için uygulamanın Kotlin 2.1'iyle derlenmiyor), kod ekranı kodu Firebase'de doğrular, ID token'ı `login`'e verir ve dönen oturumu Supabase istemcisine koyar, sonra Firebase'den çıkar (`src/features/auth/firebaseLogin.ts`). Android SMS'i kendisi okursa ya da numarayı SMS'siz doğrularsa giriş kendiliğinden olur. iOS da aynı yoldadır (proje sahibi, 17 Aralık): `GoogleService-Info.plist` (EAS'ta `GOOGLE_SERVICE_INFO_PLIST`) varken build React Native Firebase'in eklentilerini ve Firebase'in Swift paketlerinin istediği dinamik framework'leri alır (`app.config.ts` → `firebaseIos`); iOS numarayı sessiz push'la (APNs anahtarı Firebase'e yüklü olmalı), olmazsa reCAPTCHA sayfasıyla doğrular, SMS'i hep gönderir. Dosya yokken iOS'ta Firebase bağlanmaz (`react-native.config.js`) ve kod girişi sürer; `google-services.json`'suz Android build de öyle. Mod sorusu cevapsız kalırsa Firebase'li telefon Firebase'i dener.

**Güvenlik (denetim, 17 Aralık):** bir Firebase girişi (uid ve `auth_time`) tek oturum açar (`login_used_signins`); köprü satırları numarayı `LOGIN_BRIDGE_KEY` sırrıyla HMAC'li anahtarla adlandırır; `LOGIN_MODE=firebase` iken kanca köprü dışındaki kod isteğine SMS göndermez; yerel test anahtarı ve kodu yalnız `FIREBASE_PROJECT_ID` tanımsız yerel yığında geçer.

**Yasak ve açık uç (23 Aralık):** yasaklı numara `login`'de, Firebase numarayı doğruladıktan sonra reddedilir; kod isteği sunucu anahtarıyla gider ve kodda kalan numaralar kodu `login { action: 'code' }` ile ister (`docs/decisions/giris-guvenligi.md`).

**Kabul edilen sınırlar:**

- Aynı numaraya 60 sn içinde ikinci giriş `rate_limited` alır (Supabase'in tekrar gönderim aralığı).
- Köprü girişleri Supabase'in saatlik SMS sınırına sayılır; panelde yükseltilir (`docs/OPS.md` → Firebase ile SMS girişi).
- Panelin test numaralarına kanca çağrılmaz; bu yüzden o numaralar (`OTP_TEST_PHONES`) ve inceleme hesabı (`REVIEW_PHONE`) Firebase açıkken de kod girişindedir (`login { mode, phone }`; proje sahibi, 17 Aralık: Firebase yalnız gerçek SMS için). Mod sorusu bir numaranın listede olup olmadığını söyler; listedekilerin kodu yine yalnız paneldedir. Bu yüzden üretimde liste boştur ve inceleme numarası tahmin edilemez seçilir (güvenlik denetimi, 17 Aralık).

**Yasal metinler (17 Aralık 2026):** KVKK aydınlatma metni ve gizlilik politikası Netgsm yerine Google'ı (Firebase Authentication, ABD) SMS ve numara doğrulama sağlayıcısı olarak sayar ve Google'ın numarayı kötüye kullanımı önlemek için kendi hizmetlerinde de kullandığını söyler. Onay sürümü `CURRENT_KVKK_VERSION = '2026-12-17'` (koşullar değişmedi); herkes yeni aydınlatma metnini bir kez görür. Netgsm yedek yolu (`SMS_PROVIDER`) yeniden açılırsa metinler de güncellenir. Google Cloud veri işleme ekinin Türkiye standart sözleşmesi ve 5 iş günü içinde Kurul'a bildirim proje sahibinin işidir.
