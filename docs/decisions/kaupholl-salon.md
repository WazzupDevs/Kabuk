# Kaupholl: kuzey pazar salonu (28 Kasım 2026)

Proje sahibi Kaupholl'un yeniden tasarımını Vampir Köylü, Signum ve Krot'taki yolla istedi: yapıtta sekiz ekran (Kaupholl yapıtı), onay, ChatGPT'ye çizdirilen katmanlar, aktarım.

- Tema: "kaup-höll" kabaca alışveriş salonu; proje sahibi önerilen dört temadan "kuzey pazar salonu"nu seçti. Ahşap salon, kemerli pencereden kuzey ışıkları ve karlı dağlar, fenerler, terazi ve jetonlar. Palet lacivert, ahşap kahve ve kehribar; Vampir'in morundan, Signum'un fırtınasından ve Krot'un bahçesinden ayrı (`theme/kauphollStage.ts`).
- Çizim stili: ilk set (düz çizgi film) proje sahibine "yapay zekâ işi gibi, özgün dokusu yok" geldi. Oyma baskı ile riso denendi; oyma baskı seçildi: pazar ilanlarının ve tüccar almanaklarının diliyle oyunun konusuna uyuyor, koyu zemini arayüzü taşıyor, kalın konturu küçük boyda okunuyor. Riso yeni tasarımlarda kullanılmaz kuralı korundu.
- İstemlerde bütün setin aynı stil paragrafını taşıması ve saydam olmayan alanların düz renkle (yeşil, mor) istenip sonradan kesilmesi işe yaradı; kazanan kalkanının fotoğraf dairesi görselden saydam yapıldı ve fotoğraf kalkanın arkasına kondu (kurdele önde kalır).
- Tahmin, sistem klavyesi yerine oyunun oyma tuş takımıyla yazılır; virgül yalnız ondalıklı soruda (T-1 korunur). Her basış en son sayının üstüne işlenir, hızlı basışlarda rakam kaybolmaz.
- Oyun ekranlarında sağ üstte sohbet yerine süre (jeton sayaç) durur; sohbet oyun öncesinde ve oyun sonunda.
- Görseller `assets/kaupholl/cizgi/`; kaynak PNG'ler repoya girmez (`.yerel-goruntu/`). Eski riso görselleri (`assets/games/kaupholl/`), `KauphollParts` ve `theme/kaupholl.ts` başka yerde kullanılmadığı için kaldırıldı; masanın "Oyun yarıda kaldı" bildirimi uygulamanın kendi görünüşüyle `KauphollNotice.tsx`'e taşındı.
- Görsel kapı ve yapıttaki örnek soru, sahte örnek destedendir; gerçek sorular repoya girmez (K-87).
- Oyunun mantığı, sunucusu, gizliliği ve metinleri değişmedi; yeni metinler yalnızca yeni ekran parçaları içindir ("Senin", "2 jeton", "Sil").
