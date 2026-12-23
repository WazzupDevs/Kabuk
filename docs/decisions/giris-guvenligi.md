# Giriş güvenliği (23 Aralık 2026)

`supabase/` güvenlik taramasının giriş ve hesap bulguları. Proje sahibi yüksek ve orta bulguların düzeltilmesini istedi.

**Hesap numaranın sahibinindir.** Auth'un herkese açık kayıt ucu şifre de kabul eder ve onaylanmamış hesapta saklar. Başkasının numarasını şifreyle önceden kaydeden kişi, sahibi kodla girdikten sonra o şifreyle hesaba girebilirdi. `auth.users` tetikleyicisi (`private.guard_auth_user`) numara onaylandığı anda şifreyi siler; migration eski şifreleri ve şifreyle açılmış oturumları bir kez temizler. Yük testi hesapları şifresini her koşuda onaydan sonra yeniden alır.

**Hesabın numarası değişmez.** Uygulamada numara değiştirme yoktur, ama Auth'un ucu açıktı: kod eski numaraya gidiyordu (başkasının numarası alınabilirdi) ve yasaklanmadan önce numara değiştiren kişi yasağı boşa çıkarabilirdi. Tetikleyici değişikliği, SMS kancası da kodunu reddeder. Numara değiştirme ileride istenirse yeni numara Türk cep numarası ve yasak denetiminden geçer, eski numaraların hash'i hesapla birlikte tutulur.

**Yasak, kod doğrulanınca söylenir.** Kod istemek için uygulamanın açık anahtarı yeter; ret orada verildiğinde herkes bir numaranın yasaklı olduğunu öğrenebiliyordu. Artık kod isteği her Türk cep numarasında aynı yanıtı alır. Yasaklı numara, kod (Firebase'de ID token) numarayı kanıtladıktan sonra "Bu numarayla devam edilemiyor." görür. Bedeli: yasaklı numaraya da bir SMS gider ve `auth.users`'ta onaylanmamış bir satır kalır (başkasının yarım bıraktığı girişte olduğu gibi).

**Auth'un açık ucu captcha ile kapanır (panel, proje sahibi).** Açık uçtan yabancı biri saatlik SMS sınırını tüketebilir ve `create_user=false` ile bir numaranın hesabı olup olmadığını öğrenebilir. Bunu kod düzeltemez: yanıtı Auth verir. Firebase modunda uygulama o uca hiç gitmez; kodu `login` fonksiyonu sunucu anahtarıyla ister ve Auth bu anahtardan captcha istemez. Test numaraları ve inceleme hesabı da kodu `login { action: 'code' }` ile ister. Böylece panelde captcha açılınca uç yabancılara kapanır, uygulamada captcha görünmez. Adımlar: `docs/OPS.md` → "Auth'un açık ucunu kapatmak".

**Kalan sınır:** `LOGIN_MODE` tanımsızken (kod girişi) uygulama kodu doğrudan Auth'tan ister. Captcha o modda açılamaz; saatlik sınırın tüketilmesi ve hesap sorgusu açık kalır. Captcha açıkken de girişli bir hesap numara değiştirme isteğiyle saatlik SMS sayacını düşürebilir (istek reddedilir, SMS gitmez); bu yüzden saatlik sınır yüksek tutulur ve `over_sms_send_rate_limit` hatası Auth günlüğünde izlenir.
