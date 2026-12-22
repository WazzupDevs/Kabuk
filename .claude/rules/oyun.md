---
paths:
  - 'supabase/functions/tabu/**'
  - 'supabase/functions/vampir/**'
  - 'supabase/functions/sahtekar/**'
  - 'supabase/functions/sprengja/**'
  - 'supabase/functions/kibrit/**'
  - 'supabase/functions/kaupholl/**'
  - 'supabase/functions/signum/**'
  - 'supabase/functions/_shared/pure/tabu.ts'
  - 'supabase/functions/_shared/pure/tabuGame.ts'
  - 'supabase/functions/_shared/pure/vampir.ts'
  - 'supabase/functions/_shared/pure/sahtekar.ts'
  - 'supabase/functions/_shared/pure/sahtekarGame.ts'
  - 'supabase/functions/_shared/pure/sprengja.ts'
  - 'supabase/functions/_shared/pure/kibrit.ts'
  - 'supabase/functions/_shared/pure/kaupholl.ts'
  - 'supabase/functions/_shared/pure/signum.ts'
  - 'supabase/functions/_shared/pure/ibre.ts'
  - 'supabase/migrations/**'
  - 'apps/mobile/src/features/games/**'
---

# Oyunlar: değişmez kural 3 (tam metin)

## Kural 3

Oyun sunucu otoriterdir: tur süresi (`ends_at`), içerik dağıtımı, roller, eylem yetkisi (kim ne zaman hangi eylemi yapabilir) ve skor sunucuda hesaplanır. Herkes kendi telefonunda oynar; telefonu olmayan oynamaz. Oyunu yalnızca masa sahibi başlatır; masadakilerin oyları öneridir. Masada aynı anda tek oyun olur. Roller (anlatıcı, tahminci, rakip, ipucu veren, sahtekar, gözlemci) oyun başında sunucuda atanır ve oyun bitene kadar değişmez; oyun sırasında masaya gelen kişi gözlemcidir. Gizli bilgi (kart, kelime, rol, hedef, oylar) yalnızca rolün hak ettiği telefona bir eylemin yanıtıyla gider; açık oyun durumuna, oyun olaylarına ve Realtime yüküne girmez. Her eylem bir tur ve adım indeksine bağlıdır; sunucu doğrular ve sırayı belirler, aynı adıma ikinci eylem yok sayılır, iki telefon aynı eyleme basarsa ilk gelen geçer. İki istisna vardır. Kibrit'in `write` ve `vote`'u: kişinin aynı adımdaki sonraki çağrısı, aşama kapanmamışken, süresi (`endsAt`) dolmamışken ve revizyon numarası (`rev`) öncekinden büyükse öncekinin yerini alır; kişi başına adım başına en çok 20 revizyon geçer, gerisi yok sayılır (`docs/SPEC_V4.md` Adım 4.6.9). Kaupholl'un `guess` ve `bet`'i: kişinin aynı adımdaki sonraki çağrısı, aşama kapanmamışken, süresi dolmamışken, kapsam kilitlenmemişken ve sıra numarası (`seq`, 1–10.000) öncekinden büyükse öncekinin yerini alır; aynı `seq` aynı içerikle tekrardır, farklı içerikle `seq_conflict` alır ve uygulanmaz; kilitli tahmin ve yatırım değişmez, süre dolunca kayıtlı olan kendiliğinden kilitlenir (`docs/SPEC_V4.md` Adım 4.6.10). Gözlemci oynamaz, puan almaz, oy vermez ve itiraz etmez. Taraf modelinin oyunları kişilerin masasında çalışmaz; kişi bazlı adımıyla (`docs/SPEC_V4.md` §4.F) dönmemiş bir oyunun eski istemciden gelen çağrısı `update_required` alır. Sahtekar'da rol ve kelime kişiye özeldir; oylar sonuca kadar gizlidir. Vampir Köylü'de rol kişiye özeldir: vampirler birbirini ve gece birbirlerinin seçimini görür; kişinin gece seçimi ve gözcünün öğrendiği yalnızca kendi telefonuna gider. Ölenin, elenenin ve oyundan çıkanın rolü oyun sürerken açılmaz; oyun bitince sonuç ekranında oyundan çıkan dışında herkesinki açılır (K-80). Gündüz oyları açıktır: kim kime oy verdi herkes görür (K-78). Signum'da kapalı karoların rengi yalnızca kaptanların telefonuna, takımın işaretleri yalnızca o takımın telefonlarına bir eylemin yanıtıyla gider; oyuncunun üyeliği, rolü ve oyundan çıkışı her eylemde sunucuda yeniden doğrulanır (`docs/SPEC_V4.md` Adım 4.6.7). Uzak Masa'da (deneme özelliği `remote_table`, `docs/SPEC_V4.md` §4.AJ) iki mekanın iki masası tek Signum oynar: oyun ev sahibi masada durur, misafir masanın kişileri onun Pembe oyuncularıdır; oyunu iki masa sahibinden biri başlatır, kaptanlar sunucuda atanır, misafirin üyeliği her eylemde kendi masasında yeniden doğrulanır; ev sahibi eşleşmenin oyununu oynarken misafir masa kendi oyununu ya da oyun öncesi sayfasını açamaz, başka masayla birleşemez (`game_in_progress`); iki masanın kişileri arasında engel varsa eşleşme ve başlatma olmaz (kilit altında yeniden bakılır, `room_not_available`). Kaupholl'da soru kart açılınca, cevap ve açıklama Cevap aşamasında açılır; tahminler tahta kurulana kadar yalnız yazanın telefonuna gider; deste ve soru istatistiği hiçbir istemciye açılmaz, gerçek sorular repoya girmez (K-87). Kibrit'te kâğıdın yazarı ve kimin kime oy verdiği hiçbir telefona, sahibe ve gözlemciye de gitmez; oylar yalnız sayı ya da en çok oy alan olarak açılır; oy satırları oylama kapanınca, kâğıtlar oyun sonunda silinir; bildirilen sorunun metni ve yazarı yalnız `reports`'ta kalır (K-86).
