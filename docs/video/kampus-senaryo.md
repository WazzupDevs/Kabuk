# Kampüsünü çağır: içerik serisi ve senaryolar (taslak)

Amaç reklam değil. İzleyen videoyu içeriği için izler; kampüs oylaması içeriğin içinde bir parça olarak geçer.

## Kurallar (her video)

1. İlk 2 saniye içeriktir: soru, tablo, skeç. Logo ya da "skall" ile açılmaz.
2. Uygulamayı bilmeyen biri de videoyu sonuna kadar izlemeye değer bulur.
3. Marka ve çağrı sürenin en çok yedide biridir. Çağrı tek cümledir ve sonda gelir: "Okulun kaçıncı? skall.world".
4. Söz verilmez. "300 oyda geliyoruz" denmez; sitedeki cümle kullanılır: "Oylar sıradaki kampüsleri seçmemize yardım eder." Çubuk 300 oya göre dolar, hedef değildir.
5. Ekrandaki her sayı render anında `skall.world/api/okullar`'dan gelir ve render sonrası kareden okunup API ile karşılaştırılır. Uydurma sayı yok.
6. Gerçek kişi, yüz, isim ve kullanıcı ekranı yok. Oyuncular kankilerdir (`web/assets/kk-*.webp`).
7. Görünüş sitenin riso dili: grain, `--ana` yeşil, `--pembe`, `--kehribar`, `--teal`, kalın Poppins başlıklar, baskı gölgeli kartlar.

## Seri 1: Kampüs Ligi (haftalık, veriden otomatik)

İçerik: üniversiteler arası yarış. Taraftarlık zaten içeriktir; oy vermek bu yarışın oyunu olur. Motor her hafta veriyi çeker, videoyu kendisi kurar.

**Bölüm şablonu, 9:16, 18 sn, 60 fps**

| Süre      | Görüntü                                                                                                  | Ekrandaki yazı                                                                                 | Ses                 |
| --------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------- |
| 0.0–1.8   | Siyah grain zemin, dev bir "#1?" kehribar renkte ekrana çarpar, kamera sallanır                          | "Bu hafta Türkiye'nin en çok çağrılan kampüsü…"                                                | Davul vuruşu        |
| 1.8–4.5   | Lig tablosu aşağıdan kayarak gelir: 5'ten 2'ye kadar satırlar, her satırda okul adı ve dolan yeşil çubuk | Okul adları, "{n} oy"                                                                          | Her satırda tık     |
| 4.5–7.0   | 1. sıra: satır ekranı kaplayacak kadar büyür, çubuk pembe dolar, kankiler kenarlardan zıplayarak girer   | "{okul}" büyük, altında "{n} oy"                                                               | Yükselen ses, alkış |
| 7.0–10.5  | "Haftanın sürprizi": bu hafta en çok yükselen okul, eski sırasından yenisine fırlar                      | "{okul} {eski}. sıradan {yeni}. sıraya"                                                        | Whoosh              |
| 10.5–14.0 | "Kıl payı": iki okul arasındaki fark yan yana çubuklarla                                                 | "Arada yalnız {fark} oy"                                                                       | Saat tik takları    |
| 14.0–18.0 | Kankiler ekranın altında sıraya dizilir, ortada tek satır                                                | "Okulun kaçıncı? skall.world" ve küçük yazı "Oylar sıradaki kampüsleri seçmemize yardım eder." | Kapanış vuruşu      |

Değişkenler hepsi API'den: ilk 5, haftalık değişim (önceki haftanın kaydıyla), en yakın iki okul. Okulların farkı 0 ise o sahne atlanır. Oyu az olan haftalarda "Kıl payı" yerine "Listede yoksan başvur" sahnesi girer.

Açıklama metni: "Bu haftanın Kampüs Ligi. Senin okul kaçıncı? Yorumlara yaz, oy skall.world'de. Her cihaz bir oy."

## Seri 2: Kankiler kampüste (skeç)

İçerik: her öğrencinin tanıdığı kampüs anları, kankilerle anlatılır. skall yalnız bir sahnede, olayın doğal parçası olarak görünür.

**Bölüm 1: "Ders arası 15 dakika", 9:16, 20 sn**

| Süre      | Görüntü                                                                                | Yazı ve ses                                |
| --------- | -------------------------------------------------------------------------------------- | ------------------------------------------ |
| 0.0–2.0   | Kantin masası, dört kanki yan yana, hepsi telefonuna bakıyor, kimse konuşmuyor         | "Ders arası. 15 dakika. 4 kişi. 0 kelime." |
| 2.0–6.0   | Saat hızla akar, kankilerin gözleri kırpışır, biri iç çeker                            | Saatin tik takı, sıkılmış "hmm" sesi       |
| 6.0–9.0   | Bir kanki ayağa kalkar, ortaya kâğıt atar gibi bir hamle; masada oyun kartları belirir | "Bir oyun?"                                |
| 9.0–14.0  | Dört kanki aynı anda gülüyor, biri masaya vuruyor, biri itiraz ediyor; hızlı kesmeler  | Gülme sesleri, müzik açılır                |
| 14.0–17.0 | Zil çalar, kankiler isteksizce kalkar                                                  | "15 dakika neden bu kadar kısa?"           |
| 17.0–20.0 | Kampüs binası (`sahne-kampus.webp`), önünde bir kanki el sallıyor                      | "Kampüsünü çağır: skall.world"             |

Not: Sahne skall'ın kampüste oynandığını söylemez; o okulda henüz yok. Yalnız "masada oyun" fikrini gösterir, çağrı oylamaya gider.

## Seri 3: Hangisi? (yorum toplayan)

Tek soru, iki ya da dört seçenek, kankiler seçenekleri canlandırır. Örnek: "Kampüste en iyi buluşma yeri: kantin mi, kütüphane önü mü, çimler mi, otobüs durağı mı?" Son karede: "Yorumlara yaz. Okulun ligde kaçıncı? skall.world". Bir sonraki Kampüs Ligi bölümü bu yorumlardan bir satır alıntılayabilir (kimin yazdığı gösterilmeden).

## Motorun bu seriler için yapacakları

- `/api/okullar`'dan veriyi çekip haftalık kaydı tutmak (değişimi hesaplamak için).
- Sahne blokları: lig tablosu, büyüyen satır, iki çubuk karşılaştırma, kanki girişi, kampüs zemini, kapanış satırı.
- Render sonrası denetim: ilk kare boş değil, donmuş kare yok, ses yüksekliği, ekrandaki sayılar API ile aynı, aynı geçiş arka arkaya iki kez kullanılmamış.
