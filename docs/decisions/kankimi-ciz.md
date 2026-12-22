# Kankimi Çiz (22 Aralık 2026)

Proje sahibi ürün fikirleri arasından seçti (F4) ve taslağı kurallarıyla onayladı ("Olsun, yap", 22 Aralık): https://claude.ai/artifact/Tvxgy2L7bLiSspEGRw5MT4. Kurallar `docs/SPEC_V4.md` Adım 4.6.11; oyun `draw_buddy` bayrağının arkasındadır, üretimde kapalıdır.

Seçimler ve nedenleri:

- **Çizim yerine parça seçmek:** parmakla çizim ayrı bir çizim aracı, moderasyon ve elle puanlama isterdi. Hazır parçalarla puanı sunucu hesaplar ve uygunsuz çizim olmaz.
- **Beş parça, yüz yok:** gözlük ve maske gözü kapatır; doğru göz görünmezdi. Aynı nedenle birkaç parça havuza girmedi (`pure/kankiciz.ts` → `KANKICIZ_FAMILIES`).
- **Bir kez gönderme:** Kibrit ve Kaupholl'daki revizyon istisnası (kural 3) gerekmesin diye kanki turda bir kez gider. Seçim bitene kadar telefonda kalır.
- **Süre sonu payı:** telefonlar süre dolunca o anki kankiyi kendileri gönderir; sunucu turu 3 sn sonra kapatır. Pay olmasa son saniyedeki seçim kaybolurdu.
- **Anlatanın puanı en iyi yapandan:** ortalama olsaydı bilerek boş bırakan biri anlatanı cezalandırabilirdi.
- **Yasak sözü masa denetler:** ses dinlemek izin ve gizlilik yükü getirirdi.
- **Oyundan çıkan** turun gizli kankisini göremez; tur sonunda herkes gibi görür.

Görünüş (taslaktan): sarı stüdyo, şövale ve kâğıt; altta sayfanın kendi zemini. Renk ve ölçü `src/theme/kankiciz.ts`. Açık ve koyu tema telefonunkidir.
