# Apex Atelier

**Bir Formula 1 arabasının dışını bilirsin. Bunu çalıştırabilir, kesebilir ve segmanlarına kadar parçalarına ayırabilirsin.**

İçeriden dışarıya kurulmuş eksiksiz bir 2026 arabası ve tarayıcında çalışıyor. Ücretsiz ve açık kaynak.

[![Film: araba parçalarına ayrılırken, üstünde Now see everything inside yazısı](docs/film.jpg)](docs/film.mp4)

**[Filmi izle](docs/film.mp4)** (74 saniye, sesli, İngilizce yazılı, 66 MB). Araba parçalarına ayrılıyor, krank milinden dışa doğru yeniden kuruluyor, çalışırken kesiliyor ve rüzgâr tüneline giriyor. Arabanın her görüntüsü uygulamadan çekildi.

[English](README.md) · [Dene](#dene) · [Neler yapabilirsin?](#neler-yapabilirsin) · [Ne kadar gerçek?](#ne-kadar-gerçek) · [Yol haritası](#yol-haritası) · [Geliştiriciler için](docs/developers.tr.md)

## Dene

[Node.js](https://nodejs.org) 20.19 veya üstü (22 kullanıyorsan 22.12 veya üstü) ve WebGL 2 destekli bir tarayıcı gerekir.

**Windows:** projeyi indir ya da klonla, `Start.cmd` dosyasına çift tıkla.

**Başka yerde:**

    git clone https://github.com/enverkorkmaz/ApexAtelier.git
    cd ApexAtelier
    npm ci
    npm run dev

Sonra http://127.0.0.1:5328 adresini aç. Arabayı tarayıcın kurar, bu birkaç saniye sürer. İş ilerledikçe beş kırmızı ışık yanar, sönünce motor çalışır.

| Bunu yap | Ne olur? |
|---|---|
| Sürükle, tekerleği çevir | Görüntü döner, yaklaşır |
| Parçaya ya da listedeki adına tıkla | Kartı açılır |
| Boşluk tuşu | Durur, devam eder |
| Sağ ve sol ok | Krank iki derece döner |
| Escape | Kart kapanır, tek parçadan ya da rüzgâr tünelinden çıkılır |

**İki ekran kartlı dizüstünde** Windows'taki Chrome yavaş olanı seçebilir. `Start.cmd` uygulamayı hızlı kartı kullanan ayrı bir Chrome penceresinde açar, Chrome'unun geri kalanı değişmez. Sayfayı kendin açıyorsan Windows Ayarlar, Ekran, Grafik bölümünde Chrome'u Yüksek performans yapıp yeniden başlat.

## Neler yapabilirsin?

### Çalışırken kes

![Çalışan motorun enine kesiti: bir pistonun üstünde yanan gaz, biyel, supaplar ve kamlar](docs/section.jpg)

Motoru tek bir stroku izleyebilecek kadar yavaşlat. Alev bujide başlar, pistonu aşağı iter ve egzozla çıkar. Motoru enine ya da bir silindir sırası boyunca, arabanın tamamını ortadan boyuna kes.

Metal kapalıyken gerçek motorda olduğu gibi ateş görünmez. Onun yerine ateşlenen silindirin bobin kapağı yanar, böylece ateşleme sırasını yine izlersin. **Sesi aç** düğmesiyle motoru seçtiğin devirde duyarsın.

![Arabanın ortadan kesiti: burun, direksiyon mili, koltuk, yakıt deposu, batarya, motor, vites kutusu](docs/car-section.jpg)

### Parçalarına ayır

![Parçalarına ayrılmış araba](docs/car-parts.jpg)

Tek kaydırıcı arabayı parçalarına ayırır. Kutucuklar dış gövdeyi, motorun gövdesini ya da soğutmayı kaldırır. Vites değiştir, direksiyonu çevir, süspansiyonu oynat ya da kanatları düzlük için yatır; bağlı parçalar da birlikte hareket eder.

| Dış gövdesiz | Sekiz gerçek dişli çifti |
|---|---|
| ![Yaşam hücresinin arkasında motor, soğutucular ve vites kutusu](docs/open.jpg) | ![Gövdesi gizlenmiş dişliler ve üstlerindeki egzoz borusu](docs/gearbox.jpg) |

| Parçalarına ayrılmış motor | Kokpit |
|---|---|
| ![Parçalarına ayrılmış motor](docs/parts.jpg) | ![Direksiyon, koltuk ve halo](docs/cockpit.jpg) |

### Bir parçaya tıkla

![Uygulama: egzoz manifoldları seçili, kartı açık, ateşlenen silindirin bobin kapağı yanıyor](docs/app.jpg)

Arabanın tamamında Türkçe ve İngilizce 100 parça kartı var. Her kart parçanın ne işe yaradığını ve her sayının nereden geldiğini söyler. **Tek başına göster** geri kalan her şeyi kaldırır, **Yerini göster** arabanın kalanını çevresine soluk çizer.

| Direksiyon tek başına | Dişlilerin yeri |
|---|---|
| ![Direksiyon tek başına](docs/alone.jpg) | ![Soluk araba çizgileri içinde dişliler](docs/place.jpg) |

### Rüzgâr tüneline sok

![Arabayı kesintisiz şeritler halinde yalayıp arka kanadın üstünden geçen beyaz duman](docs/tunnel.jpg)

Dumanı 60-340 km/sa hızla arabanın üstünden akıt; havanın nerede ittiğini, nerede emdiğini ve nerede yavaşladığını gör. Akış, çizilen araba üzerinde, bu proje için yazılan bir çözücüyle önceden hesaplandı.

| Basınç: kırmızı iter, mavi emer | Hız: arabanın arkasındaki yavaş hava mavi |
|---|---|
| ![Üstüne basınç boyanmış araba](docs/tunnel-pressure.jpg) | ![Arabanın arkasında hızına göre renklenen duman](docs/tunnel-tail.jpg) |

### Yakından bak

Üstteki düğmeler tüm araba, güç ünitesi, yalnız V6 ve tek silindir arasında geçirir.

| Güç ünitesi | Ateşleme anında tek silindir |
|---|---|
| ![Turuncu batarya kutusu, arkasında çalışan V6 ve iki yanda soğutucular](docs/engine.jpg) | ![Piston, supaplar, buji ve enjektör](docs/cylinder.jpg) |

| Batarya kutusunun içi | Elektrik motorunun kesiti |
|---|---|
| ![İzleme kartlarının altında dört hücre yığını](docs/battery.jpg) | ![Rotor, stator, su ceketi ve planet dişli](docs/motor.jpg) |

| Turbo ve egzoz | Soğutma |
|---|---|
| ![Turbo, egzoz borusu ve wastegate valfleri](docs/turbo.jpg) | ![Arkadan soğutucular, borular, yağ ve su depoları](docs/cooling.jpg) |

### Modeli al

Bir düğme modeli, gördüğün duruşuyla Blender, Unity veya Unreal için GLB dosyası olarak kaydeder.

## Ne kadar gerçek?

Parça kartlarındaki her sayının yanında kaynağı yazar:

- **FIA kuralı**: 2026 Formula 1 Kuralları, Bölüm C, sürüm 21 sınırları içinde.
- **Hesaplandı**: bu sınırlardan çıkar.
- **Temsili**: bizim makul seçimimiz, çünkü takımlar gerçek tasarımlarını gizli tutar.

Hareket, çizilen ölçüler için kesindir: krank mili, pistonlar, 24 supap, eksantrik milleri ve dişliler olması gerektiği gibi hareket eder, silindirler gerçek sırasıyla ateşlenir. Bir test dış gövdeyi kuralların ona ayırdığı alana göre ölçer.

Sınırları da var. Hiçbir takımın arabası değildir; pek çok kural denetlenmediği için yarışa uygun da sayılmaz. Ateş anlatım amaçlıdır, yanma simülasyonu değildir. Rüzgâr tüneli ilk ve kaba bir sürümdür: akışın görüntüsüne bak, kuvvetlere değil, çünkü yere bastırmayı çok az bulur.

[Ne kadarı gerçek, ayrıntısıyla](docs/real.tr.md) sayfası arabayı parça parça anlatır ve rüzgâr tünelini yayımlanmış değerlerle karşılaştırır.

## Yol haritası

| | Aşama | Durum |
|---|---|---|
| 1 | Parça kartlarıyla çalışan tek silindir | Bitti |
| 2 | Tam V6, ardından daha gerçekçisi | Bitti |
| 3 | Güç ünitesi: elektrik motoru, batarya ve soğutma | Bitti |
| 4 | Arabanın tamamı, küçük parçaları, yüzeyi ve sesi | Bitti |
| 5 | Rüzgâr tüneli; ilk, kaba sürüm | Bitti |
| 5.5 | Havanın daha ince hesabı; su, yağ, yakıt ve elektriğin akış görünümü | Planlandı |
| 6 | Atölye: ölçüleri ve oranları değiştir, son hıza ve hızlanmaya etkisini gör | Planlandı |
| 7 | Rehberli tur, uygulamayı internette açma ve telefon düzeni | Planlandı |
| 8 | Kural denetimi: dış gövdeyi FIA'nın eğri ve boşluk şartlarına göre sına, yük ve çarpışma testlerini yaklaşık hesapla | Planlandı |

## Geliştiriciler için

Bütün şekiller Three.js ile kodda üretilir; hazır 3B model ya da doku indirilmez. [Geliştiriciler için](docs/developers.tr.md) sayfasında klasörler, denetimler, ölçülen hızlar, bütün adres seçenekleri ve havayı yeniden hesaplama ile filmi yeniden çekme adımları var.

## Lisans

Bir [Ancalimon AI Lab](https://github.com/enverkorkmaz/AncalimonAILab) projesi, [MIT Lisansı](LICENSE) altında. Formula 1, FIA veya herhangi bir takımla bağlantısı yoktur.
