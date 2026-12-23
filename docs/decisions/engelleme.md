# Engelleme: C+ (K-01)

Proje sahibinin kararı, 4 Aralık. Karşılaştırma ve gerekçe `docs/decisions/engelleme-analizi.md`. K-01, karar sicilinin kimliğidir (`docs/decisions/karar-belgesi.md`), SPEC_V4'teki K kararı değildir.

## Karar

- **Engel kimliği adlandırır.** Engel, karşılaşılan kimliğe konur: anonim ya da profilli. Satır nick metnine değil kimliğin türüne bağlıdır, bu yüzden nick yenilenince engel sürer.
- **Temas hesap bazlı, iki yönlü ve sessiz** (`private.is_blocked_between`). İki hesap arasında, hangi kimlikte olursa olsun, bir satır varken yeni temas yoktur: katılma, 'Bu masadayım', davet, arkadaşlık isteği, eşleşme. Her biri reddedilmiş ya da bekleyen gibi görünür (revizyon, 5 Aralık; aşağıda).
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

## Revizyon: anonim engel ve arkadaşlık (proje sahibinin kararı, 5 Aralık)

Güvenlik denetimi bir açık buldu. Ayşe anonim bir nick'i engelliyor; nick arkadaşı Burak'a ait. Engel arkadaşlığı bitirdiği ve DM'i kapattığı için Ayşe nick'in Burak olduğunu öğreniyor. Aynı bağ, gösteren bir listeden bir satırın kaybolmasıyla da kurulabiliyordu: lobideki masa, ortak arkadaşlar listesi, görünen içeriğin bildirimi.

Arkadaşlar arasında açık bir kanal vardır: DM, okundu bilgisi, cevap. Bu kanalı kapatıp kapandığını gizlemek mümkün değildir. Sessizce kapatmak sahte teslim olurdu. Bu yüzden:

- **Anonim kimliğe konan engel var olan arkadaşlığı ve DM'i bitirmez.** İki hesap arkadaş kaldıkça o satır teması kapatmaz (`is_blocked_between` arkadaş çiftinde anonim satırı saymaz). Arkadaşlık biterse satır teması kapatır. Engelleyen bu kişiyi adıyla engellerse arkadaşlık biter.
- **Profilli kimliğe ya da hesaba konan engel** arkadaşlığı ve DM'i bitirir. Burada engelleyen kimi engellediğini zaten bilir.
- **Gösteren yerler hesap engeliyle süzülmez, yalnız görünürlükle süzülür:**
  - **Lobi** masayı gösterir. Katılma isteği cevapsız kalmış gibi biter (aşağıda, "Sızıntı düzeltmeleri"). Masadan çıkarılan kişi masayı lobide görmez (K-88).
  - **Ortak arkadaşlar** listesi yalnız arkadaşları gösterir; arkadaş çiftinde anonim satır sayılmaz.
  - **Görünen içeriğin bildirimi** yalnız alıcının engelle gizlediği kimlikten gelmez. Bildirim kutusundaki kişi süzgeci de görünürlükle çalışır (`push_feed_people_hidden`).
- **Sahte teslim ya da okundu bilgisi üretilmez.**
- **Onay metni herkese aynıdır** ve anonim engelin var olan arkadaşlığı ve mesajları kapatmadığını söyler. Metin hangi kimliğin engellendiğine göre değişmez, bu yüzden bir bağ ele vermez.
- **Kabul edilen artık risk:** yüz yüze karşılaştırma ("sana istek attım"), ve arkadaşlar arasında anonim engelin teması kapatmaması. İkincisi bilinçli bir bedeldir: arkadaşın DM'i adıyla gelir, kişi onu adıyla engelleyebilir.

## Uygulama

- Migration: `supabase/migrations/20270103090000_block_identity.sql`. `blocks.scope` sütunu eklendi (`account`, `anonymous`, `profiled`). Birincil anahtar `(blocker_id, blocked_id, scope)` oldu. Yeni yardımcılar `private.add_block` ve `private.block_hides`. Engel yazan beş yol kimliği kayıttan alıyor.
- Görünürlüğe geçen yerler: mekan sohbeti, akış (gönderi, yanıt, ifade listesi), semt sohbeti ve semtte profilli satırın profili.
- Revizyon: `supabase/migrations/20270105090000_block_anonymous_contact.sql`.
- `scope` istemciye gitmez; kolon izni değişmedi.

## Akıştan ve semtten engel (ikinci paket)

- `safety/block { venuePostId }`: gönderinin ya da yanıtın yazarının profilli kimliği. Gönderinin ⋮ menüsünde ve gönderiden açılan profilde.
- `safety/block { districtChatMessageId }`: semt mesajının yazıldığı kimlik (anonim ya da profilli). Mesajın uzun basma menüsünde, kişi sayfasında ve profilli mesajdan açılan profilde.
- İkisi de yalnız okuyanın gördüğünü engeller, kendini engellemez ve her durumda `{ ok: true }` döner.
- Odadakiler'in anonim satırından engel yoktur; o satır kimseye bağlanmaz (kural 4).
- Onay metni C+'a göre yazıldı (revizyonda anonim engelin arkadaşlığı kapatmadığı eklendi).

## Sızıntı düzeltmeleri (23 Aralık 2026)

Güvenlik taraması, engelin ve kimlik değişikliğinin bazı yanıtlardan okunabildiğini gösterdi: farklı hata kodu, kaybolan satır ya da kendiliğinden kurulan arkadaşlık bir nick'i bir hesaba bağlıyordu. Kurallar değişmedi, yanıtlar kurala uyduruldu (`supabase/migrations/20270127090000_block_answers.sql`).

- **Katılma isteği.** Engel ya da çıkarılmış koltuk varken istek sıradan bir istek gibi yazılır ve süresi dolunca "müsait değil" olur. Masa sahibine hiçbir şey gitmez. İsteyenin masasındaki biri yüzünden olması da aynı görünür.
- **Kabul.** İsteyen artık oturamıyorsa (gitti, başka masada, fotoğrafı yok, engel, çıkarılmış) sahibin gördüğü tek yanıt `request_expired`'dır ve istek biter; engeli kaldırıp yeniden denemek bir şey söylemez.
- **Engel konunca** engelleyenin sahibi olduğu masada bekleyen bütün istekler ve engelleyene gelen bütün davetler biter, kimden geldiğine bakılmaz.
- **Davet.** Masa yüzünden kabul edilemeyen davet (kapandı, doldu, engel, çıkarılmış) o denemede biter. Kişi başka mekan ya da noktadaysa davet bekler; bunu kendisi değiştirebilir.
- **Masadan engelle çıkan kişi** masayı lobide görmez, çıkarılan gibi (K-88). "Masa bitti" ekranı aynıdır: engellendiği söylenmez.
- **Arkadaşlık isteği.** Bekleyen istek listede ve cevapta, gösterdiği kimliğe konan engelle süzülür; öbür kimliğe konan engel isteği kaybettirmez. Karşı tarafın bekleyen isteği ancak iki taraf da aynı kimliklerle basmışsa kendiliğinden kabul olur; değilse iki istek ayrı bekler. Kabulde yalnız cevaplanan istek "kabul edildi" olur, çiftin öbür isteği yalnız iki tarafı da adıyla gösteriyorsa silinir. Nick gösteren istek cevaplanana kadar bekler: o anda kaybolsaydı nick'in yeni arkadaş olduğunu söylerdi.
- **Kimlik değişince check-in'in kimlik numarası da değişir.** Masadaki kişiler birbirini bu numarayla tanır; aynı kalsaydı anonim ve profilli hâl eşleşirdi. Masadayken değiştirenin numarası o koltukta kalır, bir sonraki masadan önce yenilenir. Ziyaret (süre, mekan, tek değişiklik hakkı, istek sınırı) aynen sürer ve sayımlarda tek sayılır. Masadayken kimlik değiştirip kalkan kişinin güncellenmemiş uygulaması, yeni masada eski numarayla kalabilir; uygulama arka plana gidip dönünce düzelir.

**Kabul edilen artık risk.** Temas hesap bazlı olduğu için iki hesap kullanan biri, birinin isteğinin hep cevapsız kaldığını görerek engel olduğunu tahmin edebilir. Bunu kapatmak temasın kimlik bazlı olmasını gerektirir; o zaman engellenen kişi öbür kimliğiyle yine ulaşabilirdi.
