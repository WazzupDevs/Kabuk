# Kimya derinleşiyor (17 Aralık 2026)

Proje sahibinin kararları; tuvalde onaylı panolar `docs/design/aura/project/Kimya*.dc.html` (canlı tuval: KimyaDerin, KimyaKartDerin, KimyaArkadasDerin, KimyaTest, KimyaHavuz, KimyaYarat*, KimyaYerUst). Önceki karar `kimya.md`; bu belge onun yerini almaz, üstüne ekler.

## Neden

Aynı türden film ve şarkı her seferinde aynı adı veriyordu ("aksiyon + pop hep Joker"); kişiye özel hissettirmiyordu. Daha çok veri ve kişinin kendisi üçüncü değişken olarak girer.

## Ad: iki kelime

- Ad "Ton + Öz"dür (ör. "Midnight Joker"). Öz bugünkü 100 ruh hâlinden (film türü × şarkı türü) gelir, değişmez.
- Ton 20 kelimedir; ilk tutan kural kazanır:
  1. **Timeless**: film ile şarkı arasında 25 yıl ya da daha çok.
  2. Tema (TMDB anahtar kelimeleri): Crimson (intikam), Tender (aşk), Loyal (dostluk), Lonely (yalnızlık), Midnight (gece), Wandering (yolculuk), Chrome (gelecek), Lucid (rüya), Warm (aile), Ashen (yas).
  3. Filmin yeri: Legendary (puan ≥ 8,2 ve çok oy), Hidden (az bilinen), Epic (2 sa 45 dk'dan uzun).
  4. Native: Türk filmi ve Türkçe şarkı.
  5. Dönem (her zaman tutar): Fresh (ikisi de son 3 yıl), Digital (2010 ve sonrası, ikisinin ortalaması), Electric (2000'ler), Retro (1990'lar), Vintage (1990 öncesi).
- Yaş: **Nostalgic** (film ya da şarkı kişinin 10–20 yaşında çıkmış), **Old Soul** (ikisi de kişi doğmadan önce çıkmış). Sunucuda hesaplanır; doğum yılı telefona gitmez.
- Test (aşağıda) tonu da etkiler: cevaplarda en çok çıkan yan, temayla birlikte tonu seçer.
- Tonun kesin öncelik sırası ve testin ağırlığı uygulamanın teknik kararıdır; ad hep iki kelime ve 20 tondan biridir.

## Test: üçüncü değişken

- Havuz `content/kimya-sorular.json`: 104 saçma soru, her birinde dört cevap, her cevap on yandan biridir (Macera, Gizem, Kaos, Keyif, Gece, Sıcak, Hüzün, Hırs, Hayal, Yalnız); bir soruda dört cevap dört ayrı yandır.
- Kişiye havuzdan rastgele üç soru gelir; yeniden çözen başka üç soru görür. Yanların havuzdaki sıklığı eşit değildir (Hayal 25, Gizem 55 cevap); puanlama bunu dengeler.
- Cevaplar kimseye gösterilmez, yalnız kimyaya girer. "Şimdi değil" ile atlanabilir; atlanınca kimya yalnız film, şarkı ve yaştan çıkar.

## Gizlilik

- Kimya yalnız profilli profilde durur; anonim kimliğe girmez (proje sahibinin kararı: film, şarkı ve yüzde aynı kişinin iki kimliğini bağlardı, değişmez kural 4).
- Kimyaya cinsiyet, konum, mekan, kapsül, nick ve kanki izi girmez (kimya profilde görünür).
- "Kimyanız %N" yalnız arkadaşın profilinde görünür.

## Profilde yeri ve görünüşü

- Afişler kapaktan kalkar. Kimya, biyografinin altında tam genişlikte bir karttır (seçenek A; alt sayfada sekme olan B seçilmedi; anonim mesaj balonunun yeri önerildi, anonim tarafta olduğu için seçilmedi).
- Boş kart "Kimyanı yarat": köprü, "Bir film, bir şarkı ve sen", "Başla". Kesik çizgi yok.
- Kartın zemini iOS'un hareketli duvar kâğıtları gibi yavaş akan renk bulutudur (14–19 sn'de bir kayan dört yumuşak bulut); hareketi azaltta durur. Boşken nötr gri; kimya oluşunca kimyanın karışım rengine (afiş ve kapağın baskın renklerinin karışımı, `mixColor`) bürünür.
- Köprü kartın içinde, çerçeveyle arasında pay bırakarak durur; kart boyu değişmez.
- Karta basınca kimya kartı (alt sayfa: büyük köprü, ad, cümle, öz/ton/imza satırları, "Şarkıyı aç") açılır.
- İmza: köprünün etrafındaki yıldızlar anlamlıdır: film solda, şarkı sağda, kişi (test cevapları) ortada; ortak yanlar çizgiyle bağlanır.
- Açılış hareketi: 0–500 ms karışım, 500–900 ms simge ve yıldızlar bir kez yanar, sonra durur; oturumda bir kez, hareketi azaltta son kare.

## Kimyanı yarat akışı

- Profildeki karttan açılır; film ve şarkı seçimi artık "Profili düzenle"de değil buradadır.
- Üç adım: Film → Şarkı → Sen (sorular), sonra "Kimyan hazır". Üstte adım çipleri, köprü seçimle dolar; film ve şarkı afiş ve kapak ızgarasıyla seçilir; en altta "Devam".
- Zemin aynı hareketli renk bulutu: film adımında nötr, film ve şarkı seçilince kimyanın renginde; seçili cevap ve biten adımlar da o tonda.
- Sonuç ekranı: büyük köprü, iki kelimelik ad, öz + tür satırı, cümle, "Profiline koy", "Soruları yeniden çöz".
