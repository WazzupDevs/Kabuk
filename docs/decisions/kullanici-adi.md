# Kullanıcı adı (30 Aralık 2026)

Proje sahibinin kararı: tanıdığını uygulamada karşılaşmadan eklemenin yolu yoktu; kişinin masadan sonra yabancılar tarafından aranıp bulunması ise istenmiyor. Bu yüzden ad yalnız arkadaşlara görünür ve yalnız tam yazan bulur. Kural `docs/SPEC_V4.md` §4.AN'dadır.

Teknik seçimler:

- Ad, telefonların okuyamadığı `private.usernames` tablosundadır; `profiles` satırıyla hiçbir yanıta kendiliğinden girmez.
- İstek adla değil, aramanın verdiği bir günlük rastgele anahtarla gönderilir: adla istek, günlük arama sınırını aşmanın yolu olurdu ("Gönderdiğin" satırı kişinin var olduğunu söyler).
- Anonim kimliğe konan engel adı gizlemez: gizleseydi, engelleyen o nick'in bu kişiye ait olduğunu anlardı.
- Bırakılan ad 30 gün tutulur ki bir başkası eski sahibinin yerine geçmesin; tutulan satırda hesap yoktur.

Yeni uygulama sürümüyle birlikte gizlilik politikasına ve mağaza veri beyanına kullanıcı adı eklenir (metnin tarihi değişince eski sürümlerde check-in durduğu için ayrı yayınlanmaz).
