# Kayıt ekranları: tam boy sahneler

Proje sahibinin onayı, 1 Aralık 2026 (kayıt tuvali: https://claude.ai/artifact/K8tckBaJ1Pq6otXtRhu6Cb, "Kayıt" sayfası, KayitProto panosu).

- Kayıt adımlarının riso resimleri kalktı. Her adım, konusunu anlatan tek bir tam boy sahne: açılışta kafe, onayda giriş kapısı ve görevli, telefonda şehir ve baz istasyonu, kodda kilit ekranı, adda neon tabela, doğumda parti, cinsiyette kabin, fotoğrafta fotoğraf kabini, 18 yaş altında kapalı kapı.
- Adımın sorduğu şey sahnedeki bir nesnenin üstündedir: onay görevlinin kâğıdında, telefon kankinin telefonunun ekranında, kod kilit ekranında, ad isim kartında; doğum, cinsiyet ve fotoğrafta alanlar sahnenin zemininde. Sahne üst satırın (geri, adım çubuğu) altında başlar, arkasına geçmez.
- Sahne yazılana tepki verir: onayda kapı aydınlanır ve ip iner, telefonda kule hane hane yanar, adda yazılan ad neon tabelada yanar, doğumda yaş pastada mum olur, cinsiyette perde kapanır, fotoğrafta kabinden polaroid çıkar.
- Görünüş uygulamanın kendisidir: zemin, koyu ana düğme, alanlar, işaret kutuları, logo. Sahneler tek tarzdadır: aynı duvar, aynı ahşap zemin, aynı renk ailesi; koyu temada zemin, duvar ve gökyüzü koyu tonlara döner, figürler rengini korur.
- Fotoğraf adımının altı kamera düzenidir: ortada deklanşör ("Fotoğraf ekle", fotoğraf varken yeşil "Bitir"), yanında "Fotoğrafsız bitir" ya da "Fotoğrafı değiştir".

Uygulama: sahnelerin kaynağı `docs/design/kaynak/kayit/sahneler.cjs`; `scripts/sistem/signupScenes.ts` her adımın her hâlini react-native-svg'nin çizebileceği düz SVG'ye çevirir (`src/theme/signupScenes.generated.ts`). Adımın nerede durduğu `src/theme/signupScene.ts`'te, iskelet `features/onboarding/SignupStep.tsx`. Metinler, akış, sunucu çağrıları ve kurallar değişmedi.

İlk aktarımda sahneler duruktu. 5 Aralık'ta (proje sahibinin kararı) resimlerdeki yazılar ve tuvaldeki sürekli hareketler açıldı (`src/components/SignupMotion.tsx`; hareketi azaltta duruk). Üstüne başka çizim binen kapsüller (Onay, Telefon, karşılama) şimdilik duruk kaldı; konfeti yok.
