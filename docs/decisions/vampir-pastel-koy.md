# Vampir Köylü: kapsül kankiler, pastel boya köyü (K-95)

Proje sahibinin onayı, 28 ve 29 Kasım 2026. K-91'in çizgi film köyünün görsellerinin ve renklerinin yerine; yerleşim, hareket ve oyunun mantığı K-91'deki gibi kalır.

- **Neden:** ChatGPT'ye yalnız yazıyla tarif edilen her stil (düz çizgi film, karanlık sinematik, kırmızı 90'lar kartı, pastel tüylü kedi) proje sahibine "yapay zekâ işi" geldi. Stil artık referans görselden gelir, istem yalnız şekli ve paleti tarif eder.
- **Kaynak:** Vampir Köylü yapıtı (dokuz ekran). Figürler uygulamanın kapsül kankileridir (kolsuz, bacaksız hap gövde, beyaz yüz bandı, iki nokta göz); teknik, düz renkli zemin üstüne kaba el çizimi pastel boya ve siyah kontur. Her rol kartı kendi zemin rengini taşır (vampir kırmızı, doktor yeşil, gözcü mavi, köylü hardal, soytarı mor, kart arkası koyu mor). Köyün evleri de kapsül biçimlidir.
- **Renkler:** gece ekranları mor (`VAMPIR_STAGE.light.night`), sabah, gündüz, oylama ve eleme sıcak kahve (`light.dawn`); kontur tek renk koyu mor. Bütün ana düğmeler krem, ölü kartı ışığa göre (`light.*.dead`). Rol etiketleri kartların kapsül rengidir.
- **Süre:** kadran dikenli bir halkadır ve ortası boştur; koyu disk ve süre yayı halkanın altında, yay halkanın iç kenarında (yarıçap 45) döner. Son on saniyede yay açık kırmızı olur ve kadran sallanır.
- **Logo:** amblem (yarasa kanatlı kapsül başı ve hilal) üstte, pastel boya yazı önde; eski yazının İ'sindeki ay olmadığı için parıltı kalktı.
- **Kaldırılan:** ayın arkasındaki daire ve güneşin dönen ışınları (yeni görseller kendi ışınını ve çerçevesini taşır), düğmelerin mercan ve altın tonları.
- Görseller `apps/mobile/assets/vampir/cizgi/` ve `logo/`; kaynak PNG'ler repoya girmez (`.yerel-goruntu/`). Oyunun mantığı, gizliliği (kural 3, K-78, K-80), metinleri ve test kimlikleri değişmedi.
