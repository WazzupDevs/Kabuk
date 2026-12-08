# Kampüs Vahşi Yaşamı

skall'ın kalıcı TikTok ve Reels serisi (proje sahibinin kararı, 8 Aralık 2026). Tarz her bölümde aynıdır, senaryo değişir. Video A ("Masaya ne oturturdu?", gerçekçi yapay zekâ görselleri ve dış ses) bu karar ile bırakıldı: durağan görsel ve dış ses slayt gösterisi gibi durdu.

## Fikir

Kampüs hayatı bir doğa belgeseli gibi anlatılır. Öğrenciler kapsül kankilerdir, kantin onların yaşam alanıdır. Anlatıcı ciddi, ağır, büyülenmiş bir belgesel sesidir; anlattığı şey sıradan bir kampüs anıdır. Şaka bu çelişkidedir.

- skall'ın yeri: türlerin bir araya geldiği ritüel skall masasıdır.
- Kampüs oylamasının yeri: **göç**. "Sürü yakında yeni bir kampüse göç edecek. Hangisi? Bunu sürü belirleyecek." Oylama bölümü her 3–4 bölümde bir gelir; hesap reklam hesabına dönmez.

## Görünüş

**Seçilen: kil dünya** (proje sahibinin kararı, 8 Aralık 2026; ilk Blender testinden sonra). Her şey kilden ve kanki boyunda: kantin, yuvarlak masalar, sarı sandalyeler, minik çay bardakları ve telefonlar, arka planda başka kankiler; sıcak öğleden sonra ışığı, pencerelerde sonbahar ağaçları. Sanat yönü `referans/tarz-kil.webp` (yalnız sahne için; kankinin kendisi referans kankiye birebir uyar, oradaki disk şapka ve halka gözler değil). Sahne ChatGPT görselidir (plaka), kankiler 3D'dir (proje sahibinin kararı, 8 Aralık 2026, karma yöntem; aşağıda "Üretim").

İlk testten sonra istenen düzeltmeler: kil dokusu (parmak izi, ezik, alet izi, hafif dalgalı silüet, elle çizilmiş dikiş; vinil gibi durmasın), vizör ve gözler referanstaki gibi büyük, ezilme 0,88–1,08, öndeki yaprak yalnız bir köşede ve ince, stop-motion hareket (hazırlık, havada duraksama, inişte iki kare sabit, hafif titreme).

Elenenler: gerçek masada minik kankiler (`referans/tarz-minik-gercek.webp`; gerçek nesnelerin gerçekçiliği zor), riso çizim (çocuksu algı, Kling dokuyu kaydırır), kâğıt diorama (en düz, katmanlar kayar), gerçekçi insanlar (bize ait değil, yüz ve el bozulması).

Kankiler (`referans/kanki-referans.webp`, kaynak `web/assets/kk-*.webp`): kapsül gövde, bir yanda ince dikey dikiş, iki yuvarlak gözlü vizör, aksesuar (parti şapkası, kulaklık, büyücü şapkası). **Kol, bacak ve ağız yoktur, asla eklenmez.** Kankinin görünüşü markanın parçasıdır; şekli ya da rengi bozulan çıktı kullanılmaz. Yalnız Kanki: yeşil, parti şapkalı (`kk-4957ac`).

## Değişmeyen kurallar

1. **Kamera:** belgesel çekimi. Uzaktan teleobjektif ya da makro, önde odak dışı bitki yaprakları (kamera saklanıyor), yavaş yakınlaşma, odak kayması.
2. **Hareket:** saniyede 12 kare, kil stop-motion. Kankiler zıplar, sallanır, eğilir, göz kırpar.
3. **Anlatıcı:** hep aynı derin, ağır erkek belgesel sesi (ElevenLabs'te tasarlanacak; gerçek bir seslendirme sanatçısının taklidi değil, yalnız ton). Yayın sesi ücretli planda üretilir (ticari lisans).
4. **Müzik:** hep aynı ağır, telifsiz belgesel müziği.
5. **Açılış:** ilk cümle tür adı ya da gözlem ("Kantin. Kampüsün en acımasız ekosistemi.").
6. **Yapı (15–25 sn):** gözlem → dram → dönüş → imza kapanış.
7. **İmza kapanış:** "…ve doğa, yoluna devam ediyor." Boş sandalyede göz kırpan kanki.
8. **Yoruma soru:** "Senin kampüsünde bu tür yaşıyor mu?"
9. Ekrana yazı basılmaz; ses taşır. Platformun yapay zekâ etiketi açılır.

## Bölümler

1. **Yalnız Kanki** (ilk bölüm): masadakilere "Bu sandalye boş mu?" diye sormak için üç kez yaklaşır, üçünde vazgeçer. Dönüş: masadakiler onu skall'da masaya çağırır.
2. Sınav Haftası Göçü: sabah 7'de kütüphaneye akın eden sürü.
3. Sprengja Ritüeli: bomba masada elden ele, "sürünün en zayıf halkası belirlenmek üzere".
4. Büyük Göç (oylama): sürü yeni kampüs arar, "Göçün yönünü sürü belirleyecek. skall.world."

## Üretim

Karma yöntem (proje sahibinin kararı, 8 Aralık 2026). Bölüm tek bir JSON dosyasında yazılır; biçimi, montaj ve riso yolu `motor/README.md`'de.

- **Sahne (plaka):** ChatGPT görseli, 9:16. İstemi bölüm dosyasındadır (`plakalar[].istem`); karakter, yazı ve logo içermez.
- **Karakterler Blender'da**, bir kez modellenir ve her bölümde aynı model kullanılır (Kling her klipte kankiyi farklı çizer; seri için tutarlılık şart). Kankiler basit geometri: kapsül, vizör, iki göz, aksesuar; iskelet gerekmez, hareket anahtar karelerle. Her oyuncunun her çekimi plaka karesine hizalı, saydam bir klip olur (`motor/README.md` → "Klip sözleşmesi").
- **Kil malzemesi:** mat yüzey, gürültü ve kabartmayla parmak izi ve alet izi, hafif alt yüzey saçılması; saniyede 12 kare.
- **Çizim:** proje sahibinin bilgisayarında, ekran kartıyla (Cycles, OptiX/CUDA ya da Metal). Önce düşük çözünürlüklü önizleme, onaydan sonra 1080x1920 tam kalite; gürültü temizleyici açık.
- **Riso yolu (deneme):** kanki Three.js'te 3D ve riso son işlemiyle (`motor/riso/`).
- **Montaj:** ffmpeg (`motor/montaj.mjs`): plaka, klipler, kamera kırpmasıyla yakınlaşma, odak, anlatıcı, müzik, efekt; kalite kontrolü (ilk kare, donmuş kare, ses yüksekliği).
- Kling yalnız gerekirse ara görüntü için.

## Kalite kapısı (her bölüm)

- Kankinin şekli, rengi ve aksesuarı referansla aynı; kol, bacak, ağız yok.
- Ölçek kareden kareye tutarlı (minik kanki dev çay bardağının yanında hep aynı boyda).
- Gölge ve ışık arka plan fotoğrafıyla uyumlu; kankiler "yapıştırma" durmuyor.
- Ses ile kesmeler kelime zamanlarına oturuyor.
- Söz verilmiyor: "oylara bakacağız", en çok oy alan okula gelme sözü yok; oy sayısı uydurulmuyor; Kaupholl tanıtılmıyor; "Sakarya Üniversitesi" tam adıyla.
