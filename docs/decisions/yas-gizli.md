# Yaş kimseye görünmez (30 Aralık 2026)

Proje sahibinin kararı: yaş bütünüyle kalkar. "Varsayılan gizli" ve "kalsın" seçenekleri sunuldu, ikisi de seçilmedi; açma ayarı yoktur.

**Neden:** yaş skall'a tanışma uygulaması izlenimi veriyor, ön yargı ve rahatsız edilme riski taşıyor, paylaşılan profil kartıyla yayılıyordu.

- Hiçbir yanıt yaşı taşımaz: profil, mekan ve semt sohbetinden, akıştan ve DM kartından açılan profil, Odadakiler, katılma isteği, arkadaşlık isteği, bildirim listesi, ifade listesi, telefon bildirimi. Kişinin kendi profil yanıtı da taşımaz.
- Yanıtlardaki `age` alanı durur ve hep `null`'dır (`NO_AGE`, `_shared/pure/age.ts`): kurulu uygulamalar alanı okuyor, `null` gelince yalnız adı yazıyor; alan bütünüyle kalkarsa "undefined" yazarlardı. O sürümler kapanınca alan silinir.
- Kimya adının Nostalgic ve Old Soul tonları da kalktı: filmin ve şarkının yılı göründüğü için kişinin yaşını yaklaşık on yıllık bir aralıkla söylüyorlardı. Bu tonu taşıyan ad başka bir tona döner.
- Doğum tarihi kayıtta zorunlu kalır; tek işi 18 yaş denetimidir (kural 11). Kişi kendi doğum tarihini Ayarlar → Hesap'ta görür.
- Gizlilik politikası ve KVKK metni şimdilik yaşın göründüğünü yazıyor; metin verilenden çoğunu söylediği için bekleyebilir. Metnin tarihi değişince eski tarihli uygulamada check-in durur; bu yüzden yeni uygulamayla birlikte güncellenir.
