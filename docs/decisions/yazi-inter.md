# Yazı tipi Inter, solmalar kalktı, yüzen yazma alanı (5 Aralık)

Proje sahibinin kararları, 5 Aralık; X ve Telegram ile karşılaştırılarak.

- **Yazı:** uygulamanın metni Inter (OFL, `assets/fonts/Inter_*.ttf`, lisansı `Inter-OFL.txt`); oyunlar Plus Jakarta Sans'ta kalır (`theme/fonts.ts` → `GAME_FONTS`). Yazılar çalışırken yüklenir (`expo-font`), native değişiklik yoktur, OTA ile gider. Düz metin 400 (önce 500), büyük başlık 24 (önce 30), gövde 15/20 (önce 15/22), harf aralığı boya göre (`auraKit.ts` → `TRACK`). 21 Kasım'ın "her yerde Plus Jakarta Sans" kuralının yerine.
- **Solmalar:** üst barların, yapışan grupların, mekanın sabit kartlarının ve sohbet bandının altındaki solma ile sekme çubuğunun üstündeki solma kalktı; kenarlar düzdür. Sohbetin duvar kağıdı üst barın altında da sürer (bant duvar kağıdının kendisidir).
- **Sekme çubuğu:** açık temada dolgu 0,60'tan 0,80'e (daha az saydam).
- **Katılma isteği bildirimi:** tek satır "Yanıt bekleniyor", sağda kalan saniye, altta süreyle kısalan çizgi (taslak B).
- **Yazma alanı:** alan ve gönder ayrı ve yüzen, ikisi 40 (önce 52); alan buzlu beyaz, gönder siyah daire içinde yeşil kıvrık ok, yazılacak bir şey yokken açık gri (taslakta 6'nın ikonu, 2'nin renkleri). Koyu temada gönder beyaz, ok koyu yeşil.
