# Hesabını silip dönen kişi (23 Aralık 2026)

Proje sahibinin kararı: engel ve açık şikayet, hesap silinip aynı numarayla yeniden açılınca düşmez.

- **Ne saklanır:** numaranın geri döndürülemez özeti (`private.phone_hash`, yasaktakiyle aynı). Hesap hakkında açık şikayet varsa özet o şikayetin satırına (`reports.reported_phone_hash`), hesaba konmuş her engel için `kept_blocks`'a, engelin listede görünen adıyla yazılır. İkisi de yoksa hiçbir şey kalmaz.
- **Ne kadar:** engelde 25 ile 30 gün arası, her satır kendi süresiyle (iki kimliği aynı anda listeden düşse bağlanırdı; bir satırın düşmesi engelleyene o kimliğin yaklaşık bir ay önce gittiğini söyleyebilir, kabul edilen artık risk); şikayette şikayet kapanana kadar, en çok şikayetin kendi süresi (30 gün).
- **Dönünce:** aynı numara kaydı tamamlayınca engeller ve açık şikayetler yeni hesaba geçer. İki tarafa da bir şey gitmez.
- **Hesap yokken:** moderatör ban verirse özet `banned_phones`'a geçer, numara bir daha giremez. Kaydı yarım bırakmış yeni hesap varsa o da silinir.
- **Engellenenler listesi** silinen hesaba konmuş engeli de gösterir (`my_blocks`): satır kaybolup dönseydi kişinin gittiğini ve geldiğini söylerdi. "Engeli kaldır" ikisinde de çalışır.
- **Kural 11:** kaydı tamamlanmamış hesaptan iz kalmaz. 18 altı beyanı, aynı numaranın önceki hesabından kalan özetleri de siler (`forget_number`): hiçbir veri kalmaz. Bedeli: bu beyan engelden kurtulmanın da yolu olur; kural öne geçer.
- **Dönen kişinin eski şikayeti:** "Fotoğrafı kaldır" kapalıdır, çünkü şikayetteki fotoğraf eski hesabındır; ban açıktır.
- **Kilit:** silinmekte olan engelleyen beklenmez, atlanır.
- **Geçici artık risk:** eski sürümler listeyi `blocks` tablosundan okur, bu yüzden tablonun okuma yetkisi durur; değiştirilmiş bir istemci `my_blocks` ile farkından hesabın silindiğini okuyabilir. `my_blocks` kullanan sürüm zorunlu olunca (`MIN_APP_BUILD`) yetki kapatılır.
- **Kapsam dışı:** engelleyen kendi hesabını silerse engelleri gider. Kalıcı arkadaşlık reddi taşınmaz. Başka numarayla açılan hesap tanınmaz.

Gizlilik politikası, KVKK metni ve Hesap Silme sayfası güncellendi; onay sürümü `CURRENT_KVKK_VERSION = '2026-12-23'`.
