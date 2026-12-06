# Google Play kapalı test kontrol listesi

skall'ı Google Play'de **kapalı test** kanalına çıkarmak için Play Console'da yapılacaklar. Hesap ve panel adımlarını proje sahibi yapar. Metinler `docs/store/listing-tr.md`'de, yasal taslaklar `docs/legal/`'da.

## 0. Build

- `apps/mobile/eas.json` → `production` profili **AAB** üretir: `"android": { "buildType": "app-bundle" }`.
  - Alan eklenmeden önce de varsayılan AAB'ydi. eas-cli 24.8.0, `buildType` verilmemişse yalnızca `distribution: "internal"` profillerini APK yapıyor (`build/android/prepareJob.js`). `production`'da bu alan yok. Belirsizlik kalmasın diye açıkça yazıldı.
- Build: `cd apps/mobile && pnpm dlx eas-cli build --platform android --profile production`.
  - EAS ortamında `production` için de `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` tanımlı olmalı (CLAUDE.md → "Test APK'sı", ortam adı `production`).
  - Push için `GOOGLE_SERVICES_JSON` dosya değişkeni gerekir.
- `versionCode`'u EAS yönetir (`appVersionSource: remote`, `autoIncrement`). İmzalama anahtarını (upload key) EAS üretir ve saklar.

## 1. Geliştirici hesabı

- [ ] Google Play Console geliştirici hesabı (tek seferlik ücret). Kimlik doğrulaması tamamlanmış olmalı.
- [ ] **Kişisel hesap kuralı:** Kasım 2023'ten sonra açılan kişisel geliştirici hesaplarında üretime çıkmadan önce kapalı testin **en az 12 test kullanıcısıyla, 14 gün kesintisiz** sürmesi gerekir. Kuruluş hesabında bu şart yoktur. Güncel koşul hesap açılırken Console'da gösterilir; bu oturumdan Google'ın yardım sayfalarına erişilemediği için doğrulanamadı.

## 2. Uygulamayı oluştur

- [ ] Console → **Uygulama oluştur**:
  - Ad: "skall: Mekanın Oyun Masası" (Play başlığı, en fazla 30 karakter; `docs/store/listing-tr.md`). Uygulamanın kendi adı `APP_NAME` = "skall".
  - Varsayılan dil: Türkçe.
  - Tür: Uygulama. Ücretsiz.
- [ ] Beyanlar: geliştirici program politikaları ve ABD ihracat yasaları.
- [ ] Paket adı ilk AAB yüklemesiyle sabitlenir: `app.kabuk.mobile`. Sonradan değiştirilemez.

## 3. Uygulama içeriği (Console → Politika → Uygulama içeriği)

Herkese açık sayfalar skall.world'de (`docs/OPS.md` → "Yasal sayfalar (skall.world)"): `https://skall.world/`. Veri sorumlusunun adı `legalEntity.ts`'e yazılana kadar sayfaların üstünde taslak notu durur; not kalkmadan Console'a girilmez (`docs/decisions/yasal-metinler.md`).

### 3.1 Gizlilik politikası

- [ ] URL: `https://skall.world/gizlilik-politikasi.html`. Uygulama aynı metni kendi içinde gösterir (Ayarlar → Gizlilik).

### 3.2 Hesap silme (Play şartı)

Kullanıcı hesabı olan her uygulama için iki şey gerekir: uygulama içinden silme ve **uygulamayı kurmadan kullanılabilen bir web bağlantısı**. Web sayfası uygulamanın adını anmalı, silme adımlarını anlatmalı, hangi verinin silinip hangisinin ne kadar saklandığını söylemelidir.

- [ ] Uygulama içi yol: Profil → Ayarlar (dişli) → Hesabımı sil → Sil. Hemen siler (`account/delete`: fotoğraflar, hesap ve bağlı bütün satırlar, PostHog kişi kaydı).
- [ ] Web bağlantısı: `https://skall.world/hesap-silme.html`. Uygulama içi adımlar, e-postayla talep (support@skall.world, en geç 30 gün), silinen veriler, saklananlar (şikayet kaydı 30 gün, banlanan numaranın özeti, hata kayıtları, yedekler).
- [ ] Console → Veri güvenliği → "Hesap silme" alanına bu URL girilir.
- E-postayla gelen talep: `pnpm admin:delete <userId>`. Uygulama içi silmeyle aynı sonuç: fotoğraflar, hesap ve bağlı bütün satırlar, PostHog kişi kaydı; ban yapmaz. Kullanıcı kimliği panelde Authentication → Users'ta numarayla bulunur.

### 3.3 Uygulama erişimi (inceleme ekibi için giriş)

**İnceleme hesabı:** üretim projesinde tek, kalıcı bir test numarası ve tahmin edilemez 6 haneli kod. Kod yalnızca Play Console → Uygulama erişimi alanına yazılır; repoda, CLAUDE.md'de ya da bir sohbette durmaz. Değiştirme adımları CLAUDE.md → "Üretim Supabase projesi" → "İnceleme hesabı".

**Konum:** check-in kampüsün sınırı içinde olmayı ister (50 m tolerans; sınırı olmayan mekanda 300 m); inceleme ekibi kampüste değildir. Bugün açık yerler: Sakarya Üniversitesi Esentepe Kampüsü ve İstanbul Gelişim Üniversitesi (Tower); pilot kafeler kapalı (`content/venues-*.json`). Play konuma bağlı erişimde konumdan bağımsız çalışan giriş bilgisi ister: inceleme numarası üretimde `REVIEW_PHONE` sırrına yazılır, o hesabın check-in'i sınır kontrolünü atlar (`docs/SPEC_V4.md` §4.Z; kurulum `.claude/skills/supabase-ops` → "İnceleme hesabı"). İnceleyen kişi kampüse check-in yapıp masa açabilir, lobiyi, mekan sohbetini ve akışı görebilir; oyunlar en az 3 telefon istediği için oyun akışı talimatta anlatılır, istenirse video eklenir.

- [ ] "Tüm işlevler ya da bazıları özel erişim gerektiriyor" seçilir, bir talimat eklenir:
  - Ad: `İnceleme hesabı / Review account`
  - Kullanıcı adı: inceleme numarası (`+90 …`), parola: 6 haneli kod
  - Diğer bilgiler (aşağıdaki metin; [video bağlantısı] doldurulur):

```
EN
Sign in: on the first screen tap "Başla", tick the two boxes (Terms, KVKK notice)
and tap "Devam et". Enter the phone number above (without +90 if it is
pre-filled) and tap "Kod gönder". No SMS is sent to this number; type the 6-digit
code above on the next screen. Then enter any name ("Devam"), a birth date of 18
or older (for example 01 01 1995, "Devam"), any gender ("Devam") and tap
"Fotoğrafsız bitir".

Location: the core feature works only on a partner campus (Sakarya University
Esentepe Campus, Sakarya; Istanbul Gelisim University, Istanbul). Checking in
needs the phone to be inside the campus boundary; the location is used once at
check-in and is never stored. Outside a venue you
can still use: Keşfet (venue list and map), a venue's page, Profil (name, photo,
bio), Ayarlar (legal texts, blocked tables, account deletion: Profil → gear icon
→ "Hesabımı sil") and Arkadaşlar.

The in-venue flow (check-in, opening the table to the lobby, another table
joining, a Sahtekar round at the merged table, ending the table, "Arkadaş
ekle", a direct message, blocking and reporting) is shown in this video:
[video link]

TR
Giriş: ilk ekranda "Başla"ya dokunun, iki onayı işaretleyip "Onayla ve devam
et"e dokunun. Yukarıdaki numarayı girip "Kod gönder"e dokunun. Bu numaraya SMS
gitmez; sonraki ekranda yukarıdaki 6 haneli kodu yazın. Ardından bir ad, 18 yaş
ve üzeri bir doğum tarihi ve bir cinsiyet girip "Fotoğrafsız bitir"e dokunun. Mekan içi akış yalnızca ortak bir kampüsün (Sakarya
Üniversitesi Esentepe, İstanbul Gelişim Üniversitesi) sınırı içinde çalışır; konum yalnızca check-in anında bir kez kullanılır ve
saklanmaz. Mekan dışında Keşfet, mekan sayfası, Profil, Ayarlar (hesap silme
dahil) ve Arkadaşlar kullanılabilir. Mekan içi akış videoda: [video bağlantısı]
```

- [ ] **Video çekim senaryosu** (3–4 dk, telefon ekran kaydı; Android'de Hızlı ayarlar → Ekran kaydı, sesli):
  1. Açık kampüslerden birinde, sınırın içinde. Oyun için en az **üç telefon** gerekir (açık oyunların en azı 3 kişi: Sahtekar, Kibrit); diğer telefonlar gerçek numaralarla açılmış hesaplardır (karşı masa botu üretim projesini reddeder).
  2. Uygulamayı aç, inceleme hesabıyla giriş yap. Kod ekranında kodu yazarken kaydı durdur ya da sonra kodu buzla; kod videoda görünmemeli.
  3. Başla → onaylar → telefon ve kod → ad, doğum tarihi, cinsiyet → "Fotoğrafsız bitir" → Keşfet (liste ve harita) → mekanın sayfası → "Buraya giriş yap" → konum rızası ve izin → kişi sayısı → "Masayı aç" → masa takma adı.
  4. Masa kartında "Lobiye aç" → alt sayfada "Lobiye aç". İkinci telefondan "Katıl" isteği gelir → "Kabul". Masa kartında "… geliyor" satırı; ikinci telefonun kartında "Kabul edildi, … masasının yanına git". İkinci telefon masaya gelir → iki telefonda kartın başına (masa adı) dokunulur.
  5. Birleşik masa (üçüncü telefon da katılmış): masa sahibi Sahtekar'ı başlatır → her telefon kendi kelimesini görür → ipuçları ve oylama → sonuç ekranı.
  6. "Masayı bitir" → iki telefonda "Masa bitti" ve karşı taraf satırında "Arkadaş ekle".
  7. "Arkadaş ekle" (iki taraf) → "Arkadaş oldunuz" → "Mesajlaş" → DM gönder ve al.
  8. Arkadaşlar → Geçmiş ve istekler → Diğer → "Şikayet et" ve "Engelle" pencerelerini göster (vazgeç).
  9. Profil → dişli → Ayarlar → "Hesabımı sil" onay penceresini göster (vazgeç).
  10. Yükle: YouTube'da **liste dışı** ya da Google Drive'da "bağlantıya sahip herkes". Bağlantıyı talimattaki [video bağlantısı] yerine yaz.
- Uygulama arayüzü değişince (tasarım, ad) video yeniden çekilir.

### 3.4 Reklamlar

- [ ] Uygulama reklam içermiyor: **Hayır**.

### 3.5 İçerik derecelendirmesi (IARC anketi)

- [ ] E-posta: support@skall.world. Kategori: **Sosyal ağ, forum ya da kullanıcı içeriği paylaşımı** (Social).
- [ ] Yanıtlar:

Yanıtlar `content/` taramasına göre (kartlar, mekan adları, takma adlar, sohbet kartları; küfür listesi hariç). Arama: alkol, bira, şarap, rakı, içki, bar, kokteyl…; tütün, sigara, nargile, puro, duman…; kumar, bahis, piyango, rulet, poker, okey, zar, jeton…

| İçerik          | Bulunan                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Alkol           | Kapsül Anlat kartı "Üzüm": yasaklı kelime "şarap" (1 kart, yalnızca kelime)                                                             |
| Tütün           | Kapsül Anlat kartı "Nargile": yasaklı kelimeler "tütün", "köz", "hortum", "kafe", "duman" (1 kart, yalnızca kelime)                     |
| Kumar           | Yasaklı kelime "piyango" ("Yılbaşı", "Şans" kartları); "zar" ("Şans"); "Okey" kartı ve "Kahvehane" kartında "okey" (taş oyunu, parasız) |
| Mekan adları    | 43 mekanın hepsi `amenity=cafe`; adlarda alkol, tütün ya da kumar geçmiyor. Nargile kafesi listede yok                                  |
| Takma adlar     | Eşleşme yok                                                                                                                             |
| Sohbet kartları | Eşleşme yok                                                                                                                             |

| Soru                                                                 | Yanıt    | Not                                                                       |
| -------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------- |
| Şiddet, kan, korku                                                   | Hayır    |                                                                           |
| Cinsel içerik, çıplaklık                                             | Hayır    | Kullanıcı içeriği filtrelenir ve şikayet edilebilir                       |
| Küfür, kaba dil (uygulamanın kendi içeriği)                          | Hayır    | Kartlar ve metinler temiz; kullanıcı mesajları küfür filtresinden geçer   |
| Alkol referansı                                                      | **Evet** | Yalnızca metin: "şarap" kelimesi. Tüketim gösterilmez, özendirilmez       |
| Tütün referansı                                                      | **Evet** | Yalnızca metin: "Nargile" kartı. Tüketim gösterilmez, özendirilmez        |
| Uyuşturucu                                                           | Hayır    |                                                                           |
| Kumar referansı                                                      | **Evet** | Yalnızca metin: "piyango", "zar", "okey". Anket "referans" soruyorsa Evet |
| Simüle kumar ya da gerçek parayla kumar                              | Hayır    | Oyunlarda para, bahis, ödül yok                                           |
| Kullanıcılar birbiriyle iletişim kurabilir ya da içerik paylaşabilir | **Evet** | Oda sohbeti, DM, profil (ad, fotoğraf, biyografi)                         |
| Kullanıcının konumu diğer kullanıcılarla paylaşılır                  | Hayır    | Konum saklanmaz, kimseye gösterilmez                                      |
| Dijital ürün satın alma                                              | Hayır    |                                                                           |
| Kişisel bilgilerin üçüncü kişilerle paylaşımı                        | Hayır    | Hizmet sağlayıcılar paylaşım sayılmaz                                     |

- İçerik değişince (`content/`) tarama yeniden yapılır ve tablo güncellenir.
- Beklenen sonuç: kullanıcı etkileşimi etiketiyle düşük yaş derecesi. Uygulamanın kendi 18+ şartı ayrıca hedef kitleyle ve kayıttaki doğum tarihiyle uygulanır.

### 3.6 Hedef kitle ve içerik

- [ ] Hedef yaş grupları: yalnızca **18 ve üzeri**. v3 (Kabuk v1): uygulama içi yaş kapısı beyan kutusu değil, kayıtta zorunlu doğum tarihidir; 18 yaş altına hesap açılmaz ve hiçbir veri tutulmaz (`docs/SPEC_V3.md` §3).
- [ ] Uygulama çocukların ilgisini çekebilir mi: **Hayır**. Aileler programı: yok.

### 3.7 Veri güvenliği formu (v2 veri türleri)

Tanım: cihazdan çıkan her veri "toplanan" sayılır; hizmet sağlayıcıya (Supabase, Twilio, Expo/FCM, PostHog, Sentry) aktarım "paylaşım" sayılmaz. Tablonun kaynağı `docs/store/listing-tr.md` → "Veri güvenliği".

- [ ] Genel sorular:
  - Uygulama kullanıcı verisi topluyor ya da paylaşıyor mu: **Evet**.
  - Veriler aktarımda şifreleniyor mu: **Evet** (HTTPS/TLS).
  - Kullanıcı verilerinin silinmesini isteyebilir mi: **Evet** (uygulama içi ve §3.2'deki web bağlantısı).
- [ ] Veri türleri (hepsinde "Paylaşılıyor: Hayır"):

| Play kategorisi → tür                                             | Neyimiz                                                  | Zorunlu mu             | Anlık işlenip atılıyor mu | Amaç                                                         |
| ----------------------------------------------------------------- | -------------------------------------------------------- | ---------------------- | ------------------------- | ------------------------------------------------------------ |
| Konum → Kesin konum                                               | Check-in ve Semte Git anındaki koordinat                 | Evet (check-in)        | **Evet**, saklanmaz       | Uygulama işlevi                                              |
| Konum → Yaklaşık konum                                            | Semt (yalnız Semte Git; koordinat değil, kimseye gitmez) | Hayır                  | Hayır                     | Uygulama işlevi                                              |
| Kişisel bilgiler → Telefon numarası                               | Giriş numarası                                           | Evet                   | Hayır                     | Hesap yönetimi, uygulama işlevi, dolandırıcılık önleme (ban) |
| Kişisel bilgiler → Ad                                             | Görünen ad                                               | Evet (kayıtta zorunlu) | Hayır                     | Uygulama işlevi                                              |
| Kişisel bilgiler → Diğer bilgiler                                 | Doğum tarihi (kimseye gösterilmez, yalnız yaş gider)     | Evet (kayıtta zorunlu) | Hayır                     | Uygulama işlevi, güvenlik (18 yaş sınırı)                    |
| Kişisel bilgiler → Diğer bilgiler                                 | Cinsiyet (kimseye gösterilmez, analitiğe gitmez)         | Evet (kayıtta zorunlu) | Hayır                     | Uygulama işlevi (anonim adın öneki)                          |
| Kişisel bilgiler → Kullanıcı kimlikleri                           | Hesap kimliği (analitik ve hata kayıtları)               | Evet                   | Hayır                     | Uygulama işlevi, analitik                                    |
| Fotoğraflar ve videolar → Fotoğraflar                             | Profil fotoğrafı ve kapağı (metadata silinir)            | Hayır                  | Hayır                     | Uygulama işlevi                                              |
| Mesajlar → Diğer uygulama içi mesajlar                            | Masa, mekan (24 saat) ve semt sohbeti (gece yarısı), DM  | Hayır                  | Hayır                     | Uygulama işlevi, güvenlik (şikayet kopyası)                  |
| Uygulama etkinliği → Uygulama etkileşimleri                       | Analitik olayları (PostHog)                              | Evet                   | Hayır                     | Analitik                                                     |
| Uygulama etkinliği → Diğer kullanıcı içeriği                      | Biyografi, mekan akışı gönderileri (yazarı silene kadar) | Hayır                  | Hayır                     | Uygulama işlevi                                              |
| Uygulama etkinliği → Diğer işlemler                               | Oyun geçmişi, arkadaşlık, tanışma cevabı, masa daveti    | Evet                   | Hayır                     | Uygulama işlevi                                              |
| Uygulama bilgileri ve performansı → Kilitlenme günlükleri, Teşhis | Sentry hata raporları (telefon, konum, metin silinir)    | Evet                   | Hayır                     | Analitik (hata giderme)                                      |
| Cihaz ya da diğer kimlikler                                       | Push token                                               | Hayır (bildirim izni)  | Hayır                     | Uygulama işlevi                                              |

- **Düzeltme:** önceki taslakta konum "toplanmıyor" yazıyordu. Play tanımında cihazdan sunucuya giden koordinat toplanmış sayılır; doğru yanıt "Toplanıyor, anlık işleniyor (ephemeral), saklanmıyor"dur. `listing-tr.md` de düzeltildi.
- Semte Git (`docs/SPEC_V4.md` §4.V) üretimde açık: Kesin konumda Semte Git koordinatı, Yaklaşık konum (semt) ve semt sohbeti tabloda (6 Aralık). App Store'da karşılığı Coarse Location (App Functionality, Linked).
- Takip (tracking) ve reklam: yok.

### 3.8 Diğer beyanlar

- [ ] Haber uygulaması, COVID-19, devlet, finans, sağlık: **Hayır**.
- [ ] Çocuk güvenliği standartları (Sosyal kategorisi için zorunlu): yayımlanan standartların bağlantısı `https://skall.world/cocuk-guvenligi.html`; uygulama içi bildirim yolu var (Şikayet et, Hesap → İletişim); çocuk güvenliği iletişim noktası olarak proje sahibinin adı ve `support@skall.world` girilir; çocuk güvenliği yasalarına uyum beyan edilir.

## 4. Mağaza girişi (Console → Büyüme → Mağaza varlığı)

- [ ] Kısa ve uzun açıklama: `docs/store/listing-tr.md`. v2 özellikleri (Keşfet, profil, arkadaşlar, Kapsül Anlat) eklenince güncellenir.
- [ ] Uygulama simgesi 512×512, öne çıkan grafik 1024×500.
- [ ] Telefon ekran görüntüleri: `pnpm store:screenshots <E2E ekran görüntüsü klasörü>` → `dist/store-screenshots/phone-01.png` … (1080×1920, 9:16; seçim ve başlıklar `docs/store/screenshots.json`). Play en az 2, öne çıkarılmak için en az 4 ister; 6 üretilir. Marka teması ya da uygulama adı değişince yeniden üretilir. E2E emülatörü 320×640 çektiği için görüntüler büyütülmüş ve yumuşak; mağaza için yüksek çözünürlüklü bir emülatörle çekilmeli.
- [ ] Kategori: Sosyal. İletişim e-postası.

## 5. Kapalı test kanalı (Console → Test → Kapalı test)

- [ ] Kanal oluştur (ör. "Alfa"). Ülke: Türkiye.
- [ ] **Test kullanıcıları:** e-posta listesi ya da bir Google Grubu. Kişisel hesap kuralı için en az 12 kişi (§1).
- [ ] **İlk sürüm:**
  - Production AAB'yi Console'dan **elle** yükle. Google Play API ile ilk yükleme yapılamaz; `eas submit` ancak uygulama bir kez elle yüklendikten sonra çalışır.
  - Sürüm notu yaz, incelemeye gönder.
- [ ] İnceleme geçince test katılım bağlantısını test kullanıcılarına gönder. Kullanıcı bağlantıdan katılır ve uygulamayı Play'den kurar.
- [ ] Sonraki sürümler için (isteğe bağlı): Google Cloud'da servis hesabı aç, anahtarını EAS'a yükle (repoya değil), Console → Kullanıcılar ve izinler'den yetki ver. Sonra `pnpm dlx eas-cli submit --platform android --profile production` kullanılabilir (`eas.json` → `submit.production.android.track`; kapalı test için `alpha` ya da kanal adı).

## 6. Kapalı test sürerken OTA (expo-updates)

- **Politika:** Google Play Geliştirici Programı Politikaları → "Cihaz ve Ağ Kötüye Kullanımı" (Device and Network Abuse): https://support.google.com/googleplay/android-developer/answer/9888379
  - Play'den dağıtılan bir uygulama kendini Play'in güncelleme mekanizması dışında değiştiremez, güncelleyemez; Play dışından çalıştırılabilir kod (dex, JAR, .so) indiremez.
  - Kural, bir sanal makinede ya da yorumlayıcıda çalışan ve Android API'lerine dolaylı erişen koda (ör. JavaScript) uygulanmaz.
  - Çalışma anında yüklenen yorumlanan kodun Play politikalarını ihlal etmemesi gerekir.
  - Bu metin bu oturumda yeniden okunamadı (`support.google.com` ağ politikasınca engelli). Yukarıdaki özet politikanın bilinen hâlinden. Yayından önce proje sahibi güncel metni kontrol etmeli.
- **Uygulamaya etkisi:**
  - `eas update` yalnızca JS paketi ve varlık (asset) gönderir; native kod göndermez. Bu yüzden istisna kapsamındadır. Expo da EAS Update'in mağaza kurallarıyla uyumlu kullanımını bu çerçevede anlatır: https://docs.expo.dev/eas-update/introduction/ (bu oturumda erişilemedi).
  - `runtimeVersion` `app.json`'daki `version`'dır: native değişiklik içeren her sürümde `version` artırılır (CLAUDE.md, PR şablonu), bu yüzden o değişikliğe dayanan bir güncelleme eski build'lere gitmez; yeni native kod her zaman Play'e yüklenen yeni bir AAB ile gelir.
  - **Sınır:** OTA, incelemeden geçmiş uygulamanın amacını ya da Veri güvenliği formunda beyan edilmemiş veri toplamayı değiştirmek için kullanılmaz. v2 adımları yeni veri türleri getiriyor (profil fotoğrafı, DM). Bu adımlar OTA ile gitse bile **önce** Veri güvenliği formu ve gizlilik politikası güncellenir.
- Kapalı test kanalı `production` kanalını dinleyen production build'i kullanır: `eas update --channel production`. Test APK'ları `preview` kanalını dinler.

## 7. Durum

| Adım                                     | Durum                                                                                                                                  |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| AAB profili                              | Hazır (`eas.json`)                                                                                                                     |
| Gizlilik politikası ve web silme sayfası | Taslak sayfalar hazır (skall.world, Cloudflare Pages); iletişim support@skall.world; veri sorumlusu bilgisi ve hukuki kontrol bekliyor |
| E-postayla silme talebini işleme         | `admin:delete`                                                                                                                         |
| İnceleme erişimi                         | Kalıcı inceleme hesabı ve video (§3.3); video çekilecek                                                                                |
| Veri güvenliği, IARC, hedef kitle        | Yanıtlar hazır (§3.5–3.7); Console'da doldurulacak                                                                                     |
| Telefon ekran görüntüleri                | Script hazır; tasarım ve ad sonrası yüksek çözünürlükle yeniden                                                                        |
| Test kullanıcıları (12+)                 | Proje sahibi                                                                                                                           |
