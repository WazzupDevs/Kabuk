# Açık masa kartı (30 Aralık 2026)

Proje sahibinin kararı: lobide masanın kiminle kurulduğu görünmüyordu, kart kimin beklediğini ve ne istediğini söylesin. Kural `docs/SPEC_V4.md` §4.AO'dadır; değişmez kural 4'ün lobi maddesine istisnadır.

Teknik seçimler:

- Açanın adı, kapsülü ve söz lobinin var olan okumasıyla (`venue_tables`) gelir; ek çağrı yoktur. Yalnız profilli açanın fotoğrafı ayrı çağrıdır (`rooms/opener-photos`): fotoğraf bağlantısını yalnız Edge Function imzalar.
- Kimlik, kişinin check-in'inden değil masadaki koltuğundan okunur: masa sürerken değişmez.
- Karttan açılan her şey masanın kimliğiyle istenir ve o anda yeniden denetlenir (`private.lobby_card`): masa lobiden çıkınca eski kart hiçbir şey açmaz.
- Varsayılan sunucuda kapalıdır: eski uygulamanın kullanıcısı görmediği bir anahtar yüzünden görünür olmaz.

Yeni uygulama sürümüyle birlikte gizlilik metnine eklenir.
