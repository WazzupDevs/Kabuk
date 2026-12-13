# İlerleme

## Devir notu (7 Aralık 2026): üretimin hâli

- Üretim: Google Play'de 0.16.0 etkin, `MIN_APP_BUILD` 33, 0.12 kullanılmıyor (proje sahibi). Kapsül karakterler sayfası kaldırıldı (WazzupDevs/Kabuk#801) ve production kanalına OTA ile gönderildi.

## Devir notu (6 Aralık 2026, gece): revizeler PR'da, sıradaki build işleri

- Proje sahibi (6 Aralık 03:50): "yaptığımız her şeyi commitle ve pr aç, yeni build için seçtiğim her şeyi uygula, uyandığımda build dahil her şey hazır olsun; onay gerektiren her şeyi şimdiden onaylıyorum". Onay bu gecenin PR'larını kapsar (kural 4'ü değiştiren revize PR'ı dahil); üretim yayını yine proje sahibinin.
- Sıra: (1) `sohbet-flashlist` dalındaki revizeler tek PR (FlashList, açık tema beyaz, Lucide, sohbet balonları, geçmiş yüzleri + iki migration, set kartı ve vitrin Skia'da), `guvenlik`, `ci`, birleştir. (2) main'den `build-016` dalı: aşağıdaki "Sıradaki build'de toplananlar" maddeleri, `version` 0.16.0. (3) preview build (geçici `.easignore`), 16 KB denetimi.
- Durum (6 Aralık sabah): revizeler main'de (WazzupDevs/Kabuk#794). `build-016` (0.16.0): MMKV (`lib/kv.ts`), NetInfo ("Bağlantı yok" şeridi ağ gidince hemen), `modules/skall-auth` (SMS kodu okuma, Play Integrity belirteci), konuşma kısayolları ve DM ön okuması (`skall-push`), başlangıç profili (`assets/baseline-prof.txt`). Yerel release derlemesi emülatörde açıldı (MMKV yüklendi, çökme yok).
- **0.16.0 build alındı** (6 Aralık, preview, versionCode 32; WazzupDevs/Kabuk#795 main'de): 16 KB denetimi geçti (64 bit kitaplıkların hepsi hizalı), başlangıç profili APK'da. Telefonda denenecek: açılış, Mesajlar ve DM (önbellek taşıması), uçak modunda "Bağlantı yok" şeridi, DM bildirimi ve uzun basışta konuşma kısayolu. Sırada, build istemeyen onaylılar: DM gönderim kuyruğu, bulanık ön izleme, Sentry alarmı, bütün sohbetlerde taslak.
- Proje sahibinin yapacakları: üretimde `SMS_APP_HASH` (Play imza sertifikasından; `docs/OPS.md` → SMS kodunu otomatik okuma) ve Netgsm şablonu; Play Integrity için Play Console'u Google Cloud projesine bağlamak (sunucu denetimi ondan sonra ayrı iş). Yapılmayanlar: balon ve paylaş menüsünde kişi (yeni ekran ve davranış ister), kapalı uygulamada ön indirme (bildirim metni dışında mesaj telefona inmez), "Bağlanıyor…" görünüşü (var olan şerit kullanıldı).

## Devir notu (3 Aralık 2026): telefon bildirimleri, beş paket

- **0.13.0 build alındı** (3 Aralık, preview, versionCode 28): bildirimler P1–P4, uygulama simgesi A, simge kısayolları, geri hareketi önizlemesi (#778, SPEC §4.AC). Telefonda denenecek: bildirimlerin görünüşü ve düğmeleri, kısayollar, her ekranın geri davranışı. Eski sürümleri kapatmak (`MIN_APP_BUILD=28`) ve P5 proje sahibinin kararıyla.
- **0.13.0'da geri tuşu her ekranda uygulamadan çıktı** (proje sahibi, 3 Aralık): geri hareketi önizlemesi (`android.predictiveBackGestureEnabled`) açıkken Android 13–15 `onBackPressed`'i çağırmaz; React Native 0.86 kendi geri yolunu (`OnBackPressedDispatcher`) yalnız Android 16'da kurar (`ReactActivity` → `isAtLeastTargetSdk36`), bu yüzden geri tuşu uygulamayı kapattı. 0.14.0'da kapatıldı. Açmanın görünür faydası da yok: React Native geri olayını her zaman tuttuğu için ana ekrana dönüş önizlemesi çizilmez.
- Karar `docs/decisions/bildirimler.md`, pano `docs/design/yeni-arayuz/project/Bildirimler.dc.html` (simgeler D takımı). Kural 4'ün ifade cümlesinin değişmesini proje sahibi kabul etti; kuralı değiştiren PR yine sohbetteki "onaylandı"yla birleşir. Yalnız Android; anonim istekçide fotoğraf yerine yalnız simge (kapsül Kotlin'de çizilemez).
- P1 sunucu temeli **tamamlandı** (WazzupDevs/Kabuk#773, 3 Aralık; main'de ve dev projesinde, §4.AB): `push_devices` (cihaz anahtarı, hash), `push_outbox`, yeni `push` fonksiyonu (`fetch`, `ack`, `reply`, `read`, `respond`), `_shared/push.ts` v2 cihaza içeriksiz veri yükü `{v:2, kind}` ve eski cihaza bugünkü push, `pure/push.ts` metinleri (kim ve ne, kilit metni), `inbox.ts` ve `rooms` yeni yola; `guvenlik`.
- P2 akış: WazzupDevs/Kabuk#775, `ci` yeşil, kural 4 ve 10'u değiştirdiği için proje sahibinin "onaylandı"sını bekliyor. Yanıt, yanıta yanıt, alıntı ve ifade sahibine (mekandayken; sessize alınan, engel ve kendisi elenir; ifade kartı 15 dk'da bir, öncekinin yerine), sahibe özel `venue-feed/reactions`; engel iki yönlü ifadeleri siler (ertelenmiş tetikleyici); `guvenlik` bulguları kapandı.
- P3 native: WazzupDevs/Kabuk#776, `modules/skall-push` (beş kanal, MessagingStyle, InboxStyle, publicVersion, timeoutAfter, RemoteInput ve düğmeler), D takımı simgeleri, `version` 0.13.0. expo-notifications hazır paket geldiği için Maven koordinatından bağlanır. Build proje sahibinin.
- P4 JS: WazzupDevs/Kabuk#777 (P2 ve P3 üstüne yığılı): `skallPush.ts` (format 2 kaydı, cihaz anahtarı), `push-open` yönlendirmesi, açık DM ve gönderinin grubu bastırılır, Ayarlar'da "Akış". Açık: ifade listesi ekranı Atölye'de taslak ve onay bekliyor (sunucusu P2'de hazır). P5 zorunlu güncellemeden sonra eski push yolu kalkar.

## Devir notu (28 Kasım 2026): oyun yeniden tasarımları, sıra Krot'ta

- Dal `ekran-revizeleri-26-kasim`, PR yok (topluca açılacak). Vampir Köylü çizgi köy (K-91, e1e2b6f6c) ve Signum fırtınalı liman + iki oyunun hareketli logosu (K-92, b91c26336) commit'li; Signum telefonda henüz "olmuş" almadı.
- Yordam her oyunda aynı: yapıtta (Design tuvali) ekranlar → onay → ChatGPT katman istemleri (ortak stil paragrafı, şeffaf zemin) → görseller sharp ile temizlenip `assets/<oyun>/cizgi/` → `tuval-aktarim` → görsel kapı fikstürü (`oyun/<oyun>/<hâl>`) ve emülatör. Ortak parçalar: `motion/VampirMotion.tsx`, `motion/GameLogo.tsx`, `motion/StormMotion.tsx`. Her oyunun kendi teması olabilir (mor zorunlu değil).
- Sıradaki oyun Krot (Sahtekar); proje sahibi seçti, henüz başlanmadı.
- PR'dan önce: Süsle (`profile/capsule.tsx`) motionGuard hatası; vampir ve signum kapsam satırları görüntüyle doğrulanacak. Kökteki `store-screenshots*.zip` gizli içerik kapısını durduruyor (bu işin değil). `aksesuar-karti.html` ve `assets/riso/venue-peek.webp` commit'lenmez.

## Devir notu (27 Kasım 2026, akşam): Semte Git üretimde, sıradaki App Store

- Geçit havuzu, Skall Semti ve Skall Üniversitesi main'de (#761 sunucu, #762 uygulama) ve üretimde (migration, fonksiyonlar, 131 soruluk havuz, OTA). Açık: haritada Skall Üniversitesi'nin iğnesi skall işareti değil (GL katmanına ayrı resim), ekranlar cihazda denetlenmedi.
- Sentry MASA-G (ANR, 1 kez, OPPO CPH2727 Android 16): SVG yerleşim olayı çizim sırasında Reanimated'ın `ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS` yolunda hata atıp günlüğe yazarken ana iş parçacığı takıldı. Tekrarlarsa: bayrak ya da Reanimated sürümü, yeni build'de.
- Kaupholl üretimde 0 soruyla açık (proje sahibine soruldu: kapatılsın mı). Yeni build (logo) ilk açılıştaki eski kod sorununu da çözer. CLI üretime bağlı; dev'e dönerken `supabase link --project-ref kphwbpqxhugrpoicmski`.
- Sıradaki: App Store (`eas build --platform ios --profile production`, `docs/store/IOS_TESTFLIGHT.md`), kapalı testte 12 testçi / 14 gün, `pnpm ota:production`'ın Windows yol hatası.

## Devir notu (26 Kasım 2026, sabah): ekran revizeleri tek PR'da

- Bu PR: Yeni mesaj sayfası (Atölye `newMessageSheet` B), Mekana dön oku, Keşfet'in "Keşfet" başlığı ve Mekan | Semt sekmeleri (`docs/decisions/kesfet-sekmeler.md`, SPEC_V4 §4.V Giriş), şehir satırı tek satır, anahtarların kayması basınca başlar ve sekme sayfaları bir kez kurulup hazır bekler (`components/TabPane.tsx`), hediye paketlerinde ProgressPill (yalnız Bronz) ve ışın patlaması zemini (`features/gifts/PackBackdrop.tsx`).
- Koyu tema hediye zemininde ve sekmelerin akıcılığı telefonda bakılmadı; Aktiviteler ve Profil'in sekme geçişi açılıp görülmedi. Aktiviteler'in hediye kartında eski üç parçalı çubuk duruyor (sorulacak).
- Ekran açılışlarının gerçek (release) sürümde telefonda ölçülmesi önerildi, ayrı iş; dev'de paketlerin hepsi açık (7 Kasım kararı), üretimde yalnız Bronz.
- Çalışma kuralı aynı; PR'lar topluca açılır (her "olmuş" commit, PR proje sahibi isteyince).

## Devir notu (25 Kasım 2026, akşam): ekran revizesi sürüyor

- Keşfet, Mekan, Mesajlar ve DM revizeleri main'de (#751; DM'de dakikada 60 mesaj sınırı #752); Profil ailesinin görsel kapı durumları #753'te. Dev'e sunucu ve OTA `da53e77b` (runtime 0.12.0) gitti; otomatik OTA `app.config.ts` yüzünden bekletiliyor, gerekirse deploy-dev elle `force_ota` ile.
- Sıradaki ekranı proje sahibi seçer (eski notlardaki "sıra Profil'de" geçersiz).
- Açık: haritada pinler boş beyaz daire; boş Keşfet görüntülerinde sekme çubuğu yok (proje sahibine soruldu, cevap yok). Koyu tema ve gerçek telefon bakılmadı.
- Çalışma kuralı aynı: önce emülatör görüntüsü panoyla yan yana, revize, "emülatörden bakın", "olmuş"tan sonra `pnpm check` ve commit; başka ekrana sormadan dokunulmaz.

## Devir notu (21 Kasım 2026, sabah): kapsül aksesuarları yenileniyor, yeni oturumda başlanacak

- Proje sahibinin kararı (21 Kasım): eski 67 aksesuar **tamamen silinir** (katalog, çizimler `theme/capsuleAccessories.ts`, `gift_accessories`, `user_accessories`, kapsüllere takılı `x:` parçaları; yeni migration, üretime uygulaması proje sahibinin). Yerine aksesuar tuvalinin (https://claude.ai/artifact/4eZ83Hemwr3m9qtU2HBubw, "skall aksesuarlar"; kurallar `project/Main.dc.html`) **bütün setleri**, sohbet balonları dahil, tuvale sadık: 45 set (Sıradan, Nadir, Destansı, Efsanevi; Elf ve Ninja yeniden çizilmiş), 3 Özel beta seti (Luna, Terra, Sol; "ilk kullanıcılara özel"), Efsanevi setlerin balonları, dış giyim (7. katman, `DisGiyim`, `DisGiyimEfsanevi`). Silme ve yeni katalog aynı pakette (boş katalogda paket açılmaz).
- Tuvalin parçaları uygulamanın kapsülüyle aynı 100 birimlik kutuda (gövde x 24–76, üst 22; vizör 35–55,4): her parçanın SVG'sinden kapsülün kendi öğeleri ayıklanıp `art` / `skin` / `back` otomatik çıkarılabilir; yuvalar Baş h, Göz e, Yüz f, Ağız m, Gövde n, Renk c. Önce `mimar` planı (beta setlerinin dağıtımı ve dış giyim katmanı ürün belgesinde yok: proje sahibine tek soru), sonra paket paket.
- Çalışma ağacında onay bekleyen iş (commit'lenmedi): Profil → "Kapsülün | Gönderiler" sekmesi ve `venue-feed { action: 'mine' }` (migration `20261225090000_venue_feed_mine.sql`, `OwnPosts.tsx`, §4.Y "Gönderilerim"); dev projesinde yayında olmadığı için sekme hata hâli gösteriyor; entegrasyon testi Docker yokluğundan koşulmadı. Profil revizeleri `1f94b3eb0`, `cfa1b40b4` (GERİAL bunu geri alır), `c1dab9bb4`.
- Bilgisayar ağı değişti: telefon kod sunucusuna `http://10.23.158.220:8081` ile bağlanır; emülatör `adb reverse tcp:8081 tcp:8081` ve `exp+masa://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`.

## Devir notu (21 Kasım 2026): ekran ekran revize sürüyor, sıra Profil'de

- Dal `kesfet` (`temel`'in üstünde, yerel; GitHub'a gönderilmedi, giriş bu bilgisayarda yok). Kayıtlı ve onaylı: Keşfet (bilet satırları `VenueTicket`, kısa ad `shortName.ts`, rota ikonu), harita (lejant ve düğmeler kart yokken sekme çubuğunun üstünde, bilgi düğmesi, + ve −), Aktiviteler (hediye kartı Etkinlikler'in ilk kartı 148, etkinlik kartı aynı boy, geliştirme sürümünde örnek etkinlikler), sekme çubuğu (çizgi ikonlar, yazısız, yuvarlak hap). `pnpm check` temiz (4344 test).
- Çalışma kuralı (proje sahibi, 20 Kasım; bellekte `gorsel-revizede-once-goster`): her yeni ekranda önce emülatör görüntüsü ile tuval panoları yan yana gönderilir (`node C:\dev\tools\yanyana.mjs <cikti> "Etiket=dosya" "Etiket=pano:PanoAdi"`); revize gelince değişiklik yapılır, hiçbir kontrol beklenmeden "emülatörden bakın" yazılır, emülatöre dokunulmaz; "olmuş"tan sonra tek `pnpm check` (üst üste koşturma) ve commit. Ortak bileşenlere proje sahibi istemedikçe dokunulmaz.
- Sıradaki: Profil (kıyas resmi gönderildi, revize bekleniyor; #747 profil işi `refs/pull/747/head`'de bekliyor, alınmadı), sonra Mesajlar, Mekan ve kalan ekranlar.
- Açık: haritada pin resimleri ve bütün harita yazıları emülatörde çizilmiyor (beş deneme tutmadı, geri alındı; telefonda bakılmadı). Oyun ve kayıt ekranları yeni yazıyla hiç görülmedi. Koyu tema ve 320 dp görülmedi.
- Tuzaklar: Metro kapanınca uygulama açılış listesinde kalır (terminalde `metro.ps1`, sonra uygulamayı yeniden başlat; sunucu satırı y ≈ 525); `capIcons` üretimi Windows'ta betiğin kendi ana bloğuyla çalışmaz (`node --experimental-strip-types -e "import('./scripts/sistem/capIcons.ts')..."`); ikon çizimi değişince uygulama yeniden başlatılır.

## Devir notu (20 Kasım 2026, gece yarısı): ekran revizesi başladı, Keşfet

- Ortak temel bitti (`temel` dalı; aşağıdaki not). Ekran revizesi ekran ekran yürüyor: her ekran kendi dalında (`temel`'in üstünde), önce varsa bekleyen işi alınır, emülatörde panoyla yan yana bakılır (`node C:\dev\tools\karsilastir.mjs <Pano> acik <durum>`), boşluklar ölçeğe çekilir.
- Keşfet (`kesfet` dalı): #745'in işi (kaydırılmış hâl, çip satırı, harita, semt kartı) temelin üstüne alındı; şerit başlığı kalın, bölüm etiketi her yerde gri (`T` → `sectionHead`), `theme/explore.ts`'te 19 boşluk ölçekte. Liste ve kaydırılmış hâl panoyla örtüşüyor.
- Keşfet'te açık: haritada pinlerin içi (mekân resmi) ve pin altındaki adlar emülatörde çizilmiyor (harita ve pin halkaları geliyor; #745 bu katmanlara dokunmadı, telefonda bakılmadı). Koyu tema, arama, boş hâl ve mekân sayfası görülmedi.
- Tuzaklar: görsel kapı durumları (`masa:///gorsel?...`) uygulamayı çevrimdışı moda alır, normal kullanıma dönmek için uygulamayı yeniden başlat; Metro dal değiştirirken dosya anlık kaybolunca çöküyor (yeniden başlat); geliştirici listesinde sunucu satırı artık üstte (y ≈ 525).

## Devir notu (20 Kasım 2026, gece): ortak temelin kalıcılaştırması, ilk yarı

- Yapıldı (`docs/decisions/temel.md` → Kalıcılaştırma): yazıda otomatik yuvarlama kalktı (`TYPE_SCALE`, `auraKit.test.ts`), sekiz ikonun kaynak çizimi eşitlendi, boy ve yazı testleri yeni değerlerde, deneme önizleme sayfaları kaldırıldı, CLAUDE.md ve `iskelet.md` güncellendi.
- `pnpm check` Windows'ta artık geçiyor (yol ayracı ve zaman aşımı düzeldi; 4326 test). Koşu `deno.lock`'u değiştiriyor: commit'ten önce `git checkout -- deno.lock`.
- Yazı adları 21 temel stile bağlandı (`auraKit.ts` → `BASE`; 36 kullanılmayan ad silindi). Bu görünüşü değiştirdi (800 → 700, satır yükseklikleri, harf aralığı); emülatörde yalnız dört sekmeye açık temada bakıldı, proje sahibi henüz görmedi.
- Tek bileşene indi: `Segmented` silindi (`Seg` tek boy), `Btn` iki boy artı `bar`, `Input` tek görünüş, tam sayfa boş hâl `EmptyState` → `page` ile ortada (Mesajlar'ın boş hâli 41 dp aşağı indi). Proje sahibi yazı görünüşünü dört sekmede onayladı; bu parçaları henüz görmedi.
- Yazı tipi kararı (proje sahibi, 20 Kasım): başlıklar Bricolage Grotesque 700, kalan metin telefonun yazısı (`temel.md` → Yazı tipi kararı). Kit, eski yazı sistemi ve sekme çubuğu çevrildi; oyunların ve kaydın kendi yazı dosyaları Plus Jakarta Sans'ta kaldı. Yeni paket eklendi: kod sunucusu yeniden başlatılmadan görmez.
- Köşe beş değere çekildi (ortak tema dosyaları; `RADIUS_SCALE`), boşluk ölçeği kural olarak yazıldı ve ekran revizesinde uygulanacak (proje sahibi ikisini de onayladı). Renkler ortak listeye inmedi: ekran revizesinde ekran ekran.
- Oyun ve kayıt yazı dosyaları da aynı kurala bağlandı (`theme/typeFace.ts`); Kinshi kelimesi ve skoru, Signum karosu ve Kaupholl tahmin alanı ölçü yüzünden Plus Jakarta Sans'ta. Oyun ve kayıt ekranları emülatörde görülmedi.
- Ortak temel bitti sayılır; sıradaki ekran ekran revize (boşluklar ve renkler orada). Önce görülmeyen ekranlara bakmak (koyu tema, sohbetler, kayıt, masa ve oyunlar, 320 dp ve en büyük yazı), çipin seçenekleri, açık küçükler; sonra aileler bu temelle.
- `temel` dalı hâlâ yerel: GitHub girişi bu bilgisayarda yok, ilk push'u proje sahibi yapacak; PR açılınca kapsam kaydı kanıtı ya da muafiyeti gerekir.

## Devir notu (20 Kasım 2026): yerel düzen çalışıyor, ortak temel deneme hâlinde

- Yerel düzen kuruldu (bu bilgisayar: Windows, emülatör `skall-1`, geliştirme sürümü + Metro; araçlar `C:\dev\tools\env.ps1`); emülatörde DEV test hesabıyla oturum açık. `pnpm check` Windows'ta kendiliğinden düşüyor; GitHub girişi bu bilgisayarda yok (ilk push'ta proje sahibi yapacak).
- Proje sahibi sırayı değiştirdi: ekran aktarımından önce ortak temel (`docs/decisions/temel.md`). On bir parça emülatörde gösterilip onaylandı; hepsi yerel `temel` dalında deneme (19 commit, gönderilmedi, `ci`'dan geçmez).
- Sıradaki: kalıcılaştırma (`temel.md` → Kalıcılaştırma, 7 madde), sonra aileler bu temelle. "Pano geçerlidir" kuralı ve 18 Kasım'ın boy kararı değişti; CLAUDE.md henüz güncellenmedi.
- Keşfet (#745) ve profil (#747) PR'ları olduğu gibi bekliyor; temelden sonra yeniden temellenecekler. Halkasız geri düğmesi denemesi iptal.

## Devir notu (18 Kasım 2026, gece): gören oturum kararı, iki aile doğrulamada

- Proje sahibi yeni çalışma düzenini onayladı (`docs/decisions/calisma-duzeni.md`): ekran işleri emülatörlü yerel oturumda (geliştirme sürümü + Metro; yönerge sohbette verildi, kurulup kurulmadığı bilinmiyor), bulut oturumu sunucu ve takip; sonra bir kerelik tuval–kit eşlemesi, pano parmak izi, durum tablosu. Tarayıcı ön izleme denemesi `claude/web-onizleme` dalında (ajan çalışıyordu; sonucu görülmedi).
- Açık, taslak, kanıt bekliyor: #745 Keşfet (beşinci çekim koşuyordu: çip satırı düz satır oldu, kaydırılmış hâlde şeridin yeri; tur 2'de altı görünüm temizdi) ve #747 profil (üçüncü çekim koşuyordu; tur 2'de 7 görünüm temiz, kalan: dar düzen, kaydırılmış bant, menü, engelle onayı, istek, ortak arkadaş yüzü). Çalışma kopyaları `.claude/worktrees/agent-a7166515…` (Keşfet), `agent-a4b7edca…` (profil); birleşince `git worktree remove`.
- Birleşenler: #744 CI orta yol (entegrasyon yalnız sunucuya değebilecek PR'da), #746 çekime `kaydir` adımı ve APK indirmesinde yeniden deneme, #748 PR koşusu yalnız kendi durumlarını çeker (88 çekim 40 dakikaya sığmadı). Kaydırma sorusu cevaplandı: hepsi gizlenir.
- Bilinenler: entegrasyon koşusunda yerel fonksiyon sunucusu bir kez `exit 135` ile çıktı ve `checkin/check-in` 502 aldı (nedeni aranmadı); derlemede bir kez Maven'dan bouncycastle sürüm listesi okunamadı (yeniden koşuda geçti); açık temada çekimde durum çubuğu simgeleri soluk; Engelle ikonu 23 yerde panodaki yasak işaretine döndü; menünün kırmızı satır ikon gövdesi yarı saydam oldu (ortak `Menu.tsx`).
- Panodan bilerek ayrılanlar proje sahibine yazıldı (Keşfet: masa sayıları, konum, "Yol tarifi", pin hapı, tür resmi; profil: ÖNERİ notları, şikayette not alanı, doğum tarihi değeri, kapak çipi menüsü); `davranis-eksikleri.md`'ye henüz işlenmedi.

## Devir notu (18 Kasım 2026, öğle): görsel doğrulama çalışıyor, iki aile doğrulandı

- Düzen uçtan uca çalışıyor (#738, #739, pilot #740): PR'a `gorsel` etiketi → görsel koşu → günlük `gh api repos/WazzupDevs/Kabuk/actions/jobs/<id>/logs` ile iner (MCP günlük aracı büyük günlükte düşüyor) → `pnpm visual:yerel -- --log … --out …` (`PLAYWRIGHT_CHROMIUM=/usr/bin/google-chrome`) → `gorsel-denetci` (orta model yetiyor) → düzeltme → temizse `states.json`'dan `baz: false` kalkar, `pnpm visual:accept -- --log …`, kapsam satırı `goruntuyle-dogrulandi` + `kanit`, `gorsel-baz` etiketi. Benzerlik yüzdesi yanıltır (boş zemin); hükmü denetçi verir. Çekimde sabit ~19 dp üst kayma ve alt gezinme payı cihaz farkıdır, sekme çubuğu çizilmez.
- Doğrulanıp birleşen: Ayarlar ailesi (#734, 7 pano) ve Mesajlar, Arşiv, DM (#737, 13 pano; DM duvar kâğıdı panonunki oldu, `PullScroll` kalan yeri alıyor, çekimde ağ kapalı: `src/lib/offline.ts`). Kararsız iki entegrasyon testi düzeldi (#741); Vampir testindeki tek seferlik 503'ün kökü bulunmadı.
- Proje sahibi beş kararı verdi (`docs/decisions/gorsel-dogrulama.md` → 18 Kasım öğle): "Bildir" var olan konuşma bildirimine bağlanır; ayrı ailelerde iki yazan ajan; kapsam her ekran artı yapısı farklı hâller; bir bilgisayar iki emülatörle bağlanacak (kurulumu yeni oturum yönlendirir); CI orta yol (entegrasyon yalnız sunucu ve ortak kod değişince, görsel kapı gece; `ci.yml` PR'ı yazılacak). Hâlâ beklenen: boş Mesajlar'da çizimin yerine telefonda bakması, kaydırma galerisindeki açık sorular.
- Sıradaki: kalan görünüş paketleri aynı düzenle (profil ailesi; Süsle; İstekler/Bildirimler/Arkadaşlar/Aktiviteler: `ekran-istekler-bos` çekimi hazır, resmi ve yeri yanlış; Keşfet ve harita; Mekân sekmesi; kayıt ve semt; hediye; masa ve lobi; oyunlar), birleşmiş paketlerin (#727–#733) geriye dönük doğrulaması, Ayarlar'ın iki dialoguna çekim (kapıda `OverlayHost` artık var), semt seçenekler menüsünde "i" ikonu ve kart ölçüsü, karşılaştırma aracında üst kaymanın düşülmesi, logo renkleri (pano mor-pembe), Engellenenler'de anonim kapsülü (sunucu), kural değiştiren paketler P1–P6 (her biri `guvenlik` denetimi ve proje sahibinin açık "onaylandı"sı).

## Devir notu (18 Kasım 2026, sabah): görsel doğrulama düzeni karar oldu, kanıtsız birleştirme yok

- Proje sahibi görsel doğrulama düzenini bütün tuval için karara bağladı: `docs/decisions/gorsel-dogrulama.md` (beş madde, `mimar`'ın planı PR-1…PR-4, pano görüntüleri ayrı dalda, emülatör 390×844). Sıradaki iş PR-1 (kapsam kaydı, testleri, kanıt adımı, rapor, `gorsel-denetci` ajanı, CLAUDE.md "Hızlı yol" maddeleri), sonra PR-2 ve pilot.
- Kanıtsız birleştirme yok: #734 (Ayarlar ailesi; satır düğmesi 34 ve silme cümlesi düzeltildi) ve `claude/mesajlar-dm` dalındaki Mesajlar ve DM paketi (ajan yazıyordu; worktree `.claude/worktrees/mesajlar`, ara commit'li) birleştirilmeden bekler; kanıtları pilotla gelir. Birleşmiş beş paket "yazıldı" basamağında, geriye dönük doğrulanacak.
- Proje sahibi "tuvalin birebir aktarımı ne zaman" diye sordu: kalan 11 görünüş paketi sırayla, her biri bu düzenle yürür.

## Devir notu (18 Kasım 2026, sabaha karşı): kaydırma kararı, görsel doğrulama önerisi, bekleyenler

- Proje sahibi kaydırmada yeni karar verdi (`docs/decisions/kaydirma.md`): Keşfet dışındaki kaydırılan ekranlarda üst bölüm gizlenip geri gelir (X ve Instagram akışı gibi), alt sekme çubuğu tamamen gizlenir; Keşfet tuvaldeki gibi sabitlenir. Ekranlar galeride tek tek önizlenip onaylanıyor (bağlantı o dosyada; ilk dördü hazır, sıradakiler listeli). Kod değişmedi; uygulamadan önce "geri, ⋮, bildirim de gizlensin mi" tek soruyla netleşecek.
- Açık taslak PR #734 (Ayarlar ailesi, 11 pano): kontroller yeşil, birleştirilmedi. Bekleyenler: proje sahibinin görsel doğrulama düzeni kararı (aşağıda), hesap silme onayından kalkan iki cümle, "Engellenenler 3" sayacı; ayrıca satır düğmesi 34 olacak (ajan 36 bıraktı), boş hâl resimleri tuvalden indirilecek, denetim satırları silinecek.
- Görsel doğrulama önerisi (proje sahibi karar verecek): oturum hiçbir ekranı görmüyor, bütün iş "yazıldı" basamağında. Öneri: 203 pano için kayıt dosyası (eski / yazıldı / görüntüyle doğrulandı / telefonda doğrulandı) ve bir testle zorunlu kapsam; paket başına 2–4 ana ekranın görsel kapı görüntüsü panoyla yan yana, ayrı küçük denetçiyle; pilot Ayarlar (#734) ve semt menüsü (hatalı hâl `c9ef619`'da). Görsel kapı bugün yalnız 7 durum çekiyor (`e2e/visual/states.json`); gece E2E'si girişte takılıyor (son koşuda tema başına 4 görüntü, hepsi başarısız): ayrı paketle düzeltilmeli.
- Bu ortamda Android emülatörü çalışmaz (SDK ve KVM yok); kaydırma ve hareket yalnız koddan okunur.

## Devir notu (18 Kasım 2026, gece): tam denetim, 18 Kasım kararları, Dalga 7'nin ilk beş paketi

- Tam denetim bitti: 203 pano öğe öğe kodla karşılaştırıldı; dizin `docs/design/yeni-arayuz/pano-kod-denetimi.md` (yöntem, ortak farklar, paket sırası), bulgular `denetim/grup-00…15.md` (düzelen satır silinir; pano başlıklarındaki sayılar güncellenmez). Telefonda hiçbiri görülmedi.
- Birleşenler: #727 düz zemin ve canlı nokta; #728 hata hâli, arşiv boş, Kibrit logosu, güncelleme ekranı; #729 gelen istek ve kimlik dialogları, Mekandan ayrıl, nokta seçimi; #732 ortak parçalar 2 (dialog, alt sayfa, kapat düğmesi kalktı, yüz, boylar, koyu yüzeyler, yükleniyor, bağlantı yok); sohbet ailesi (semt, mekan, masa sohbeti: açılır menü, Sohbet kuralları, öneri çipleri). Belgeler: #730 denetim, #731 kararlar.
- Sıradaki görünüş paketleri (dizindeki sırayla, her biri panosunu baştan sona karşılaştırır): Mesajlar ve DM (kaydırılmış başlık, kalkık satır, mesaj menüsü 220, boşken soluk gönder, ikon çizimleri); profil ailesi; Süsle ve Tüm aksesuarlar; İstekler, Bildirimler, Arkadaşlar, Aktiviteler, hediye kartı, Geçmiş; Keşfet ve harita; Mekan sekmesi, masa kartı, lobi; kayıt ve semt; Ayarlar ailesi; hediye paketleri; masa, oyun seç, oyun lobisi; Kibrit, Kinshi, Krot, Sprengja düzeltmeleri; Signum, Kaupholl, Vampir (güçlü model); hareket tablosu (71).
- Proje sahibinin 18 Kasım kararları `docs/decisions/yeni-tuval.md` → "18 Kasım kararları"nda. Değişmez kuralı değiştiren paketler (her biri sunucu + `guvenlik`, PR proje sahibinin "onaylandı"sıyla; plan `mimar`'dan): P1 "Yeniden oyna" önerisi ve 64a (kural değişmez); P2 anonim oturma herkese, check-in kimlik adımı, nick öneki cinsiyete göre (`terra-`, `luna-`, `sol-`; kural 4 ve 12); P3 Odadakiler tam; P4 lobide yüzler ve masa sayısı; P5 akışta masa kartı; P6 haritada konum. Ayrıca: üç oyun (İbre, Harf Kapmaca, Şarkıda Geçsin) kaldırılır ve Masa kur etiketleri yeni altılıya geçer (migration); lobide "Hazırım" ve kişi menüsü; Ayarlar'da üç yeni satır; özellik paketleri İ1, İ2, S1–S6 (dizinde).
- Tuzaklar (öncekilere ek): çakışmalı `git merge`'den sonra `git commit -a` çakışma işaretlerini commit eder, önce `git diff --name-only --diff-filter=U`; `pnpm -s typecheck` hatayı göstermez, `-s`'siz çalıştır; oturum ortamı yeniden başlarsa çalışan ajan kaybolur (ajan ara ara commit atsın); kök kopyada `.claude/worktrees/` yerel olarak yok sayılıyor (`.git/info/exclude`); tuvalden inen resimler geçici klasörde durur, yeni oturumda yeniden indirilir (`BLOBLAR.md`).

## Devir notu (17 Kasım 2026, gece yarısına doğru): pano–kod denetimi ve Dalga 6'nın ilk yarısı

- Proje sahibi "tuval birebir aktarılsın" dedi ve sekme çubuğunun hiç aktarılmadığını buldu (plan, `docs/decisions/yeni-tuval.md` → sıra, ortak parçaları saymıyordu). Beş denetim bütün panoları koda karşı okudu: bulgular `docs/design/yeni-arayuz/pano-kod-denetimi.md` (düzelen madde silinir; kalan iş oradan okunur). Telefonda hiçbiri doğrulanmadı.
- Birleşenler: #716 süre bitti dialogu ve RisoKanki; #717 oyun çerçevesi (lobi, oyun seç); #719 Kibrit, #720 Krot, #722 Kinshi, #723 Sprengja (oyun başına bir an ve sonuç); #721 sekme çubuğu; #724 ortak parçalar (üst bar 44, solma, avatar, boş ve hata hâli, ayar satırı, canlı nokta, onay kutusu). #725 Masa kur ve Masa bitti. Açık: #718 Odadakiler'den profil (kural 4: proje sahibinin "onaylandı"sıyla; `guvenlik` denetledi).
- Sıradaki (denetim dosyasından): gelen istek dialogu (125, 129), kimlik onayları ve Mekandan ayrıl (25, 25b, 26), check-in nokta seçimi (123); profil ailesi; İstekler, Bildirimler, Arkadaşlar, Aktiviteler; Keşfet kaydırma ve harita kartı; kayıt (doğum tarihi tekerleği, onay satırları) ve semt yazıları; Ayarlar → Hesap, yasal metin, şikayet, güncelleme. Sonra kalan üç oyun: Signum, Kaupholl, Vampir (güçlü model). "Yakında" üç oyun alınmaz.
- Proje sahibinin kararı (17 Kasım gece): altı açık soruda da tuvale sadık kalınır (`docs/decisions/yeni-tuval.md` → "Tuvale sadık kalınır"): düz zemin; özelliği olmayan öğeler ve ÖNERİ panoları özellikleriyle birlikte gelir; semt sohbeti üst çubuğunda kişi sayısı ve "yazıyor" (kural 4 ve 9, "onaylandı" ister); rozet kartı ve canlı noktanın nabzı kalkar; 64a "arkadaş oldunuz" bildirimi (K-70, kural 5, "onaylandı" ister). Beklenen tek onay: #718.
- Tuzaklar (öncekilere ek): oyun ve ekran paketleri `davranis-eksikleri.md`'nin sonuna satır eklediği için sırayla çakışır: ajan o dosyaya dokunmaz, satırı döner, ana oturum main'i birleştirip ekler; ajanlar panoda çizilmeyen var olan düğmeyi silebiliyor (Kibrit'te sohbet), dönüşte "kaldırılanlar"ı sor; eksik resimler (hata hâlinin iki riso resmi `ada27d2c…`, `69d6f1be…`, Kibrit logosu `93260fe0…`, güncelleme resmi `5ed5531c…`) tuvalden indirilmedi.

## Devir notu (17 Kasım 2026, gece): Dalga 5'in sunucu paketleri ve ekranları bitti, oyun içi kaldı

- Birleşenler: #704 "Masadan çıkar" ve kart düğmesi 36; #705 Süsle düzeltmeleri (sekmeler, kapsülün yeri, kısa ekran); #706 "Gönderdiğin" (`friends/sent`, `friends/withdraw`, `friend_presses`); #707 semt ekranları (12, 13, 100–102); #708 Açılış sahnesi (2,3 sn, "Geç" yok); #709 Odadakiler (`district-chat/people`; engel süzmez, kimlik değiştirenin satırı zaman taşımaz); #710 ve #711 görsel maddeler (Profilim 236/112, şeritte adlar, nadirlik noktası, mor hale, bilet dolgusu); #712 bütün panolar depoda. Açık: #713 İstekler harf rozeti (`ci` yeşilse birleştir); #714 akışta gönderiden profil ve istek (kural 4 ve 10: proje sahibinin "onaylandı"sıyla).
- Panolar artık `docs/design/yeni-arayuz/project/` altında (203 pano; eşleme `ESLEME.md`, resimler `BLOBLAR.md`): yeni oturum indirmez. Resimler depoda değil; gereken tek tek Artifact aracıyla indirilir.
- Kalan: oyun içi ekranlar (tuvalde 10 oyunun sayfası; oyun başına bir paket, önce `mimar`). Küçükler: semt sohbetinde "süre bitti, devam?" dialogu (99 `SemtSureBitti`), `district/closed.tsx` (panosu yok), Odadakiler'de profilli satırdan profil açma, akışta gönderiden engelleme (sunucusu yok), `RisoKanki`'nin kullanılmayan `clock`'u.
- Telefonda hiç görülmeyenler: bu oturumun bütün ekranları (Süsle düzeltmesi ve hale, Profilim ölçüleri ve bilet, Açılış, semt ekranları, Odadakiler, "Gönderdiğin", harf rozeti) ve önceki notun listesi. Süsle'de hale boyu `CAPSULE_HALE.ratio` ile ayarlanır.
- Tuzaklar (öncekilere ek): `mobil` ajanının worktree'si `.claude/worktrees/` altında dururken kökte `pnpm check` lint ve format'ta düşer (iş bitince `git worktree remove`); ajan yanlışlıkla ortak kopyaya yazabilir (dönüşte `git status`); oturum yeniden başlarsa `dockerd` ve yerel Supabase kapanır; main'le çakışan PR'da `ci` hiç başlamaz (koşu yoksa önce çakışmaya bak); `friends.test.ts`'te "İstek gönder" yolunu deneyen test kaydı `friend_open = false` yapar.

## Devir notu (17 Kasım 2026, akşam): Dalga 5, sunucu paketleri ve masa ekranı

- Birleşenler: #698 Mekan akışının istemcisi; #700 akışta uzun gönderi hatası (280); #702 masa ekranı (panolar 33–36, 38; Bitir ve Ayrıl ⋮ menüsünde, E2E 05/06/13 uyarlandı ama koşulmadı; davet artık sayfa `room-invite/[id]`). Açık, `ci` yeşil, proje sahibinin "onaylandı"sını bekliyor: #699 ortak arkadaş (`friends/mutual`, kural 4) ve #701 DM'de mesaj silme (`dm/delete`, kural 10; saatlik sürüm temizliği yeniden yazıldı). İkisini de `guvenlik` denetledi, bulgu yok.
- Sıradaki sunucu paketi "Gönderdiğin" (`mimar` planı): `friend_requests`'e dokunulmaz; `venue_chat_friend_presses` genelleşip `friend_presses` olur (`from`, `to` null olabilir, `source`, `history_id`, `to_name`, `to_profiled`, `sent_at`, `hidden_at`); üç istek RPC'si önce `lock_pair`, sonra basışı yazar, sonra yutma kontrolleri; `friends/sent` basıştan okur (durum hep bekliyor; profilli ve arkadaş olunan düşer, anonim oturan düşmez: K-75); `friends/withdraw` basışı gizler ve bekleyen isteği siler, red kalır; günde bir ve sohbetlerin günlük sınırı basıştan sayılır; kilit `play_history` → çift kilidi → `friend_presses` → `friend_requests`; kural 5 ve 10 metni değişir. Sonra: akışta gönderiden profil ve istek; Odadakiler (proje sahibine sorulur).
- Proje sahibinden beklenen yanıtlar: "Gönderdiğin"de kabul edilen istek listeden düşsün mü (öneri: düşsün), "Geri çek" oyun geçmişindeki düğmeyi sıfırlasın mı (öneri: evet); masada "At / Masadan at" mı K-88'in "Masadan çıkar"ı mı (#702'de panonunki); masa kartı düğmesi 36 mı 40 mı (mekan kartı 40); Açılış sahnesinin süreleri ve görsel maddeler (17 Kasım akşamüstü notundaki liste) hâlâ kararsız.
- Kalan ekranlar: semtin sohbet dışı ekranları (12 `GecitSoru`, 13 `GecitAcik`, 99–102 `SemtSureBitti`, `SemtKapandi`, `SemtDisarida`, `SemtKonum`), Açılış sahnesi, oyun içi en son. Sohbet seçenekler menüsü (15, 32) alınmaz.
- Tuzaklar (öncekilere ek): `friends.test.ts`'te `PHONES` üç numara; `IDEMPOTENT_CALLS`'a girdi eklenince `apiRetry.test.ts`'teki sıralı liste ve girdinin hemen üstündeki test adı yorumu da güncellenir; `dm_messages_page` ve `dm/inbox`'a alan eklenince `friends.test.ts`'teki alan listeleri; `mobil` ajanı taban dala sonradan eklenen commit'leri görmez, işi `cherry-pick` ile alınır.

## Devir notu (17 Kasım 2026, akşamüstü): Dalga 5'in ikinci yarısı

- Birleşenler: #692 Bildirimler (Bak, Tümünü okundu say sunucuya yazar); #693 mekan, masa ve semt sohbeti görünüşü; #694 Mekan akışı sunucusu (`venue-feed`, SPEC §4.Y, kural 4, 9 ve 10'a cümle; proje sahibinin onayıyla); #695 kapsül pilotu (Süsle, Tüm aksesuarlar, Profilim; Süsle'de çift bildirim düzeldi). #696 İstekler'in Masa bölümü. Açık PR (`ci` yeşilse birleştir): #698 Mekan akışının istemcisi (seçici, akış, yazma, yanıtlar; telefonda hiç görülmedi).
- Sıradaki sunucu paketleri (ana oturum; plan ve kararlar `docs/decisions/yeni-tuval.md` → "17 Kasım kararları"; her biri `guvenlik` ve değişmez kural metni için "onaylandı" ister): ortak arkadaş (`friends/mutual`, kural 4'e cümle); DM'de mesaj silme (`dm/delete`, kural 10 ve SPEC §4.X); İstekler'de "Gönderdiğin" (`friends/sent`, `friends/withdraw`, kural 5'in "satır oluşmaz" metni); Mekan akışında gönderiden profil ve arkadaşlık isteği; Odadakiler (16 Kasım kararı a; proje sahibine sorulur).
- Kalan ekranlar: mekan/masa (oda ekranı, 33–38), semtin sohbet dışı ekranları (12, 13, 99–102), sohbet seçenekler menüsü (15, 32: "Sohbet kuralları" ve kişi sayısı satırlarının davranışı yok), Açılış sahnesi (süre kararı proje sahibinde), oyun içi en son.
- Proje sahibinden karar bekleyen görsel maddeler: kapsül pilotunda Profilim kapak ve fotoğraf ölçüleri (pano 236/112, kod 230/124), Süsle'de mor halka, şeritte parça adları, nadirlik noktası ve bilet dolgusu, çip boyu 28/32; İstekler'de kırmızı nokta ve harf rozeti. Mekan sohbeti kartındaki yazma alanı kalıyor (17 Kasım).
- Tuzaklar: bu ortamda yerel Supabase için önce `dockerd` elle başlatılır; Edge Function çalıştırıcısı vekil sertifikasına güvenmez (`functions serve --env-file` ile `DENO_TLS_CA_STORE=system` verip kapsayıcının `/etc/ssl/certs/ca-certificates.crt` dosyasına `/root/.ccr/ca-bundle.crt` eklenir). Yeni pg_cron işi `chat.test.ts`'teki iş listesine, yeni fonksiyon `config.test.ts` ve `docs/PILOT_RELEASE.md`'deki sayıya eklenir. Tuval indirmesi scratchpad'de, kalıcı değil.

## Devir notu (17 Kasım 2026, öğle): Dalga 5'in ilk dört paketi

- Birleşenler: #687 ortak temel 5 (sayfa, ⋮, uzun basma tek depoda; `SCRIM_GLASS` 6 yalnız uzun basmada, panel anahtarı "Uzun basma bulanıklığı", varsayılan kapalı); #688 Toast ve ButtonRow (Profilim, Süsle kayıt hatası); #689 mekan detayı ve konum doğrulama (17, 18, 11b, 11c); #690 Mekan sekmesi ve lobi (19–23, 126–128).
- Sıradaki: Mekan akışı (27–28; Masalar/Akış seçicisi, sunucu sözleşmesi yok, önce `mimar`); mekan/masa; semt; mekan-masa-semt sohbeti görünüşü; kapsül pilotu; Açılış sahnesi; sunucu paketleri; oyun içi en son.
- Proje sahibine sorulan, cevap bekleyen: mekan sohbeti kartındaki yazma alanı kalsın mı (öneri: kalsın; panoda yok).
- Telefonda bakılacak: sayfa üstüne sayfa açan akışlar (artık öncekini kapatıyor); Süsle "Kaydet ve çık" hatasında iki üst bildirim üst üste; gece koşusunda `02-checkin` konum metni (artık `accessibilityLabel`).
- Tuval indirmesi oturumun scratchpad'indeydi (kalıcı değil): yeni oturum panoları Artifact aracıyla yeniden indirir; birleşen panolar `docs/design/yeni-arayuz/project/` altında.

## Devir notu (17 Kasım 2026): orkestra oturumu, Dalga 3 ve 4

- Birleşenler: Dalga 3 (#675 veri akışı, #676 dialog hatası toast ve Şikayet de et, #677 bildirim/arkadaş/aktivite, #678 DM düzeltme); Dalga 4 (#679 hediye, #680 Keşfet/harita, #681 kayıt, #682 gizlilik metni ve adlı engelle başlığı, #684 4.13 D düzeltmesi, #685 P3 profil bileti tek Skia tuvali, panel anahtarı `biletsvg`; #683 Mesajlar/DM görünüşü de birleşti). Bekleyen ölçüm: #685 için 4.13 E (S23'te Profil ilk açılışı; hedef ~1000–1100 görünüm, en uzun kare < 80 ms).
- Dalga 5: ortak temel 5 (alt sayfa, ⋮, uzun basma aynı depo) ve SCRIM_GLASS 6 (varsayılan kapalı, kendi panel anahtarı); Toast ve ButtonRow'u ekranlara bağlama (89–93); sonra semt, mekan/masa, lobi, mekan-masa-semt sohbeti görünüşü; kapsül pilotu ekranları; Açılış'ın yeni hareketli sahnesi (süreleri `hareket.json`'da yok, karar gerek); oyun içi ekranlar en sona.
- Sunucu paketleri (önce `mimar` ve `guvenlik`): DM'de mesaj silme; İstekler'in "Masa" ve "Gönderdiğin" bölümleri ve bildirimde "Bak"; "Tümünü okundu say"ın sunucuya yazılması; ortak arkadaş; Odadakiler (kural 4 değişir, proje sahibine sorulur).
- Kararlar: tuvaldeki resimler son hâl, arayüz çizimleri varlık olarak alınır (örnek içerik fotoğrafları alınmaz; indirme: Artifact aracıyla files + assets); hediye yırtmada "Atla" yok (8 Kasım sürüyor); KVKK ekranında "Onayla" denmez; push metni "N kişilik bir masa…" kalır; Keşfet'te arama açıkken başlık gizleme ve çiplerin yapışması yapılmadı (karar bekliyor).
- Tuzaklar: `docs/design/yeni-arayuz/project/` yalnız kullanılan panoları tutar, canlı tuvalde 203 pano var (`mobil` ajanının tuval aracı yok; panoları bir `general-purpose` ajana indirt). Ortak dosyayı silen ya da yeniden adlandıran paketten sonra birleşecek PR'a önce main'i birleştirip `ci`'ı yeniden beklet. Durdurulan işte arka plan ajanları sessizce durur: çıktı dosyalarını 20 dakikada bir kontrol et.

## Devir notu (17 Kasım 2026, gece): 4.13 C ve D ölçüldü

- #661 sonrası bütün kapsül Skia (panelden açık) Süsle'de çiziyor, hata 0. Zar %1,36 geç kare, en uzun 53 ms (4.12: %8,99, 300 ms); parça değişimi %1,99, 65 ms; GL mtrack turlarda 200–203, çıkışta 75 MB (`docs/perf/akicilik-denetimi.md` → 4.13 C).
- Varsayılanı açmaya engel bulgu ölçülen alanlarda yok; açık: Önceden doku A/B ve görsel doğruluk (hareket yüzünden piksel karşılaştırması ayrılamadı). Karar proje sahibinin.
- Profil'in ilk açılışı (4.13 D, 17 Kasım'da düzeltildi: ilk koşularda Kapanınca koru kapalıydı, çipler etkisizdi): uzun kare kapsül biletinden; bilet kapalıyken en uzun `doFrame` 268 → 49 ms, görünüm 7331 → 985. P3 bu kareyi hedefliyor.

## Devir notu (16 Kasım 2026, gece): 4.13 yarım, Süsle'de boş kapsül (C ve D ile kapandı)

- `preview` `01a1e59b…` (#644, #645, #651): bütün kapsül Skia açıkken (herkes için varsayılan) Süsle'nin büyük kapsülü boş çiziliyor; günlükte `SkiaTextureView` 3 x 3 yüzey. "Önceden doku" açık da kapalı da aynı; bütün Skia kapalıyken çiziliyor (`docs/perf/akicilik-denetimi.md` → 4.13 A).
- 4.13'te yalnız Profil ölçüldü: ilk açılış %14,65 geç kare, en uzun 133 ms; Skia yok, kayıt 50–57 ms ve animasyon 38–67 ms. Kapak ya da bilet ayrımı için panelde anahtar yok.
- Kök neden düzeltilip anahtar yeniden açılabilir olunca 4.13'ün kalanı (zar, Önceden doku A/B, döngü mü zar mı, bellek, parça değişimi, görsel doğruluk) aynı protokolle ölçülür; proje sahibi haber verir.

## Devir notu (16 Kasım 2026, gece): yeni arayüz aktarımı, ortak temel ve kapsül hattı

- Kaynaklar: tuval ve kararlar `docs/decisions/yeni-tuval.md` (16 Kasım kararları dahil: her onay ortada dialog, düğme 48, Ayarlar tam sayfa, Ağız altıncı sekme, sabitlerde son sabitlenen üstte); panoların çizmediği davranışlar `docs/design/yeni-arayuz/davranis-eksikleri.md`; panolar `docs/design/yeni-arayuz/project/`; ortak temelin değer farkları ve paket planı `docs/design/yeni-arayuz/ortak-temel-plan.md`. Bu oturumda proje sahibi "aynı anda tek yazan ajan" kuralını kaldırdı ve paket başına ayrı dal ve PR'a izin verdi.
- Birleşenler: #639–#646 (karar tablosu, bütün kapsül Skia açık, tuval kararı, `profile/save-look`, 4.12, P2 çizim kaynağının tek sahibi, P2b kare başına çizim maliyeti, pencereli ızgara). Hiçbiri telefonda görülmedi.
- Açık PR'lar (`ci` yeşilse birleştir): #647 overlay deposu ve dialog, #648 temel değerler ve Ayarlar tam sayfa, #649 düğme (#648 ile `auraKit.ts` ve `contrast.test.ts`'te çakışabilir; ikincisine main birleştirilir), #651 doku ön yüklemesi (varsayılan kapalı; açmak Skia yamasına ek ve build ister). #650 DM yönetimi sunucu taslak: `guvenlik` bulguları ve "son sabitlenen üstte" düzeltmesi bekliyor; kural 10 cümlesi proje sahibinin onayıyla.
- Sıradaki paketler: ortak temel 3b (Ayarlar onayları dialoga; `theme/overlay.ts` → `KIT.layer` eşlemesi), 4 (kalan ≈20 onay), 5 (alt sayfa, ⋮ ve uzun basma aynı depoya; `SCRIM_GLASS` 6), 6 (yükleniyor, hata, üst bildirim, dar ekran); kapsül pilotu ekranları (Süsle `save-look` ve ortak taslakla, altı sekme; Tüm aksesuarlar `GridWindow` ile); profil bileti (P3) 4.13'ün profil sonucundan sonra; Odadakiler kural 4'ü değiştirir (proje sahibinin onayı ve `guvenlik`).
- Ölçüm 4.13 (P2, P2b OTA'sı telefonda): zarda `RNSkia.render` sayısı, ortalaması, en uzunu; bellek platosu; boşta ve "hareket" kapalı iz; "Önceden doku" açık ve kapalı; yan yana görüntüde piksel farkı; Profil'de kapak kapalı ve bilet kapalı ilk açılış.

## Devir notu (16 Kasım 2026, akşam): 4.12 ölçüldü

- 0.12.0 build 25 + `preview` `01a1e4f7…` (bütün kapsül Skia varsayılan açık) S23'te ölçüldü: `docs/perf/akicilik-denetimi.md` → 4.12, tablo bölüm 5.
- Bellek: #637'nin sınırı çalışıyor (GL mtrack turlarda 200–207 MB, çıkışta 83, arka planda 48 MB).
- Zar: 4.11'in iz işaretsiz UI işi `RNSkia.render` (basış başına 1,5–2,6 sn, tek çizim en çok 168 ms). Açık: zar geçişi mi hareket döngüleri mi; sıradaki ölçüm boşta ve "hareket" kapalıyken `RNSkia.render` izi.
- Profil'in ilk açılışı: %12,87 geç kalan kare, en uzun 150 ms; Skia değil, görünüm kaydı (58–67 ms) ve animasyon (47–49 ms).

## Devir notu (16 Kasım 2026): karar tablosu ve yeni arayüz aktarımı

- Akıcılığın güncel durumunun tek kaynağı `docs/perf/akicilik-denetimi.md` → bölüm 5 karar tablosu; bütün ölçümler 0.11.0 build 21 (S23), 0.12.0 (#637, #638) ölçülmedi, proje sahibi 0.12.0'da kasmanın sürdüğünü bildirdi (iz yok).
- 14 Kasım notundaki "sıradaki ölçüm 4.10" eskidi: 4.10 ve 4.11 yapıldı; açık ana soru 4.11'in UI iş parçacığındaki iz işaretsiz 125–435 ms'si.
- Sıradaki paketler: (1) `CAPSULE_SKIA_WHOLE` herkes için açıldı (proje sahibinin kararı, 16 Kasım; ölçümü 4.12); (2) yeni tasarım kaynağı kararı (yeni tuval https://claude.ai/artifact/7QxRyG1sRhLgkYwGDakRv9) ve pano davranış eksikleri; (3) ortak temel; (4) kapsül pilotu: Profil → Süsle → Tüm aksesuarlar → tek kayıt.
- Kural: efekt azaltma yok.

## Devir notu (14 Kasım 2026): bütün kapsül Skia, ölçüm bekliyor

- "Bütün kapsül Skia" (#618, #623, #627, #628, #633): Süsle'nin büyük kapsülü ve şerit karoları tek Skia tuvalinde; anahtarı kapalı (`theme/capsuleSkia.ts` → `CAPSULE_SKIA_WHOLE = false`), önizleme derlemesinde Çizim ölçümü → "Bütün kapsül Skia" açar (yeniden başlatmada kapanır). Ayrıntı `docs/decisions/skia-build-plani.md` → "Bütün kapsül Skia'da".
- Ölçüm (`docs/perf/akicilik-denetimi.md` → 4.4–4.9): ilk zarın donması 1375 → 108 ms, çizim aynı; açık kalan: bellek Süsle'den çıkınca inmiyor ve birikiyordu (#633 ile ikinci düzeltme, ölçülmedi), parça değişiminde geç kalan kare açıkken %9,5, kapalıyken %1,05 (nedeni ayrılmadı; panelde "Karolar SVG" ile ölçülecek). Sıradaki ölçüm 4.10, dal `akicilik-olcum-10`. (eskidi, bkz. 16 Kasım)
- DM kaydırması kapandı (4.8): kare kaybı yok; 4.1–4.7'deki DM "takılma" oranları gecikmeyi ölçüyordu. Ölçüt Android'in geç kalan kare sayacıdır. Diğer ekranların eski oranları bu ölçütle yeniden bakılmadan düzeltilmez.
- Anahtarı herkes için açmak proje sahibinin kararıdır; 4.10'da bellek inmiyor ya da parça değişimi kapalıdan kötüyse önerilmez.

## Devir notu (13 Kasım 2026, akşam): akıcılık düzeltmeleri

- Rapor `docs/perf/akicilik-denetimi.md` (A-01–A-38); başındaki "Düzeltme durumu" hangi bulgunun hangi PR'la kapandığını tutar.
- Birleşenler: oyun görselleri #610, klavye aboneliği ve döngüler #611, derleyicinin atladıkları #612, oyun ekranının sayacı ve oy sorgusu #613, afiş ve simge çözme boyu ile arama #614, Signum'un sayacı #615. Hiçbiri telefonda ölçülmedi.
- Kural: efekt kaldırmak ya da azaltmak çözüm değildir (proje sahibinin kararı).
- İlk telefon ölçümü raporun 4.1 bölümünde (Galaxy S23; düzeltmelerden önce alındı): en kötüsü kapsül düzenleyicide zar (1,4–5 sn kare, 1 GB bellek) ve DM kaydırması (karelerin %63'ü bütçe üstü). Sıra raporun 5. bölümünde: önce 2, 5 ve 6. adımın yeniden ölçümü, sonra büyük kapsülün çizimi (A-01, A-40).

## Devir notu (13 Kasım 2026): ekran kayıtlarıyla denetim ve ortak kök düzeltmeleri

- Proje sahibinin on ekran kaydı panolarla ve kodla karşılaştırıldı: `docs/denetim/pano-fark-2026-11.md` (94 numara, 12 ortak kök; #600). Aynı dosyanın başındaki "Düzeltme durumu" hangi bulgunun hangi PR'la kapandığını ve neyin açık kaldığını söyler.
- Birleşen düzeltmeler: alt sayfa #601, üst bölüm ve çift başlık #602, sekme çubuğu #603, oyun sayfası satırı #604, yenileme ve harita geçişi #605, kendi profil ve Mekan #606; Kapsül düzenleyici #598 proje sahibinin onayıyla. Hiçbiri telefonda görülmedi: sıradaki iş, proje sahibinin telefonda bakıp bildirdiğini düzeltmek.
- Verilen kararlar: yenilemede yalnız liste iner (PF-40). Bekleyenler: ikon takımı (PF-06), profilden "Mesaj" sonrası geri (PF-85), Mesajlar'da başlığın kayması.
- Açık kalan en önemliler: sohbet listesinin sona tutunması (PF-51, PF-58), yüzen tarih hapı (PF-53), kapsül düzenleyicide ağır parçalarda takılma (PF-88, PF-89), haritadan listeye dönüş (PF-17).

## Devir notu (12 Kasım 2026, öğleden sonra): panolarla fark kapatma

- Proje sahibi gece yürütmesinin sonucunu "referansın birebir aynısı olmamış" diye bildirdi: ekranlar yalnız `iskelet.md` metninden yazılmış, tuval panoları açılmamıştı. Panolar indirildi ve ekran ekran ölçü farkı kapatıldı: #592 Keşfet ve Harita, #594 Mekan detayı ve Aktiviteler, #595 Mesajlar ve DM, #596 profiller, #597 Ayarlar ve Mekan. #598 Kapsül düzenleyici açık, proje sahibinin "birleştir"ini bekliyor (Süsle kuralı). Hiçbiri telefonda görülmedi.
- Kural: `iskelet.md`'nin açıkça yazdığı değer kaldı, yazmadığı her şey panodan alındı; panonun değerleri ekran başına `src/theme/` dosyasında (`explore.ts`, `venueDetail.ts`, `activities.ts`, `messages.ts`, `dm.ts`, `person.ts`, `ownProfile.ts`, `profileEdit.ts`, `friendsList.ts`, `settings.ts`, `venue.ts`). Belge ile panonun ayrıştığı yerler (bar bandı, düğme boyları, okundu tikinin rengi, Mesajlar'daki arama) PR açıklamalarında; hangisinin geçerli olacağı proje sahibine soruldu.
- Proje sahibi "şimdilik ekleme" dedi: aşağıdaki nottaki kalan özellikler (birlikte oynanan oyunlar, başkasının profilinde kapsül, göz kırpma, canlı cam, kenardan geri) beklemede.

## Devir notu (12 Kasım 2026, gece yürütmesi sonrası): ortak tasarım ve hareket dili

- Birleşenler (`docs/decisions/iskelet.md` → "Uygulama"): temel #579 (cam düğmeler, `MOTION`), #580 (hareket kiti, alt sayfa, menü), #582 (üst bar, yapışan alan, sekme çubuğu, geçişler); ekranlar 5.1 #583, 5.2–5.3 #584, 5.4–5.5 #585, 5.6–5.8 #586, 5.9 ve 5.11 #588, 5.10 #589; hatalar 6.1–6.2 #578, 6.3 #589, 6.4 ve 6.6 #579. Hiçbiri telefonda görülmedi: proje sahibinin bildirdiği bozukluk aynı gün düzeltilir; 5.10 için ekran kaydı istenir (şerit, kenetlenme, takılma).
- Kalan kod: "Birlikte oynanan oyunlar" (5.6; sunucu sorgusu, yalnız iki taraf da masada profilliyse, `guvenlik` denetimi); canlı cam üst barda ve sekme çubuğunda açılmadı (`TAB_BAR_GLASS` false, sahte cam; gerçek bulanıklık yerel modül işi olabilir); Android'de kenardan geri kaydırma yok; hareket cırcırının izinli listesi (`motionGuard.allowed.ts`) sıfıra inmedi; 6.5 (iPhone'da 120 Hz) bir sonraki native build'e.
- Kural 4 nedeniyle yazılmayanlar (proje sahibinin kararı gerekir): başkasının profilinde kapsül; geçmiş satırında "Anonim" yazısı.
- E2E: main'de üç elle koşu düştü (`02-checkin`, Keşfet'te mekan satırına dokunuş Mesajlar sekmesine gidiyordu); #581 ve #587 düzeltmeleri gitti, sonucu sonraki koşuda. `tuval-goruntuleri` dalı çalışıyor (#576); E2E geçene kadar yalnız akışın ilk ekranlarını taşır. Bu geceki yeni ekranlar akışları bozmuş olabilir: düşen akış hata karesinden ve iş günlüğünün sonundaki ekran dökümünden okunur.
- Skia tarafı aşağıdaki notta duruyor (#572'nin telefondaki sonucu, `olcum/susle-gecis` ve `olcum/pil-isi` dalları, 4b sahnesi); 5.10 şeridi yeniden yazdığı için #572'nin doğrulaması yeni şeritte yapılır. skall OS (#575): `docs/skall-os/INSTALLATION_REPORT.md`.

## Skia build'i (10 Kasım 2026; plan `docs/decisions/skia-build-plani.md`)

Orkestra oturumu paketleri sırayla yürütür; yeni oturum aynı promptla başlar, tablodaki ilk "Açık" satırdan sürer. T satırları proje sahibinin telefon adımıdır (`docs/denetim/olcum-protokolu.md` → Kapsül ölçümü).

| #   | Paket                                                                                               | Yayın        | Model    | Durum                                                                             |
| --- | --------------------------------------------------------------------------------------------------- | ------------ | -------- | --------------------------------------------------------------------------------- |
| P0  | Plan, bu tablo, kapsül ölçüm protokolü                                                              | Belge        | Orkestra | Birleşti, #553                                                                    |
| P1  | Ölçüm sahnesi (panel) ve M15-26                                                                     | OTA          | Sonnet   | Birleşti, #554                                                                    |
| T0  | Taban ölçüm                                                                                         | Telefon      | —        | Tamamlandı, #558 ve #560 (Galaxy S23; `docs/denetim/olcum-protokolu.md` → T0)     |
| P2  | Skia'dan bağımsız düzeltmeler (M3-02, M15-46/1, M3-05, 07, 08, 09, 10, 12)                          | OTA          | Sonnet   | Birleşti, #555; M15-46/1 ve M3-09 telefonda bakılacak                             |
| P3  | "Klip içi hareket" katman türü, kırpılmış kare yolu                                                 | OTA          | Opus     | Birleşti, #561; telefonda T1'de bakılır                                           |
| P4  | Görünen avatar hareket eder (M1-10), Süsle karoları (M3-06), Süsle küçükleri                        | OTA          | Sonnet   | Birleşti, #562; M15-30 ve Süsle karoları telefonda bakılacak                      |
| T1  | Ölçüm tekrarı                                                                                       | Telefon      | —        | Tamamlandı, #563 (Galaxy S23; `docs/denetim/olcum-protokolu.md` → T1)             |
| P5  | Native: Skia 2.6.2, `version` 0.11.0, `ShadowPictures` `onTrimMemory`                               | Build        | Opus     | Birleşti, #564                                                                    |
| P6  | Skia çizicisi, anahtar kapalı; Süsle'nin büyük kapsülü; yan yana galeri; panelde 12 avatarlı ızgara | 0.11.0'a OTA | Opus     | Birleşti, #565                                                                    |
| T2  | 0.11.0 build'i (Android, iOS), yan yana karşılaştırma, ölçüm                                        | Telefon      | —        | Tamamlandı (Galaxy S23; `docs/denetim/olcum-protokolu.md` → T2); iPhone ölçülmedi |
| P7  | Düzeltmeler; anahtar Süsle'de açılır                                                                | OTA          | Sonnet   | Birleşti, #567 (yalnız Android); Süsle düzeltmeleri #569–#572                     |
| P8  | Açılan kart ve profil bileti                                                                        | OTA          | Sonnet   | T2 sonrası karar                                                                  |
| P9  | Küçük avatarlarda Skia                                                                              | —            | —        | Tek Canvas'lı ızgara denemesi panelde (sahne 4b); telefonda ölçülmedi             |

### Devir notu (11 Kasım 2026, Süsle düzeltmeleri sonrası)

- Birleşenler: P5 #564, P6 #565, P7 #567 (anahtar Süsle'de açık, yalnız Android), T2 #568. T2 (Galaxy S23): büyük kapsülde Skia takılma %0,03 (SVG %9,3 ve %16,2), p95 1 ms kötü; Skia saniyede ~120 kare çiziyor (SVG ~57), pil ve ısı ölçülmedi; 12 avatarlı ızgarada bellek 753 → 470 MB ama p95 17 → 25 ms (P9 için avatar başına Canvas yetmiyor). iPhone ölçülmedi.
- Süsle (proje sahibinin telefonu): #569 (çizim metni görünüş başına bir kez, komşuların önden hazırlığı, Skia bağlamı önden) destansıya geçişteki donmayı "bir tık" azalttı; #570 hata ekranı (`cancelIdleCallback(0)`), #571 şeridin önden bağlaması geri alındı, #572 seçimin iki seçenek arasında gidip gelmesi (şeridin kendi kaydırması seçim yapmaz). #572 telefonda doğrulanmadı.
- Kural (bu oturumun dersi): Süsle'ye telefonda ölçmeden ya da ekran kaydı görmeden kod değişikliği gönderilmez; ölçmeden gönderilen düzeltmelerin ikisi yeni hata çıkardı. Zamanlamaya duyarlı kod (kaydırma, boşta çağrı) yalnız telefonda sınanır.
- Sıradaki: (1) #572'nin doğrulaması; (2) destansı ve efsanevi geçişteki donmanın telefonda ölçümü (JS mi, çizim mi), sonra tek düzeltme; (3) pil ve ısı (2. sahne, SVG ve Skia, Wi-Fi `adb`); (4) P9 için tek Canvas'lı ızgara denemesi; (5) tasarım performans prensipleri (proje sahibiyle, 3 ve 4'ün sayılarıyla); P8 ve iPhone karşılaştırması sonra.
- Açık küçükler: açık kaynak bildirimleri ekranı (karar bekliyor), Windows'ta Skia `postinstall` hatası (`fs.cpSync`, neden doğrulanmadı), yırtma penceresindeki kare düşüşü (554 → 300), telefonda bakılacaklar (M15-46/1, M3-09, M15-30, Süsle karoları, kırpılmış kareler). Tuzaklar: `deploy-dev` main'deki `ci` bitince koşar (birleşmeden ~25 dk sonra OTA; yayını `actions_list` ile doğrula), `.claude/worktrees/` kapısı, hoisted `node_modules`.

## Devir notu (9 Kasım 2026, canlı öncesi denetim)

- Faz 0–2 bitti: `performans` ajanı (#531), güvenlik 1 (#532), performans 1 (#533), güvenlik 2 (#534, onaylı), P2a #535, P2b #537 (D5 `after` imleci ve `venue_chat_removed`, D6 Sprengja işi açık, D9 24 saat saklama). M1 #539, M2 #540, F1 #541. Tablodaki kod paketleri bitti; kalanlar onay (C3), build (C4, F3), panel (C5, F4) ve hukuk (F5) işleri, F2 Semte Git üretimde açılmadan önce.
- M1 için not: E2'de masa yoklaması (`features/rooms/queries.ts` → `ROOM_CHECK_SECONDS`) kanal bağlıyken seyrekleşmeli ve ekran odakta değilken durmalı; `useChannel`'ın abonelik durumu gerekebilir.
- Yerel test (bu container): `dockerd` elle başlar; vekili docker ağına açan yönlendirme bu oturumda izin almadı, entegrasyon testleri CI'da koştu; `functions serve` npm'e vekilden ulaşsın diye `--env-file` ile `HTTPS_PROXY` (docker ağ geçidine yönlendirilmiş) ve `DENO_CERT` (vekil CA'sı `supabase/functions/` altına kopya, commit edilmez) gerekir.
- Faz 3 (canlı yapılandırma) bulguları F satırlarında; panel işleri ve onay bekleyenler (C3) proje sahibine verildi.
- Yeni oturum aynı promptla başlar, tablodaki ilk "Açık" paketten sürer.

## Canlı öncesi denetim (9 Kasım 2026)

Kota tahmini (200 eşzamanlı, günde 2.000 aktif): ücretsiz planda önce eşzamanlı Realtime bağlantısı (200) ilk zirvede, Edge (500 bin/ay) 2–4 günde, 500 MB veritabanı birkaç haftada dolar. Pro'da önce Edge çağrısı (~9M/ay, 2M dahil, aşım ~15 $), sonra Realtime mesajı (~10–15M, 5M dahil, aşım ~25 $); D4–D6 bu yükü kabaca yarıya indirir.

Kaynak: `guvenlik` (A: migration ve Realtime, B: Edge Function'lar, C: sırlar, workflow, mobil), `performans` (D: sunucu, E: mobil), ana oturum (F: canlı yapılandırma). Yeni oturum bu tablodan sürer.

| #   | Önem   | Bulgu                                                                                                                                                                                                                        | Durum                                                                                         |
| --- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| A1  | YÜKSEK | Oda kanallarına (`room:`, `messages:`, `game:`, `presence:`) masadaki her kişi yayın ve presence gönderebiliyordu (kural 9)                                                                                                  | Düzeltildi, #532                                                                              |
| A2  | ORTA   | Lobi kanalı (`venue:`) süresi geçmiş check-in'e açıktı                                                                                                                                                                       | Düzeltildi, #532                                                                              |
| A3  | ORTA   | `session:` kanalı bitmiş check-in'e de açık                                                                                                                                                                                  | Gerekmez: konu yalnız o hesabın kendi check-in'i                                              |
| B1  | YÜKSEK | Bildirimde hız sınırı yok; profil bildirimi her seferinde fotoğraf ve kapak kopyası yazar                                                                                                                                    | Düzeltildi, #532 (saatte 30, günde 100)                                                       |
| B2  | ORTA   | Yeni yükleme URL'i alınınca eski imzalı URL 2 saat geçerli; sahipsiz `p/` dosyası kalabilir, hesap silmede silinmez                                                                                                          | Düzeltildi, #534 (`upload_paths`, 2 saatte 20 URL)                                            |
| B3  | ORTA   | Hesap silmede PostHog kişi silme bir kez dener, hata olursa kalır                                                                                                                                                            | Düzeltildi, #534 (`analytics_deletions`, en çok 30 gün)                                       |
| B4  | ORTA   | Oda ve DM tepkilerinde hız sınırı yok (mekan ve semt sohbetinde var)                                                                                                                                                         | Düzeltildi, #534 (`reaction_rate`, 10 sn'de 10)                                               |
| C1  | ORTA   | `docs/OPS.md`'de numara=kod biçiminde örnek çift; kapı bu biçimi yakalamıyordu                                                                                                                                               | Düzeltildi, #532 (`test-otp-pair` kuralı); panel işi                                          |
| C2  | ORTA   | Üretim OTA'sı yerel `.env`'deki `EXPO_PUBLIC_*` değerlerini pakete taşıyabilir                                                                                                                                               | Düzeltildi, #548 (`pnpm ota:production` `.env` varken durur)                                  |
| C3  | ORTA   | `dev-live.yml` sır taşıyan işte action'lar SHA'ya sabit değil                                                                                                                                                                | Düzeltildi, #543 (onaylı; `deploy-dev.yml`'nin SHA'ları)                                      |
| C4  | ORTA   | Android `blockedPermissions` yok (SYSTEM_ALERT_WINDOW, depolama, arka plan konumu, mikrofon)                                                                                                                                 | Düzeltildi, #546 (0.10.0 build'i)                                                             |
| C5  | ORTA   | PostHog istemci IP'si ve Sentry IP saklama                                                                                                                                                                                   | Sentry kodda, #548 (`ip_address: null`); PostHog paneli kaldı                                 |
| D1  | KRİTİK | Yabancı anahtarlarda indeks yok (`dm_messages.reply_to_id`, `messages`, `venue_chat_messages`, semt, `game_events.session_id` ve diğer `session_id`'ler, `table_sessions.user_id`): silme ve hesap silme bütün tabloyu tarar | Düzeltildi, #533 (genel indeks bloğu ve `indexes.test.ts`)                                    |
| D2  | YÜKSEK | Lobi indeksi kapanmış masaları da tarıyor                                                                                                                                                                                    | Düzeltildi, #533                                                                              |
| D3  | ORTA   | `cron.job_run_details` yalnız Sprengja için temizleniyor                                                                                                                                                                     | Düzeltildi, #533 (gecelik temizlik)                                                           |
| D4  | YÜKSEK | `chat_send` her mesajda `rooms.last_activity_at`'i yazıyor; satır Postgres Changes'la masaya ayrıca gidiyor ve istemci iki sorguyu yeniden çalıştırıyor                                                                      | Düzeltildi, #535 (dakikada en çok bir yazım)                                                  |
| D5  | YÜKSEK | Mekan sohbeti yayınında her telefon 50 mesajlık sayfayı yeniden çekiyor (Edge ve egress)                                                                                                                                     | Düzeltildi, #537 (`after` imleci, `venue_chat_removed`)                                       |
| D6  | YÜKSEK | `sprengja-explode` saniyelik işi kapalı; telefonlar yokluyor (ayda ~3M Edge çağrısı)                                                                                                                                         | Düzeltildi, #537 (iş migration'la açık)                                                       |
| D7  | ORTA   | Mekan sohbeti sayfasında `venue_chat_session` satır başına çalışıyor                                                                                                                                                         | Düzeltildi, #535                                                                              |
| D8  | ORTA   | `delete_old_messages` bütün `rooms`'u tarıyor, `skip locked` yok (kural 10)                                                                                                                                                  | Düzeltildi, #535 (mesajlardan başlar, 10.000'lik parti, `skip locked`)                        |
| D9  | ORTA   | Temizlenmeyen tablolar: `game_events`, `game_secrets`, `tabu_turns`, `rooms.game_state`, `join_requests`, `table_invites`                                                                                                    | Düzeltildi, #537 (24 saat, proje sahibinin kararı)                                            |
| D10 | ORTA   | `broadcast.ts` her konuya ayrı POST; `useCurrentRoom` filtresiz ve 4 sn yoklama                                                                                                                                              | Düzeltildi, #535 (`broadcastMany`) ve #539 (`useCurrentRoom`)                                 |
| D11 | ORTA   | Her Edge isteğinde `auth.getUser` (30–80 ms)                                                                                                                                                                                 | Bilerek kalır: ban ve silme hemen geçerli olsun (gizlilik önce)                               |
| E1  | YÜKSEK | `queryClient` varsayılan `staleTime` 0; ön plana dönüşte ve bağlantı dönüşünde canlı sekmelerin bütün sorguları yeniden okunur                                                                                               | Düzeltildi, #539                                                                              |
| E2  | YÜKSEK | Masa yoklaması (`ROOM_CHECK_SECONDS = 4`) kanal bağlıyken ve sekme gizliyken de sürer (12 kişide saniyede 3 istek)                                                                                                           | Düzeltildi, #539                                                                              |
| E3  | YÜKSEK | Sohbet satırı `memo`'suz ve beş context'e abone; her mesaj ya da tepki bütün pencereyi yeniden çizer                                                                                                                         | Düzeltildi, #539                                                                              |
| E4  | ORTA   | Süre dolunca bütün telefonlar aynı anda `advance` çağırır, 2,5 sn'de bir jittersiz tekrar (7 oyunda kopya)                                                                                                                   | Düzeltildi, #539                                                                              |
| E5  | ORTA   | `usePhoto` → `kept` Map'i sınırsız büyür                                                                                                                                                                                     | Düzeltildi, #539                                                                              |
| E6  | ORTA   | Sohbet duvar kâğıdı bant başına 9 tam boy `Image` katmanı                                                                                                                                                                    | Düzeltildi, #540 (şerit ekran dışı birleştirilmez)                                            |
| E7  | ORTA   | `LivePencil` gizli profil sekmesinde de zamanlayıcıyla çalışır                                                                                                                                                               | Düzeltildi, #539                                                                              |
| F1  | ORTA   | `PLAY_CHECKLIST.md` §3.7 veri tablosunda doğum tarihi, cinsiyet, mekan ve semt sohbeti eksik (`listing-tr.md` güncel)                                                                                                        | Düzeltildi, #541                                                                              |
| F2  | ORTA   | Semte Git: semt (yaklaşık konum) saklanıyor; gizlilik politikası, Play formu ve App Store etiketi bunu yazmıyor                                                                                                              | `DISTRICT_VISIBLE` üretimde açılmadan önce (belge, panel)                                     |
| F3  | ORTA   | iOS `PrivacyInfo.xcprivacy` (`ios.privacyManifests`) yok; App Store gizlilik etiketi listesi `listing-tr.md`'de                                                                                                              | Düzeltildi, #546 (manifest; ilk App Store build'inde denetlenir)                              |
| F4  | ORTA   | Üretim build'inde Sentry kaynak haritası yok (`SENTRY_DISABLE_AUTO_UPLOAD`)                                                                                                                                                  | Panel işi (token proje sahibinde)                                                             |
| F5  | —      | Yasal metinlerde veri sorumlusu ve hukuki alanlar boş; onay sürümleri `draft-*`                                                                                                                                              | Metinler yazıldı (`docs/decisions/yasal-metinler.md`); ad soyad ve açık işler proje sahibinde |

## Devir notu (8 Kasım 2026, telefon revizeleri)

- Bu PR: profil kapağı 120 ve şeride kayan fotoğraf ve ad (`profile/index.tsx`, §4.W), Aktiviteler'de paket sayısı tam görünür ve Etkinlikler / Geçmiş başlığın altında sabitlenir (`Screen` → `scrollY`, `pinned`), riso düğme dokusu düğmeyi kaplar (`kit.tsx` → `TEXTURE_FILL`), yeni mesaj düğmesi riso 44, mekan sohbeti çubuğunda başlık tam boy ve yazanlar altta (`ChatTopBar` → `under`), sohbet çubuklarında kapsüller hareketsiz (`FxMoves on={false}`).
- Önceki paketten (#524–#526) telefonda doğrulanacak: riso doku ve kayma, Süsle şeridi ve Hepsini gör'deki paket atlama, kapak yükleme, set balonu grubunda gönderilmekte olan mesajın alt süsü.
- Telefonda doğrulanacak: kapakta kaymanın yumuşaklığı ve yarıda bırakınca yerleşme, sabitlenen anahtarın geçişi, 18'lik yazan yüzleri.
- Açık: gece E2E 6–8 Kasım'dır kırmızı; görsel kapı görüntüleri bu ortamdan indirilemiyor.

## Sıradaki toplu OTA'da toplananlar

Proje sahibinin "bitti"sine kadar toplanan hata ve revizeler; "bitti"de paketlere bölünür. Boş.

## Sıradaki build'de toplananlar

Native değişiklik isteyen, onaylanmış ama yeni build beklediği için yapılmamış işler. Build alınacağı zaman hepsi tek PR'da yapılır (`app.json` → `version` artar, `.claude/skills/yayin`), yapılan madde buradan silinir.

- 0.15.0 build'ine girdi (5 Aralık): bildirimlerin gelmemesi (`SkallMessagingService.kt`), yerel kapsül oynatıcısı, cam hedefi ve durgun buzlu cam, SVG yerleşim olayı.
- 0.16.0 build'ine girdi (6 Aralık): MMKV, başlangıç profili, SMS kodunu otomatik okuma (sunucu sırrı üretimde proje sahibinde), Play Integrity'nin yerel yarısı (sunucu denetimi Play Console bağlantısını bekler), konuşma kısayolları (balon ve paylaş menüsü yok), uygulama açıkken DM ön okuması, ağ durumu (NetInfo). Girmeyecek: Android 16 geri tuşu kuralı ve geri hareketi önizlemesi (proje sahibi: hayır). Karar bekleyen: uygulama içi puanlama, gerçek telefonda hız ölçümü.
- Aynı taramadan, build istemeyen onaylılar (6 Aralık): DM gönderim kuyruğu (sunucu, mesaja telefonda kimlik), fotoğraflarda bulanık ön izleme (sunucuya küçük alan), Sentry'de Play çökme ve donma eşiği alarmı (ücret çıkarsa önce sorulur), bütün sohbetlerde taslak ("Taslak" satırı yalnız Mesajlar'da; ürün belgesine yazılacak). Karar bekleyen: gerçek telefonlardan hız ölçümü (Sentry kotası).
- Sıradaki build'e hazır (13 Aralık): moderatöre yeni şikayet bildirimi; Kotlin tarafı main'de (`PushDrawer.kt` → "Moderasyon" kanalı, `ic_bildirim_sikayet`), build'le kendiliğinden gelir, ayrıca iş gerekmez (§4.AF).
- **Süsle kasması** (proje sahibi, 3 Aralık: hâlâ kasıyor): `performans` (3 Aralık) native değişiklik gerekmediğine hükmetti, düzeltme OTA ile gider, build beklemez. Olası nedenler: çekmece ızgarası pencereli değil (`profile/capsule.tsx` → `OptionGrid`, `onScroll` her karede), bütün kapsül Skia çizimi UI iş parçacığında (`capsuleSkia.ts` → `CAPSULE_SKIA_WHOLE`), 17 Kasım'dan beri ölçülmedi; önce telefonda iz alınır.

## Devir notu (8 Kasım 2026, Semte Git)

- #522 main'de: §4.V, K-90; `district`, `district-chat`, migration `…_semte_git.sql`, ekranlar (Aura v146). Kart yalnız yerel ve dev projesinde görünür (`DISTRICT_VISIBLE`); dev'de örnek soru ve elle semt seçimi var.
- Üretime açmadan önce: gerçek sorular `pnpm admin:gecit-import` ile yüklenir, `DISTRICT_VISIBLE` üretimde açılır, sınırlar (`content/districts.json`, kaba çizim) sahada denenir.
- Açık aktarım maddeleri: bilet çentikleri, kart→Geçit morph geçişi, odanın iskelet yüklenişi; `words.test.ts`'te "oda" için üç metin istisnası.
- Bekleyen ayrı konu: Kapsülünü süsle kasması (önbelleği büyüten build ya da sade seçenek görünüşü), karar proje sahibinde.

## Devir notu (7 Kasım 2026, otomatik aksesuar paketi sistemi)

- İstek (proje sahibi): yeni aksesuar paketi gelince paketten çıkma, Süsle, Aksesuarlarım, Paketler kendiliğinden kurulsun. Bugün elle olanlar: paket kimlikleri (`pure/gifts.ts` → `GIFT_PACKS`, migration'lardaki `pack in (...)` check'leri, `gifts_in_pool`), çizimler (`capsuleAccessories.ts`, `setBalloons.ts` panodan elle), görseller (`features/gifts/art.ts` statik require), `PACK_GLOW`.
- Plan: (1) paket bilgisi yalnız `content/gift-packs.json`'da (sıra, kilit, ağırlık, temalı, tam set, parıltı); migration ile `gift_packs` tablosu, check'ler yerine yabancı anahtar, `gifts_in_pool`/`open_packs` tablodan; `GIFT_PACKS` katalogdan. (2) `pnpm seed` panolardan (`aria-label`'lı 80'lik kapsül SVG'si, `Balon<Paket>`) `accessoryArt.generated.ts` ve `setBalloons.generated.ts` üretir; çizimi olmayan aksesuar seed'i durdurur (çıkarma betiği: oturumun scratchpad'indeki `extract.py` mantığı, TS'e taşınır). (3) `assets/gifts/pack-<id>.webp`, `card-<id>.webp`'den `giftArt.generated.ts`; görseli olmayan paket gizli, kartı olmayan aksesuar karo düzeni (bugünkü gibi).
- Kartlar zaten otomatik (7 Kasım): `features/gifts/parts.tsx` → `CardFace`, nadirliğin boş kartı (`card-blank-<tier>`) + `lookCard`; aksesuar başına resim yok.
- Sonuç: yeni paket = panolar repoya + JSON girdisi + `pnpm seed` + tek PR (önce sunucu seed'i, sonra OTA). `supabase/`'e dokunduğu için `guvenlik` denetimi gerekir.

## Devir notu (7 Kasım 2026, genişleyen katalog: ekranlar)

- PR 2: 60 çizim (`capsuleAccessories.ts`), çoklu `x:` (yuvasındaki parçayı örter), hareket katmanı (`capsuleFx.ts`, `FxSvg`), Süsle'de yuvalar (Kaydet `gifts/wear`), Aksesuarlarım yuvalar, tam set balonu (`setBalloons.ts`). OTA.
- Açık: Elf ve Ninja paket görseli tuvalde yok; gelince `features/gifts/art.ts` → `PACK_ART`'a eklenir (ve `PACK_GLOW`), Paketler'de kendiliğinden görünür.
- Çizilmeyenler: renk akışı (hue-rotate), balonun kenar kayması, sarmaşık kayması, düşen yaprak, ateş böcekleri, kesik parlama.
- Telefonda doğrulanacak: hareketlerin hızı ve merkezi, parlama bandının kare geçişi, liste ekranlarında akıcılık.

## Devir notu (7 Kasım 2026, genişleyen katalog: sunucu #512)

- #512 main'de: 40 + 20 aksesuar (`content/gift-packs.json`: `slots`, temalı `pack`, `retired`, `fullSet`), yuvaya çoklu takma (`gifts/wear`, `equip` aynı yuvadakini çıkarır, `slot_conflict`), Elf/Ninja kilitli (tam set parçaları yarı ağırlık), ilk 7 parça `retired`. Kararlar §4.U'da.
- Sıradaki PR 2 (`tuval-aktarim`, panolar repoda): 60 çizim `capsuleAccessories.ts`'e (panolardaki SVG; Efsanevi/Destansı hareketi panonun CSS keyframe'lerinden, hareketi azaltta durur), çoklu `x:` katmanı (`capsuleLook.ts`, `look.ts`), Süsle'de yuvalar (KapsulHediye), Aksesuarlarım, tam set balonu (`fullSetOf`; yalnız mekan sohbeti + anonim), Elf/Ninja paketleri Paketler'de.
- PR 1'de geçici: uygulama 4 paketi gösterir (`TierPack`, `packsInOrder`); `capsuleLook.test.ts` çizim testi ilk 8 parçaya daraltıldı, PR 2'de bütün kataloğa döner.
- Açık soru (proje sahibine soruldu): Elf ve Ninja'nın paket görseli tuvalde yok; Paketler'deki hâli için pano gerekir.

## Devir notu (7 Kasım 2026, hediye kataloğu genişliyor)

- #509 ekranlar ve #510 (dev projesinde dört paket açık, sınırsız) main'de.
- Sıradaki paket: tuvalin yeni panoları (AksesuarSiradan/Nadir/Destansi/Efsanevi, PaketElf, PaketNinja, BalonElf, BalonNinja, KapsulHediye; canlı tuvalde, repoda yok); karar §4.U "Genişleyen katalog ve yuvalar": 40 + 20 aksesuar, yuvaya takma (çoklu), Elf ve Ninja kilitli "Yakında", tam set balonu. Sunucu (katalog, yuva modeli, migration) ve ekranlar; iki PR'a bölünmeli.
- Açık: aksesuar hareketleri (Efsanevi kıpırdar, parçacık, hale) için rapor ya da `hareket.json` yok; Elf/Ninja oranları.

## Devir notu (7 Kasım 2026, hediye paketleri ekranları)

- Ekran PR'ı: Aktiviteler kartı, Paketler çemberi, Oranlar, yırtma, kart eğme (Reanimated, Skia yok), Aksesuarlarım (Profil satırı), kapsülde `x:` katmanı, açılışta `gifts/login`, Süsle'de pakete dönen parçalar gizli. OTA; native değişiklik yok.
- Telefonda doğrulanacak: gözlük ve kulaklığın kapsüldeki hizası (tuvalin kapsülü daha uzun başlı; baş tepesine ve vizöre göre hizalandı), çember konumları, yırtma ve eğme ışığı (mixBlendMode), koyu tema.
- Tahmin edilen değerler: Gümüş, Altın, Elmas çember parıltı renkleri (panoda yok); kartın ışın deseni (conic) çizilmedi.

## Devir notu (7 Kasım 2026, hediye paketleri, #507)

- #507 main'de (onaylı): hediye paketleri sunucusu (§4.U, K-89): `gifts` (state, login, open, equip), tablolar, `content/gift-packs.json`, kural 10 eki; v134 panoları `docs/design/aura/project/` (AktivitelerHediye, Paketler*, PaketAcilis*, PaketKartEgme, Aksesuar\*, KapsulAksesuar, HediyeDar, GaleriHediye, hediye.css).
- Sıradaki: ekran PR'ı (`tuval-aktarim`): Aktiviteler kartı, Paketler çemberi, Oranlar sheet, yırtma, kart eğme (Skia/Reanimated), Aksesuarlarım (Profil bilgi kartı satırı), kapsül çizimine `x:` katmanı (`features/capsule/look.ts`, `CapsuleStage.tsx`), açılışta `gifts/login`; Süsle'de Bere, Kasket, Kulaklık, Taç gizlenir. Hareket `motionHediye` rapordaki tabloda; tuvalin `hareket.json`'u #502 öncesi, alınmadı.
- Görseller tuvalin asset deposunda (panolardaki `/_blob/<id>`: paket, kart çerçevesi); aksesuar çizimleri `KapsulAksesuar.dc.html` içinde SVG.
- Geçici: Bronz %70/22/7/1; Gümüş, Altın, Elmas oranları öneri, açılmadan önce proje sahibine sorulur. Hepsine sahipken sayaç durur. Nadir aksesuar ve nick yenileme bilinçli kabul.

## Devir notu (6 Kasım 2026, revize turu 3, #504 ve #505)

- Birleşti: R-5 masa başlık kartının altı oval, R-6 posterde "Aç" beyaz, H-6 kişiler çekmecesi Reanimated (açık çekmece oyunların üstüne açılır), H-7 çekmece kaydırınca parmağı izleyerek kapanır, R-8 yedi oyun lobisi tek düzende (`features/games/GameLobby.tsx`, Vampir örnek).
- Bekleyen: R-7 posterde oy sayısı sağ altta, basınca animasyonlu (tuvalde pano yok, Masa panosu çizilince); Kinshi lobisinin kural metni yok (proje sahibine soruldu); Signum kaptan/aday işareti adın yanında ("Ad · Kaptan"), ayrı rozet isterse pano.
- Telefonda doğrulanacak: R-5…R-8, H-6, H-7; önceki turlardan H-3, H-4, G-1–G-4, kalan gradyan. Bekleyen öneriler: G-5/Ö-1 (0.94 mü 0.96 mı), Ö-6, Ö-4, Ö-9; balon gölgesi kuyrukta, uzun mesajda ifade çekmecesi.

## Devir notu (6 Kasım 2026, revize turu 2, #502)

- #502 birleşti: canlı cam ve sekme bulanıklığı kapalı, geçişler 2× hızlı, kenar solmaları yok (Keşfet haritası hariç); `docs/decisions/cam-kapali.md`. Referanslar Bluesky ve Mattermost, lisans kesin kuralı (CLAUDE.md).
- Bekleyen öneriler (`docs/decisions/bluesky-karsilastirma.md`): G-5/Ö-1 basma hareketi tuvaldeki gibi (tuvalde 0.96 ile 0.94 çelişkili), Ö-6 klavyeyi parmakla kapatma, Ö-4 sorgu önbelleğini telefonda saklama, Ö-9 Expo 58 (native).
- Telefonda doğrulanacak: kalan gradyan var mı (görüntüyle), H-3, H-4, G-1–G-4; 1. turdan açık öneriler: balon gölgesi kuyrukta, uzun mesajda ifade çekmecesi.

## Devir notu (6 Kasım 2026, ekran görüntüsü revize turu 1)

- #499 main'de (onaylı): R-1 Masa kişiler çekmecesi (tuval v119 MasaCekmece\*), R-2 "Masadan çıkar" (K-88, `rooms/remove`, kural 5 ve 10 ekleri), R-3 mekan sohbeti üst çubuğu, R-4 mekan adı satırı, H-1 sohbet akışının sona tutunması, H-2 balon ve kuyruğu tek şekil, H-3/H-4 ifade çekmecesi, H-5 büyük emoji.
- Telefonda doğrulanacak: H-3, H-4 (klavye kapalıyken de oluyorsa ve hangi sohbette, sor); G-1–G-4 koyu tema ve 320 dp.
- Açık öneriler: balon gölgesi kuyruğun altında yok; çok uzun mesajda ifade çekmecesi ekranın üstüne yaslanıyor (Telegram mesajı çekmece içinde kaydırır).
- Sıradaki: aynı promptla yeni oturum, yeni ekran görüntüleri.

## Devir notu (6 Kasım 2026, Kaupholl'u açmaya kalanlar)

- #494: senaryo düzeltmeleri T-1, T-2, B-1, B-3 main'de; B-2 kural 10'a eklendi (onaylı).
- #497 Kaupholl ekranları, ardından `kaupholl.available: true` (proje sahibinin kararı, 6 Kasım). Dev'de 6 örnek soru; gerçek 200 sorunun taslağı `kaupholl-sorular`'da, doğrulama ve aktarma proje sahibinde. Üretim yayını gerçek sorular aktarılınca.

## Devir notu (6 Kasım 2026, Signum, Kibrit ve Sprengja açıldı)

- Proje sahibinin kararıyla üçü `available: true` (seed); Kaupholl ekranları gelene kadar "Yakında" (§6 panoları tuvalde bekleniyor).
- Dev'e seed, fonksiyonlar ve preview OTA `deploy-dev` ile gitti; dev'de `sprengja-explode` açık (`docs/decisions/4.6.8-sprengja-dev.md` → Açılış). Üretimde iş kapalı: üretim yayınında `cron.alter_job` ile proje sahibi açar.

## Devir notu (6 Kasım 2026, oyunların senaryo analizi)

- Analiz edilenler: Kaupholl (`docs/decisions/senaryo-kaupholl.md`: T 3, D 3, B 3) ve Kibrit (`senaryo-kibrit.md`: H 1, T 1, D 2). Düzeltme yok; T kararları belgelerin §5'inde.
- Sıradaki oyun: **Sprengja**, sonra Signum, Krot, Vampir Köylü, Kapsül Anlat. Aynı promptla yeni oturum.
- Onay beklemeden yapılabilecek ilk düzeltme paketi: Kibrit H-1 (`kibrit_advance`'in 1 sn erken payı) ve D-1.

## Devir notu (5 Kasım 2026, Kaupholl sunucusu)

- PR B: SPEC_V4 Adım 4.6.10 ve K-87, CLAUDE.md kural 3 (`guess`/`bet` sıra numarası istisnası) ve kural 10 ekleri; `20261202090000_kaupholl.sql`, `functions/kaupholl`, `tests/kaupholl.test.ts`, yönetici betikleri (`admin:kaupholl-import`, `admin:kaupholl-stats`, `kaupholl:export-check`, `kaupholl:compare`), sahte örnek deste. Kararlar `docs/decisions/4.6.10-kaupholl.md`. `kaupholl.available: false`.
- Değişmez kurala dokunduğu için birleşme proje sahibinin "onaylandı"sını bekler.
- Sıradaki: PR C (özel depolarda içerik), Aura farkları (§6), sonra ekranlar (`tuval-aktarim`); toplu açma en sonda.

## Devir notu (5 Kasım 2026, Kibrit ekranları)

- Kibrit ekranları (Aura v90, 11 pano): `features/games/kibrit/KibritGame.tsx`, ölçüler `theme/kibrit.ts`, `kibritApi`, yeni `note` ikonu; kararlar ve tasarıma sorulacaklar `docs/decisions/kibrit-ekranlar.md`. `kibrit.available` hâlâ `false`.
- Sıradaki: proje sahibinin telefonda bakması ve çizilmemiş hâllerin (Yeterli kâğıt yok, 320 dp, 7+ oyuncu, uzun soru…) tasarımda yanıtı; sonra ayrı PR'la `kibrit.available: true` + `pnpm seed`, sorarak.

## Devir notu (5 Kasım 2026, Signum ekranları)

- #472 kelime havuzu (`content/signum-words.json`, 279 kelime, `docs/decisions/signum-kelimeler.md`); bu PR Signum ekranları (Aura v87, 13 pano `Signum*`, rapor `docs/design/aura/aktarim-signum.md`): `features/games/signum/` (SignumGame, SignumParts), `lib/signumGame.ts`, `theme/signum.ts`, `api.ts` → `signumApi`. `games.json`'da `signum.available: false`.
- Bilerek yok: karo 180° dönüşü (raporda onay bekliyor). Rakibin işareti gösterilmez (kural 3). Raporda çizilmeyen dört yerde uygulanan öneriler (proje sahibince onaylı): kara karttan sonuca "Sonucu gör" düğmesi; açanın adı yerine takım adı ("Pembe takım … kartını açtı"; açık durum açanı tutmuyor); süs kankileri ve kapsül aşamaları Kinshi'ninkiler; kaptansız biten oyunun metni.
- Karo kelimeleri yazıldığı gibi (büyük harf yok; en geniş 36,97 px / 37). Görünüm önbelleği oturuma bağlı (`signumViewKey`). Dört öneri proje sahibince onaylı (5 Kasım). Açmadan önce: cihazda 320 dp ve en büyük yazı. Sonra ayrı PR'la `signum.available: true` ve `pnpm seed`.

## Devir notu (5 Kasım 2026, Krot ekranları)

- Krot ekranları (Aura v86, 13 pano): `features/games/sahtekar/KrotGame.tsx`, `KrotParts.tsx`, ölçüler `theme/krot.ts`; `sahtekar.available: true` + seed. Kinshi'nin çubuk, kapsül, deste ve kankileri ortak: `features/games/riso/`, `theme/riso.ts`. Kararlar `docs/decisions/krot-ekranlar.md`.
- Yayın: önce dev projesine #464 migration'ı, `sahtekar` fonksiyonu ve seed, sonra OTA. Native yok; cihazda denenmedi, görsel kontrol proje sahibinde.
- Proje sahibinin dört kararı (oy düğmesi "1/2 şüpheli seç", Hazırım, oyun sonunda yalnız tahminin tutup tutmadığı, 6–12 oyuncuda iki sıra, kutu 300) `krot-kararlar` PR'ıyla uygulandı; ayrıntı `docs/decisions/krot-ekranlar.md`. Yalnızca OTA; cihazda denenmedi.

## Devir notu (5 Kasım 2026, Kaupholl)

- Onaylı kurallar ve plan: `docs/decisions/kaupholl.md` (v3.1 son hâl; açık karar yok, kurallar artık değişmez). #460 riso görselleri (`kauphollArt`), #474 gizli içerik kapısı (PR 0: `pnpm guard:secrets`, `docs/OPS.md` → Gizli içerik kapısı) birleşti.
- Sıradaki: **PR A**, yalnızca saf mantık `supabase/functions/_shared/pure/kaupholl.ts` + vitest (§7 "PR A"): tahta, C3 oranları, kazanan, puan, aşama makinesi (otomatik kesinleşme), `seq` kuralları, `publicState`/`viewFor`, soru seçimi ve gevşetme (masada tekrar yok, `questions_exhausted`), zor sorunun yeri, Türkçe sayı. Migration, fonksiyon, SPEC ve ekran yok.
- Sonra PR B (sunucu, SPEC 4.6.10 adayı: numara o gün main'de yeniden denetlenir), PR C (özel depolarda içerik), Aura farkları (§6), en son Prompt 3. Her PR birleşmeden önce proje sahibine kontrol sonuçları bildirilir.
- Açık iş: `supabase/tests/sahtekar.test.ts` → "ends the game without results when an impostor leaves" ara sıra düşüyor (sahtekâr sahip seçilince `leave-game` → `bad_request`); düzeltme yalnızca testte.

## Devir notu (5 Kasım 2026, Sprengja içerik ve dev doğrulaması)

- Birleşenler: #473 (harf grubu v3, 96 grup 40/36/20, `content/sprengja-letter-groups.json`; seed dev'e uygulandı), #478 (`pnpm latency:sprengja` bot masası; D-1–D-6 `docs/decisions/4.6.8-sprengja.md`, sonuçlar `4.6.8-sprengja-dev.md`: altısı geçti, Realtime p90 841 ms ölçütü az aşıyor). Dev'de `sprengja-explode` kapalı, `is_available: false`; ikisini açmak proje sahibinde.
- Sıradaki paket (3): Aura'da Sprengja panoları önce tuvalde güncellenir (canlı tuval `project/Sprengja*.dc.html`, 10 pano): halka 3–8 kişi, "Atışlar · n", "HARF GRUBU" (`SprengjaHece`), devralma, ortak kazanan, yarıda kalma, son turda "Sonuçları gör". Sonra `tuval-aktarim` ile ekranlar.
- Paket 4 (saha testi raporu) saha testinden sonra; `yol` ve `tut`'un atış süresi ayrıca izlenir (O-15).

## Devir notu (5 Kasım 2026, Kibrit sunucusu)

- #461 görseller (`features/games/kibrit/kibritArt.ts`), #465 SPEC Adım 4.6.9 ve K-86 (kural 3, 7, 10 ekleri; kart "Yakında"), #476 sunucu: `20261201090000_kibrit.sql`, `functions/kibrit`, `pure/kibrit.ts`, `tests/kibrit.test.ts`. `games.json`'da `kibrit.available: false`.
- API: `kibrit/start { rounds? }`, `view` (kendi kâğıdı ve oyu, `paperRev`/`voteRev`), `write { step, rev, text }`, `draw`, `to-vote`, `vote { step, rev, target }`, `skip`, `ready`, `next`, `advance`; bildirim `safety/report { target: 'kibrit_paper' }`. Açık durum `readKibritState`, sonuç `readKibritResult` (`lastGame.kibrit`).
- Sıradaki: Kibrit ekranları (Prompt 3: Aura v90, kararla değişen panolar SPEC 4.6.9 "Görünüş" tablosunda), proje sahibinin onayı gelince. Sonra ayrı PR'la `kibrit.available: true` ve `pnpm seed`.
- Açık: yanlışlıkla açılan `claude/kibrit-sunucu-v2` dalı silinmeli (proje sahibinin izni); `scripts/seed/signum.test.ts`'in 500 tahtalık testi 5 sn sınırına yakın, CI'da arada düşüyor.

## Devir notu (5 Kasım 2026, Sprengja sunucu motoru)

- Birleşenler: #454 (riso görselleri, `sprengjaArt`), #466 (motor, adım 4.6.8, K-85: `20261129090000_sprengja.sql`, `functions/sprengja`, `pure/sprengja.ts`, `tests/sprengja.test.ts`; kararlar `docs/decisions/4.6.8-sprengja.md`). Dev'e gitti; `sprengja-explode` cron işi kapalı, `available: false`.
- Sıradaki paketler, her biri ayrı PR, bu sırayla: (1) harf grubu içeriği (#473 ile birleşti): onaylı 96 grup, 40 kolay / 36 orta / 20 zor (bitişik dizi sıklığıyla, mastar eki hariç), `public.cards` deck `sprengja` (`word` grup, `theme` kademe), `content/` + seed; (2) dev doğrulaması D-1–D-6 (pg_cron sürümü, boşta ve yükte performans, maliyet, arka plan ve bağlantı dönüşü), `pnpm latency` Sprengja ölçümü ve bot masası, rapor proje sahibine, cron'u açmak onun onayıyla; (3) Aura ekranları (Prompt 3): 3–8 kişilik halka, bomba hareketi, devralma, ortak kazanan, yarıda kalma, son turda "Sonuçları gör", panolar önce Aura'da; (4) saha testi (ilk iki oyun ön kontrol; denge: oyuncu sayısı başına iki grup × üç oyun) ve rapor.
- Kurallar ve sınırlar SPEC_V4 → "Adım 4.6.8: Sprengja" ve K-85'te; harf grubu kademelerinin listesi proje sahibinin onayladığı v3 belgesindedir (sohbette, repoda değil: yeni oturuma eklenmeli).
- Bu ortamda yerel Supabase: imajlar `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io` ile; Edge runtime npm indirmesi için proxy sertifikası eklenmiş yerel imaj ister.

## Devir notu (5 Kasım 2026, Krot sunucusu)

- #464 Krot kişi bazlı sunucu (4.6.3): `20261130090000_sahtekar_v4.sql`, `functions/sahtekar`, `pure/sahtekarGame.ts`, `tests/sahtekar.test.ts`; kararlar `docs/decisions/4.6.3-krot.md` (dört teknik karar proje sahibince onaylı). Hazırım, Söyledim ve oy yalnızca saat işlerken sayılır (`turn_over`). Kural 3 ve 10'a dokunduğu için birleşme proje sahibinin "onaylandı"sını bekler; Krot ekranları bu PR birleşince başlar.
- API: `sahtekar/start`, `view` (rol: player/impostor/watcher/null), `ready`, `said`, `vote { targets }`, `guess { text }`, `advance`; açık durum `readSahtekarState`, sonuç `readSahtekarResult` (`lastGame.sahtekar`). `games.json`'da `sahtekar.available: false`.
- Sıradaki: Krot ekranları (CTO promptları → Prompt 2; Aura v86 "Krot (gizli kart ve şüpheli sırası)" satırı ve `Krot` panosu canlı tuvalden; görseller `sahtekar/krotArt.ts`; kapsül, deste, kanki ve üst çubuk `kinshi/KinshiParts.tsx`). Sonra `sahtekar.available: true` ve `pnpm seed`. "Bir koltuk seç" etiketi proje sahibi karar verene kadar korunur (rapor açık soru 1).

## Devir notu (5 Kasım 2026, Kinshi 320 dp: iki satır ve skor hapı)

- Birleşenler: #463 (deste ölçeklenir), #468 (tahminci paneli sayaçlara binmez), bu PR (proje sahibinin kararları: uzun kelime iki satır, skor hapı dar hâlde; `docs/decisions/kinshi-320dp.md`). OTA, native yok.
- 3-2-1 kankileri ve Oyun sonu konfetisi 320 dp'de: sahne yatayda bütün olarak ölçeklenir (`kinshiScene`); yalnızca konum oranlamak binişi dört katına çıkarırdı.
- #469: 320 dp'de Hayvanat bahçesi ve Emniyet kemeri 22'de çerçeveden 0,13/0,22 dp eksik; proje sahibinin kararı A (olduğu gibi, cihazda doğrulanacak kabul istisnası; `docs/decisions/kinshi-320dp.md`). Hap −120…120 için boşluk daraltma ve gerekirse alt satır.
- Telefonda bakılacak (cihaz yok, hiçbiri denenmedi; testlerin modeli RN yerleşimini kanıtlamaz): 320 dp ve en büyük yazıda beş rol; iki satırlı kartlar (Hayvanat bahçesi 320/390, Pazar kahvaltısı 320) ortada mı, iki kartta çerçeve; hap 99/99, −99/−99 (alt satır), 100/100; tahminci paneli uzayınca sayaçlar.

## Devir notu (5 Kasım 2026, Kinshi ekranları bitti)

- Birleşenler: #456 (Kinshi tabu düzeni, Aura v85: Takımlar, Tur öncesi, 3-2-1, Anlatıcı, Tahminci, Rakip, Gözlemci, Tur sonu, Oyun sonu; `features/games/kinshi/`, ölçüler `theme/kinshi.ts`, koyu açılış `DarkGameScope`; poster `kinshi` → oyun `tabu`, `PosterCard.tsx` → `conceptOf`; `tabu.available: true` + seed), #458 (Aura v94: açıkta dolu takım yüzeyi `TEAM_FILLS` #6A47F5/#D02860, sahip olmayanların Tur sonunda salt okunur sayı hapı). Takım renkleri her yerde tuvalinki (SPEC_V4 §4.2).
- Yayın: önce dev projesine #451/#453 migration'ları, `tabu` fonksiyonu ve seed, sonra OTA. Native yok; cihazda denenmedi, görsel kontrol proje sahibinde.
- Bilerek yok: kartın Doğru/Pas/Yasak! çıkış hareketleri (`hareket.json`'a girince ayrı PR). Çizilmemiş: kart yükleniyor/bağlantı hatası (bugün `Loader` ve ortak hata). 320 dp ve en büyük yazı: deste ekranla ölçeklenir (`kinshiDeck`, `docs/decisions/kinshi-320dp.md`); Anlatıcı ve Gözlemci görüntüsü proje sahibinin telefonunda.
- Oturumun seçtikleri (proje sahibi telefonda bakar): zaman kapsülü üç kademe (Tur öncesi ve 3-2-1 dolu, tur yarım, son 10 sn az); tahmincinin panelinde son üç kelime en yenisi üstte.

## Devir notu (5 Kasım 2026, Kinshi tabu düzeni)

- Birleşenler: #446 (Kinshi riso görselleri `assets/games/kinshi/`, `features/games/kinshi/kinshiArt.ts`), #451 (Kapsül Anlat kişi bazlı sunucu, 4.6.1: `20261126090000_kapsul_anlat.sql`, `functions/tabu`, `pure/tabuGame.ts`, `tests/tabu.test.ts`; kararlar `docs/decisions/4.6.1-kapsul-anlat.md`). Yayın önce sunucu; istemci değişmedi.
- Sıradaki paket: CTO promptları → Prompt 2, Kinshi ekranları (Aura v85, "Kinshi (tabu düzeni)" satırı ve `Kinshi` panosu, 11 ekran; kabul raporu proje sahibinde). Repoda yalnızca eski `Kinshi.dc.html` var; v85 panoları canlı tuvalden okunur. Ekranlar gelince `content/games.json` → `tabu.available: true` ve `pnpm seed`.
- Proje sahibinin kararları (5 Kasım), aynı PR'da: Tur sonu 30 sn ve son turdan sonra da Tur sonu (`20261127090000_kapsul_anlat_tur_sonu.sql`, SPEC_V4 §4.6.1), `tabu_local_deck` silindi, kart görselleri 888×1184 WebP q90 (4,3 → 1,2 MB).

## Devir notu (5 Kasım 2026, Vampir Köylü kapsül masa)

- #448: Vampir Köylü kapsül masaya geçti (Aura v83, K-84; gerekçe `docs/decisions/vampir-kapsul-masa.md`, kaynak `docs/design/vampir/kapsul-masa/`). OTA, native yok; cihazda denenmedi, görsel kontrol proje sahibinde.
- Masa görseli `scripts/art/vampirScene.ts` ile üretilir (`vampirScene.test.ts` hash'i denetler); oda görselleri tasarımın `arka-plan-masasiz/` PNG'lerinden aynı betikle (repoda PNG yok).
- Açık: VampirRolKarti, VampirGunduz, VampirEleme panoları yeni dile çevrilmedi (kabul raporu açık soru 6); 320 dp, en büyük yazı, açık tema ve yükleniyor/hata hâlleri tuvalde çizilmedi.
- Tasarımın tanımlamadığı ve oturumun seçtiği yerler (proje sahibi telefonda bakınca onaylar ya da düzeltir): gece seçimleri küçük yüzle, ortada en çok 1 + 3 aday, ikiden fazla kazanan 30'luk yüzle, Gündüz/Eleme madalyonunun yeri.

## Devir notu (5 Kasım 2026, Keşfet tüm şehirler)

- Keşfet varsayılanı "Tüm şehirler" (K-38 değişti, `SPEC_V4` §4.C); eski saklı şehir seçimi okunmaz (`placeStore` `v: 2`, anahtar aynı). Hush Coffee ve Yedegör Dürüm kapatıldı (`venues-test.json` `isActive: false`). OTA + seed; native yok.

## Devir notu (4 Kasım 2026 akşam, açık işler bitti)

- Birleşenler: #434 (devir notu), #436 (ci `integration`'da `pnpm gen:types` + `git diff --exit-code database.ts`; #430'un elle hizalaması biçim farkıydı, düzeldi), #440 (masa ve mekan sohbetinde açık eski sayfalar silinen mesajda ve değişen tepkide yeniden okunur, `useOlderPages` → `reread`; OTA, cihazda denenmedi), #442 (canlı tuvalin Kapsul/KapsulKoyu panolarına 8.1 işlendi).
- Bu container'da Docker açılıyor (`dockerd`) ama imajlar inmiyor (Docker Hub 429, ECR CloudFront 403): yerel stack yok, şemaya CI bakar.
- Oturumun yapabileceği açık iş kalmadı. Proje sahibinde: üretim yayınları (iki drop migration), 6.2 boş durumu ve K-83 paleti tuvale, C2/C3 (oyunların yeni hâli).

## Devir notu (4 Kasım 2026, sekme geçişi paketi)

- Denetim `docs/denetim/performans-2026-11.md`; sekme geçişi paketi sıranın önünde. Önce B4 birleşti (Çizim ölçümü: `Buzlu`, `Bulanma`, `Geliş`, `Kademe`, `Cam` ayrı ayrı kapanır, Geçiş ölçümü p95/takılma; OTA, üretimde etkisiz).
- B2: sekme açılışı ekranı yeniden çizmiyor (`lib/tabOpenings.ts`; OTA). Önce/sonra ölçümü: bu PR'dan önceki OTA'da ve sonrakinde protokolün tekrar akışı (JS p95); `Kademe` kapalı sayısı B2'nin üst sınırıydı.
- B6: gizli sekmede saatler ve Keşfet yoklaması durur, dönüşte gelişten sonra bir kez yetişir (`lib/tabActivity.ts`; OTA). `RoomWatch` ölçüme bırakıldı.
- B5: geliş, giden sekme gizlenince hazırlanıyor; dönüşün ilk karesi gelişin ilk karesi (`LEAVE_PREPARE_MS`; OTA). Native adım yapılmadı.
- B3: arkadaşlık olayları yalnızca değiştirebildiği sorguları okur, DM sayfalarını hiç (`lib/friendRefresh.ts`; OTA). İki telefonla istek, kabul, çıkarma ve Masa bitti eşleşmesi denenmeli.
- Sıradaki: proje sahibi `docs/denetim/olcum-protokolu.md`'yi düşük ve orta sınıf Android'de koşar; rakamlarla B6 → B5 → B3 → B7 → B1/B12 (`docs/denetim/sekme-gecisi-plani.md`), her biri ayrı PR, önce/sonra ölçümlü. B1/B12 yalnızca cihaz bulgusuyla; K1–K11 proje sahibinin kararı.

## Devir notu (4 Kasım 2026, temizlik B ve C bitti)

- Birleşenler: #413 (B: tr §2.2'nin 84 anahtarı, AURA'nın bulut verisi ve `table`'ı, `game-card/` ve okunmayan dört poster), #415 (`nearby_venues`, `venue_distance_m`), #423 (dört eski `private` fonksiyonu), #425 (oyun sürerken ekran açık, `useGameAwake`; OTA, cihazda denenmedi). Sonuçlar `docs/temizlik-listesi.md` → "B'nin sonucu" ve C.
- Üretimde proje sahibinin elinde: `20261122090000_drop_unused_venue_rpcs.sql` ve `20261123090000_drop_unused_private_fns.sql` (uygulama çağırmıyor, sıra önemsiz).
- C2 (`update_required` saplamaları) ve C3 (taraf modelinin oyun kodu, SQL'i, `tabu_turns`, `room_used_cards`, önizleme ekranları, `HarfRequest`/`SarkiRequest`): proje sahibinin kararıyla oyunların yeni hâli belli olana dek dokunulmaz.
- Uzaktaki `temizlik-b` dalı proxy yüzünden silinemedi; proje sahibi GitHub'dan siler. Bu container'da yerel Edge Runtime işçi açamıyor (`InvalidWorkerCreation`): entegrasyon testlerine CI bakar.

## Devir notu (4 Kasım 2026, üniversite sohbeti)

- Mekan sohbeti üniversiteye bağlandı (`20261125090000_university_venue_chat.sql`, `SPEC_V4` §4.Q, kural 4 ve 9). Değişmez kurala dokunduğu için birleşme proje sahibinin "onaylandı"sını bekler. Native yok; yalnızca sunucu (migration + `venue-chat` fonksiyonu).

## Devir notu (4 Kasım 2026, İGÜ Gelişim Tower)

- `content/venues-campus.json` → `igu-tower` ("İstanbul Gelişim Üniversitesi", Avcılar): proje sahibinin çizdiği sınır, etkin. Dev'e birleşmeyle gider; içeriden ve 60 m dışından check-in denenmeli. Üretime seed proje sahibinin elinde.

## Devir notu (4 Kasım 2026, bildirim simgeleri, eski mesajlar, masa sohbetinde Bildir/Sil)

- Birleşenler: #428 bildirim çubuğu simgeleri (tür başına `kind`, yamalı `expo-notifications`, renk `--primary`/`--accent`; **native, version 0.9.6, yeni build gerekir**; önce sunucu, §4.S), #429 masa ve mekan sohbetinde eski mesajlar sayfa sayfa (OTA), #430 masa sohbetinde Bildir ve kendi mesajını Sil (migration `20261124090000`, `chat`/`safety`; önce sunucu sonra OTA; `guvenlik` denetledi, §4.T).
- `database.ts` #430'da elle hizalandı (Docker yok); yerel stack'le `pnpm gen:types` çalıştırılıp fark kontrol edilmeli. Cihazda doğrulanmadı.
- Bilinen sınır: eski sayfalardaki tepkiler ve başkasının sildiği mesaj, eski sayfalar açıkken yenilenmez (ekran yeniden açılınca düzelir). **Düzeldi (4 Kasım, `useOlderPages` → `reread`).**
- DM mavisi koyulaştı (`#2670E0`, 4,7:1; `docs/decisions/dm-mavisi.md`). Proje sahibinden beklenen: 6.2 boş durumu ve K-83 balon paleti tuvale.

## Devir notu (4 Kasım 2026, sohbetler ve bildirim simgeleri)

- Birleşenler: #419–#422 (3 Kasım UI paketleri 2–4, 6.3), #424 K-83 balon renkleri spec'i (§4.R), #426 (kendi balon beyaz, başkalarınınki düz renkli ve kuyruklu; `MessagePop` çubuk/menü ölçümden sonra açılır; masa sohbeti okunmamıştan açılır; grup sohbetlerinde gönderilirken saat ikonu). Native yok, OTA; cihazda doğrulanmadı.
- Sıradaki 1, bildirim simgeleri (pano `BildirimSimgeleri`, 3 Kas; native, yeni build): panodaki SVG'ler → `sharp` ile 5 yoğunluk beyaz alfa PNG; config plugin ile `res/drawable-*`; `expo-notifications` yaması (`ExpoNotificationBuilder.icon` push verisindeki tür anahtarından `getIdentifier`); `_shared/pure/push.ts` tür başına anahtar (`guvenlik`); renk `#7B5CFF` → `--primary` (panonun önerisi).
- Sıradaki 2 (onaylı): eski mesajları yükleme (istemci: mekan `page` `before` alıyor, masa RLS okuması `limit(100)`); 3: masa sohbetinde Bildir ve kendi mesajını Sil (sunucu, `guvenlik`, spec).
- DM'de eski mesaja uzun basınca sona atlama (katman açılırken; proje sahibi): `MessagePop` artık listenin satırında değil, `ChatScreen` kökünde (`popHost.tsx`); cihazda doğrulanmadı.
- Proje sahibine sorulan: açık temada DM mavisi 3,9:1 koyulaşsın mı; 6.2 tuvale çizilecek; K-83 paleti tuvale.

## Devir notu (3 Kasım 2026, arayüz hataları paketleri)

- Notlar `docs/ui-hatalar-2026-11-03.md` (#416). Paket 1 #417 birleşti: zemin dibe kadar (`AuraBackground`, `useGroundSize`; kök: dolgulu kökte `height: '100%'`), riso resimlerin kenar şeridi kırpıldı (2.1, 4.1). Native yok, OTA; telefonda kabul bekliyor.
- Paket 2 #419 (1.1, 1.2) ve paket 3 (5.1 Check-in ve Masa kur riso kankiler, 6.1 yasal metin kankisi kırpılır) birleşti; OTA, telefonda kabul bekliyor.
- Paket 4 (3.1 arama ipucu, 3.2 liste/harita yuvarlakları, 7.1 simge halkası, 8.1 kapsül kutusu kalktı + yerel tuval) birleşti; OTA. Canlı tuvalin Kapsul ve KapsulKoyu panolarına 8.1 işlendi (4 Kasım).
- 6.3: adres yokken "Gizlilik politikası" ayrı taslak metni açar (`legal/privacy`; pilottan önce hukuki kontrol). Açık: 6.2 boş durum başlığı, proje sahibi tuvale çizecek; çizilince aktarılır.
- Ders: yerel cam (`LiquidGlassView`) zemin hedefini yalnızca kardeşler arasında arar; `GlassTarget`'ı bir görünümle sarmalama.

## Devir notu (3 Kasım 2026 19:45, temizlik A1–A4)

- `docs/temizlik-listesi.md` (#404) ve paketleri: A1 #405, A2 #407 birleşti; #406 ile A1'in `VenueTags` kırığı #408'de düzeldi. Açık: #409 (A3, tr.ts'ten 232 anahtar) ve #411 (A4, belgeler + bu not); ikisi yeşilse squash birleştir. Native yok, OTA.
- Paket B #413 birleşti (tr §2.2, tema, `game-card`/`game-poster`); `nearby_venues`/`venue_distance_m` proje sahibinin onayıyla migration'la silindi (Paket B2). Sonuç ve `private`'ın çağrılmayan 12 fonksiyonu: `docs/temizlik-listesi.md` → "B'nin sonucu"; eski sürümden kalan dördü (`end_friendship`, `end_two_sided_room`, `owns_session`, `pair_key`) B3'te silindi.
- Ders: paralel PR'lar birbirinin sildiğini kullanabilir (#406 ↔ A1). Silme PR'ını birleştirmeden önce güncel main'i dala al ve `pnpm check`'i yeniden koş.
- Proje sahibinin kararı bekleyen (C): `expo-keep-awake` (SPEC_V3 kullanılır diyor, kod kullanmıyor), `update_required` saplamaları (`MIN_APP_BUILD` sonrası), taraf modelinin oyun kodu ve SQL'i (4.6.x).

## Devir notu (3 Kasım 2026, üniversite ve yerleşke altyapısı)

- `universities` tablosu, `venues.university_id`, `explore_venues`/`venue_contains` güncellemesi (`20261121090000_universities.sql`); Keşfet'te çok yerleşkeli üniversite tek satır + "Yerleşke seç" alt sayfası (`SPEC_V4` §4.Q, `docs/decisions/universite-yerleske.md`). Native yok, OTA; üretimde önce sunucu (migration + seed), sonra uygulama.
- Sakarya Esentepe `sakarya-universitesi`'ne bağlandı, Keşfet'te satırı değişmedi. İGÜ yalnızca üniversite kaydı: yerleşke verisi doğrulanamadı (`docs/yerleske/igu-dogrulama.md`), check-in noktası yok.
- `database.ts` bu ortamda Docker olmadığı için elle hizalandı; yerel stack'le `pnpm gen:types` çalıştırılıp fark kontrol edilmeli. `universities.test.ts` yalnızca CI'da koştu.

## Devir notu (3 Kasım 2026 13:30, E2E yeşil)

- #397 birleşti, E2E sekiz parçada ve görsel kapı yeşil. Kök neden: Modal (alt sayfa, tutulan mesaj) kapanınca odakta kalan alan klavyeyi yeniden açıyordu; DM'nin son mesajını (05b) ve sekme çubuğunu (02) örtüyordu. Düzeltme `src/lib/modalKeyboard.ts` → `useLeaveKeyboard`, her Modal dosyası çağırır (`theme/modalKeyboard.test.ts`). Alt sayfa kesilen kapanışta da çıkar (`sheetSlide.ts`). Native yok, OTA.
- 320 dp'de süzülen sekme çubuğunun altındaki satıra Maestro'nun basışı çubuğa denk gelir: akışta önce `scrollUntilVisible` + `centerElement`.
- Tanı: düşen adımda iş logunda "focused window" ve ekran ağacı (`run-on-emulator.sh`); log `gh api repos/WazzupDevs/Kabuk/actions/jobs/<id>/logs` ile tam çekilir (artifact proxy'den inmez).
- K12/K14 E2E (`e2e-k12-k14`) bu PR'da. Telefonda: K1–K17 kabul turu (proje sahibi).

## Devir notu (3 Kasım 2026, Aura v71 P4, eksik hâller v75, F1 alt alta)

- Birleşenler: #392 Aura v71 P4 (8 pano; K8 `venue_chat_mutes.look` migration'ı, eski kayıtlar doldurulmaz, `guvenlik` denetledi; üretimde önce sunucu), #393 eksik hâller v75 (koyu kayıt sahnesi ve kod kutuları, riso etkinlik kartı, Aktiviteler hâlleri, dar hâl `src/lib/narrow.ts`), F1 dar hâlde alt alta (bu PR). Native yok, OTA.
- Telefonda bakılacak: v76 §11 K1–K17 kabul turu (proje sahibi) ve #392/#393 ekranları; dar hâl 320 dp ya da en büyük yazıda Masa, Keşfet, Aktiviteler, arkadaş profili.
- Açık: Aktiviteler alt solması (ortak `TabBarFade` 32, pano 150) ve eyebrow 17 ayrı iş.
- Not: `invites.test.ts` "the bell" bir kez imzalı foto adresi farkıyla düştü (iki okumada farklı token), yeniden koşuda geçti; tekrarlarsa test adresin sorgu dizesini karşılaştırmamalı.

## Devir notu (3 Kasım 2026, UI hataları P-E…P-I, F1 birleşti)

- Birleşenler: #384 P-E (masa kartı, lobi, Lobiye aç/Masa kur çipleri; SPEC_V4'e yazıldı), #385 P-F Keşfet, #386 P-G (geçmiş sayfası, "Arkadaşlıktan çıkar", büyük foto, şikayet footer), #387 P-I1 ve #388 P-I2 (eski bileşen göçü: ekranlar, oyunlar), #389 F1, #390 P-H riso boş durumlar. Native yok, OTA. Aura v71 P4'ün yeniden kuracağı ekranlar (ReportModal, ConfirmWithReport, UpdateRequired, IdentitySheet, spot, venue-chat/[messageId]) göçe girmedi.
- Telefonda bakılacak: F1 320 dp ve en büyük yazıda sığıyor mu (sığmazsa alt alta hâl tasarım onayı bekliyor), 4.4 koyu haritada etiket yok (stil bu ortamdan okunamadı, 4.2 POI'ler kalktı).
- Sıradaki: Aura v71 P4 (`aktarim-v71-fark.md` fark-2; K8 `guvenlik`); sonra eksik hâller `docs/design/aura/aktarim-v75-eksik-hal.md`: yalnızca karşılaştırma + uygulama + test planı, onaysız uygulama yok; `riso-kayit-koyu.png` ve `riso-etkinlik.png` proje sahibinden istenecek. En son K1–K17 kabul turu (`aktarim-v76-2kasim.md` §11, Android cihazda, proje sahibi).
- Not: ESLint ve Prettier `.claude/worktrees/` altındaki ajan kopyalarını da tarıyor; `mobil` ajanı bitince kopyası `git worktree remove` ile kaldırılmadan `pnpm check` kırmızı.

## Devir notu (3 Kasım 2026, UI hataları P-A…P-D birleşti)

- Proje sahibinin sırası: önce `docs/ui-hatalar-2026-11-02.md` §5 paketleri, sonra Aura v71 P4. #378 belge, #379 P-A (K1: RN `Image` + `absoluteFill` resmi piksel boyunda çiziyordu → `PICTURE_FILL`, `styleGuard.test.ts` yasaklar), #380 P-B (üst düğmeler `Screen` → `top`, Kapsül `HidingHeadScreen`, düzenlemede `useHideTabBar`), #381 P-C (ölçek 48/36/44, koyuda siyah primary gölgesi, sheet içi kart/düğme ayrışır, `RowList` cam kartta), #382 P-D (Composer düz yüzey, alan/gönder/ad kapsülü 44). Native yok, OTA.
- Telefonda bakılacak: 6.4 (lobi boş durumu sekme çubuğu altında kesik mi), Kapsül'ün kaydırınca gizlenen başlığı, K8 (sheet bulanıklığı 0.9.4 build'iyle).
- Sıradaki: P-E (mekan, masa kartı, lobi sayfaları; 15.1–15.2 `SPEC_V4`'e), P-F Keşfet, P-G (17.1 `guvenlik`), P-H boş durumlar riso (önce tuvale çizilir), P-I eski bileşen göçü. Sonra Aura v71 P4 (`aktarim-v71-fark.md` fark-2; K8 `guvenlik`).
- Not: dal silme bu ortamda proxy'den 403 veriyor; birleşen dallar (`ui-p*`, `claude/modest-bell-rss6sb`) GitHub'da elle silinebilir.

## Devir notu (2 Kasım 2026, Aura v71 P2 ve P3 birleşti)

- #374 P2 kayıt: yedi adımın hepsi riso sahne + konuşan/bakan riso kankiler (`SIGNUP_KANKI`, adım başına `fieldTop` ve balon), koyuda nokta accent, "n/7" kalktı, düğme ikonları, Ad `Input big` cam 72, foto seçici 120/kesikli 3, KayitMetinler tek kanki. #375 P3: Arkadaşlar (peek-1), Kapsül karakterler, Hesap, Gizlilik (sayılar kalktı), Bildirim ayarları, Engellenenler (`Screen` `backdrop` köşe kankisi). Native yok, OTA.
- Blob eşlemesi tamam (`aktarim-v71-fark.md` başı): bütün pano kankileri repoda var; `peek-1`/`peek-2` `KankiId`'de.
- Sıradaki P4 mekân ve ortak (fark-2): MekanNoktaDegistir (SpotPicker v71 iki yerde, karar 2), MekanKimlikDegistir, MekanSohbetiProfil ("Geri" sabit alt alan), SikayetEt, EngelleOnay (K6 `Btn danger`), YasalMetin, GuncellemeGerekli, SessizeAlinanlar (K8: yanıta anonim satır için `look`, `guvenlik` denetler; kanki e8ff31→3c95b1).
- Not: Arkadaşlar panosunda geri düğmesi ikonu da accent; `PageTop` ortak olduğu için uygulanmadı.

## Devir notu (2 Kasım 2026, U8 ve Aura v71 P1 birleşti)

- #371 U8 sheet arkası bulanıklık: yeni yerel `BackdropBlurView` (`skall-glass`, PixelCopy ile bir kez küçük kopya, 8 dp; `SheetScrim`), `version` 0.9.4: proje sahibi yeni preview build alacak. Tuval v71 panoları `docs/design/aura/project/`'te.
- Aura v71 "Eklenen 20 ekran" planı onaylı (`docs/decisions/aura-v71-eklenen.md`, 3 karar). #372 P1 ortak bileşenler (Checkbox `boxed`, ConsentBoxes, Choice radyo sağda, Banner warn, Input `box`/`big`, Li/RowList `person`/SettingsRow, Sheet `titleIcon`, kit `stepDot`/`checkInk`, F1–F2). OTA.
- Sıradaki: P2 kayıt (SignupStep: koyu nokta `accent`, `stepDot`, "n/7" kalkar, düğme ikonları, adım başına `fieldTop`; bütün adımlara riso sahne + kankiler; Ad `Input big`; fotoğraf seçici 120/kesikli 3; KayitMetinler), P3 profil ve ayarlar (settings.tsx kendi satırlarını çiziyor), P4 mekân ve ortak (SpotPicker v71 iki yerde, K6 `Btn danger`, K8 Sessize alınanlar kapsül: sunucu yanıtına `look`, `guvenlik` denetler).
- Ayrıntılı fark listesi `docs/design/aura/aktarim-v71-fark.md` (P1 uygulandı, B ve fark-2 kaldı); 6 riso kanki blob'unun repo karşılığı tuvalden doğrulanacak.

## Devir notu (2 Kasım 2026, Aura v65 aktarımı bitti: U36, §13, §14, kararlar)

- #366 U36 hâller (yükleniyor Buluş, hata cloudOff disk + "Tekrar dene" sm soft), #367 §13 (riso kayıt sahnesi, 7 kanki hareketi `kankiMotion.ts`, Telefon/Kod, Masa bitti, Masa isteği), #368 §14 riso açılış (baskı ayrılır, kırpılmış dokular `pnpm launch:textures`), #369 kararlar (`docs/decisions/aura-v65-kararlar.md`). Native yok, OTA.
- Cihazda bakılacak: geniş ekranda açılış parıltısının yan kenarı (kaynak 390 dp'de kesik); açılışta kapsül kırpmasının boyu her karede değişiyor (takılma?).
- Kalan: U8 sheet arkası bulanıklığı (ayrı iş). Rapor 12.8 eksik hâller proje sahibi tarafından tuvale çizilecek; çizilince aktarılır.

## Devir notu (2 Kasım 2026, U29–U35 birleşti)

- #358 U29 DM arkadaşlık sayfası (sheet menüsü: kart sheet kartı rengi, ikon 24, ayraç yazı hizasından), #359 U30 Bildirimler (riso kankiler `peek-1/2`), #360 U31 başkasının profili (`Av` `hero` 120), #361 U32 Profil, #362 U33 Ayarlar (NickCard kit'le), #363 U34 Profili düzenle (`Input boxed`, `Av` `edit` 88), #364 U35 Kapsülün. Native yok, OTA.
- U35: sağ üstteki grid2x2 düğmesi eski işini (karıştır) yapıyor; pano ne yaptığını söylemiyor, proje sahibine soruldu.
- Sıradaki: U36 hâl matrisi (rapor §6; GaleriProfil, GaleriKesfet panoları; `EmptyState` ikonu hâlâ `BRAND.purple`, kural "cloudOff + metin + Tekrar dene btn sm soft"), sonra §13, §14 (karar 12.11 tek soru). Ayrı iş: U8 sheet arkası bulanıklığı.
- Not: `mobil` ajanının worktree'si (`.claude/worktrees/`) kökteki ESLint'i bozar; ajan bitince worktree kaldırılır.

## Devir notu (2 Kasım 2026, U20–U28 birleşti, OTA düzeldi)

- #351–#356: U20 Mekan masalı, U22–U24 Masa/Davet/Masadakiler, U25 Masa sohbeti (duvar uzun riso kart), U26 Mekan sohbeti boş kartı, U27 Mesajlar, U28 DM başlığı ve okundu tiki. Rapor 12.2 kapandı: boş alanda gönder pasif (bütün sohbetler). Native yok, OTA.
- deploy-dev 31 Ekim'den beri OTA'yı bekletiyordu (#338 mobil `package.json`'dan yalnızca JS paket çıkardı); 2 Kasım'da `force_ota` ile elle koşuldu, artık yeşil. Bir daha kırmızı biterse loguna bakılır.
- Sıradaki: U29 DmArkadaslik, U30 Bildirimler, U31–U35 profil, U36 hâller; sonra §13 (kayıt, Masa bitti) ve §14 (açılış, karar 12.11 tek soru). Ayrı iş: U8 sheet arkası bulanıklığı. Panolar canlı tuvalden (`Artifact read`).

## Devir notu (2 Kasım 2026, riso görseller repoda, U19/U21 ve masa kimliği birleşti)

- #347: rapor §9.1 riso görselleri, 55 masa kartı ve açılış doku seti repoda (`assets/riso`, `assets/table-cards`, `assets/launch`; `docs/decisions/aura-v65-riso.md`). Zip artık istenmez. #348: U19 Mekan, U21 Seçenekler. #349: K-82, masanın kimliği 55 riso kart (12.6 kapandı; `docs/decisions/masa-kimligi-riso.md`), yayın tohum + OTA.
- Sıradaki: U20 (Mekan masalı kart: `TABLE_CARD_WIDE`, MekanMasali panosu), U22–U24 Masa, U25 masa sohbeti (`TABLE_CARD_TALL` duvar), U26–U36; sonra 7 (kayıt, Masa bitti: `riso/scene-*`, `riso/buddies`), 8, 9 (açılış: `assets/launch`).
- Açık karar: 12.11 (ilk açılışın halka/parıltısı), sırası gelince tek soru.

## Devir notu (2 Kasım 2026, Aura v65 5. aşama: Keşfet ve giriş birleşti)

- #344 (U13–U14 Keşfet liste ve harita) ve #345 (U15–U18 Aktiviteler, mekân sayfası, check-in noktası) birleşti; native yok, yayın OTA. Ortak: glass sm 22, chip iç 12, tag iç 8, `Sec` h3, `EmptyState` h3 + body, tag ok/lively v65, sekme ekranlarında `TabBarFade`, `Round light`, `Tag` `scene`/`sceneCalm`.
- Engelli: harita pin etiketi cam kapsül (GL katmanı), (i) 40 cam (MapLibre'nin kendi düğmesi), sokak adı 600 (yazı sunucusunda yok). Haritada su/ara yol/ray/sınır tuvalin renklerinden türetildi, proje sahibinin onayı bekliyor.
- Sıradaki: rapor §5 U19 (Mekan) → U25, sonra U26–U30 sohbetler, U31–U35 profil, U36 hâller; sonra 6 (riso görseller, masa kartları), 7, 8, 9. Panolar canlı tuvalden (`Artifact read`).
- Proje sahibinin gönderdikleri sohbette (repoda değil; yeni oturumda yeniden istenir): `skall-riso-gorseller-v64.zip`, `masa-karti-webp-1of7…7of7.zip`, `masa-adlari.md`, `acilis-riso-doku.zip`. Açık kararlar: 12.6 ve 12.11 (sırası gelince tek soru).

## Devir notu (2 Kasım 2026, Aura v67 koyu ve U7 birleşti)

- #340: tuval v67 `koyu.css` (koyu `border` #626D68, kontrast istisnası kalktı; `calm` #091F12 ve `featureMuted` #4A6550 onaylı). #341: rapor `docs/design/aura/aktarim-v65.md` (v66–v67'de koyu tema dışında değişen pano yok). #342: U7 alt menü, kapsül ikonlar (compass/calendar/chat/user, Mekân işareti aynı), nokta `buzz`. Yayın OTA.
- Proje sahibinin gönderdikleri tamam (sohbette zip olarak, repoda değil; yeni oturumda yeniden istenir): 55 masa kartı (`yatay/` 2000x1200, `uzun/` 900x1950, `masa-adlari.md`), riso açılış doku seti (22 WebP + README, rapor §14), 30 ikon (#338'dekiyle aynı), wordmark (`wordmark.ts` doğru).
- Kalan: U8 sheet arkası bulanıklığı (ayrı iş). Sıradaki: rapor §5 "Ekranlar" U13–U36 sırasıyla, sonra riso görseller (§9, masa kartları dahil) ve açılış (§14). Yordam `.claude/skills/tuval-aktarim`.

## Devir notu (2 Kasım 2026, Aura v65 aktarımı: Temel birleşti)

- #338 birleşti: aktarım raporunun 1–3. aşamaları (U1–U6, U8–U10): v65 tokenları, `.dark.pA` koyu tema, ölçüler, sheet, sabit alt alan, pasif düğme, tek kapsül ikon ailesi (`docs/design/aura/ikonlar` → `scripts/sistem/capIcons.ts`; Ionicons, çizgi ve çubuk aileleri kalktı). Gerekçe ve türetilen değerler: `docs/decisions/aura-v65-temel.md`. Yayın OTA.
- Kalan: sheet perdesinin 8 bulanıklığı (Modal ayrı pencere, yerel camla örneklenemiyor). Ekran düzeyinde mor kalanlar: `mapStyle.ts` (U14), `nameInk.ts`, `avatar.ts`, `venueScene.ts`, `introScene.ts`, `eventCovers.ts`; ilgili ekran aşamasında.
- Sıradaki: aktarım sırasıyla 4. aşama alt menü (U7, GaleriAltMenu; TabGlyph → compass/calendar/chat/user), sonra ekranlar U13–U36. Yordam `.claude/skills/tuval-aktarim`; v65 CSS'i ve Temel panoları `docs/design/aura/project/` altında, diğer panolar tuvalden (`Artifact read`, v65) okunur.
- Proje sahibinden beklenen: 55 masa kartı ve `masa-adlari.md`, wordmark yolu (zip'te yok), riso açılış doku seti; türetilen koyu `calm` (#091F12) ve `featureMuted` (#4A6550) için onay.

## Devir notu (1 Kasım 2026, 4.8b birleşti)

- 4.8b iki PR'la bitti: #333 (mekan sohbetinin `profiled` alanı kalktı, `identity` zorunlu) ve #334 (`20261119090000_v4_cleanup.sql`; proje sahibi onayladı, `guvenlik`: bulgu yok). Kural 10'dan `game_proposals` çıktı. Native yok; yayın deploy-dev + OTA; üretimde önce #333'ün fonksiyonu, sonra migration.
- Kalan eski model: oyunların taraf SQL'i (`tabu_*`, `sahtekar_*`, `ibre_*`, `say_*`, `open_turn`, `start_voice_tabu`) bırakılan kolonları okuyor; çağrılırsa 500 döner, her oyunun kişi bazlı adımıyla (4.6.x) gider. `requester_headcount` ve `other_headcount` okunduğu için kalıyor.
- Sıradaki: SPEC_V4 sırasına göre 4.6.x (kişi bazlı oyun adımları) ya da cihaz kabulü; yeni oturumda seçilir.

## Devir notu (31 Ekim 2026, 4.8a birleşti)

- 4.8a #331 birleşti (`guvenlik`: bulgu yok): eski modelin okuyanları uygulamadan, fonksiyonlardan, betiklerden ve testlerden çıktı; `scripts/v4-cleanup.test.ts` adları denetler. Migration ve native yok; yayın deploy-dev + OTA.
- Sıradaki: **4.8b** migration (`…_v4_cleanup.sql`, SPEC_V4 §4.H): `game_proposals` ve öneri fonksiyonları, taraf kolonları ve fonksiyonları, dört eski lobi okuması, `table_sessions`/`rooms` eski kolonları, `rooms_end` → `decision_seconds`, `checkin_key`; sonra `pnpm gen:types`, `rooms.test.ts`'teki `rooms_propose_game` satırı. Kural 10 metninden `game_proposals` çıkar → proje sahibinin "onaylandı"sı gerekir.
- 4.8b'den ayrı tutulacak: mekan sohbetinin `profiled` alanı ve `venue_chat_profiled` (0.9.3 öncesi build'ler gönderiyor); `MIN_APP_BUILD` 0.9.3'e çekildikten sonra.
- Oyunların taraf kodu (Sahtekar koltukları, Tabu modları, kapışma hakları) 4.8'de değil, her oyunun kişi bazlı adımıyla (4.6.x) gider.

## Devir notu (31 Ekim 2026, Grup 7 kod tamamlandı)

- Grup 7 (Keşfet ve Ayarlar, aura v51): **kod tamamlandı**: K1 #324, K2 #325, K3 #326, K4 #327, K5 #328, K6 #329 (`guvenlik`: bulgu yok); native yok, yayın OTA. **Cihaz kabulü bekliyor** (kabul raporu §7), son toplu kabulde.
- Cihazda bakılacak yeni seçimler: harita kartında etkinlik etiketi `Tag` amber; Engellenenler/Sessize alınanlar'da anonim kişi `Av` ile nick'in ilk harfi. Ayarlar'da `NickCard` ve `DesignPicker` eski bileşenle (rapor kapsamı dışı). `Btn`'ye `variant="danger"` eklendi (Hesabımı sil).
- Temizlik adım 2–4 zaten birleşmişti (#291–#295). Birleşen `grup7-*` dalları ve eski dallar proje sahibinin bilgisayarından silinir (guard hook uzak dal silmeyi main push'u sanıp durduruyor).
- Sıradaki: Grup 1–7 panolarının kodu bitti; bir sonraki paket PROGRESS ve SPEC_V4 sırasına göre yeni oturumda seçilir.

## Devir notu (31 Ekim 2026, Grup 7 planı onaylandı)

- Grup 7 (Keşfet, aura v51; rapor: kabul raporu §6 ve §9) planı proje sahibince onaylandı. Sıra, her biri ayrı PR, OTA: **K1** boş sonuç nedene göre (saf fonksiyon + vitest; arama → tür → semt, veri yoksa `tr.explore.empty`; §9 metinleri birebir, yalnızca tür metni `tr.ts`'e eklenir; harita aynı fonksiyon) → **K2** harita mekan/yığın kartı aura opak kart (`ExploreMap.tsx:426–489`; `androidView="texture"` korunur) → **K3** 320 dp/1,3x: canlılık ve "Mekana dön" alta (ölçüt 360 dp ya da `fontScale > 1.15`) → **K4** `PlaceSheet` aura → **K5** Ayarlar: `RouteSheet` `footer`'da sabit "Tamam", segment/anahtar mevcut parçalarla (`segOn` ve Masa kur anahtarı token'larına dokunma), menü `cap` → **K6** Ayarlar alt sayfaları aura; Hesap gizliliği korunur, birleşmeden önce `guvenlik`.
- Sınırlar: ortak aura token'ları değişmez (Grup 1, 4, 5, 6 regresyonu yok); Grup 5 çubuğu ve gezinme aynı; Nokta değiştir, Kapsül karakterler, Engellenenler için yeni pano yok, davranış aynı; yeni native, hareket, titreşim, üretim yayını yok. `ci` yeşilse squash; cihaz kontrolleri son toplu kabulde.
- Durumlar: Grup 4, 5, 6 kod tamamlandı / cihaz kabulü bekliyor. Sıradaki: K1 (yeni oturum).

## Devir notu (31 Ekim 2026, Grup 4–6)

- Grup 4 (Masa kur, aura v47): **kod tamamlandı** (M1 #314, M2 #315, M3 #316); **cihaz kabulü bekliyor** (K1–K6, Android 12+ ve altı, açık/koyu, 390 ve 320 dp/1,3x); **ürün olarak tamamlanma** son toplu kabul testinden sonra. Kararlar: docs/decisions/grup4-masa-kur.md.
- Native değişiklik yok, yayın OTA.
- Grup 5 (Alt menü ve geçişler, aura v48): **kod uyumlu** (raporun dokuz referans değeri kodla aynı; çubuk 64 dp, eski panolardaki 70 dp referans değil; koyu disk beyaz %94); yeni kod ve PR yok. **Cihaz kabulü bekliyor**: K1–K8 son toplu kabul aşamasında.
- Grup 6 (Profil, aura v50): **kod tamamlandı** (P5 #318, P1 #319, P4 #320, P2 #321, P3 bu PR); **cihaz kabulü bekliyor** (K1–K7). Kararlar: docs/decisions/grup6-profil.md. Sıradaki: Grup 7 (Keşfet, aura v51) fark analizi ve plan; kod plan onayından sonra.

## Devir notu (31 Ekim 2026, Grup 3)

- Grup 3 kodu main'de: P1 #309, P2+P3 #311, P4 #312, P5 sunucu #310, P5 istemci #313 (outbox, aynı `clientId` ile Tekrar dene, `mergeOutbox` sıralaması). Kararlar: docs/decisions/grup3-mekan-balonlari.md. Sıradaki: Grup 4 (Masa Kur), sonra 5, 6, 7; cihaz kabulü en sonda.
- BEKLİYOR, dev canlı testi: `dev-live.yml` yalnızca main'den elle koşar; koşmadı; `dev-live` ortamı (yalnızca main) ve üç sırrı (`DEV_PUBLISHABLE_KEY`, `DEV_TEST_PHONE`, `DEV_TEST_OTP`) kabul aşamasında kurulacak. Yerel karşılığı `supabase/tests/venueChat.test.ts` ci'da yeşil.
- BEKLİYOR, iki cihaz testi (development build + Metro): bekleyen mesaj varken gelen mesajın sırası, Gönderilemedi, Tekrar dene, Sil, en alta inme oku.
- BEKLİYOR, P1–P6 gerçek cihaz kabulü (iOS/Android, açık/koyu, 390 ve 320 dp/1,3x): proje sahibinde, yapılmadı.
- deploy-dev: OTA, `app.config.ts`'teki yorum değişikliği yüzünden bekletiliyordu; P1–P4 için elle preview OTA proje sahibince başlatıldı, yenisi başlatılmadı.

## Devir notu (31 Ekim 2026)

- Temizlik bitti (#291–#295, #297); saha testi yapıldı (proje sahibi, 31 Ekim), `docs/FIELD_TEST.md`'nin Faz 4 sürümü yazılmayacak.
- Tuval sürüm 35, Grup 1 (Mekan ve lobi) aktarıldı; kararlar `docs/decisions/aura-31.md` sonunda.
- Aura 31 eşitlemesi bitti: (a) #301, (b) #303, (c) #304, (d) #305, (e) Aktiviteler ve ortak boş hâl. Rapor `docs/design/aura/aktarim-31.md`, kararlar `docs/decisions/aura-31.md` (her grubun kararı orada). Açık sorularda bugünkü davranış korundu; satırdan morph ve swap ayrı iş (yapılmadı); Vampir Köylü ve oyun ekranlarına dokunulmadı. Sıradaki iş proje sahibinden.
- Yayın: #300'ün migration'ı ve #301'in `checkin` fonksiyonu (konum rızası `draft-1`, eski `draft-0` de kabul) dev'e otomatik gider; üretimde önce sunucu, sonra OTA. Konum rızasının düğme metniyle verilmesi pilottan önce hukuki kontrole girer. Bekleyen kararlar (proje sahibinde): mekan sohbetinde eski mesajları yükleme (son 50'yi gösteriyor, mesajlar 24 saat duruyor) ve oyun geçmişinde 100 kaydın ötesi (masa başına sayfalama); öneri pilot oyunlarından sonra, 4.8'de.
- Pilottan önce: onay ekranı yayımlanan yasal sayfaya bağlanır ve onay sürümü o zaman artar (bugün `tr.ts` yer tutucu gösteriyor); dev projesinde `auth.audit_log_entries`'te telefon numarası var mı bakılır.
- 0.9.3 build'i proje sahibinde bekliyor; 280 eski dal proje sahibinin bilgisayarından silinir (bulut oturumu dal silemiyor).

Eski M0 ile M7 ilerlemesi: [arsiv/PROGRESS-M0-M7.md](arsiv/PROGRESS-M0-M7.md).
