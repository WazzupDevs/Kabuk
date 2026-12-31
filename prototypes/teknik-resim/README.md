# Teknik resim kontrol (prototip)

Milimetrik kağıda elle çizilmiş teknik resim sınavını doğru çizimle karşılaştırır; eksik, kaymış ve fazla
çizgileri numarayla ve güven derecesiyle gösterir. Not vermez. skall uygulamasından bağımsızdır, ondan kod almaz.

- `page/`: sayfa. `core.js` analiz motoru (bağımlılıksız), `app.js` arayüz, `ornek.jpg` bilgisayarda üretilmiş örnek.
- `bench/make.py`: hatası bilinen yapay kağıt üretir (`pip install opencv-python-headless numpy`).
- `bench/run.mjs`: motoru o kağıtlarda çalıştırıp bulunan, kaçan ve yanlış uyarıları sayar.

```
python bench/make.py /tmp/kagit 32 11          # sona hard zor set, arc daire ve yay ekler, serbest cetvelsiz çizer
node bench/run.mjs /tmp/kagit                  # serbest setinde sona serbest yazılır
cd page && python -m http.server 8791           # sayfayı yerelde açar
```

## Nasıl çalışır

1. Kareli alan dokusundan bulunur, kenarlar ince ayarlanır, sonra bütün sayfa milimetre çizgilerine kilitlenir
   (kağıt kıvrımı ve mercek bozulması dahil). Kilitlenmezse sonuç üretilmez, köşe elle istenir.
2. Karenin rengi ile kalem ayrıştırılır. Cevaptaki her çizgi, daire ve yay önce kendi yerinde, sonra 10 mm çevresinde aranır.
3. Daire ve yayda merkez kayması ile yarıçap farkı ayrı ölçülür. Açıklanamayan kalem izleri fazla çizgi adayıdır. Kayan çizginin komşularını uzatıp kısaltması ayrıca sayılmaz.
4. Çizgi cetvelsizse kendi kıvrımı izlenir; kayma, kıvrıma değil ortalama konuma bakılarak ölçülür.
5. Güven 70'in altındaysa bulgu "öğretmen baksın" olur. Güven bir sezgisel puandır, olasılık değildir;
   gerçek kağıtlarla ayarlanması gerekir.

## Sınırlar

- Düz çizgi, daire ve yay (sürekli ve kesik). Elips, serbest eğri, ölçü yazısı ve çizgi tipi yanlışı okunmaz.
- Kısa yayda (150 derecenin altı) merkez ile yarıçap ayrı ayrı söylenmez, yalnız yayın kaç mm saptığı yazılır.
- Cetvelsiz çizimde kabul edilen kayma 2 mm önerilir; bundan küçük kayma hata sayılmaz.
- Eksen çizgisi cevaba kesik çizgi olarak yazılmazsa fazla sayılır. Yarıçapı 2,5 mm'den küçük daire okunmaz.
- Ölçü çizgileri cevapta yoksa çoğunlukla "fazla, öğretmen baksın" olarak çıkar.
- Yapay kağıtlardaki sonuç gerçek kağıt başarısı değildir. Asıl ölçü 20 gerçek kağıttır (sayfadaki Ölçüm sekmesi).

Bu depo herkese açık: gerçek öğrenci kağıdı buraya konmaz.
