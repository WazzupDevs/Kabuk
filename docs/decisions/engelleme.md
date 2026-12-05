# Engelleme: C+ (K-01)

Proje sahibinin kararı, 4 Aralık. Karşılaştırma ve gerekçe `docs/decisions/engelleme-analizi.md`. K-01, karar sicilinin kimliğidir (`docs/decisions/karar-belgesi.md`), SPEC_V4'teki K kararı değildir.

## Karar

- **Engel kimliği adlandırır.** Engel, karşılaşılan kimliğe konur: anonim ya da profilli. Satır nick metnine değil kimliğin türüne bağlıdır, bu yüzden nick yenilenince engel sürer.
- **Temas hesap bazlı, iki yönlü ve sessiz.** Bugünkü kapılar (`private.is_blocked_between`) aynen kalır. İki hesap arasında, hangi kimlikte olursa olsun, bir satır varken şunların hiçbiri olmaz: masa lobisi, katılma, 'Bu masadayım', davet, arkadaşlık isteği, DM, birbirine giden bildirim.
- **Görünürlük kimlik bazlı ve tek yönlü (`private.block_hides`).**
  - Yalnız engelleyen, yalnız engellediği kimliğin içeriğini görmez.
  - Aynı kişinin öbür kimliği engelleyene görünmeye devam eder; kaybolsaydı iki kimliği birbirine bağlardı.
  - Engellenen tarafta hiçbir şey kaybolmaz.
- **Engellenen, engelleyenin gönderisine yanıt ve ifade bırakabilir** (proje sahibinin seçimi). Bunlar başkalarına görünür; engelleyene görünmez ve ona bildirim gitmez.
- **Liste.** Her kimlik ayrı satırdır. Kaldırma yalnız o satırı açar; başka satır kaldıkça temas kapalı kalır.
- **Eski engeller.** C+'dan önce konan engeller bütün hesabı adlandırır (`scope = 'account'`): iki kimlik de gizli kalır, yani bugünkü gibi çalışmaya devam ederler. Hangi kimliğe konduklarını ada bakarak tahmin etmek, yanlış kimliğe düşüp bir engeli açabilirdi.
- **Moderasyon.** Şikâyet ve ceza hesapta kalır.
- **İfadeler.** Engel artık ifade silmez; `blocks_drop_reactions` tetikleyicisi kaldırıldı. Engelleyenin listesi engellediği kimliği göstermez, ama sayı onu da sayar. Kabul edilen artık risk: engelleyen birini engellediğini zaten bilir.

- **Masa.** Masa dışından konan engel (mekan sohbeti, oyun geçmişi, istek) aynı masadaki iki kişiyi oturur bırakır. Masada da yalnız engelleyen, yalnız engellediği kimliğin profilini görmez (`room_member_profiles`, `private.can_view_profile`). Masada konan engelin masa kuralı (sahip engellerse engellenen çıkar, katılımcı engellerse kendisi çıkar) değişmedi.
- **Kabul edilen artık risk: bildirim.** Bildirim teması hesap bazlıdır. A, B'nin yalnız anonim kimliğini engellediyse B'nin profilli yanıtı ve ifadesi A'ya görünür ama bildirim üretmez; B de A'dan bildirim almaz. Bu fark ancak iki tarafın uzun süre karşılaştırmasıyla sezilebilir. Kimlik bazlı bildirim temasın hesap bazlı kalma ilkesini delerdi.

## Uygulama

- Migration: `supabase/migrations/20270103090000_block_identity.sql`. `blocks.scope` sütunu eklendi (`account`, `anonymous`, `profiled`). Birincil anahtar `(blocker_id, blocked_id, scope)` oldu. Yeni yardımcılar `private.add_block` ve `private.block_hides`. Engel yazan beş yol kimliği kayıttan alıyor.
- Görünürlüğe geçen yerler: mekan sohbeti, akış (gönderi, yanıt, ifade listesi), semt sohbeti ve semtte profilli satırın profili.
- Bildirim tarafında `push_feed_targets` ve `push_feed_reaction_target` iki yönlü temas kontrolünü artık açıkça yapıyor.
- `scope` istemciye gitmez; kolon izni değişmedi.

## Akıştan ve semtten engel (ikinci paket)

- `safety/block { venuePostId }`: gönderinin ya da yanıtın yazarının profilli kimliği. Gönderinin ⋮ menüsünde ve gönderiden açılan profilde.
- `safety/block { districtChatMessageId }`: semt mesajının yazıldığı kimlik (anonim ya da profilli). Mesajın uzun basma menüsünde, kişi sayfasında ve profilli mesajdan açılan profilde.
- İkisi de yalnız okuyanın gördüğünü engeller, kendini engellemez ve her durumda `{ ok: true }` döner.
- Odadakiler'in anonim satırından engel yoktur; o satır kimseye bağlanmaz (kural 4).
- Onay metni C+'a göre yazıldı: engelleyen o kimlikle yazılanı görmez, temas iki yönde kapanır.
