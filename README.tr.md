# Apex Atelier

**Çalıştırıp kesebileceğin ve segmanlarına kadar parçalarına ayırabileceğin bir 2026 Formula 1 arabası.**

![Arabanın tamamı: çıplak karbon üstünde fildişi ve turuncu; fildişi arkaya doğru şeritlere ayrılıyor](docs/car.jpg)

Araba içeriden dışarıya kuruldu. Sürücünün hücresinin arkasında elektrik motoru, bataryası ve soğutmasıyla çalışan bir V6 durur. Sekiz gerçek dişli çifti olan vites kutusu hareketi arka tekerleklere taşır. Çevrelerinde çalışan süspansiyon, dönen ön tekerlekler, frenler, kokpit, taban ve düzlükte yatan kanatlar vardır. Birkaç küçük işaret dışında her parça, tıklayıp kesebileceğin ya da çekip alabileceğin kapalı bir katıdır. Karbon dokusu, boya, panel araları ve vidaları yüzeye çizilmiştir.

## Araba

| Dış gövdesiz | Ortadan boyuna |
|---|---|
| ![Dış gövde gizli: yaşam hücresinin arkasında motor, soğutucular ve vites kutusu](docs/open.jpg) | ![Arabanın ortadan kesiti: burun, direksiyon mili, koltuk, yakıt deposu, batarya, motor, vites kutusu](docs/car-section.jpg) |

Vitesi değiştirince miller, arka tekerlekler ve araç hızı da değişir. Kaydırıcılar ön tekerlekleri çevirir ve süspansiyonu oynatır. Bir kutucuk dış gövdeyi kaldırır, bir başkası kanatları düzlük konumuna alır.

![Parçalarına ayrılmış araba](docs/car-parts.jpg)

| Sekiz vites, diferansiyel ve tahrik milleri | Kokpit |
|---|---|
| ![Gövdesi gizlenmiş dişliler ve üstlerindeki egzoz borusu](docs/gearbox.jpg) | ![Direksiyon, koltuk ve halo](docs/cockpit.jpg) |

## Güç ünitesi

![Tüm güç ünitesi: elektrik motorunu saran turuncu batarya kutusu, arkasında çalışan V6 ve iki yanda soğutucular](docs/engine.jpg)

Üstteki düğmelerle tüm araba, güç ünitesi, yalnız motor ve tek silindir arasında geçersin. V6 olması gerektiği gibi hareket eder: krank mili, altı silindir, iki kafa, 24 supap, dört eksantrik mili ve dişli tahriki, turbo, wastegate valfleri, gaz kelebekleri ve rotorları gövdelerinin içinde dönen su ve yağ pompaları. Önünde elektrik tarafı durur: krankı kendi planet dişlisiyle süren elektrik motoru ve güç elektroniğiyle birlikte batarya. İki yanda eğimli birer soğutucu sırası vardır.

![Motorun enine kesiti: iki silindir, pistonlar, biyel, supaplar ve kamlar](docs/section.jpg)

Motoru çalışırken enine, bir silindir sırası boyunca ya da ortadan kes. **Sesi aç** düğmesiyle motoru duyarsın: ses, seçtiğin devri izler.

![Parçalarına ayrılmış motor](docs/parts.jpg)

Tek kaydırıcıyla parçala ya da gövdeyi gizleyip hareketli parçaları izle.

| Batarya kutusunun içi | Elektrik motorunun kesiti |
|---|---|
| ![İzleme kartlarının altında dört hücre yığını, akım çubukları ve güç elektroniği](docs/battery.jpg) | ![Rotor, stator, su ceketi, planet dişli ve kranka giden mil](docs/motor.jpg) |

![Soğutmanın arkadan görünüşü: her yanda üç soğutucu, turboya ve motora giden borular, yağ ve su depoları](docs/cooling.jpg)

Her yanda üç soğutucu var: arkadaki turbonun sıcak havası, ortadaki motorun suyu, öndeki batarya ya da elektrik motoru için. Bir kutucuk soğutmayı gizler, arkasındaki motoru görürsün.

![Egzoz manifoldları seçili, bilgi kartı açık](docs/app.jpg)

Bir parçaya tıklayınca Türkçe veya İngilizce kartı açılır. Her sayının yanında kaynağı yazar.

Karttaki **Tek başına göster** düğmesi geri kalan her şeyi kaldırır; o parçayı çevirir, çalıştırır, kesersin. İki ok düğmesiyle bütün parçaları sırayla gezersin. **Yerini göster** arabanın kalanını parçanın çevresine soluk çizer.

| Direksiyon tek başına | Dişlilerin yeri |
|---|---|
| ![Direksiyon tek başına](docs/alone.jpg) | ![Soluk araba çizgileri içinde dişliler](docs/place.jpg) |

| Turbo ve egzoz | Yakından tek silindir |
|---|---|
| ![Turbo, egzoz borusu ve wastegate valfleri](docs/turbo.jpg) | ![Ateşleme anında tek silindir](docs/cylinder.jpg) |

## Çalıştır

Node.js gerekir. `Start.cmd` dosyasına çift tıkla ya da:

    npm ci
    npm run dev

Sonra http://127.0.0.1:5328 adresini aç. Model tarayıcıda kurulur; burada ilk açılış dokuz, sonrakiler beş saniye sürdü: iş ilerledikçe beş kırmızı ışık yanar, sönünce motor çalışır. Sürükleyince döner, tekerlekle yaklaşır, tıklayınca parçayı anlatır. Boşluk tuşu durdurur, ok tuşları krankı iki derece çevirir, Escape kartı kapatır.

## Ne kadarı gerçek?

- **FIA kuralı**: 2026 Formula 1 Kuralları, Bölüm C, sürüm 21 (19 Ekim 2026) sınırları içinde.
- **Hesaplandı**: bu sınırlardan çıkar, örneğin 53,05 mm strok.
- **Temsili**: bizim makul seçimimiz. Takımlar gerçek tasarımlarını gizli tutar.

Dış gövde bizim çizimimizdir. Kurallar her parçaya içinde kalması gereken bir alan verir. Bir test; burnun, yaşam hücresinin, yan bölmelerin, motor kapağının, tabanın, kanatların, aynaların, arka çarpışma yapısının ve egzoz çıkışının çizilen bütün yüzeylerini bu alana göre ölçer. Kurallarda eğriler, boşluklar, yükler ve çarpışma testleri gibi daha pek çok şart vardır. Onlar denetlenmedi, yani bu yarışa uygun bir araba değildir. Dingil mesafesi, dişliler, miller, frenler ve tekerlek göbekleri kartlarında yazan sınırlara uyar. Lastik ölçüleri bir takımın yayımladığı ölçülerdir. Halo herkes için aynı standart parçadır ama çizimi açık değildir; bizimki görünüşüne göre çizildi. Kanatların arkasındaki ince şeritler, tabandaki kanatçıklar, motor kapağındaki solungaçlar ve fren kampanalarındaki kanatçıklar da bizim çizimimizdir. Tabanda yarık yoktur, çünkü kurallar tabanın deliksiz tek parça olmasını ister. FIA'nın taban için zorunlu tuttuğu küçük bir kanatçık eksiktir: biçimi yalnız görmediğimiz bir CAD dosyasında yayımlanıyor. Fren borularının ve kabloların yolunu biz seçtik. Dış görünüş 2026 arabalarının fotoğraflarıyla karşılaştırıldı, ama kameranın ve antenlerin yeri, jant kolları, panel araları ve vidalar bizim seçimimizdir. Boya da bizim tasarımımızdır, hiçbir takıma ait değildir. Hava akışı, yol tutuş ve tur zamanı hesaplanmaz.

Motor araca kuralların söylediği noktalardan bağlanır: şasiye altı, vites kutusuna dört saplama, iki yüz arası 480 mm. Turbo bloğun hemen arkasında, burnu V'nin içinde durur; FIA'nın kendi çiziminde olduğu gibi her sıranın egzozu ona kendi yanından girer. Tam yeri bizim seçimimizdir. Kurallar turboyu ayrıca bir hacmin içinde tutar, ama FIA bu hacmi yalnız takımlara ve motor üreticilerine açık CAD verisi olarak yayımlıyor; o dosyayı görmedik, bu yüzden turbo ona göre denetlenmedi.

Elektrik motoru ve batarya; yer, hız, tork, gerilim ve renk kurallarına uyar: batarya kutusunun en az %70'i turuncu olmalı. Biçimleri yayımlanmış fotoğraf ve çizimlere dayanır; ölçüler, dişli oranı ve kutunun U biçimi bizim seçimimizdir. FIA'nın bu parçalara ayırdığı alanın ön ucu da görmediğimiz bir CAD verisidir.

Soğutucular malzeme, tüp kalınlığı ve tüp kesiti kurallarına uyar, gövde kurallarının bıraktığı alanın içinde kalır. Tek yağ deposu vardır; su deposunda emniyet valfi ve hemen yanında basınç sensörü bulunur. Soğutucuların yeri, biçimi ve boyu bizim seçimimizdir; gerçek araçların yayımlanmış fotoğraflarına dayanır. Ne kadar ısı attıkları hesaplanmadı.

Hareket bu ölçüler için kesindir. Silindirler 90° V6'ya uygun olarak 1-5-2-6-3-4 sırasıyla, 150° ve 90° aralıklarla ateşlenir. Turbo devri, krank devrinin sabit 12 katı olarak gösterilir. Alevin zamanlaması temsili, görünüşü anlatım amaçlıdır; bu bir yanma simülasyonu değildir.

Ses, kayıt kullanılmadan tarayıcıda üretilir. Vuruşlar silindirlerin ateşlendiği 150° ve 90° aralıklarla gelir ve görüntü yavaşlatılsa bile motorun gerçek devrini izler. Sesin tınısı temsilidir.

## Yol haritası

| | Aşama | Durum |
|---|---|---|
| 1 | Parça kartlarıyla çalışan tek silindir | Bitti |
| 2 | Tam V6: blok, kafalar, eksantrikler, turbo, egzoz, kesitler | Bitti |
| 2.5 | Daha gerçekçi görüntü. WebGPU denendi, az fark etti. Motorun dışı artık gerçek motor fotoğraflarına ve FIA bağlantı noktalarına göre: üçgen yan çerçeveler, ince eksantrik kapakları, tek demet halinde folyo sarılı egzoz, yuvarlak hava haznesi, ön kapak, bloğun arkasına sokulmuş derli toplu turbo ve çevresindeki borular, kablolar, sensörler. Pompaların içi de çizildi, hareketlerini kranktan dişlilerle alıyorlar | Bitti |
| 3 | Güç ünitesi: MGU-K, batarya ve radyatörleri, yağ soğutucuları, depoları, pompaları, borularıyla soğutma | Bitti |
| 4 | Arabanın tamamı: yaşam hücresi, kokpit, vites kutusu, tekerlekler, frenler, süspansiyon, direksiyon, taban, kanatlar ve dış gövde; vites değiştirme, direksiyon, kesit ve parçalamayla | Bitti |
| 4.5 | Küçük parçalar: diferansiyelin içi, fren boruları ve hortumları, kablolar ve sensörler, küçük kanatçıklar ve solungaçlar. Daha hızlı çizim, kesit ve açılış | Bitti |
| 4.6 | Gerçekçilik: 2026 arabalarının fotoğraflarıyla karşılaştırılan dış görünüş, arabayı yansıtan zeminli salon, cilalı karbon, boya ve motor sesi | Bitti |
| 5 | Rüzgâr tüneli: önce küçük bir deneme, sonra bütün araba; hava, su, yağ, yakıt ve elektriğin akış görünümü | Planlandı |
| 6 | Atölye: ölçüleri ve oranları değiştir, son hıza ve hızlanmaya etkisini gör | Planlandı |
| 7 | Rehberli tur, uygulamayı internette açma ve telefon düzeni | Planlandı |
| 8 | Kural denetimi: dış gövdeyi FIA'nın eğri ve boşluk şartlarına göre sına, yük ve çarpışma testlerini yaklaşık hesapla | Planlandı |

## Bilmekte fayda var

- İki ekran kartlı dizüstünde Chrome yavaş olanı seçebilir. Windows Ayarlar, Ekran, Grafik bölümünde Chrome'u Yüksek performans yapıp yeniden başlat.
- Hız ölçümleri ve geliştirici komutları [İngilizce README](README.md) içinde.
- GLB düğmesi modeli Blender, Unity veya Unreal için metre ölçüsünde kaydeder.

Bir [Ancalimon AI Lab](https://github.com/enverkorkmaz/AncalimonAILab) projesi, [MIT Lisansı](LICENSE) altında. Formula 1, FIA veya herhangi bir takımla bağlantısı yoktur.
