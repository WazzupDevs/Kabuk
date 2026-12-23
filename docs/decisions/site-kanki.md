# Sitedeki kankini uygulamaya getir (22 Aralık 2026)

Proje sahibi fikri seçti (22 Aralık, öneri belgesi F8): skall.world'de yapılan kanki tarayıcıda kalmasın, kişi onu koduyla uygulamaya getirsin ve resmini paylaşabilsin. Uygulama tarafı deneme özelliğidir (`site_kanki`).

Oturumun verdiği kararlar:

- **Kod kankinin kendisidir.** Beş seçim (renk, göz, baş, yüz, boyun) harf, rakam, harf, rakam, harf biçiminde bir koda yazılır; denetim basamağı vardır, tek karakteri yanlış yazılan kod neredeyse hiçbir zaman başka bir kanki çıkarmaz. Sunucu, tablo ve kişisel veri yoktur; kod tükenmez ve süresi dolmaz. Ünlü harf olmadığı için koddan kelime çıkmaz.
- **Verilmiş kod anlamını korur.** Sitedeki listelere yeni seçenek yalnız sona eklenir (slot başına en çok 8), sıra değişmez. Site (`web/kanki.js` → `KT.kod`) ile uygulama (`_shared/pure/siteKanki.ts`) ayrı yazılıdır; `scripts/site/kankiCode.test.ts` 2304 kankinin hepsinde eşitliği denetler.
- **Yalnız ücretsiz parçalar.** Uygulamada hediye paketinden çıkan Taç ve Bere kodla gelmez: Taç, Prenses tacı olur; sitedeki ponponlu bere uygulamadaki Fransız beresiyle değişti ki kişi sitede gördüğünü bulsun. Kolye, Elmas kolye; atkı, Yılbaşı atkısı olur.
- **Var olan kapsül kaybolmaz.** Kayıtta kanki hemen kapsül olur; profilde yalnız Süsle'nin taslağına gelir.
- **Resimde kod yazmaz**, resim tarayıcıda çizilir ve hiçbir yere gönderilmez.
- **Anonimlik (kural 4):** uygulama kapsülü hesaba bağlayan hiçbir şey göstermez, ama kankisinin resmini kendi adıyla paylaşan kişi onu anonim masada da giyerse tanınabilir. Site bunu düğmenin altında söyler.

Üretimde bayrak kapalıyken uygulamada kod girilecek yer yoktur: site kodu verdikten sonra, uygulama herkese açılırken `site_kanki` bayrağı kaldırılmalıdır.
