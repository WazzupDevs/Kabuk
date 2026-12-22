# KVKK paketi: check-in ve masa kayıtlarının saklama süresi (7 Aralık 2026)

Karar (proje sahibi, 7 Aralık, sohbet): biten check-in'ler ve kapanmış masa kayıtları bitişten **90 gün** sonra silinir ("90 günün maliyeti yoksa okey"; silme işi maliyet getirmez, veritabanını küçültür). Karar belgesi K-04 ve 2.2'nin ilk kesin süresi.

Gerekçe: check-in kaydı (hangi mekan, ne zaman, hangi kimlik) fiilen konum geçmişidir; hesap silinene kadar tutmak KVKK'nın amaçla sınırlılık ve ölçülülük ilkesine uymuyordu. 90 gün şikayet ve ban incelemesine yeter; oyun geçmişi ve arkadaşlık kendi kopyasını tuttuğu için sürer. Tek görünür etki: 90 günden eski oyun geçmişi satırında "Kazandın/Kaybettin" çipi görünmez (sonuç masanın kaydıyla gider).

Uygulama: `supabase/migrations/20270108090000_checkin_retention.sql`, SPEC_V4 §4.AE, testler `chat.test.ts` (cleanup jobs) ve `venueFeed.test.ts`. Mekan akışı gönderisi check-in'inden uzun yaşar: `venue_posts.session_id` artık boş kalabilir.

Metinler: gizlilik politikası (check-in, doğruluk payı, masa satırları) ve KVKK aydınlatma metni §5. Onay sürümü artırılmadı: değişiklik işlemeyi yalnız azaltıyor, yeni bir veri ya da amaç eklemiyor; herkese metni yeniden okutmak ve sunucu ile uygulamanın aynı anda yayınlanmasını zorunlu kılmak buna değmez. Güncel metin sitede ve uygulamada yayında olur.

Paketin açık kalanları: PostHog'un IP saklaması ve saklama süresi (panel), Sentry'nin saklama süresi (panel), silme istisnaları, yurt dışı aktarım sözleşmeleri (`docs/decisions/yasal-metinler.md` → açık işler).

`guvenlik` denetimi (7 Aralık): iş koşu başına tek 500'lük dilim, 10 dakikada bir (bir koşu tek işlemdir, kilitler kısa kalır); silmenin satırın tam kilidini alması kural 10'a istisna olarak yazıldı, `chat.test.ts`'te kilitli satırın atlandığı test var. Bilinen küçük durum: gönderi tekrarını ayırt eden `prior.session_id <> ts.id` karşılaştırması, check-in'i silinmiş eski bir gönderide boş anahtarla eşleşmez; bunun için aynı rastgele `client_id`'nin 90 gün sonra yeniden gelmesi gerekir, düzeltilmedi.

## Giriş kayıtları (7 Aralık)

Giriş ve bağlantı kayıtları (`auth.audit_log_entries`: zaman, IP, numara) metinlerin söylediği gibi en çok 2 yıl tutulur; önceden silen iş yoktu. `20270109090000_auth_audit_retention.sql`: `private.delete_old_auth_audit` saatte bir (her saatin 47. dakikası) 2 yılı geçenleri siler (koşu başına en çok 20 × 5.000; token yenilemesi her oturumda saatte bir satır yazdığı için gecelik tek dilim yetişmezdi; satırlar kilitsiz seçilir, Auth yalnız ekler). Süre metinlerde zaten yazılı olduğundan metin değişmedi. Supabase Auth bu tabloya yazmıyorsa (panelde "audit log" yalnız günlüğe gidiyorsa) iş boş geçer.

## Hesap silme istisnaları (7 Aralık)

Hesap silme yolu (`account` → `delete`: masayı bitirir, fotoğrafları siler, PostHog silmesini kuyruğa alır, hesabı siler; geri kalanı yabancı anahtarlarla gider) ile `docs/legal/hesap-silme.md` karşılaştırıldı. Hesapla birlikte gitmeyen satırlar yalnız `on delete set null` olanlardır: şikayetler (30 gün, metinde vardı), başkalarının oyun geçmişi (`play_history.other_user_id`; metinde vardı, kapsül görünüşü `other_look` eklendi) ve başkalarının "Gönderdiğin" satırı (`friend_presses.to_user_id`; basıldığı andaki ad, basan hesabını silene kadar kalır; kural 5 silinmiş hesaba basışı bekleyen istekle aynı gösterdiği için satır silinmez; metne eklendi). Ayrıca giriş kayıtları 2 yıl, hata raporları 90 gün, eski nick metni, kapatılan hesabın numara özeti ve yedekler metinde zaten yazılıydı. Kod değişmedi. Gizlilik politikasındaki eski "kapsul-" önek ifadesi düzeltildi (kural 12). Onay sürümü artırılmadı: yeni işleme yok, var olan kalıntılar açıkça yazıldı.

## Zaman kapsülleri (22 Aralık)

Kapsül ve cevapları bırakıldıktan 30 gün sonra silinir (`20270125090000_venue_capsules.sql`); hesap silinince hemen gider. Özellik üretimde kapalı olduğu için yasal metinler değişmedi; üretimde açılmadan önce gizlilik politikasına ve aydınlatma metnine eklenir.
