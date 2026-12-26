# Ne kadarı gerçek?

[README'ye dön](../README.tr.md) · [English](real.md)

Parça kartlarındaki her sayının yanında kaynağı yazar:

- **FIA kuralı**: 2026 Formula 1 Kuralları, Bölüm C, sürüm 21 (19 Ekim 2026) sınırları içinde.
- **Hesaplandı**: bu sınırlardan çıkar, örneğin 53,05 mm strok.
- **Temsili**: bizim makul seçimimiz. Takımlar gerçek tasarımlarını gizli tutar.

## Araba

Dış gövde bizim çizimimizdir. Kurallar her parçaya içinde kalması gereken bir alan verir. Bir test; burnun, yaşam hücresinin, yan bölmelerin, motor kapağının, tabanın, kanatların, aynaların, arka çarpışma yapısının ve egzoz çıkışının çizilen bütün yüzeylerini bu alana göre ölçer. Kurallarda eğriler, boşluklar, yükler ve çarpışma testleri gibi daha pek çok şart vardır. Onlar denetlenmedi, yani bu yarışa uygun bir araba değildir. Dingil mesafesi, dişliler, miller, frenler ve tekerlek göbekleri kartlarında yazan sınırlara uyar. Lastik ölçüleri bir takımın yayımladığı ölçülerdir. Halo herkes için aynı standart parçadır ama çizimi açık değildir; bizimki görünüşüne göre çizildi. Kanatların arkasındaki ince şeritler, tabandaki kanatçıklar, motor kapağındaki solungaçlar ve fren kampanalarındaki kanatçıklar da bizim çizimimizdir. Tabanda yarık yoktur, çünkü kurallar tabanın deliksiz tek parça olmasını ister. FIA'nın taban için zorunlu tuttuğu küçük bir kanatçık eksiktir: biçimi yalnız görmediğimiz bir CAD dosyasında yayımlanıyor. Fren borularının ve kabloların yolunu biz seçtik. Dış görünüş 2026 arabalarının fotoğraflarıyla karşılaştırıldı, ama kameranın ve antenlerin yeri, jant kolları, panel araları ve vidalar bizim seçimimizdir. Boya da bizim tasarımımızdır, hiçbir takıma ait değildir. Yol tutuş ve tur zamanı hesaplanmaz.

## Motor, batarya ve soğutma

Motor araca kuralların söylediği noktalardan bağlanır: şasiye altı, vites kutusuna dört saplama, iki yüz arası 480 mm. Turbo bloğun hemen arkasında, burnu V'nin içinde durur; FIA'nın kendi çiziminde olduğu gibi her sıranın egzozu ona kendi yanından girer. Tam yeri bizim seçimimizdir. Kurallar turboyu ayrıca bir hacmin içinde tutar, ama FIA bu hacmi yalnız takımlara ve motor üreticilerine açık CAD verisi olarak yayımlıyor; o dosyayı görmedik, bu yüzden turbo ona göre denetlenmedi.

Elektrik motoru ve batarya; yer, hız, tork, gerilim ve renk kurallarına uyar: batarya kutusunun en az %70'i turuncu olmalı. Biçimleri yayımlanmış fotoğraf ve çizimlere dayanır; ölçüler, dişli oranı ve kutunun U biçimi bizim seçimimizdir. FIA'nın bu parçalara ayırdığı alanın ön ucu da görmediğimiz bir CAD verisidir.

Soğutucular malzeme, tüp kalınlığı ve tüp kesiti kurallarına uyar, gövde kurallarının bıraktığı alanın içinde kalır. Tek yağ deposu vardır; su deposunda emniyet valfi ve hemen yanında basınç sensörü bulunur. Soğutucuların yeri, biçimi ve boyu bizim seçimimizdir; gerçek araçların yayımlanmış fotoğraflarına dayanır. Ne kadar ısı attıkları hesaplanmadı.

## Hareket, ateş ve ses

Hareket bu ölçüler için kesindir. Kamların biçimi, supabı iten parçanın yolundan hesaplanır; pistonun tepesi, kapalı yanma odası 16:1 sıkıştırma verecek biçimdedir. Altı silindir, üç krank muylulu 90° V6'da olması gerektiği gibi 1-5-2-6-3-4 sırasıyla, 150° ve 90° aralıklarla ateşlenir. Turbo devri, krank devrinin sabit 12 katı olarak gösterilir; gerçeği egzoz gazını izler. Alev bujide başlar, yayılır, gaz genişledikçe soğur ve egzozla çıkar. Zamanlaması temsili, görünüşü anlatım amaçlıdır. Kapalı motorda ateş görünmez; ateşlenen silindirin bobin kapağı yanar. `?flame=0` ikisini de gizler. Bu bir yanma simülasyonu değildir.

Ses, kayıt kullanılmadan tarayıcıda üretilir. Vuruşlar silindirlerin ateşlendiği 150° ve 90° aralıklarla gelir ve görüntü yavaşlatılsa bile motorun gerçek devrini izler. Sesin tınısı temsilidir.

## Rüzgâr tüneli

Rüzgâr tüneli, sıkışmadığı varsayılan havanın hareketini çözer; kutular arabanın yakınında 12,5 mm, uzağında daha büyüktür. Arabanın yalnız bir yarısı hesaplanır, öbür yarı onun aynasıdır. Tekerlekler döner ama kolsuz, dolu birer disktir; soğutuculardan hava geçmez. Sonuç zaman içindeki ortalamadır.

Çözücüyü değerleri bilinen şekillerle denedik. Küp doğru çıkıyor: sürtünmesi 1,06, bilinen 1,05. Küre 0,39 veriyor; bu, yavaş akıştaki 0,4-0,5'e yakın, hızlı akıştaki 0,1-0,2'nin ise çok üstünde. İnce bir kanat, kaldırmasının ancak %60 kadarını ve sürtünmesinin iki katından fazlasını alıyor. Arabanın kanatları ve tabanı da incedir; yere bastırmanın bu kadar düşük çıkmasının asıl nedeni büyük olasılıkla budur. Newton değerlerine değil, akışın görüntüsüne ve havanın arabayı nerede itip nerede emdiğine bak. Duman hesaplanan ortalama akışı izler; küçük dalgaları üstüne çizilir.

**Kuvvetler gerçek bir arabanınki değildir.** Bu ilk ve kaba bir sürümdür. [2026 için yayımlanmış bir taslak araba hesabının](https://www.mayahtt.com/blog/chasing-400-kmh-how-fast-will-the-2026-f1-cars-be/) yanında yere bastırmayı çok az, sürtünmeyi fazla bulur:

| Alan çarpı katsayı, m² | Sürtünme, bizde | Sürtünme, yayımlanan | Yere bastırma, bizde | Yere bastırma, yayımlanan |
|---|---|---|---|---|
| Kanatlar viraj konumunda | 1,24 | 0,88 | 0,50 | 2,18 |
| Kanatlar düzlük konumunda | 1,20 | 0,69 | 0,07 | 1,29 |

Değişimin yönü doğru: kanatçıklar yatınca arka kanat yere bastırmasının %93'ünü, ön kanat %29'unu yitirir. Ama sürtünme bizde yalnız %3 düşer, yayımlanan hesapta %22.
