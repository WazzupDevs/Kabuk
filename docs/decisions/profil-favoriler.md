# Profilde film ve şarkı

14 Aralık, proje sahibinin kararı (`docs/SPEC_V4.md` §4.AH).

- Görünüm: tuval "Profil: en sevdiğim film ve şarkı", Yön D (fotoğraf solda, sağda iki küçük afiş).
- Afişsiz yazı kartı reddedildi ("posterler olmayacaksa bu yaptığımız direkt anlamsız"). Gerçek afiş için: film TMDB (gelir yokken ücretsiz, atıfla; gelirle ticari anlaşma, forumlarda ayda yaklaşık 149 dolar), şarkı Apple'ın kataloğu (kapak yalnız Apple Music'e bağlantıyla). Spotify yeni uygulamalara beş kullanıcı sınırı koyduğu için şimdilik yok.
- Gizlilik: arama ve resimler sunucudan geçer; telefonun adresi ve aradığı metin kataloglara gitmez. Afişler katalog kimliğiyle saklanır, hesaba bağlı değildir.
- Yayından önce Apple'ın kapak kuralı ve TMDB koşulları yeniden okunur.
- Film 14 Aralık'ta kapatıldı (`FAVORITE_FILM_ON`), 15 Aralık'ta açıldı (proje sahibi: "şimdi filmi de ekleyelim").
- Kapak temizliği: bir seçim değişince ya da kaldırılınca eski kapağı başka hiçbir profil kullanmıyorsa silinir. Hesap silinince kalan kapak silinmez (katalog kimliğiyle, kimseye bağlı değil; aynı seçimde yeniden kullanılır).
- Apple için bütün hesapları kapsayan ayrı bir sınır konmadı: kişi başına dakikada 15 ve beş dakikalık önbellek var; Apple kendi sınırına takılırsa arama "şu an aranamıyor" der, başka bir şey bozulmaz. Ortak bir sayaç yalnız aynı hatayı erkenden verirdi.
- Aynı anda biri kapağı bırakırken öbürü aynı şeyi seçerse kapak silinmiş kalmaz: silen silmeden sonra yeniden sayar, seçen güncellemeden sonra kapağına bakar; eksikse kapak katalogdan yeniden alınır. Kabul edilen artık: aynı hesabın aynı anda iki seçimi (X→Y ve X→Z) Y'nin kapağını kovada bırakabilir; gizlilik etkisi yok, aynı seçimde yeniden kullanılır.
