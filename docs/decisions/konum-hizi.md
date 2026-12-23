# Konum bir beyandır (23 Aralık 2026)

Check-in'in ve semtin koordinatını telefon söyler. Değiştirilmiş bir istemci istediği yeri söyleyip mekanları ya da semtleri sırayla gezebilir ve oradaki profilli kişileri okuyabilirdi. Sunucu artık beyanın hızını sınırlar:

| Sınır                  | Değer                         | Aşınca         |
| ---------------------- | ----------------------------- | -------------- |
| Saatte check-in        | 10                            | `rate_limited` |
| Günde farklı mekan     | 8 (yeni mekan dahil değil)    | `rate_limited` |
| İki check-in arası hız | 300 km/saat, ilk 5 km serbest | `too_far`      |
| Günde farklı semt      | 5                             | `rate_limited` |

- Hesap zaten saklanan check-in kayıtlarından yapılır; koordinat yine saklanmaz (kural 6). Semtte yalnız son bir günün semtleri tutulur, süresi dolunca saatlik iş siler.
- Konum denetiminin kapalı olduğu yerde (konumsuz mekan, mağaza inceleme hesabı, dev projesi) sınır yoktur.
- Konumsuz mekandaki (Skall Üniversitesi) check-in'ler sonraki sayımlara da girmez.
- O gün bulunulan bir semte dönmek serbesttir. Sınır aşılınca kişi hiçbir semtte görünmez ve açık semt oturumu kapanır; eski semtinde kalmaz.
- Aynı anda gönderilen check-in'ler profil satırında sıraya girer; aynı check-in'in tekrarı sınıra takılmaz.

Aynı pakette iki küçük düzeltme daha var. Mekan sohbetinde engel yayın yapmaz: yayın, mekandaki herkese birinin az önce engellendiğini söylüyordu. Engellenenin ekranında o anda hiçbir şey değişmez (kural 5). Masa şikayetinde saklanan mesajlar kimin yazdığını söyler (şikayet eden, edilen, başkası); şikayet edenin kendi sözleri karşı tarafın sözü gibi okunmaz, masadaki adı moderatöre gitmez.

**Kalan risk:** sınırların içinde kalan sahte bir konum geçer. Bunu yalnız cihaz doğrulaması (Play Integrity, App Attest) kapatır; o ayrı bir iştir, yeni build ister.
