# Oyuncu aranıyor (12 Aralık 2026)

Proje sahibi, "Skall+ ve yeni özellikler önerisi" belgesindeki "Oyuncu aranıyor" önerisine evet dedi: masa sahibi masasını "oyuncu arıyor" diye işaretler, mekan sohbetine adsız bir satır düşer, satır kişiyi lobiye götürür. Ürün tanımı `docs/SPEC_V4.md` §4.AG.

Teknik seçimler (oturumun):

- Satır mesaj tablosuna yazılmadı. Mesaj olsaydı gönderen hesabı, silme, şikayet, sessize alma ve 24 saatlik silme yolları ona da uymak zorunda kalırdı. Çağrı masanın satırında iki kolondur (`call_at`, `call_ends_at`) ve sohbetin en yeni sayfasıyla birlikte okunur.
- Okuma kuralı lobiyle (`venue_tables`) aynıdır; üniversitenin ortak sohbetinde başka yerleşkeye gitmez, çünkü o yerleşkenin lobisi o masayı göstermez.
- Sıklık: çağrı 15 dakika durur, aynı masa 15 dakikada bir çağırır. Mekan başına ayrı sınır konmadı: her çağrı gerçek bir masadan gelir.
- Görünüş var olan parçalardır (ince cam hap ve kit yazısı, menü satırı); yeni ekran yoktur, sunucu yayınından sonra OTA ile gider.
