# Canlılık noktası: Yörünge (30 Kasım 2026)

Proje sahibi Keşfet'teki semt anahtarının noktasının uygulamanın geri kalanındaki canlılık noktasıyla aynı olmadığını gördü. Taramada yedi ayrı nokta çıktı: üç renk ailesi (pembe, iki tür yeşil, yedi ayrı yeşil tonu), üç boy (6, 7, 8), üç halka biçimi; yalnız semt anahtarındaki atıyordu.

- **Seçim:** "Canlılık noktası" tuvalinde iki turda on iki fikir çizildi; proje sahibi "Yörünge"yi seçti: duran bir çekirdek ve çevresinde dönen küçük bir ay (`src/motion/LiveDot.tsx`, ölçüler `KIT.live`: 12'lik kutu, 6 çekirdek, 2,4 ay, 7 yörünge, tur 2,2 sn).
- **Nerede:** Keşfet'teki semt anahtarı ve "Buradasın", mekan sohbeti kartındaki "şu an aktif" (kitte `Live`), sohbet üst barındaki canlı işareti, "Mekandasın" etiketi, Keşfet'teki semt kartı ve Semte Git kartının başlığı.
- **Renk:** uygulamanın yeşili (`colors.accent`), halka yok. Koyu zeminli semt kartları kendi başlık rengini verir (açık yeşil; odadayken pembe), açık yeşil koyu kartta okunur.
- **Hareket:** ay yalnız ekran görünürken döner (`useLoopActive`); hareketi azaltta çekirdeğin sağında durur.
- **Kalanlar:** doluluk etiketlerindeki noktalar (sakin, hareketli, kalabalık) canlılık değil seviye gösterir; seviye renginde, duran nokta olarak kalır (`PulseDot`). Keşfet listesinde onlarca dönen ay hem göz yorar hem çizim bütçesini aşar.

## Işık süzmesi (2 Aralık)

Proje sahibi "Yörünge"yi özgün ve estetik bulmadı; tuvalde üç turda on sekiz seçenek çizildi ("Canlılık noktası", "· ikinci tur", "· üçüncü tur"), üçüncü turdan M "Işık süzmesi"ni seçti: nokta yok, canlı olanı söyleyen sözcüklerin ("Mekandasın", "Şu an buradasın", "Kalabalık", Keşfet'in "Semt"i, Semt kartının üst satırı) üstünden soldan sağa bir ışık süzülür ve bir an dinlenir (`motion/LiveShine.tsx`, değerler `KIT.liveShine`). Sohbet üst barındaki canlılık noktası (`ChatTopBar`) şimdilik yerinde.
