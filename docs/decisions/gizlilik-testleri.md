# Gizlilik testleri (G-02)

5 Aralık 2026. Karar belgesindeki G-02 ve "06 · Gizlilik testleri" paketi; politika (Y-02) ve engelleme (C+) kesinleştikten sonra yazıldı.

## Ne yapıldı

`supabase/tests/privacy.test.ts`, özellik testlerinin üstünde tek bir tarama:

- **Tarama.** Aynı mekanda dört hesap: Ada profilli oturur ve masanın sahibidir, Bora masaya anonim oturur, Cem mekandadır ama masada değildir, Deniz mekanda değildir. Masa, masa sohbeti, mekan sohbeti, akış (gönderi ve ifade), profil açma, katılma isteği, masa sonu, "Arkadaş ekle", mekan sohbetinden istek ve arkadaşlık listeleri boyunca her hesabın aldığı her Edge Function yanıtı, istemci rollerinin okuyabildiği her tablo ve okuma RPC'si ve katılabildiği her Realtime kanalının yükü (yayın ve presence) aranır.
- **Aranan:** başka hesabın kimliği, telefonu ve doğum tarihi; alan olarak cinsiyet, doğum tarihi, telefon ve hesap kimliği; cinsiyet değeri; anonim kişinin gerçek adı ve profil kimliği; profilli kişinin nick'i; masa sürerken masanın kişileri dışına, masa bitince herkese profil kimliği.
- **Hak edilen istisnalar** testte adıyla yazılıdır: masa sürerken profilli kişinin profil kimliği masadakilere (kural 4), akış ifadesini bırakanın adı gönderi sahibine (3 Aralık, `bildirimler.md`), mekan sohbetinden istek gönderenin adı alıcıya (kural 4).
- **Boş tarama olmaz:** test, kanallarda yayın yakalandığını ve yerleştirilmiş bir sızıntının bulunduğunu da denetler.
- **Engel sessizliği (kural 5, C+).** Ada, Bora'nın anonim kimliğini engeller; Bora'nın gördüğü her şey (mekan sohbeti, akış, Ada'nın profili, lobi, bekleyen isteği) engelden önce ve sonra aynıdır.
- **Erişim listesi sabit.** İstemci rollerinin okuyabildiği tablo ve RPC listesi testte yazılıdır; yeni bir okunabilir tablo ya da RPC bu listeyi bozar ve taramaya eklenmeden birleşmez.

## Bulgu

Taramada kural dışı sızıntı çıkmadı.

## Kapsam dışı

Semt sohbeti, DM ve oyunların gizli bilgisi kendi testlerinde (`district.test.ts`, `friends.test.ts`, `dmManage.test.ts`, oyun testleri) denetlenir; tarama onlara genişletilebilir.
