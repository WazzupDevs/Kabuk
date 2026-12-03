# Uygulama simgesi: A · gece parlak (3 Aralık 2026)

**Karar (proje sahibi, 3 Aralık):** telefonun ana ekranındaki ve Play Store'daki simge, 27 Kasım logo paketinin A seçeneğidir ("gece parlak"): koyu mor geçişli zemin ve parıltı, mor (#9076FF → #6A49FB) ve pembe (#FF6A9E → #F2387A) iki kapsül, kesişim beyaz. B ("beyaz parlak") seçilmedi.

- Çizim yenisi yapılmaz: kaynak `scripts/icon/mark.ts` (`storeIconSvg`, `adaptiveForegroundSvg`, `adaptiveBackgroundSvg`); 3 Kasım'ın riso C simgesinin (`a2c10fdde`) yerini alır. Riso doku yeni tasarımlarda kullanılmaz.
- Güncel Android pratiği: adaptive simge (108 dp tuval, işaret merkezden en çok 26 dp, güvenli daire 66 dp), Android 13+ temalı simge için tek renkli katman (iki kapsülün beyaz silueti), simgede yazı yok (uygulamanın adı simgenin altında yazar).
- Açılış ekranı #14112B zemin üstünde düz işaret. Türü olan bildirimler kendi simgesini taşır (`docs/decisions/bildirimler.md`, D takımı); paketteki düz işaret yalnız türsüz bildirimde.
- Native değişikliktir; bildirimlerin P3 build'inde birlikte gider (`docs/PROGRESS.md` → Sıradaki build'de toplananlar).
