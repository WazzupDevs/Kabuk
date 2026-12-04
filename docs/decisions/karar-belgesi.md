> Not: Bu belgedeki K numaraları (K-01…K-17) `docs/SPEC_V4.md`'teki K kararlarıyla aynı dizi değildir; ayrı bir karar sicilidir.

KARAR SİCİLİ / REPO UYUM İNCELEMESİ

# Skall — Ana karar belgesi

Sürüm 1.2 • 4 Aralık 2026 • Karar kaydı ve salt okunur teknik karşılaştırma

# Yönetici özeti

Bu belge, araştırma sonrası karar görüşmelerinde alınan kararları tek yerde toplar. Kararları uygulama kanıtından ayırır: onay, kodun yazıldığı veya canlıya çıktığı anlamına gelmez. Geliştirme promptu değildir.

| Kapsam           | Durum                                                                                                                                                                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 48 kayıt         | 45 ana karar başlığı + 3 anonim masa kararı (AN-01/02/03). K-15 kapsamı netleşti; 1.1–1.6 K-01 altında.                                                                                                                                                                 |
| Repo             | WazzupDevs/Kabuk · main · b482c123a5011d3e6badb293ba325ddb6df6f480                                                                                                                                                                                                      |
| Değişim          | Önceki Master Plan referansı c07601789: main 14 commit ileride, 0 geride. app.json sürümü 0.14.0.                                                                                                                                                                       |
| En önemli fark   | Tüm beyan seçenekleri için anonim/profilli masa yetkisi onaylandı; TypeScript ve SQL kuralları, testler, arayüz ve hukuki metinler hâlâ eski davranışı içeriyor.                                                                                                        |
| Açık ürün kararı | D modeli (kimlik bazlı engelleme + hesap bazlı moderasyon) yalnızca ön tercih; senaryo analizi ve sahip onayı bekliyor.                                                                                                                                                 |
| Pilot            | Production'da 0.12, dev'de 0.14 çalışıyor; 0.15 (Kotlin altyapısı) yeni build olacak. 0.15 yayılıp MIN_APP_BUILD kapısı yükselene kadar sunucu 0.12 ile uyumlu kalır; kapıdan sonra 0.12 desteği yok (Y-01, Y-02). Pilot başlatma kararı manuel olarak proje sahibinde. |

## Değişmeyecek çalışma ilkeleri

Dev ve emülatör akışı korunur; production sahibin onayıyla yürür. Yeni servis, kapsamlı refactoring veya teorik risk için ayrı altyapı oluşturulmaz. Doğrulanmış eksikler giderilir, var olan işler tekrar yapılmaz. Oyunlar, büyüme ve monetizasyon bilinçli olarak bekletilir.

Kaynak: karar görüşmeleri, Claude’un salt okunur karşılaştırması ve GitHub main üzerinde doğrulanan seçili dosyalar. Bu inceleme tam repo denetimi, canlı servis kontrolü veya hukuki görüş değildir.

# 01 / Ana kararlar (K-01–K-09)

| ID   | Durum     | Bağlayıcı karar / kapsam                                                                                                                         |
| ---- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| K-01 | Ön tercih | D: kimlik bazlı engelleme + hesap bazlı moderasyon. A/B/C/D senaryoları Claude ile karşılaştırılacak; 1.1–1.6 kesinleşmedi.                      |
| K-02 | Onay      | Dev akışını değiştirme. Production yayın yetkisi sahibinde; teknik ayrım, risk bazlı test, OTA uyumu ve geri alma doğrulanacak.                  |
| K-03 | Erteleme  | Kaupholl ve görünür oyun sorunları Opus 5.6 çalışmasına; mağaza için engel oluşturuyorsa daha erken değerlendirme. Kapatma kararı yok.           |
| K-04 | Onay      | Veri türü ve KVKK gereklerine göre saklama; kesin süreler sonra. Tek tip gün sınırı yok.                                                         |
| K-05 | Onay      | Anonimlik ve veri politikası netleşince hukuki metinleri güncelle. Önce Claude, gerektiğinde hukukçu.                                            |
| K-06 | Onay      | SMS istismarını ve maliyeti sınırla; giriş deneyimini koru. Paneldeki gerçek kullanım üzerinden bütçe; yeni ücretli servis yok.                  |
| K-07 | Onay      | iOS hazırlığı/TestFlight devam. Açık yayın kritik güvenlik düzeltmeleri sonrasında; Android için de aynı yaklaşım. Pilot başlatma manuel (P-06). |
| K-08 | Erteleme  | İki kişilik oyunlar, oyun motoru ve yeni oyunlar birlikte Opus 5.6 aşamasında.                                                                   |
| K-09 | Onay      | PostHog ve veritabanı ile gerekli ölçüm eksikleri; gizlilik uyumu. Yeni analitik servisi yok.                                                    |

## Karar sınırı

Araştırma raporlarında önerilen her madde kabul edilmiş değildir. K-01 için önceki hibrit öneri veya anonimlik kriterleri kesin kabul kriteri sayılmaz. Production OTA, dev GitHub ortamını kullanıyor (R17); gerçek erişim sınırları panelden doğrulanmalı.

# 02 / Ana kararlar (K-10–K-17) ve anonimlik

| ID    | Durum    | Bağlayıcı karar / kapsam                                                                                                                                                                                               |
| ----- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K-10  | Erteleme | Skall Saati saha deneyi kullanıcı kazanımı/pilot aşamasında.                                                                                                                                                           |
| K-11  | Erteleme | Dış paylaşım ve davetler anonimlik ve büyüme stratejisi sonrasında.                                                                                                                                                    |
| K-12  | Erteleme | Kilitli hediye paketleri mevcut haliyle; satın alma veya oyunla kazanma monetizasyonda.                                                                                                                                |
| K-13  | Erteleme | Kapsül, nadirlik ve koleksiyon ekonomisi mevcut haliyle; monetizasyonda değerlendirme.                                                                                                                                 |
| K-14  | Erteleme | Mevcut mekan sistemi korunur; işletme ortaklıkları monetizasyonda.                                                                                                                                                     |
| K-15  | Onay     | İbre, Harf, Şarkı, Sohbet kaldırılacak. Kibrit, Kaupholl ve diğer aktif oyunlar korunacak. Kullanılmayan uç noktalar, kod ve bağımlılıklar temizlenir; ortak say.ts ve aktif bileşenler korunur. Git geçmişi saklanır. |
| K-16  | Onay     | Kampüs tek ortak lobi; fakülte/kafe bazlı parçalama yok.                                                                                                                                                               |
| K-17  | Onay     | Genel araştırmayı bitir; sadece karar veya sorun için hedefli analiz.                                                                                                                                                  |
| AN-01 | Onay     | Erkek kullanıcılar anonim olarak masaya katılabilir.                                                                                                                                                                   |
| AN-02 | Onay     | Erkek kullanıcılar anonim olarak masa açabilir.                                                                                                                                                                        |
| AN-03 | Onay     | “Belirtmek istemiyorum” seçeneği de anonim/profilli masa açma ve katılma yetkisine sahip olur; kadınların mevcut yetkisi korunur.                                                                                      |

## K-01 için açık alt kararlar

1.1 engelleme kapsamı; 1.2 kimlik bağlantısının açığa çıkması; 1.3 ortak masa ve katılım; 1.4 içerik görünürlüğü; 1.5 şikâyet ve yönetici erişimi; 1.6 engellenenler listesi ve engeli kaldırma. Bunların tamamı D ön tercihi ile birlikte daha sonra değerlendirilecek.

Cinsiyet beyanı anonim masa yetkisini belirlemeyecek. terra-/luna-/sol- nick önekleri şimdilik korunacak; nick değişiminde blok devamlılığı K-01 analizinde açık kalır. Fotoğraf şartı profilli giriş için korunur; anonim giriş uyarıları yeni kuralla uyumlu olmalıdır.

# 03 / Güvenlik kararları

| ID   | Durum     | Bağlayıcı karar / kapsam                                                                                                                                                                                       |
| ---- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G-01 | Onay      | Kullanılmayan sunucu fonksiyonlarının erişimini kapat; yeni fonksiyonların yanlışlıkla açık olmasını önle. Eski build uyumu şart değil. Yeni pilot build ve uyumlu OTA esas; kendi doğrulama testleri yapılır. |
| G-02 | Erteleme  | Kapsamlı otomatik gizlilik testleri tüm gizlilik kararları netleşince tek çalışmada. G-01 doğrulama testleri bundan ayrı.                                                                                      |
| G-03 | Birleştir | Hesap silme ve kişisel veriler K-04/K-05 ve KVKK paketiyle birlikte.                                                                                                                                           |
| G-04 | Erteleme  | Ek hile önleme yok; mevcut oyun güvenliği korunur. Veri temizleme KVKK’ya, kapsamlı oyun güvenliği oyun aşamasına.                                                                                             |
| G-05 | Şartlı    | Semt değişimiyle ilgili risk önce doğrulanır. Gerekliyse makul değişim sınırı; gelişmiş GPS sahtecilik tespiti yok.                                                                                            |
| G-06 | Onay      | Claude raporuna göre yönetim script’lerle yapılıyor; yeni panel kurulmaz. Mevcut komutların yetkilendirmesi ve kritik işlem kaydı incelenir; GitHub, Expo ve Supabase hesaplarında 2FA doğrulanır.             |
| G-07 | Onay      | Pilot öncesi mevcut şikâyet ve fiziksel kullanıcı güvenliği kontrol edilir; kritik eksikler giderilir. Engelleme K-01 ayrı.                                                                                    |
| G-08 | Onay      | Sentry, PostHog, Supabase ile kritik hatalar, SMS, yetkisiz erişim, şikâyet ve maliyet takibi. Ayrı izleme altyapısı yok.                                                                                      |

## Güvenlik yaklaşımı

Kişisel veri, anonim kimlik, fiziksel güvenlik ve maddi zarar riski öncelikli; düşük etkili teorik hile riskleri için yeni sistem yok. İspatlanmış açık ile varsayımı ayır; eksik kontrolü var olan sistem üzerinden tamamla.

# 04 / Production ve pilot kararları

| ID   | Durum  | Bağlayıcı karar / kapsam                                                                                                                                                                        |
| ---- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P-01 | Onay   | Dev serbest; production build, OTA ve canlı veritabanı değişiklikleri proje sahibi onayıyla. Teknik yetki ayrımı mümkün olduğu ölçüde sağlanır.                                                 |
| P-02 | Onay   | Arayüz mevcut emülatör kontrolleriyle; tekrar test yok. Ek kontrol sunucu, DB, güvenlik, build ve OTA uyumluluğu gibi alanlarda, riskle orantılı.                                               |
| P-03 | Onay   | Manuel rollback; mevcut EAS imkânları, native sorunlarda düzeltme/yeni build, DB kurtarma yöntemleri. Sahibin onayı; otomatik rollback sistemi yok.                                             |
| P-04 | Onay   | Gerçek pilot hesapları, profiller ve sosyal etkileşimler korunur. Test verisi/oyun ekonomisi gerektiğinde yeniden düzenlenebilir; kullanıcı önceden bilgilendirilir. Ayrı pilot production yok. |
| P-05 | Onay   | İlişkili değişiklikler paketlenir; kritik hatalar bekletilmez. Sabit takvim yok. Native değişiklikte yeni build; production onayı korunur.                                                      |
| P-06 | Manuel | Pilotun başlangıcını proje sahibi belirler. Yeni zorunlu pilot kapısı veya otomatik başlangıç kriteri oluşturulmaz.                                                                             |
| P-07 | Onay   | Mevcut servislerin desteklediği bütçe limitleri ve bildirimler; kendi maliyet sistemi yok. Erişimi kesen otomatik kısıtlar ayrıca değerlendirilir.                                              |

## Pilot build ve OTA

Yeni build pilotun temelidir; logo, arayüz ve akış güncellemeleri devam edebilir. Native değişiklik OTA ile taşınmaz. Kullanıcı erişimini kesmeden eski build kapısı uygun yeni sürüm dağıtıldıktan sonra ayarlanır. Bu yaklaşım dev emülatör akışına yeni zorunlu onay eklemez.

# 05 / Analitik, kod temizliği ve veri politikaları

| ID   | Durum     | Bağlayıcı karar / kapsam                                                                                                                       |
| ---- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 | Onay      | Ürün kararını etkileyen eksik ölçümleri PostHog ve Supabase ile ekle; her tıklamayı izleme.                                                    |
| A-02 | Onay      | Mevcut servislerde Skall dashboard’ları; özel analitik paneli yok.                                                                             |
| A-03 | Onay      | Doğrulanmış kullanılmayan kod, fonksiyon, bağımlılık ve eski sürüm uyumluluğunu temizle. Aktif mimariyi yeniden yazma.                         |
| A-04 | Onay      | Yalnızca ölçülen ve hissedilir performans sorunları; değişecek bileşenleri önceden optimize etme.                                              |
| A-05 | Birleştir | Önemli ölçümlerin doğruluğunu A-01 ile kontrol et; ayrı paket yok.                                                                             |
| 2.1  | Onay      | Veri envanteri, amaç ve gereklilik analizi; gereksiz veri toplama önlenir.                                                                     |
| 2.2  | Onay      | Veri türüne göre ayrı saklama süresi; kesin günler ve dayanak sonra.                                                                           |
| 2.3  | Onay      | Hesap silme: kişisel verileri sil, gerçekten anonim istatistikleri uygun ise koru; gerekli kayıtlar sınırlı saklanır. Mağaza ve mevzuat uyumu. |
| 2.4  | Onay      | Şikâyet/kanıtlar güvenlik gereği ve hukuki dayanakla sınırlı saklanır; yetkili erişim.                                                         |
| 2.5  | Onay      | Mevcut harici servisleri koru; veri aktarımı, minimizasyon ve yurt dışı aktarımı değerlendir.                                                  |
| 2.6  | Birleştir | İhtiyaç odaklı gizlilik uyumlu analitik; A-01/02/05 ile birleştir. Özel mesaj ve hassas konum analitiğe gönderilmez.                           |
| 2.7  | Onay      | Gerçek ürün davranışı ve mevzuata göre mevcut hukuki metinleri güncelle.                                                                       |
| 2.8  | Onay      | Claude tüm hazırlığı yapar; bitince gerekirse hukukçu incelemesi. Şu an danışmanlık satın alma yok.                                            |

Hukuki uygunluk kararı verilmiş değildir. Repo metinlerindeki hukuki iddialar güncel resmî kaynaklar ve gerekiyorsa uzmanla doğrulanacaktır.

# 06 / Güncel repo: somut farklar

| Alan                   | Sabit commit kanıtı ve yorum                                                                                                                                                                                     | İş durumu         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Anonim masa            | [R2–R5, R16] TypeScript ve private.table_seat SQL yalnız kadın için anonim koltuk veriyor. Testler, SPEC ve hukuki metinler eski kuralı içeriyor; Claude onboarding ve hata metinlerini de işaretledi (R18).     | Doğrulanmış fark  |
| Engelleme              | [R6] room_blocked_for aktif üyelerin user_id değerleriyle is_blocked_between çağırıyor; masa görünürlüğü/katılım/davet bu kapıyla ilişkili. D modeline geçilmemiş.                                               | Tasarım açık      |
| Anonim ad              | [R2, R7] terra-/luna-/sol- önekleri cinsiyeti açığa çıkarır; nick hesaba sabit, 30 günde yenilenebilir. Bu özellik hakkında yeni kaldırma kararı yok.                                                            | Etki analizi      |
| Yayın / eski build     | [R8–R11, R17] Manuel OTA ve build kapıları var. Production OTA workflow’u environment: dev ve EXPO_TOKEN kullanıyor. Ayrı production onay/erişim kontrolü eksik; gerçek token yetkileri panelden teyit edilmeli. | Kısmen mevcut     |
| Kampüs                 | [R12] Sakarya Esentepe aktif, 3 örnek nokta pasif; İstanbul Gelişim aktif, nokta yok. Repo seed içeriği tek lobiyi destekliyor; canlı veri teyidi yok.                                                           | Mevcut ile uyumlu |
| Analitik               | [R13] PostHog kullanıcı ID kullanıyor; GeoIP ve replay kapalı; tercih telefonda. Dashboard ve event doğruluğu görülmedi.                                                                                         | Kısmen mevcut     |
| Hesap silme            | [R14] PostHog silme ve retry/kuyruk var; anahtar yoksa işlem atlanıyor, başarısız kuyruk 30 gün sınırına bağlı. Silmenin uçtan uca tamamlanması kanıtlanmadı.                                                    | Kısmen mevcut     |
| KVKK metinleri         | [R4–R5, R15] metinler var; mevcut 18+ kuralı, saklama beyanları ve açık işler bulunuyor. Cinsiyet kuralı değişince güncellenmeli.                                                                                | Uyum incelemesi   |
| Yetki / oyun / maliyet | Claude: varsayılan RPC yetkileri, dört pasif oyun uç noktası, script yönetimi ve SMS sınırları incelenmeli (R18). Canlı grant, deploy, 2FA ve bütçe ayarları teyit edilmedi.                                     | Doğrulanacak      |

Önemli: compare API değişen dosyaların yalnızca dönen bölümünü gösterdi. Logo, onboarding, oyun görselleri ve akış dosyaları değişmiş; görsel tamamlanma veya canlı OTA kanıtlanmış değil. Migration dosya adındaki tarih, canlıya uygulama tarihi olarak yorumlanmadı.

# 07 / Önerilen çalışma sırası ve açık noktalar

## Güncellenen iş sırası (öneri)

| Paket                   | Çalışma ve bağımlılık                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01 · Anonim masa        | AN-01/02/03 bağımsız iş: TS ve SQL migration, profil fotoğrafı, test, arayüz, SPEC ve ilgili hukuki satırlar birlikte. Production onayı ayrı.                            |
| 02 · Engelleme          | A/B/C/D senaryoları: gönderi, ortak masa, DM/arkadaşlık, liste, kaldırma, nick yenileme, taciz. D kesin değil; sahip onayı gerekir. Pilot sonrasına erteleme kararı yok. |
| 03 · Erişim ve temizlik | G-01 + K-15/A-03: dört eski oyunun kullanılmayan uç noktaları ve grant’leri; ortak motor korunur. Dar yetki testleri; canlı kaldırma yalnız sahip onayıyla.              |
| 04 · Production         | OTA yetki ayrımı, mevcut manuel geri alma ve panel kontrolleri (SMS, 2FA, maliyet). Dev akışını değiştirme.                                                              |
| 05 · KVKK               | Veri envanteri, saklama/silme/aktarım, şikâyet, PostHog silme ve hukuki metinler. Engelleme kararı metinlerin nihai revizyonundan önce.                                  |
| 06 · Gizlilik testleri  | G-02: politika ve engelleme kesinleşince tek paket; G-01 dar testleri bağımsız.                                                                                          |
| 07 · Analitik           | Veri politikasından sonra ölçüm/doğruluk/dashboard; yalnız ölçülen performans sorunları.                                                                                 |
| Bekleyen işler          | Oyunlar Opus 5.6 değerlendirmesine; büyüme, Skall Saati, davet ve monetizasyon ilgili aşamaya. Yeni kapsamlı araştırma yok.                                              |

## Henüz kesinleştirilmeyenler

K-01 alt kararları, nick değişiminde blok devamlılığı; saklama süreleri ve hukuki dayanaklar; silme istisnaları; SMS bütçesi ve semt sınırı; analitik event listesi; rollback ayrıntıları. Pilot tarihi sahibin manuel kararıdır. Bu sıralama öneridir; pilot sonrası erteleme, model tetikleyicisini değiştirme veya geliştirme yetkisi değildir.

## İnceleme sınırı

Main dışı dallar ve yerel emülatörde henüz push edilmemiş değişiklikler, EAS canlı build/OTA, Supabase/Netgsm/PostHog/Sentry panel ayarları, CI/test koşuları ve mağaza durumu doğrulanmadı. Eski araştırma ZIP’leri bu turda yeniden denetlenmedi; karar metni görüşmelerden derlendi. Repo üzerinde dosya, branch, commit, deploy veya canlı veri değişikliği yapılmadı. V1.1, aynı sabit commit ile Claude incelemesi ve son iki kullanıcı onayını birleştirir; yeni canlı test veya yeni repo taraması değildir.

# 09 / Sürüm geçişi ve çalışma düzeni (v1.2)

| ID   | Durum             | Bağlayıcı karar / kapsam                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Y-01 | Onay              | Production'da 0.12, dev'de 0.14 var. 0.15, 0.12'den bu yana biriken tüm native değişiklikleri (0.13, 0.14, yerel push modülü dahil) ve Kotlin altyapısını birlikte production'a taşır; production'daki ilk native sıçrama budur. Main'den gönderilen OTA'lar 0.12'ye ulaşmaz; 0.12 için acil düzeltme ancak sunucu tarafıyla yapılabilir. 0.15'in ihtiyaç duyduğu production migration'ları 0.15'ten önce ve 0.12 ile uyumlu şekilde uygulanır. Paketler 0.15 build'ini bekletmez; hazır olan JS işi build'e girer, kalanı 0.15'e OTA ile gider. Kotlin işi paketlerden önce main'e alınır. |
| Y-02 | Onay              | Kapı (MIN_APP_BUILD ve MIN_APP_BUILD_IOS) yükselene kadar sunucu ve DB değişiklikleri 0.12 ile uyumlu olur. Kapıdan sonra tek sunucu yayını: private.table_seat ve gender.ts anonimlik kuralı (AN-01/02/03), gender_required kontrolü ve tek seferlik cinsiyet ekranının kaldırılması, testler, SPEC_V4, hukuki metinler, İbre/Harf/Şarkı/Sohbet uç noktalarının silinmesi. Production yayını sahip onayıyla.                                                                                                                                                                               |
| Y-03 | Onay              | Kayıtta cinsiyet sorusu zorunlu kalır; "Belirtmek istemiyorum" seçeneği durur. Cinsiyet anonimlik yetkisini belirlemez; işleme amacı yalnızca nick önekidir. Hukuki metinlerdeki "masadaki anonimlik kuralı" ve "kadın güvenliği" gerekçeleri Y-02 yayınında çıkar.                                                                                                                                                                                                                                                                                                                         |
| Y-04 | Uygulandı         | Production'da cinsiyeti boş hesap yok (sorgu sonucu 0, 4 Aralık). gender_required kodu ölü koddur; Y-02 ile silinir.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Y-05 | Uygulandı (panel) | GitHub'da production ortamı kuruldu: onay sahibinde, yalnız main, ayrı EXPO_TOKEN. ota-production.yml bu ortama geçirilir. Dev ortamı ve deploy-dev değişmez.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Y-06 | Onay              | Expo panel bağlantıları (PostHog, Supabase, Sentry, Convex, LogRocket, Expo GitHub app) kurulmaz. App Store Connect bağlantısı ilk iOS gönderiminde yapılır.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Y-07 | Onay              | Oturumlara uzun prompt yerine bu belgeye ID ile başvurulur. Tekrar eden yayın adımları .claude/skills/yayin/SKILL.md içinde tutulur. Geçici kurallar CLAUDE.md'ye yazılmaz.                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Uygulama sırası (Y-01, Y-02)

| Adım | İş                                                                                                    | Ne zaman                           |
| ---- | ----------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 1    | ota-production.yml production ortamına (Y-05)                                                         | Hemen                              |
| 2    | AN-01/02/03 uygulama tarafı; sunucu anonymous_not_allowed dönerse mevcut profile dönüş korunur        | Hemen, sunucuya dokunmadan         |
| 3    | K-15 uygulama tarafı; say.ts ve paylaşılan bileşenler korunur                                         | Hemen, uç noktalar kalır           |
| 4    | G-01: yeni public fonksiyonlara varsayılan çağırma yetkisini kapatan migration ve tek doğrulama testi | Hemen; production'a sahip onayıyla |
| 5    | 0.15 build, mağaza, yayılma, kapının yükselmesi                                                       | Kotlin hazır olunca                |
| 6    | Y-02 tek sunucu yayını                                                                                | Sahip "kapı yükseldi" dediğinde    |

Paket 02 (engelleme), 05 (KVKK), 06 (gizlilik testleri) ve 07 (analitik) build'e bağlı değildir.

# 08 / Kanıt sicili

R1–R17 sabit main commit b482c123a5011d3e6badb293ba325ddb6df6f480 üzerinden okunan kaynaklardır. R18, Claude’un paylaştığı inceleme raporudur; tüm alt bulguları bağımsız doğrulanmadı. Kaynak URL’lerinin ortak tabanı: https://github.com/WazzupDevs/Kabuk/blob/b482c123a5011d3e6badb293ba325ddb6df6f480/ .

| Ref | Dosya / kaynak                                               | Dayanak                                                                                          |
| --- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| R1  | GitHub main ve compare c07601789…b482c123                    | 14 commit; main sürüm farkı.                                                                     |
| R2  | docs/SPEC_V4.md                                              | §4.B/D, satır 69, 107–110; nick §4.AD, 348–356.                                                  |
| R3  | supabase/functions/\_shared/pure/gender.ts ve gender.test.ts | Kadınla sınırlı anonim masa kuralı ve testler.                                                   |
| R4  | docs/legal/kvkk-aydinlatma-metni.md                          | §2 cinsiyet işleme amacı.                                                                        |
| R5  | docs/legal/gizlilik-politikasi.md                            | §2–3; saklama ve cinsiyet kuralı.                                                                |
| R6  | supabase/migrations/20261204090000_room_remove.sql           | 12–31: hesap bazlı masa engeli.                                                                  |
| R7  | supabase/migrations/20270101090000_nick_prefix.sql           | 1–6, 24: cinsiyete göre nick öneki.                                                              |
| R8  | .claude/skills/yayin/SKILL.md                                | 8, 12–14, 24, 37, 64: yayın ve build kapısı.                                                     |
| R9  | .github/workflows/deploy-dev.yml                             | Dev-only deployment ve koşullar.                                                                 |
| R10 | apps/mobile/eas.json; apps/mobile/app.json                   | Build profilleri; version 0.14.0.                                                                |
| R11 | docs/OPS.md; docs/PILOT_RELEASE.md                           | Dev/prod ayrımı, SMS, ayarlar, yayın sırası.                                                     |
| R12 | content/venues-campus.json                                   | Aktif kampüsler ve nokta listeleri.                                                              |
| R13 | apps/mobile/src/lib/analytics.ts                             | PostHog ayarları ve kapatma tercihi.                                                             |
| R14 | supabase/functions/\_shared/posthog.ts                       | Silme, retry, kuyruk davranışı.                                                                  |
| R15 | docs/decisions/yasal-metinler.md                             | Mevcut hukuki kararlar ve açık işler.                                                            |
| R16 | supabase/migrations/20261105090000_people_tables.sql         | 203–233: private.table_seat, cinsiyet ve fotoğraf kuralı.                                        |
| R17 | .github/workflows/ota-production.yml                         | Manuel tetikleme; environment: dev; EXPO_TOKEN; dev URL reddi.                                   |
| R18 | Claude repo karşılaştırması (sohbet, aynı commit)            | Onboarding/i18n, pasif oyunlar, yönetim script’leri, RPC grant, SMS; bağımsız tam denetim değil. |

Karar sicilindeki K/G/P/A/AN/Y ve 2.x kimlikleri bu görüşmenin kimlikleridir; SPEC_V4 içindeki K numaraları farklı karar dizisine aittir. Repo ile birleştirme yapılırken kimlikler karıştırılmamalıdır.
