# Apex Atelier

**Çalıştırıp kesebileceğin ve segmanlarına kadar parçalarına ayırabileceğin bir 2026 Formula 1 arabası. Tarayıcında çalışır.**

[English](README.md) · [Çalıştır](#çalıştır) · [Rüzgâr tüneli](#rüzgâr-tüneli) · [Ne kadarı gerçek?](#ne-kadarı-gerçek) · [Yol haritası](#yol-haritası) · [Geliştiriciler için](#geliştiriciler-için)

![Arabanın tamamı: çıplak karbon üstünde fildişi ve turuncu; fildişi arkaya doğru şeritlere ayrılıyor](docs/car.jpg)

Araba içeriden dışarıya kuruldu. Sürücünün hücresinin arkasında elektrik motoru, bataryası ve soğutmasıyla çalışan bir V6 durur. Sekiz gerçek dişli çifti olan vites kutusu hareketi arka tekerleklere taşır. Çevrelerinde çalışan süspansiyon, dönen ön tekerlekler, frenler, kokpit, taban ve düzlükte yatan kanatlar vardır. Birkaç küçük işaret dışında her parça, tıklayıp kesebileceğin ya da çekip alabileceğin kapalı bir katıdır. Karbon dokusu, boya, panel araları ve vidaları yüzeye çizilmiştir.

[![Film: araba parçalarına ayrılırken, üstünde Now see everything inside yazısı](docs/film.jpg)](docs/film.mp4)

[Filmi izle](docs/film.mp4) (74 saniye, sesli) ya da [tam kalitesini indir](<https://github.com/enverkorkmaz/ApexAtelier/raw/film/apex-atelier-film.mp4>) (66 MB). Her görüntüsü uygulamadan çekildi.

## Neler yapabilirsin?

- **Çalıştır.** Motor devrini seç, tek bir stroku izleyecek kadar yavaşlat, vites değiştir, direksiyonu çevir, sesi aç.
- **Çalışırken kes:** enine, ortadan boyuna, bir silindir sırası boyunca ya da üstten yatay.
- **Parçala.** Tek kaydırıcıyla ayır; dış gövdeyi, motorun gövdesini ya da soğutmayı kaldır.
- **Bir parçaya tıkla.** Arabanın tamamında 100 parça kartı var. Her kart parçanın ne işe yaradığını ve her sayının nereden geldiğini söyler. İstediğin parçayı tek başına görebilirsin.
- **Rüzgâr tüneline sok.** Arabanın çevresindeki dumanı, hava hızını ve basıncı gör.
- **Modeli al.** Bir düğme modeli Blender, Unity veya Unreal için GLB dosyası olarak kaydeder.

| Model | Ne gösterir? |
|---|---|
| Tüm araba | Her şey, burundan kuyruğa 5,4 m |
| Güç ünitesi | V6; elektrik motoru, bataryası ve soğutmasıyla |
| V6 motor | Yalnız motor, turbosu ve egzozuyla |
| Tek silindir | Yakından piston, supaplar, buji ve enjektör |

## Araba

| Dış gövdesiz | Ortadan boyuna |
|---|---|
| ![Dış gövde gizli: yaşam hücresinin arkasında motor, soğutucular ve vites kutusu](docs/open.jpg) | ![Arabanın ortadan kesiti: burun, direksiyon mili, koltuk, yakıt deposu, batarya, motor, vites kutusu](docs/car-section.jpg) |

Vitesi değiştirince miller, arka tekerlekler ve araç hızı da değişir. Kaydırıcılar ön tekerlekleri çevirir ve süspansiyonu oynatır. Bir kutucuk dış gövdeyi kaldırır, bir başkası kanatları düzlük konumuna alır.

![Parçalarına ayrılmış araba](docs/car-parts.jpg)

| Sekiz vites, diferansiyel ve tahrik milleri | Kokpit |
|---|---|
| ![Gövdesi gizlenmiş dişliler ve üstlerindeki egzoz borusu](docs/gearbox.jpg) | ![Direksiyon, koltuk ve halo](docs/cockpit.jpg) |

## Rüzgâr tüneli

![Arabayı kesintisiz şeritler halinde yalayıp arka kanadın üstünden geçen beyaz duman](docs/tunnel.jpg)

Üstteki **Rüzgâr tüneli** düğmesi arabayı dönen bir bandın üstüne koyar. Beyaz duman gövde boyunca akar, arka kanadın üstünden geçer ve arabanın arkasında sürer.

![Kumandalarıyla rüzgâr tüneli: hava hızı, duman, renkler ve kanat konumu, altlarında kuvvetler](docs/tunnel-app.jpg)

- **Duman**: arabanın tamamında, ya da kaydırıcıyla gezdirdiğin dik veya yatay tek sıra halinde.
- **Hava hızı**: 60-340 km/sa. Kuvvetler anında değişir.
- **Renkler**: beyaz duman, hızına göre renklenen duman ya da arabanın üstüne boyanan basınç.
- **Kanatlar: düzlük konumu**: kanatçıkları yatırır ve o konum için hesaplanmış akışı yükler.

| Arabadaki basınç | Hızına göre renklenen duman |
|---|---|
| ![Havanın ittiği yerler kırmızı, emdiği yerler mavi](docs/tunnel-pressure.jpg) | ![Arabanın arkasındaki yavaş hava mavi](docs/tunnel-tail.jpg) |

Akış, çizilen araba üzerinde, bu proje için yazılan bir çözücüyle önceden hesaplandı. Uygulama yalnız sonucu gösterir, bu yüzden sıradan bir ekran kartında da çalışır.

**Kuvvetler gerçek bir arabanınki değildir.** Bu ilk ve kaba bir sürümdür. [2026 için yayımlanmış bir taslak araba hesabının](https://www.mayahtt.com/blog/chasing-400-kmh-how-fast-will-the-2026-f1-cars-be/) yanında yere bastırmayı çok az, sürtünmeyi fazla bulur:

| Alan çarpı katsayı, m² | Sürtünme, bizde | Sürtünme, yayımlanan | Yere bastırma, bizde | Yere bastırma, yayımlanan |
|---|---|---|---|---|
| Kanatlar viraj konumunda | 1,24 | 0,88 | 0,50 | 2,18 |
| Kanatlar düzlük konumunda | 1,20 | 0,69 | 0,07 | 1,29 |

Değişimin yönü doğru: kanatçıklar yatınca arka kanat yere bastırmasının %93'ünü, ön kanat %29'unu yitirir. Ama sürtünme bizde yalnız %3 düşer, yayımlanan hesapta %22. Nedeni [Ne kadarı gerçek?](#ne-kadarı-gerçek) bölümünde.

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

[Node.js](https://nodejs.org) 20.19 veya üstü (22 kullanıyorsan 22.12 veya üstü) ve WebGL 2 destekli bir tarayıcı gerekir. Windows'ta `Start.cmd` dosyasına çift tıkla. Başka yerde:

    git clone https://github.com/enverkorkmaz/ApexAtelier.git
    cd ApexAtelier
    npm ci
    npm run dev

Sonra http://127.0.0.1:5328 adresini aç. Model tarayıcıda kurulur; burada ilk açılış dokuz, sonrakiler beş saniye sürdü. İş ilerledikçe beş kırmızı ışık yanar, sönünce motor çalışır.

| Bunu yap | Ne olur? |
|---|---|
| Sürükle | Görüntü döner |
| Tekerleği çevir | Yaklaşır, uzaklaşır |
| Parçaya ya da listedeki adına tıkla | Kartı açılır |
| Boşluk tuşu | Durur, devam eder |
| Sağ ve sol ok | Krank iki derece döner |
| Escape | Kart kapanır, tek parçadan ya da rüzgâr tünelinden çıkılır |

Uygulama Türkçe ve İngilizcedir; dili üstteki düğme değiştirir.

**İki ekran kartlı dizüstünde** Chrome yavaş olanı seçebilir. Windows Ayarlar, Ekran, Grafik bölümünde Chrome'u Yüksek performans yapıp yeniden başlat.

## Ne kadarı gerçek?

Parça kartlarındaki her sayının yanında kaynağı yazar:

- **FIA kuralı**: 2026 Formula 1 Kuralları, Bölüm C, sürüm 21 (19 Ekim 2026) sınırları içinde.
- **Hesaplandı**: bu sınırlardan çıkar, örneğin 53,05 mm strok.
- **Temsili**: bizim makul seçimimiz. Takımlar gerçek tasarımlarını gizli tutar.

Dış gövde bizim çizimimizdir. Kurallar her parçaya içinde kalması gereken bir alan verir. Bir test; burnun, yaşam hücresinin, yan bölmelerin, motor kapağının, tabanın, kanatların, aynaların, arka çarpışma yapısının ve egzoz çıkışının çizilen bütün yüzeylerini bu alana göre ölçer. Kurallarda eğriler, boşluklar, yükler ve çarpışma testleri gibi daha pek çok şart vardır. Onlar denetlenmedi, yani bu yarışa uygun bir araba değildir. Dingil mesafesi, dişliler, miller, frenler ve tekerlek göbekleri kartlarında yazan sınırlara uyar. Lastik ölçüleri bir takımın yayımladığı ölçülerdir. Halo herkes için aynı standart parçadır ama çizimi açık değildir; bizimki görünüşüne göre çizildi. Kanatların arkasındaki ince şeritler, tabandaki kanatçıklar, motor kapağındaki solungaçlar ve fren kampanalarındaki kanatçıklar da bizim çizimimizdir. Tabanda yarık yoktur, çünkü kurallar tabanın deliksiz tek parça olmasını ister. FIA'nın taban için zorunlu tuttuğu küçük bir kanatçık eksiktir: biçimi yalnız görmediğimiz bir CAD dosyasında yayımlanıyor. Fren borularının ve kabloların yolunu biz seçtik. Dış görünüş 2026 arabalarının fotoğraflarıyla karşılaştırıldı, ama kameranın ve antenlerin yeri, jant kolları, panel araları ve vidalar bizim seçimimizdir. Boya da bizim tasarımımızdır, hiçbir takıma ait değildir. Yol tutuş ve tur zamanı hesaplanmaz.

Motor araca kuralların söylediği noktalardan bağlanır: şasiye altı, vites kutusuna dört saplama, iki yüz arası 480 mm. Turbo bloğun hemen arkasında, burnu V'nin içinde durur; FIA'nın kendi çiziminde olduğu gibi her sıranın egzozu ona kendi yanından girer. Tam yeri bizim seçimimizdir. Kurallar turboyu ayrıca bir hacmin içinde tutar, ama FIA bu hacmi yalnız takımlara ve motor üreticilerine açık CAD verisi olarak yayımlıyor; o dosyayı görmedik, bu yüzden turbo ona göre denetlenmedi.

Elektrik motoru ve batarya; yer, hız, tork, gerilim ve renk kurallarına uyar: batarya kutusunun en az %70'i turuncu olmalı. Biçimleri yayımlanmış fotoğraf ve çizimlere dayanır; ölçüler, dişli oranı ve kutunun U biçimi bizim seçimimizdir. FIA'nın bu parçalara ayırdığı alanın ön ucu da görmediğimiz bir CAD verisidir.

Soğutucular malzeme, tüp kalınlığı ve tüp kesiti kurallarına uyar, gövde kurallarının bıraktığı alanın içinde kalır. Tek yağ deposu vardır; su deposunda emniyet valfi ve hemen yanında basınç sensörü bulunur. Soğutucuların yeri, biçimi ve boyu bizim seçimimizdir; gerçek araçların yayımlanmış fotoğraflarına dayanır. Ne kadar ısı attıkları hesaplanmadı.

Hareket bu ölçüler için kesindir. Kamların biçimi, supabı iten parçanın yolundan hesaplanır; pistonun tepesi, kapalı yanma odası 16:1 sıkıştırma verecek biçimdedir. Altı silindir, üç krank muylulu 90° V6'da olması gerektiği gibi 1-5-2-6-3-4 sırasıyla, 150° ve 90° aralıklarla ateşlenir. Turbo devri, krank devrinin sabit 12 katı olarak gösterilir; gerçeği egzoz gazını izler. Alev bujide başlar, yayılır, gaz genişledikçe soğur ve egzozla çıkar. Zamanlaması temsili, görünüşü anlatım amaçlıdır. Kapalı metalin içinden de görünür, `?flame=0` gizler. Bu bir yanma simülasyonu değildir.

Ses, kayıt kullanılmadan tarayıcıda üretilir. Vuruşlar silindirlerin ateşlendiği 150° ve 90° aralıklarla gelir ve görüntü yavaşlatılsa bile motorun gerçek devrini izler. Sesin tınısı temsilidir.

Rüzgâr tüneli, sıkışmadığı varsayılan havanın hareketini çözer; kutular arabanın yakınında 12,5 mm, uzağında daha büyüktür. Arabanın yalnız bir yarısı hesaplanır, öbür yarı onun aynasıdır. Tekerlekler döner ama kolsuz, dolu birer disktir; soğutuculardan hava geçmez. Sonuç zaman içindeki ortalamadır.

Çözücüyü değerleri bilinen şekillerle denedik. Küp doğru çıkıyor: sürtünmesi 1,06, bilinen 1,05. Küre 0,39 veriyor; bu, yavaş akıştaki 0,4-0,5'e yakın, hızlı akıştaki 0,1-0,2'nin ise çok üstünde. İnce bir kanat, kaldırmasının ancak %60 kadarını ve sürtünmesinin iki katından fazlasını alıyor. Arabanın kanatları ve tabanı da incedir; yere bastırmanın bu kadar düşük çıkmasının asıl nedeni büyük olasılıkla budur. Newton değerlerine değil, akışın görüntüsüne ve havanın arabayı nerede itip nerede emdiğine bak. Duman hesaplanan ortalama akışı izler; küçük dalgaları üstüne çizilir.

## Yol haritası

| | Aşama | Durum |
|---|---|---|
| 1 | Parça kartlarıyla çalışan tek silindir | Bitti |
| 2 | Tam V6: blok, kafalar, eksantrikler, turbo, egzoz, kesitler | Bitti |
| 2.5 | Gerçek motor fotoğraflarına ve FIA bağlantı noktalarına göre daha gerçekçi bir motor; pompaların içi de çizildi. WebGPU denendi, az fark etti | Bitti |
| 3 | Güç ünitesi: MGU-K, batarya ve radyatörleri, yağ soğutucuları, depoları, pompaları, borularıyla soğutma | Bitti |
| 4 | Arabanın tamamı: yaşam hücresi, kokpit, vites kutusu, tekerlekler, frenler, süspansiyon, direksiyon, taban, kanatlar ve dış gövde; vites değiştirme, direksiyon, kesit ve parçalamayla | Bitti |
| 4.5 | Küçük parçalar: diferansiyelin içi, fren boruları ve hortumları, kablolar ve sensörler, küçük kanatçıklar ve solungaçlar. Daha hızlı çizim, kesit ve açılış | Bitti |
| 4.6 | Gerçekçilik: 2026 arabalarının fotoğraflarıyla karşılaştırılan dış görünüş, arabayı yansıtan zeminli salon, cilalı karbon, boya ve motor sesi | Bitti |
| 5 | Rüzgâr tüneli: bütün arabanın dumanı, basıncı, sürtünmesi ve yere bastırması; ilk, kaba sürüm | Bitti |
| 5.5 | Havanın daha ince hesabı; su, yağ, yakıt ve elektriğin akış görünümü | Planlandı |
| 6 | Atölye: ölçüleri ve oranları değiştir, son hıza ve hızlanmaya etkisini gör | Planlandı |
| 7 | Rehberli tur, uygulamayı internette açma ve telefon düzeni | Planlandı |
| 8 | Kural denetimi: dış gövdeyi FIA'nın eğri ve boşluk şartlarına göre sına, yük ve çarpışma testlerini yaklaşık hesapla | Planlandı |

## Geliştiriciler için

### Ne nerede?

| Klasör | İçinde ne var? |
|---|---|
| `src/core` | Ölçüler, hareket, parça yazıları, ses ve kayıtlı hava akışı. Hiçbir çizim kitaplığını kullanmaz; birimler, eksenler ve işlevler [sözleşmesinde](src/core/CONTRACT.md) yazar (İngilizce) |
| `src/view` | Şekiller, malzemeler ve ekrandaki her şey; Three.js ile çizilir |
| `src/assets/tunnel` | Hesaplanmış hava akışı, kanat konumu başına 1,5 MB; tünel açılınca yüklenir |
| `tests` | Hareket, FIA sınırları ve çizilen yüzeylerde ölçülen boşluklar |
| `tools` | Gerçek tarayıcıda denetim, hız ölçümü, resimler; akış çözücüsü `tools/tunnel` içinde |

Bütün şekiller kodla üretilir; hazır 3B model ya da doku indirilmez. GLB dosyası metre ölçüsündedir; o anki duruştaki şekilleri, parça adlarını ve temel malzemeleri içerir. Hareket ve ince yüzey dokusu içinde yoktur.

### Hız

1280x720'de, sınırsız, motor çalışırken saniyedeki kare sayısı:

| | GTX 1050 | Intel HD 630 |
|---|---|---|
| Tüm araba | 218-233 | 32-42 |
| Tek parça | 345 | 206 |
| Rüzgâr tüneli | 182-232 | 27 |
| Tüm araba, kamera dönerken | 160 | 33-37 |
| Dış gövdesiz | 118-129 | 28-35 |
| Ortadan kesik | 78-81 | 20-27 |
| Güç ünitesi | 180 | 32-36 |

Sayılar ölçümden ölçüme değişir, ekran kartı ısınınca düşer. Durdurulmuş motor bir şey değişmedikçe yeniden çizilmez, ekran kartını yormaz.

### Denetle

    npm test                  # hareket, FIA sınırları, boşluklar ve kayıtlı hava akışı
    npm run build             # internete konacak sürümü dist klasörüne yazar

Şunlar uygulamayı Chrome'da kullanır, `npm run dev` açık olmalıdır. Hızlı ekran kartını kendileri ister:

    node tools/check.mjs      # bütün uygulamayı dolaşır
    node tools/gpu.mjs        # aynısını rafa kaldırılan WebGPU görünümü için yapar
    node tools/speed.mjs "?model=v6"   # sınırsız kare hızı; PLAIN=1 değişkeniyle Chrome'un seçtiği kartı kullanır
    node tools/hidden.mjs     # motor kapalıyken hangi parçalar hiç görünmüyor
    node tools/docs.mjs       # bu sayfadaki resimlerin hepsini ya da adı verilenleri yeniden çeker
    node tools/look.mjs hero "?deg=60&view=hero"   # shots/hero.png dosyasını kaydeder

### Havayı yeniden hesapla

WebGPU destekli bir ekran kartı ve açık bir `npm run dev` gerekir. GTX 1050'de bir kanat konumu, kart soğusun diye verilen molalarla birlikte yaklaşık 12 dakika sürdü.

    node tools/tunnel/trial.mjs              # çözücüyü küp, küre ve kanatla dener
    node tools/tunnel/car.mjs shots/tunnel   # çizilen arabaya rüzgâr üfler, iki kanat konumunda
    node tools/tunnel/pack.mjs shots/tunnel  # sonucu uygulamanın yüklediği dosyalara çevirir

`QUICK=1` ortam değişkeniyle ikinci satır 20 mm'lik kutularla kaba bir deneme yapar.

### Filmi çek

Uygulamanın 74 saniyelik, İngilizce filmi: araç parçalarına ayrılır, krank milinden dışa doğru yeniden kurulur ve rüzgâr tüneline girer. `npm run dev`, [ffmpeg](https://ffmpeg.org) ve `numpy` ile `scipy` kurulu bir Python ister.

    node tools/film/make.mjs               # filmin tamamı, shots/film/apex-atelier.mp4 dosyasına
    node tools/film/make.mjs words join    # hazır görüntülerin üstüne yalnızca yeni yazılar

`FPS=2` hızlı bir ön izleme, `FPS=60` daha akıcı bir film verir; `WORKERS=3` aynı anda üç tarayıcıda çizer. Her parçanın ne zaman ve nereden geldiği ile kamera, `tools/film/film.js` dosyasının başındaki listelerdedir; yazılar `words.js`, ses `sound.py` ve `engine.py` içindedir.

### Adres seçenekleri

Adresin sonuna `&` ile birleştirerek ekle, örneğin `?model=v6&cut=across&deg=60`.

| Seçenek | Değerler |
|---|---|
| `model` | `car` (varsayılan), `unit` (güç ünitesi), `v6`, `cylinder` |
| `deg` | Krankı bu açıda dondurur |
| `cut`, `at` | `across`, `bank` veya `middle`; araba için `through`, `middle` veya `level`. `at` kesitin yeridir, mm |
| `explode` | 0-1, ne kadar parçalandığı |
| `part` | Bir parçanın kartını açar, örneğin `rod` |
| `solo=1` | `part` ile: parçayı tek başına gösterir. `all=1` bütün eşlerini, `place=1` yerini gösterir |
| `gear`, `steer`, `travel` | Araba: vites 1-8, direksiyon derece, süspansiyon mm |
| `straight=1`, `body=0` | Araba: kanatlar yatık, dış gövde kapalı |
| `housing=0`, `cooling=0`, `flame=0` | Motor gövdesini, soğutmayı, yanmayı gizler |
| `tunnel=1` | Rüzgâr tünelini açar |
| `smoke`, `smokeAt` | Tünelde: `all`, `row` veya `level`; sıranın yeri 0-1 |
| `colour` | Tünelde: `smoke`, `speed` veya `press` |
| `lang`, `clean=1` | `en` veya `tr`; kumandaları gizler |
| `view` | Kameranın yeri, aşağıda |

- Araba: `hero`, `front`, `rear`, `side`, `top`, `nose`, `cockpit`, `pod`, `engine`, `gearbox`, `differential`, `wheel`, `brakeLines`, `rearBrakes`, `tail`
- Güç ünitesi: `hero`, `front`, `rear`, `side`, `top`, `battery`, `motor`, `cooling`
- V6: `hero`, `front`, `rear`, `side`, `top`, `turbo`, `header`, `gears`, `bank`
- Silindir: `hero`, `front`, `crown`, `train`, `crank`, `chamber`

### Rafa kaldırılan WebGPU görünümü

`?renderer=webgpu` aynı modeli WebGPU ile çizer: temas gölgeleri, parçalar arası yansımalar ve daha durgun kenarlar. Bedeline göre az kazandırdı; bu yüzden düğmesi, rüzgâr tüneli ve 4.6 aşamasının yüzeyleri yoktur. `?fx=base` efektlerini kapatır, `?fx=ao,ssr,bloom` seçer.

## Lisans

Bir [Ancalimon AI Lab](https://github.com/enverkorkmaz/AncalimonAILab) projesi, [MIT Lisansı](LICENSE) altında. Formula 1, FIA veya herhangi bir takımla bağlantısı yoktur.
