# Signum: fırtınalı gece limanı (28 Kasım 2026)

Proje sahibi Signum'un yeniden tasarımını Vampir Köylü'deki yolla istedi: önce yapıtta (Signum yapıtı, dokuz ekran), onaydan sonra ChatGPT'ye çizdirilen katmanlar, sonra uygulamaya aktarım. Tema olarak "fırtınalı gece"yi seçti ("oyunların hepsi mor temada olmak zorunda değil").

- Sahne: fırtınalı gökyüzü ve deniz, iki bulut katmanı, Mor ve Pembe feneri, tekne, dalga şeridi; yağmur ve şimşek kodda çizilir. Sırası gelen takımın feneri yanar ve ışığı döner (`SignumStage.tsx` → `Backdrop`).
- Takım renkleri (mor, pembe) kartlarda ve rozetlerde kalır; paneller ve düğmeler fırtınanın arduvaz renkleridir (`theme/signum.ts` → `SIGNUM_STAGE`).
- Görseller `assets/signum/cizgi/`; kaynak PNG'ler repoya girmez (`.yerel-goruntu/signum-cizgi/`).
- Rol kartı takım ve role göre dört çizimdir; kara kart ve iki kazanan kartı ayrı çizimdir.
- Oyun öncesi sayfada büyük hareketli logo (`motion/GameLogo.tsx`): amblem döner ve oturur, yazı yaylanarak düşer, fenerden ışık döner. Aynı parça Vampir Köylü'nün oyun öncesinde de kullanılır (köy amblemi, ay ve yarasalar); Vampir'den yalnız logo aktarıldı.
- Yapıttaki parıltı süpürmesi (yazının içinden geçen ışık) maske gerektirdiği için uygulamada yoktur; yerine yazının çevresinde yıldızlar parlar.
- Hareketler React Native'in yerel sürücüsünde döner (`loopGuard.test.ts`), ekran arkadayken ve hareketi azalt açıkken durur.
- Oyunun mantığı, sunucusu, gizliliği ve metinleri değişmedi; eski Aura v87 riso görselleri (`assets/games/signum/`) silindi.
