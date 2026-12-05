# Engelleme modeli analizi (K-01, 4 Aralık)

Durum: **karar verildi: C+** (4 Aralık, `docs/decisions/engelleme.md`). Bu belge karşılaştırmayı ve gerekçeyi tutar. Kimlikler `docs/decisions/karar-belgesi.md`'deki sicilin kimlikleridir (K-01, 1.1–1.6), SPEC_V4'teki K kararları değildir.

Varsayım: AN-01/02/03 yürürlükte, yani kadın, erkek ve belirtmeyen herkes masaya anonim ya da profilli oturabilir. Bir kişinin iki kimliği vardır: **anonim** (hesaba sabit nick, 30 günde yenilenebilir, kapsül) ve **profilli** (görünen ad, fotoğraf). Check-in başına bir kez kimlik değiştirilebilir.

## 1. Bugün kod ne yapıyor (B'ye yakın)

- `public.blocks`: engelleyen hesap → engellenen hesap; çift başına tek satır (`primary key (blocker_id, blocked_id)`); yanında engel anındaki ad (`blocked_alias`).
- Engel **iki yönlü** ve **hesap bazlı**: `private.is_blocked_between` migration'larda 109 yerde geçiyor. Masa lobisi (`room_blocked_for`), katılma, 'Bu masadayım', davet, arkadaşlık isteği, DM, mekan sohbeti, mekan akışı, semt sohbeti mesajları ve bildirimler bu kapıdan geçiyor.
- Engel konduğu yerler: masadaki kişi, oyun geçmişi kaydı, mekan sohbeti mesajı, arkadaş, arkadaşlık isteği. Akış gönderisinden ve semt sohbetinden engel yok (yalnız sessize alma).
- **Sessize alma zaten kimlik bazlı** (CLAUDE.md kural 5): anonim kimliği sessize almak aynı kişinin profilli mesajlarını gizlemez.
- Engellenenler listesi engel anındaki adı gösterir; kaldırma `blockId` ile tek satırı siler ve iki kimliği birlikte açar.
- Repo bu modelin sızıntısını zaten bir yerde kabul etmiş: semt sohbetinin Odadakiler listesi engelle süzülmüyor, çünkü "engel hesaba bağlıdır: engelle kaybolan satır nick'i ada bağlardı" (SPEC_V4 §4.V).
- Şikâyet ve ban (`reports`, `banned_phones`, `pnpm admin:*`) hesap ve telefon üzerinden yürüyor.

## 2. Gerçek senaryolar (repo davranışıyla)

- **S1 Masada taciz.** Zeynep (anonim, `luna-…`) masada. Mert (erkek, artık anonim de oturabilir, `terra-…`) rahatsız ediyor. Zeynep Mert'i engeller ve Mert masadan çıkarılır. Mert mekandan çıkıp yeniden check-in yapar ya da kimliğini profilliye çevirir. Sonra Zeynep'in masasına Katıl der, 'Bu masadayım' der, aynı noktada yeni masa kurar ve lobide Zeynep'in masasını arar.
- **S2 Engelle kimlik eşleştirme.** Ali, Ece'nin akıştaki profilli gönderisini görüyor. Sonra mekan sohbetinde `luna-k3`'ü engelliyor. Ece'nin gönderisi Ali'nin akışından kayboluyorsa, Ali `luna-k3`'ün Ece olduğunu anlar.
- **S3 Engelin sezilmesi.** S2'nin tersi: Ece (engellenen) Ali'nin profilli gönderilerinin ve masalarının kendisinden kaybolduğunu görüyorsa, kendisini Ali'nin engellediğini anlar (kural 5 bunu yasaklar).
- **S4 Ortak masa.** Ali ve Ece birbirini bilmeden aynı masaya gelir: biri masada, öteki katılmak istiyor.
- **S5 Nick yenileme.** Mert'in `terra-ab12`'si engelli. Mert 30 gün sonra nick'ini yeniler ve `terra-x9` olur.
- **S6 Moderasyon.** Mert farklı mekanlarda anonim kimlikle üç kadını taciz ediyor; her biri ayrı nick'i şikâyet ediyor.
- **S7 Listeden kaldırma.** Zeynep yanlışlıkla bir profilli kişiyi engellemiş, kaldırmak istiyor. Aynı kişiyi anonimken de engellemişse ne olur?

## 3. Dört model, altı başlık

|                                     | A — Bağımsız kimlik                                          | B — Hesap bazlı                                                  | C — Hibrit                                           | D — Kimlik + hesap moderasyonu                           |
| ----------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------- |
| **1.1 Kapsam**                      | Yalnız engellenen kimlik, her şeyde                          | Hesabın bütün kimlikleri, her şeyde                              | Görünürlük kimlik bazlı; temas hesap bazlı           | Yalnız engellenen kimlik; şikâyet ve ceza hesapta        |
| **1.2 Kimlik bağlantısı sızıntısı** | Yok                                                          | **Var** (S2, S3): kaybolan içerik iki kimliği bağlar             | Görünürlükte yok; temas kapısı sessizse yok          | Yok                                                      |
| **1.3 Masa (S1, S4)**               | **Zayıf**: Mert kimlik değiştirip tek dokunuşla geri gelir   | Güçlü: istek sessizce düşer, masa lobide görünmez                | Güçlü (temas hesap bazlı)                            | **Zayıf**: A ile aynı; yalnız sonradan şikâyetle çözülür |
| **1.4 İçerik ve sohbet**            | Diğer kimliğin içeriği görünür                               | İki kimliğin içeriği iki yönde gizlenir                          | Engellenen kimliğin içeriği gizlenir, diğeri görünür | Diğer kimliğin içeriği görünür                           |
| **1.5 Moderasyon (S6)**             | Kimliğe bölünür; hesabın toplam davranışı görülmez           | Hesapta                                                          | Hesapta                                              | Hesapta                                                  |
| **1.6 Liste ve kaldırma (S7)**      | Kimlik başına satır                                          | Çift başına tek satır, ilk ad görünür; kaldırma iki kimliği açar | Kimlik başına satır                                  | Kimlik başına satır; kaldırma yalnız o kimliği açar      |
| **Nick yenileme (S5)**              | Engel nick metnine bağlıysa düşer                            | Etkilenmez                                                       | Satır "hesap + kimlik türü"ne bağlanırsa etkilenmez  | C ile aynı                                               |
| **Teknik maliyet**                  | Yüksek: 109 kapının hepsi kimliğe döner, ban mantığı bölünür | Yok (bugünkü)                                                    | Orta                                                 | Orta-yüksek: temas kapıları kimliğe döner                |

### Kısa değerlendirme

- **A:** Anonimliği en iyi korur ama güvenliği en zayıftır: engel, kimlik değiştirmeyle aşılır, moderasyon da kimliğe bölünür. Fiziksel olarak aynı mekanda bulunan insanlar için uygun değil.
- **B:** En güvenlisi ve bugün hazır. Bedeli anonimlik: engel, gizlenen içerik üzerinden iki kimliği bağlar (S2) ve engellenene engeli sezdirir (S3). Herkesin anonim oturabildiği yeni kuralla anonim kimlik daha çok kullanılacağı için bu bedel büyür.
- **C:** B'nin güvenliğini korur, B'nin sızıntısını büyük ölçüde kapatır. Tanımda bir boşluk var: "görünürlük kimlik bazlı" iki yönlü uygulanırsa engellenen, engelleyenin içeriğinin kaybolduğunu görür (S3 sürer). Görünürlüğün tek yönlü olması gerekir.
- **D:** Engellenenler listesi ve kaldırma açısından en temiz model. Ama temas kimlik bazlı olduğu için S1'de Mert'in geri dönmesini engellemez; şikâyet ve ban ancak olay olduktan sonra devreye girer. Mekanda yüz yüze buluşulan bir uygulamada bu, ön tercih olmasına rağmen D'nin en zayıf yanı (G-07 fiziksel güvenlik).

## 4. Benzer uygulamalar (doğrulanabilir davranış)

- **Instagram:** Engellerken "sahip olabileceği ya da açacağı diğer hesapları da engelle" seçeneği var; engellenene bildirim gitmez ([Instagram Yardım](https://help.instagram.com/iphone-app/454180787965921), [Meta, Ekim 2022](https://about.fb.com/news/2022/10/protecting-people-on-instagram-from-abuse/)). Yani temas, kişiye (bütün hesaplarına) sessizce kapanıyor; hangi hesapların aynı kişiye ait olduğu engelleyene söylenmiyor. Bu, aşağıdaki önerinin temas kısmıyla aynı fikir.
- **Reddit:** Engellenenin gönderi ve yorumları engelleyene görünmez, engellenene bildirim gitmez. Engeli aşmak için ikinci hesap açmak kural ihlali sayılıyor ve platform tarafında yaptırımı var ([Engadget, 2022](https://www.engadget.com/reddit-updates-block-feature-000112208.html)). Görünürlük engelleyen tarafta; kaçışa karşı koruma hesap ve moderasyon düzeyinde.
- **Discord:** Engel ortak sunucuda mesajları engelleyenden gizliyor, ama engellenen ortak alanda etkileşmeye devam edebiliyor ([Discord Destek](https://support.discord.com/hc/en-us/articles/28084948873623)). Kullanıcı şikâyetlerinin çoğu bu "temas kesilmiyor" boşluğuyla ilgili; bu, D'nin S1'deki zayıflığının bir benzeri.
- **Jodel (anonim, konuma bağlı):** Sohbette kullanıcı engeli var; akışta kişi engeli yerine gizleme, kendi gönderinde susturma ve şikâyet var; moderasyon kullanıcı üzerinden ([Jodel Trust](https://trust.jodel.com/en/articles/608797-preventing-cyberbullying-and-online-harassment), [Jodel Destek](https://support.jodel.com/en/articles/643947-apr-26-tools-to-shape-your-jodel-experience)). Anonim platform bile moderasyonu kişiye bağlıyor.

Ortak desen: **görünürlük engelleyen tarafında ve tek yönlü, temas sessizce kişinin tamamına kapalı, moderasyon hesapta.**

## 5. Öneri: C'nin netleştirilmiş hâli ("C+")

Dört modelden en yakını C. Önerim C'yi üç kuralla netleştirmek:

1. **Temas hesap bazlı, iki yönlü, sessiz (bugünkü kapılar aynen kalır).** Masa lobisi, Katıl, 'Bu masadayım', davet, arkadaşlık isteği, DM, iki kişiyi aynı masaya getiren her yol ve birbirine giden bildirimler hesap çifti üzerinden kapalıdır. Yanıtlar bugünkü gibi `unavailable` ya da `{ ok: true }` olur. S1 ve S4 B kadar güvenli kalır.
2. **Görünürlük kimlik bazlı ve yalnız engelleyen tarafta.** Engelleyen, yalnız engellediği kimliğin mesajlarını, gönderilerini ve yanıtlarını görmez. Diğer kimliğin içeriği ona görünmeye devam eder, böylece S2'deki eşleştirme olmaz. Engellenen tarafta hiçbir şey kaybolmaz; S3 kapanır ve kural 5 güçlenir. Engellenenin engelleyene yazdığı yanıt ve ifade ona ulaşmaz, bildirim de gitmez (Reddit gibi). Başkaları o yanıtları görür.
3. **Moderasyon hesap bazlı (bugünkü gibi).** Şikâyetler hesapta toplanır; S6'da üç şikâyet tek hesapta görünür.

Liste ve kaldırma (1.6):

- Her satır bir kimlik engelidir ve engel anındaki adı gösterir.
- Satır nick metnine değil "hesap + kimlik türü"ne bağlıdır; böylece nick yenilenince (S5) engel sürer.
- Bir kişinin iki kimliği de engelliyse listede iki satır olur.
- Kaldırma yalnız o satırı siler. Temas kapısı, iki hesap arasında herhangi bir satır kaldıkça kapalı kalır. Böylece S7'de yanlış engeli kaldırmak diğerini açmaz.
- Listede iki satırın aynı kişiye ait olduğu yazılmaz.

Neden D değil: D'nin anonimlik kazancı C+'da da var (görünürlük kimlik bazlı). D'nin tek farkı temasın da kimlik bazlı olması; bu da S1'deki kaçışı açıyor. Bunu moderasyonla kapatmak olay sonrasıdır; masa güvenliği için önleyici kapı gerekir.

Neden B'de kalınmıyor: Bugün en ucuzu, ama anonim masa herkese açıldıktan sonra S2 ve S3 sızıntısı daha sık yaşanır. Repo semt sohbetinde bu sızıntıyı zaten bir kez yamamak zorunda kalmış.

### Bilinen artık riskler (C+)

- Engellenen, engelleyenin masasını lobide göremez. Lobide kişi bilgisi olmadığından bu bir şey adlandırmaz, ama çok küçük mekanda "bir masa eksik" sezilebilir. Bugün de böyle.
- Engellenenin yanıtını engelleyen görmez, başkaları görür. Konuşma akışı engelleyen için eksik görünebilir.
- Engelleyen, engellediği kişinin diğer kimliğiyle yazdıklarını görmeye devam eder. Rahatsız edici içerik içinse o kimliği de engelleyebilir ya da sessize alabilir (sessize alma zaten kimlik bazlı).

### Teknik maliyet (kaba)

- `blocks`'a kimlik türü sütunu; birincil anahtar "çift + kimlik türü"ne geçer; mevcut satırlar o anki kayda göre doldurulur. Bunun bir migration'ı ve kilit sırası testi var.
- Temas kapıları (`is_blocked_between`) değişmez; 109 çağrının büyük kısmı aynı kalır.
- Görünürlük süzgeçleri yalnız içerik okuyan yerlerde değişir: mekan sohbeti, akış, semt sohbeti, oyun geçmişi listesi, bildirimler. "İki yönlü hesap" yerine "engelleyen tarafında, kimlik eşleşmesi" olur.
- Engellenenler listesi ekranında satır başına kimlik ve kaldırma.
- Gizlilik testleri (G-02) bu modelle yazılır.
- Sunucuya ve 0.12 uyumuna dokunduğu için Y-02 sonrasına ya da 0.12 ile uyumlu bir sıraya göre planlanmalı.

## 6. Beş model yan yana

C, proje sahibinin tanımındaki hibrittir: görünürlük kimlik bazlı ve iki yönlü, temas hesap bazlı. C+ ise önerilen hâldir: görünürlük yalnız engelleyen tarafta.

Örnek: Ali, Ece'nin anonim kimliğini (`luna-k3`) engelledi. Ece'nin profilli kimliği "Ece".

| Konu                                          | A                            | B (bugün)                  | C                                                              | D                      | C+                         |
| --------------------------------------------- | ---------------------------- | -------------------------- | -------------------------------------------------------------- | ---------------------- | -------------------------- |
| Ali `luna-k3`'ün içeriğini görür mü           | Hayır                        | Hayır                      | Hayır                                                          | Hayır                  | Hayır                      |
| Ali "Ece"nin içeriğini görür mü               | Evet                         | **Hayır**                  | Evet                                                           | Evet                   | Evet                       |
| Ece (iki kimlikte) Ali'nin içeriğini görür mü | `luna-k3` görmez             | **İki kimlikte de görmez** | `luna-k3` görmez                                               | `luna-k3` görmez       | Evet, hiçbir şey kaybolmaz |
| "Ece" Ali'nin masasına katılabilir mi         | **Evet**                     | Hayır (sessiz)             | Hayır (sessiz)                                                 | **Evet**               | Hayır (sessiz)             |
| "Ece" Ali'ye davet, arkadaşlık isteği, DM     | **Gider**                    | Sessizce yutulur           | Sessizce yutulur                                               | **Gider**              | Sessizce yutulur           |
| Masa lobisinde birbirinin masası              | Görünür                      | Görünmez                   | Görünmez                                                       | Görünür                | Görünmez                   |
| Ali iki kimliği bağlayabilir mi (S2)          | Hayır                        | **Evet**                   | Hayır                                                          | Hayır                  | Hayır                      |
| Ece engeli sezebilir mi (S3)                  | Evet (`luna-k3`'te kaybolma) | **Evet** (her yerde)       | Evet (`luna-k3`'te)                                            | Evet (`luna-k3`'te)    | Hayır                      |
| Kimlik değiştirerek engeli aşma (S1)          | **Tek dokunuş**              | Mümkün değil               | Mümkün değil                                                   | **Tek dokunuş**        | Mümkün değil               |
| Nick yenilenince (S5)                         | Satır nick'e bağlıysa düşer  | Sürer                      | Sürer                                                          | Sürer                  | Sürer                      |
| Şikâyet ve ban (S6)                           | Kimliğe bölünür              | Hesapta                    | Hesapta                                                        | Hesapta                | Hesapta                    |
| Engellenenler listesi                         | Kimlik başına                | Çift başına tek satır      | Kimlik başına                                                  | Kimlik başına          | Kimlik başına              |
| Bir satırı kaldırmak                          | O kimliği açar               | İki kimliği birden açar    | O kimliğin görünürlüğünü açar, temas diğer satır varken kapalı | O kimliği tamamen açar | C ile aynı                 |
| Anonimlik koruması                            | Yüksek                       | **Düşük**                  | Orta                                                           | Yüksek                 | Yüksek                     |
| Fiziksel güvenlik                             | **Düşük**                    | Yüksek                     | Yüksek                                                         | **Düşük**              | Yüksek                     |
| Teknik maliyet                                | Yüksek                       | Yok                        | Orta                                                           | Orta-yüksek            | Orta                       |

C ile C+ arasındaki tek fark üçüncü ve sekizinci satırlarda: C'de engellenen kimlik engelleyenin içeriğini kaybettiği için engeli sezer; C+'da engellenen tarafta hiçbir şey kaybolmaz.

## 7. Akış ve semt sohbetinde modeller (soru 2 ve 3)

Bugün akış gönderisinden ve semt sohbeti mesajından engel yok, yalnız sessize alma var. Akışta herkes profilliyle yazar (anonim yazılmaz); semt sohbetinde anonim de yazılır.

### 7.1 Engelin nereden konduğu (soru 2)

| Engel konan yer                              | A                                                    | B                                                      | C                                                           | D               | C+                                               |
| -------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------- | --------------- | ------------------------------------------------ |
| Akış gönderisi ya da yanıtı (yazar profilli) | Profilli kimlik engellenir                           | Hesap engellenir                                       | Profilli kimlik; temas hesapta                              | Profilli kimlik | Profilli kimlik; temas hesapta                   |
| Semt sohbeti mesajı                          | Mesajın kimliği                                      | Hesap                                                  | Mesajın kimliği; temas hesapta                              | Mesajın kimliği | Mesajın kimliği; temas hesapta                   |
| Semt Odadakiler, profilli satır              | Profilli kimlik                                      | Hesap                                                  | Profilli kimlik                                             | Profilli kimlik | Profilli kimlik                                  |
| Semt Odadakiler, anonim satır                | Konmaz: satır hesaba ve nick'e bağlanmıyor (kural 4) | Konmaz                                                 | Konmaz                                                      | Konmaz          | Konmaz                                           |
| Odadakiler listesi engelle süzülür mü        | Hayır                                                | **Bugün süzülmüyor**, çünkü süzmek nick'i ada bağlardı | Engellenen kimliğin satırı yalnız engelleyenden süzülebilir | C ile aynı      | Engelleyenden süzülebilir; engellenende değişmez |

Not: Akışta yalnız profilli kimlik yazdığı için, A ve D'de akıştan konan engel kişinin anonim masalarına ve semt sohbetindeki anonim mesajlarına hiç etki etmez. C ve C+'da temas hesap bazlı olduğundan, akıştan engellenen kişi anonimken de engelleyenin masasına gelemez.

### 7.2 Engellenen, engelleyenin gönderisine yanıt verirse (soru 3)

Ece (engellenen kimlik) Ali'nin akış gönderisine yanıt ya da ifade bırakmak istiyor.

| Davranış                                 | A                                                          | B                          | C                                | D                 | C+                                                             |
| ---------------------------------------- | ---------------------------------------------------------- | -------------------------- | -------------------------------- | ----------------- | -------------------------------------------------------------- |
| Ece Ali'nin gönderisini görür mü         | `luna-k3` görmez (akışa zaten anonim giremez); "Ece" görür | **Görmez**                 | "Ece" görür                      | "Ece" görür       | Görür                                                          |
| Ece yanıt yazabilir mi                   | "Ece" olarak evet                                          | Hayır (gönderiyi görmez)   | "Ece" olarak evet                | "Ece" olarak evet | Evet                                                           |
| Yanıt Ali'ye görünür mü                  | Evet                                                       | —                          | Evet                             | Evet              | **Hayır**, yalnız Ali'den gizli; başkaları görür               |
| Ali'ye bildirim gider mi                 | Evet                                                       | —                          | **Hayır** (hesapta temas kapalı) | Evet              | Hayır                                                          |
| Ece engeli sezer mi                      | Hayır                                                      | Evet (gönderiler kaybolur) | Hayır                            | Hayır             | Hayır                                                          |
| Ali'nin kendi yanıtlar sayfasında boşluk | Yok                                                        | Yok                        | Yok, ama yanıt görünür           | Yok               | Var: Ece'nin yanıtına verilen yanıtlarda "Bu yanıt artık yok." |

Soru 3'teki seçenek, yani "yanıt yazılmasın" yaklaşımı, beş modelin hepsinde engeli sezdirir: Ece "Yanıtla"ya basar ve hata alır. Bu yüzden önerim C+'daki gibi yazılabilsin ama Ali'ye görünmesin ve bildirim gitmesin. Ali gizlenen yanıtı başkalarının yanıtlarındaki "Bu yanıt artık yok." şeridinden ancak dolaylı fark eder; bugün silinmiş ve sessize alınmış yanıt için de aynı şerit gösterildiğinden kimlik ya da engel söylemez.

## 8. Karar için sorular

1. C+ kabul mü? Değilse hangi model?
2. Akış gönderisinden ve semt sohbeti mesajından engel eklenecek mi? Bugün ikisinde yalnız sessize alma var.
3. Engellenenin engelleyene yazdığı yanıt: yalnız engelleyenden mi gizlensin (önerim), yoksa yazılması hiç mi engellensin? İkincisi engeli sezdirir.
