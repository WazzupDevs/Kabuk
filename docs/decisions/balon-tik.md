# Mesaj balonunda saat ve tik (5 Aralık)

Proje sahibinin kararı: balonların davranışı sabit olacak, her mesajın kendi tiki olacak, saat ve tik hep aynı yerde duracak. Taslak `.yerel-goruntu/mesaj-balonu-davranis.html` (repoda değil); önerilerin yedisi de kabul edildi.

- Her kendi mesajı kendi işaretini taşır. Önceden DM'de tik yalnız dizinin son mesajındaydı; yeni mesaj gelince öncekinin tiki kayboluyordu.
- Grup sohbetlerinde (masa, mekan, semt) tek tik: mesaj sunucuya ulaştı. Okundu bilgisi grupta yoktur (kimin okuduğu kimseye gitmez). Önceden grupta mesaj gidince hiçbir işaret kalmıyor, işaretin ayrılmış yeri de kalkıp balon daralıyordu.
- Gönderilirken saat ve saat ikonu; gönderilemeyince saat kalır, işaretin yerine kırmızı ünlem gelir, altında "Tekrar dene".
- Saat ve işaret her balonda sağ altta; işaret saatin rakamlarına göre dikeyde ortalı.
- Saatin rakamları sabit genişlikte (`tabular-nums`); kendi balonunda işaretin yeri her hâlde ayrılır. İşaret değişince balonun boyu değişmez.
- DM'de saat tek başına son satıra düştüğünde balonu 5 büyüten ikinci ölçüm kalktı. Android'in bir satırı sığdığı hâlde kırması için olan genişletme (`widen`) kalır: o ölçüm yalnız o hatada çalışır.

Telegram Android ve WhatsApp'ta da işaret her mesajdadır ve yalnız işaret değişir; yalnız yöntem alındı.
