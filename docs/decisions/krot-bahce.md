# Krot: gün batımı bahçesi (28 Kasım 2026)

Proje sahibi Krot'un yeniden tasarımını Vampir Köylü ve Signum'daki yolla istedi: yapıtta dokuz ekran (Krot yapıtı), onay, ChatGPT'ye çizdirilen katmanlar, aktarım.

- Tema: "krot" köstebek demek; sahtekar aradaki köstebek. Gün batımında köy bahçesi, tümsekten bakan köstebek, ateşböcekleri. Palet sıcak yeşil ve turuncu, Vampir'in morundan ve Signum'un fırtınasından ayrı (`theme/krotStage.ts`).
- İpucu turunda konuşanın yüzü büyük ayçiçeğinin ortasında, halka süreyi sayar (§4.F "konuşanın etrafında halka sayaç döner"); öteki aşamalarda küçük ayçiçeği.
- Rol kartı oyuncu, sahtekar ve gözlemci için ayrı çizim; kazanan kartı masa ve sahtekar için ayrı.
- Oyun öncesinde ortak hareketli logo (`motion/GameLogo.tsx`).
- Görseller `assets/krot/cizgi/`; kaynak PNG'ler repoya girmez (`.yerel-goruntu/krot-cizgi/`). Eski riso görselleri (`assets/games/krot/`) yerinde kalır: `KrotParts`'ın ortak parçaları (PhasePill, ReadyChip, Eyebrow) başka oyunlarda kullanılıyor.
- Yapıtın incelemesinde bir mantık hatası düzeltildi: sahtekarlardan biri kaçmışken oyun sonu "Masa kazandı" demez (masa ancak bütün sahtekarlar yakalanır ve tahmin tutmazsa kazanır).
- Aktarımda ortak yüz parçasında (`riso/RisoParts` → `Face`) baş harfli yüzün 32 dp'den büyük boyda kaydığı görüldü; proje sahibinin onayıyla ortak parçada düzeltildi, yüz kutusunun ortasına oturur.
- Oyunun mantığı, sunucusu, gizliliği ve metinleri değişmedi; yeni metinler yalnızca yeni ekran parçaları içindir.
