# Zaman kapsülü (22 Aralık 2026)

Proje sahibinin kararı (22 Aralık 2026, sohbette): ürün fikirlerinden F1 yapılsın; taslaktaki gibi ve isimsiz olsun. Davranış SPEC_V4 §4.AK'dedir, bu dosya nedenleri tutar. Bayrak `time_capsule`, üretimde kapalı.

- **Neden isimsiz.** Kapsül mekandan ayrılan kişiyi anlatır. Ad ya da nick, kişinin hangi gün hangi mekanda olduğunu yazardı (kural 4).
- **Neden yalnız gün.** Saat, o saatte orada olanları işaret ederdi. Moderatöre giden kopyada da saat yoktur.
- **Neden yazan gidince.** Yazan ordayken açılan kapsül kimin yazdığını tahmin ettirirdi. Aynı nedenle o ziyarette yazanla birlikte bulunmuş kişiye ve yazan yeniden gelmişken check-in yapana da gösterilmez. Kişiye bir kez gösterilmiş kapsül bundan ayrıdır: kaybolması yazanın geri geldiğini söylerdi. Kabul edilen artık: çok sakin bir mekanda kişi, metinden ve günden yine de tahmin edebilir.
- **Engel üçüncü bir kimliktir** (`blocks.scope = 'capsule'`). Anonim engel gibi davranır: teması kapatır, var olan arkadaşlığı ve DM'i bitirmez (bitirmek yazanın kim olduğunu söylerdi), yalnız kapsülleri ve cevapları gizler, aynı kişinin mekan sohbetindeki kimliğini gizlemez. Engellenenler listesinde "Zaman kapsülü" olarak ayrı satırdır.
- **Sınırlar ayrı sayılır** (`venue_capsule_rate`): kapsülü ya da cevabı silmek yeni hak vermez.
- **Mağaza.** Apple 1.2 (kullanıcı içeriği, anonim sohbet) filtre, şikayet, engelleme ve hızlı kaldırma ister; dördü de vardır. Özellik üretimde açılmadan önce mağaza metni, gizlilik politikası ve KVKK metni kapsülü ve 30 günlük süreyi yazmalıdır.
- **v1'de yok:** cevap gelince telefon bildirimi, Realtime, tepki.
- **Bırakmak istenirse:** bayrağı ve onu okuyan kodu silmek, beş tabloyu düşüren ve `blocks`, `reports` ile `moderation_*` eklerini geri alan migration.
