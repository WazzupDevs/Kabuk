# İfadeler listesi (17 Aralık)

Proje sahibinin kararı: "gönderiler sekmesinde ve akıştaki gönderilerde like sayısına basınca beğenenleri görebilmemiz lazım", "ekle butonu da olmalı yanlarında", "evet gevşesin". Tuval `docs/design/aura/project/IfadeListesi.dc.html`.

- Kimin hangi ifadeyi bıraktığını yine yalnız gönderinin ya da yanıtın sahibi görür; artık mekanda check-in'li olması gerekmez. Profil → Gönderiler mekandan uzakta da açılır; liste orada da görünür. Başka hiç kimseye gitmez.
- İfade bildirimi değişmedi: yalnız sahip o mekanda check-in'liyken gider (§4.AB). Bu yüzden liste yeni bir fonksiyondur (`venue_feed_own_reactions`); bildirimin hedefini bulan `venue_feed_reactions_for` check-in'i ister.
- Satır ad, yaş, fotoğraf, ifade ve zaman taşır. Yaş yeni bir açılmadır: ifade bırakan kişinin yaşı gönderinin sahibine gider. Bunu proje sahibi tuvalle onayladı ("Ad, yaş"). Doğum tarihi gitmez; yaşı fonksiyon hesaplar. Sahip o akışın mekanında check-in'li değilse zaman yalnız gündür (güvenlik denetimi, 30 Aralık): ifade check-in istediği için dakika, adı görünen kişinin şu an mekanda olduğunu söylerdi. Kabul edilen artık risk: listeyi sürekli yenileyen sahip, yeni düşen satırdan kişinin o sırada mekanda olduğunu yine çıkarabilir.
- Satır hesap kimliği ve profil kimliği taşımaz. Her ifadenin rastgele bir anahtarı vardır (`venue_post_likes.ref`), "Ekle" onunla çalışır.
- "Ekle", gönderiden istek (`friends_request_venue_post`) gibidir: mekan sohbeti isteği, akışın mekanının adıyla. Günlük sınır sohbetlerle ortaktır. Engel, kalıcı red, sınır ya da silinmiş gönderi yüzünden yutulan istek `{ ok: true }` döner ve bekliyor görünür (kural 5).
- "Bekliyor" sahibin kendi bekleyen basışıdır (`friend_presses`); yeniden basınca `friends/withdraw` ile geri çekilir. İsteğin akıbeti gitmez.
- Kilit sırası: ifade ve gönderi kilitsiz okunur, sonra çift kilidi → `friend_presses` → `friend_requests` → `friendships` (kural 10).
- Satıra basınca profil açılmaz; bu istenmedi.
- Kişi kendi gönderisine ya da yanıtına ifadeyi her yerden verir, değiştirir ve geri alır ("evet açılsın", 17 Aralık): Profil → Gönderiler mekandan uzakta da basılır. Başkasının gönderisine ifade yine akışın mekanında check-in ister. Kendi eylemi bildirim üretmez; sınır aynıdır.
