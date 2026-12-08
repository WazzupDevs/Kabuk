# Kampüs Vahşi Yaşamı

skall'ın kalıcı TikTok ve Reels serisi (proje sahibinin kararı, 8 Aralık 2026). Tarz her bölümde aynıdır, senaryo değişir. Video A ("Masaya ne oturturdu?", gerçekçi yapay zekâ görselleri ve dış ses) bu karar ile bırakıldı: durağan görsel ve dış ses slayt gösterisi gibi durdu.

## Fikir

Kampüs hayatı bir doğa belgeseli gibi anlatılır. Öğrenciler kapsül kankilerdir, kantin onların yaşam alanıdır. Anlatıcı ciddi, ağır, büyülenmiş bir belgesel sesidir; anlattığı şey sıradan bir kampüs anıdır. Şaka bu çelişkidedir.

- skall'ın yeri: türlerin bir araya geldiği ritüel skall masasıdır.
- Kampüs oylamasının yeri: **göç**. "Sürü yakında yeni bir kampüse göç edecek. Hangisi? Bunu sürü belirleyecek." Oylama bölümü her 3–4 bölümde bir gelir; hesap reklam hesabına dönmez.

## Görünüş

İki aday kaldı; ilk Blender testinde ikisi de denenir, proje sahibi seçer:

| Aday                                        | Referans                          | Not                                                                                                                                                                   |
| ------------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Gerçek masada minik kankiler** (önerilen) | `referans/tarz-minik-gercek.webp` | Gerçek kantin masası, avuç içi boyunda (~6 cm) kil kankiler, yanlarında dev çay bardağı ve dev telefon. Makro objektif, sığ alan derinliği. En güçlü "bu ne?" etkisi. |
| Kil dünya                                   | `referans/tarz-kil.webp`          | Her şey kilden: kantin, masalar, arka plandaki herkes kanki.                                                                                                          |

Elenenler: riso çizim (çocuksu algı, Kling dokuyu kaydırır), kâğıt diorama (en düz, katmanlar kayar), gerçekçi insanlar (bize ait değil, yüz ve el bozulması).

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

- **Karakterler Blender'da**, bir kez modellenir ve her bölümde aynı model kullanılır (Kling her klipte kankiyi farklı çizer; seri için tutarlılık şart). Kankiler basit geometri: kapsül, vizör, iki göz, aksesuar; iskelet gerekmez, hareket anahtar karelerle.
- **Kil malzemesi:** mat yüzey, gürültü ve kabartmayla parmak izi ve alet izi, hafif alt yüzey saçılması; saniyede 12 kare.
- **Arka plan:** "minik gerçek" tarzında ChatGPT'nin ürettiği gerçek kantin masası fotoğrafı; Blender yalnız kankileri ve gölgelerini (shadow catcher) şeffaf zeminde çizer, ışık fotoğrafa uydurulur. Kil dünyada sahne tamamen Blender'da.
- **Çizim:** proje sahibinin bilgisayarında, ekran kartıyla (Cycles, OptiX/CUDA ya da Metal). Önce düşük çözünürlüklü önizleme, onaydan sonra 1080x1920 tam kalite; gürültü temizleyici açık.
- **Birleştirme:** Remotion ya da ffmpeg (ses, müzik, "pıt" sesi).
- Kling yalnız gerekirse ara görüntü için.

## Kalite kapısı (her bölüm)

- Kankinin şekli, rengi ve aksesuarı referansla aynı; kol, bacak, ağız yok.
- Ölçek kareden kareye tutarlı (minik kanki dev çay bardağının yanında hep aynı boyda).
- Gölge ve ışık arka plan fotoğrafıyla uyumlu; kankiler "yapıştırma" durmuyor.
- Ses ile kesmeler kelime zamanlarına oturuyor.
- Söz verilmiyor: "oylara bakacağız", en çok oy alan okula gelme sözü yok; oy sayısı uydurulmuyor; Kaupholl tanıtılmıyor; "Sakarya Üniversitesi" tam adıyla.
