# Telefon bildirimleri (3 Aralık 2026)

**Karar (proje sahibi, 3 Aralık):** telefonun bildirim perdesinde görünen bildirimler, ifade tuvalindeki "Telefon bildirimleri" panosundaki gibi olur (https://claude.ai/artifact/K8tckBaJ1Pq6otXtRhu6Cb; kaynağı `docs/design/yeni-arayuz/project/Bildirimler.dc.html`). Simgeler D takımıdır: sekme çubuğunun tek çizgisi (1.9, dolgu yok); A (dolu), B (kapsül rozet) ve C (kapsül ikon ailesi) seçilmedi.

## Ne değişir

- **Kim ve ne:** başlık kimin ne yaptığını söyler ("Ece gönderine yanıt verdi", "Ece seni masasına çağırıyor"), altında yazdığı metin (DM'de mesajın kendisi), solda profil fotoğrafı. Kişi uygulamada nasıl görünüyorsa öyle görünür: masadaki anonim katılma istekçisi kapsül ve nick'le. Mekan adı, konum ve cinsiyet hiçbir bildirimde yoktur; masa daveti masa adını ve kişi sayısını taşır (kural 4'ün davet istisnası). Uygulama adı başlıkta tekrar edilmez.
- **Akış bildirimleri (yeni):** gönderiye ya da yanıta gelen yanıt, yanıta yanıt, alıntı ve ifade, gönderinin ya da yanıtın sahibine gider. Yalnız sahip o mekanda (üniversitede: herhangi bir yerleşkesinde) check-in'liyken gider; böylece yanıt yazanın adı ve fotoğrafı yine yalnız mekandakilere açılır. Sessize alınan ve aralarında engel olan kişiden gitmez; kişinin kendi eylemi kendine gitmez. İfade bildirimi en çok 15 dakikada bir güncellenir.
- **İfade bırakanlar (kural 4 değişir; proje sahibi kabul etti, 3 Aralık):** kendi gönderisine ya da yanıtına kimin hangi ifadeyi bıraktığını yalnız sahibi görür: ifade bildiriminde ("Mert, Ece ve 3 kişi gönderine ifade bıraktı") ve uygulamada gönderinin ifade listesinde. Başka hiç kimse göremez; onlara yine yalnız sayı, en çok verilen üç ifade ve kendi ifadesi gider. CLAUDE.md kural 4'ün akış maddesindeki "Beğeniyi kimin yaptığı hiçbir yanıta girmez" cümlesi ve `docs/SPEC_V4.md` §4.Y'nin "Bildirim ve @ ile bahsetme yoktur", "İfade bildirim üretmez", "kimin hangi ifadeyi verdiği hiçbir zaman gitmez" cümleleri bu işin sunucu paketinde değişir.
- **Birikir:** aynı sohbetin mesajları tek kartta satır satır; aynı gönderinin yanıtları ve ifadeleri tek kartta.
- **Perdeden düğmeler:** mesaja "Yanıtla" (perdeden yazılır) ve "Okundu"; masa davetine "Katıl" ve "Reddet"; arkadaşlık isteğine "Kabul et" ve "Reddet"; katılma isteğine yalnız "Masayı aç" (sahip istekçiyi görmeden kabul etmez); semt hatırlatmasına "Evet, 2 saat daha" ve "Çık".
- **Basınca:** mesaj sohbeti, yanıt ve alıntı gönderinin yanıtlar sayfasını, ifade gönderiyi, katılma isteği ve kabul masayı açar.
- **Kalkar:** masa daveti 2 dakika sonra perdeden kalkar; cevaplanan katılma isteği kalkar; uygulamada görülen bildirim perdeden silinir.
- **Kilit ekranı:** içerik ve ad görünmez, yalnız ne olduğu ve sayısı ("Yeni mesaj · 2 sohbette 4 mesaj").
- **İçerik bizim sunucumuzdan:** mesaj metni ve adlar Expo ve Google'ın push sunucularından geçmez; push yalnız "yeni bir şey var" der, telefon içeriği sunucudan alıp bildirimi kendisi çizer (Telegram Android'in yolu).
- **Kanallar:** telefonun ayarlarında Mesajlar, Arkadaşlık, Masa, Akış, Semt (13 Aralık'tan beri Moderasyon da: yalnız moderatöre yeni şikayet, `moderasyon.md`); uygulamanın bildirim ayarlarına "Akış" (yanıt, alıntı, ifade) eklenir.

Paket planı ve sıra: `docs/PROGRESS.md`.

## Zorunlu güncelleme kapısı ve `push` (5 Aralık)

Telefonun bildirim kodu `push` fonksiyonunu cihaz anahtarıyla, uygulamanın derleme numarası olmadan çağırır. Kapı (`MIN_APP_BUILD`) ayarlı bir projede bu çağrı "güncelleme gerekli" alıyor ve hiçbir bildirim çizilmiyordu (dev'de 0.15'te bildirim gelmemesi). `push` kapının dışındadır (`handle(…, { updateGate: false })`); onu yalnız biçim 2 uygulama (0.13 ve sonrası) çağırır. Testi `updateGate.test.ts` (kapı kapalıyken).
