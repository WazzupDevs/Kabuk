# Hesabını silip dönen kişi (23 Aralık 2026)

Proje sahibinin kararı: engel ve açık şikayet, hesap silinip aynı numarayla yeniden açılınca düşmez.

- **Ne saklanır:** yalnız numaranın geri döndürülemez özeti (`private.phone_hash`, yasaktakiyle aynı). Hesap hakkında açık şikayet varsa özet o şikayetin satırına (`reports.reported_phone_hash`), hesaba konmuş her engel için `kept_blocks`'a yazılır. İkisi de yoksa hiçbir şey kalmaz.
- **Ne kadar:** engelde 30 gün; şikayette şikayet kapanana kadar, en çok şikayetin kendi süresi (30 gün).
- **Dönünce:** aynı numara kaydı tamamlayınca engeller ve açık şikayetler yeni hesaba geçer. İki tarafa da bir şey gitmez.
- **Hesap yokken:** moderatör ban verirse özet `banned_phones`'a geçer, numara bir daha giremez. Kaydı yarım bırakmış yeni hesap varsa o da silinir.
- **Engellenenler listesi** silinen hesaba konmuş engeli de gösterir (`my_blocks`): satır kaybolup dönseydi kişinin gittiğini ve geldiğini söylerdi. "Engeli kaldır" ikisinde de çalışır.
- **Kural 11:** kaydı tamamlanmamış hesaptan (18 altı beyanı dahil) iz kalmaz. Önceki, yetişkin beyanlı hesaba konmuş engelin özeti kendi süresini doldurur; yoksa 18 altı beyanı engelden kurtulma yolu olurdu.
- **Kapsam dışı:** engelleyen kendi hesabını silerse engelleri gider. Kalıcı arkadaşlık reddi taşınmaz. Başka numarayla açılan hesap tanınmaz.

Gizlilik politikası, KVKK metni ve Hesap Silme sayfası güncellendi; onay sürümü `CURRENT_KVKK_VERSION = '2026-12-23'`.
