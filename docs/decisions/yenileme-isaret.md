# Yenileme: kendini çizen işaret

14 Aralık, proje sahibinin kararı (tuval "yenileme animasyonu", varyant K).

- Listeyi aşağı çekince "İpte kanki" yerine logodaki iki kapsülün dış çizgisi kendini çizer (ikincisi biraz geriden), kilit noktasında ikisi de tamdır. Yenilerken çizginin bir parçası kapsüllerin etrafında akar, kapsüller sırayla renkle dolup boşalır. Hareketi azaltta çizgiler tam ve yarı dolu durur.
- Gerekçe: proje sahibi kankiyi istemedi, daha minimalist bir gösterge istedi. Üç turda 15 varyant çizildi (kankili, minimal, büyük uygulamalardan ilhamlı); K seçildi. Fikir Threads'in yenilemesinden alındı, çizim ve kod bizim.
- Kod: `src/theme/pullRefresh.ts` → `PULL_MARK`, `pullMarkDrawn`, `pullMarkRun` (testli); `src/components/PullScroll.tsx` → `PullMark`.
- Akan çizgi SVG çizgi özelliğidir; yerel sürücü onu oynatamaz. Bu yüzden Reanimated döngüsü `loopGuard.test.ts` izin listesine girdi: yalnız liste yenilenirken, `useLoopActive` ile, hareketi azaltta hiç.
