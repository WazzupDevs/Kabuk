# Vampir Köylü: çizgi film köyü (K-91)

Proje sahibinin onayı, 27 ve 28 Kasım 2026. K-81'in yuvarlak masasının ve K-84'ün kapsül masasının yerine.

- **Kaynak:** Vampir Köylü yapıtı (dokuz ekran: oyun öncesi, rol kartı, gece, Rolüm, sabah, gündüz, oylama, eleme, oyun sonu). Görseller proje sahibinin ürettiği katmanlardır (`apps/mobile/assets/vampir/cizgi/`): gece ve şafak için gökyüzü, ay ya da güneş, tepeler, köy, sis, ön plan; süs kadranı; beş rol kartı ve kart arkası.
- **Üslup:** başka bir eserin görünüşü kopyalanmaz; özgün çizgi film dili (kalın mürekkep kontur, düz şeker renkleri, sert gölge payı). Arayüz aynı dilde: çıkartma gibi düğmeler ve etiketler, basınca inen düğme.
- **Yerleşim:** sahne ekranın tamamına yayılır; sözler ve kartlar altı bulanık cam panelde, düğme altta cam ayakta. Bulanıklık canlı cam değil, gökyüzünün önceden bulanıklaştırılmış kopyasıdır (çizim bütçesi; sahne her karede yeniden bulanıklaştırılmaz).
- **Hareket:** sürekli hareketler React Native'in yerel sürücüsünde (`src/motion/VampirMotion.tsx`), ekran görünmezken, uygulama arkadayken ve hareketi azaltta durur; durunca her parça düz durur.
- **Değişmeyenler:** oyunun bütün mantığı, gizli bilginin yalnız hak eden telefona gitmesi (kural 3), K-78 ve K-80, metinler (`tr.ts`), test kimlikleri.
- **Kaldırılan:** yuvarlak masa çizimleri ve ölçüleri (`vampirTable`, `vampirTableSize`, `vampirScene`, `tableGeometry`), sahne resimleri, eski rol kartları ve onları üreten betikler.
