# Ortak kanki (22 Aralık 2026)

Proje sahibinin kararı (22 Aralık 2026): F1–F10 fikirlerinden F6 seçildi, taslaktaki çizim ve
kurallar "Yazma alanının üstünde" yerleşimiyle onaylandı. Deneme özelliği `shared_kanki`
(`docs/decisions/deneme-ozellikleri.md`); üretimde kapalı.

## Ne

İki arkadaşın kimyasından (en sevilen film ve şarkının türü) küçük bir kanki doğar ve DM'de, yazma
alanının üstünde sağda durur; "yazıyor" noktaları aynı satırın solundadır. Basınca kartı açılır.

- Başı birinin film türünden, elindeki öbürünün şarkı türünden, renkleri ikisinden, adı iki
  kimyanın sözünden gelir. Kimin filminin başa geçtiği doğarken bir kez kura ile yazılır; iki
  telefon aynı kankiyi ve aynı adı görür.
- İkisinden birinin kimyası yoksa yumurtadır; kimyası olmayanın kartında "Kimyanı yarat" vardır.
- Doğduktan sonra favoriler değişse ya da silinse de aynı kalır.
- Aşamalar birlikte profilli oturulan akşam sayısıyla: Yavru (0), Ufaklık (3), Kafadar (10), Efsane
  (25). Gün sabah altıda döner; bir akşam bir kez sayılır. Hiç küçülmez.
- Son iki günde yazışılmadıysa uyur; yeni mesajdan sonra 10 dakika ve birlikte oynanan akşam
  sevinçlidir.

## Gizlilik

- Kişinin kapsülünden, nick'inden ya da aksesuarlarından hiçbir şey almaz; kapsüle benzemez (kural 4).
- Yalnız ikisinin de profilli oturduğu akşam sayılır (`play_history`'nin iki satırında
  `other_profiled`). Biri anonimken sayılsaydı büyüyen kanki o anonim kişinin arkadaş olduğunu
  söylerdi (kural 4, K-75). Bu yüzden kartta "Yalnız ikinizin de profilli oturduğu akşamlar sayılır"
  yazar.
- Yalnız konuşmanın iki üyesi görür. Yanıt yalnız film ve şarkı türlerini, akşam sayısını ve o akşam
  birlikte oturulup oturulmadığını taşır; mekan, masa, tarih ve kimlik taşımaz (doğum anı da gitmez: konuşmayı
  ilk açanın o saatte baktığını söylerdi). Realtime'a ve
  analitiğe girmez, telefonda saklanmaz.
- Doğduğu andaki tür kopyaları `shared_kankis`'te durur; arkadaşlık bitince ya da hesap silinince satır
  da silinir (`friendships`'e bağlı). Yeniden arkadaş olunca yeni bir kanki doğar.

## Kod

- Migration `20270122090000_shared_kanki.sql`: `shared_kankis` (istemciye kapalı),
  `private.profiled_nights`, `shared_kanki_meet` (yalnız service role).
- `dm` → `kanki`; saf mantık `_shared/pure/sharedKanki.ts`; çizim `src/theme/sharedKanki.ts`; satır ve
  kart `src/features/dm/SharedKanki.tsx`.
- Kilit: doğuş `friendships` satırını `for key share` ile tutar, sonra kendi satırını ekler; çıkarma ile
  yarışırsa kanki doğmaz (`supabase/tests/sharedKanki.test.ts` → `locks`).
