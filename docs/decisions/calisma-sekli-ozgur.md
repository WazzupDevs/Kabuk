# Daha özgür çalışma şekli ve kısa CLAUDE.md (22 Aralık 2026)

Proje sahibinin isteği: "claude md'yi vs kısaltalım, biraz daha özgür çalışma şekli oluşturalım". Bu dosya neyin değiştiğini tutar; bugünkü kural `CLAUDE.md` → Çalışma şekli'ndedir.

## Neden

- `CLAUDE.md` 79 KB'a çıkmıştı ve her oturumda, her ajanda bütünüyle yükleniyordu. Claude Code belgesi dosya başına 200 satırın altını önerir; uzun dosya hem bağlam harcar hem kurallara uyumu düşürür.
- Kuralların çoğu yalnız bir klasörü ilgilendiriyordu (kilit sırası, oyun, Kotlin modülleri).
- Çalışma şekli bölümü yöntemi adım adım belirliyordu: hangi ajan, hangi model, kaç yazan, hangi sıra.

## Nereye gitti

Değişmez kuralların metni değişmedi; numaralarıyla `.claude/rules/` altına taşındı ve ilgili klasörde bir dosya açılınca yüklenir: `sunucu.md` (1, 2, 7, 8, 9), `oyun.md` (3), `gizlilik.md` (4, 5, 6, 11, 12), `kilit-sirasi.md` (10). Mobil kurallar `ekran.md`'de, native bilgi `native.md`'de. `scripts/claude-md.test.ts` on iki kuralın yerinde durduğunu ve `CLAUDE.md`'nin yeniden şişmediğini denetler.

## Gevşeyenler

| Önce                                                                             | Şimdi                                                                   |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Var olan ekranda her görünüş değişikliği Atölye taslağı ve onay ister (11 Kasım) | Küçük değişiklik doğrudan; taslak yalnız yeni ekran ve baştan tasarımda |
| Belirsizlikte varsayım yapma, sor                                                | Geri alınabilir işte makul yorumu seç, yaz, ilerle                      |
| Yalnız tanımlı ajanlar, en çok iki yazan, model ve dönüş uzunluğu belirli        | Ajan, model ve paralellik işi yapanın seçimi                            |
| Büyük ekran işi `performans` denetiminden geçer                                  | İsteğe bağlı; `guvenlik` sunucu ve gizlilikte zorunlu kalır             |
| Teknik karardan önce Telegram Android'e bakılır (29 Ekim)                        | Yol belli değilse bakılır; kopyalama ve copyleft yasağı aynen kalır     |
| Her aktarımda `tuval-aktarim` yordamı zorunlu (1 Kasım)                          | Büyük tuval aktarımında önerilir                                        |
| Tek CTO oturumu, sıralı paketler, 10–15 madde, birleşme başına bağlam tartımı    | Kaldırıldı; iş kendi dalında, tek konulu PR'la gider                    |
| Her OTA'dan sonra sürüm raporu                                                   | İstenince (`pnpm visual:rapor`)                                         |

## Değişmeyenler

`ci` yeşil PR şartı, üretim yayınının proje sahibinde olması, sırlar, `guvenlik` denetimi, hook'lar, lisans yasağı ve on iki değişmez kural.

Eklenen tek yasak: üretim panelindeki mağaza inceleme numarası silinmez (19 Aralık'ta App Store reddine yol açtı).

## Görsel kanıt adımı kaldırıldı

`ci`'daki `pnpm visual:kanit` 18 Kasım'da, tuvale uymayan ekranlar yüzünden konmuştu. 22 Aralık'ta kayıtta 46 kanıtlı satıra karşı 29 PR'da yazılmış 2.230 muafiyet vardı ve son kanıt #751'dendi: adım hata yakalamıyor, her ekran işine muafiyet yazdırıyordu. Proje sahibi kaldırılmasını seçti (sohbette, karar kartı). Yerine değişen ekranın önceki ve sonraki görüntüsü ona gönderilir. Kapsam kaydı, görsel kapı, gece koşusu ve `gorsel-baz` etiketi kalır.
