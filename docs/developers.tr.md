# Geliştiriciler için

[README'ye dön](../README.tr.md) · [English](developers.md)

## Ne nerede?

| Klasör | İçinde ne var? |
|---|---|
| `src/core` | Ölçüler, hareket, parça yazıları, ses ve kayıtlı hava akışı. Hiçbir çizim kitaplığını kullanmaz; birimler, eksenler ve işlevler [sözleşmesinde](../src/core/CONTRACT.md) yazar (İngilizce) |
| `src/view` | Şekiller, malzemeler ve ekrandaki her şey; Three.js ile çizilir |
| `src/assets/tunnel` | Hesaplanmış hava akışı, kanat konumu başına 1,5 MB; tünel açılınca yüklenir |
| `tests` | Hareket, FIA sınırları ve çizilen yüzeylerde ölçülen boşluklar |
| `tools` | Gerçek tarayıcıda denetim, hız ölçümü, resimler; akış çözücüsü `tools/tunnel` içinde |

Bütün şekiller kodla üretilir; hazır 3B model ya da doku indirilmez. GLB dosyası metre ölçüsündedir; o anki duruştaki şekilleri, parça adlarını ve temel malzemeleri içerir. Hareket ve ince yüzey dokusu içinde yoktur.

## Hız

1280x720'de, sınırsız, motor çalışırken saniyedeki kare sayısı; her biri tek ölçüm:

| | GTX 1050 | Intel HD 630 |
|---|---|---|
| Tüm araba | 250 | 36 |
| Tek parça | 332 | 220 |
| Rüzgâr tüneli | 228 | 35 |
| Dış gövdesiz | 139 | 31 |
| Ortadan kesik | 120 | 24 |
| Güç ünitesi | 185 | 45 |

Sayılar ölçümden ölçüme değişir, ekran kartı ısınınca düşer. Intel kartta görüntü ayrıca yaklaşık beş saniyede bir, bir saniyeye varan sürelerle yavaşladı, krank dururken bile; nedeni bilinmiyor. Durdurulmuş motor bir şey değişmedikçe yeniden çizilmez, ekran kartını yormaz.

## Denetle

    npm test                  # hareket, FIA sınırları, boşluklar ve kayıtlı hava akışı
    npm run build             # internete konacak sürümü dist klasörüne yazar

Şunlar uygulamayı Chrome'da kullanır, `npm run dev` açık olmalıdır. Hızlı ekran kartını kendileri ister:

    node tools/check.mjs      # bütün uygulamayı dolaşır
    node tools/gpu.mjs        # aynısını rafa kaldırılan WebGPU görünümü için yapar
    node tools/speed.mjs "?model=v6"   # sınırsız kare hızı; PLAIN=1 değişkeniyle Chrome'un seçtiği kartı kullanır
    node tools/hidden.mjs     # motor kapalıyken hangi parçalar hiç görünmüyor
    node tools/docs.mjs       # docs içindeki resimlerin hepsini ya da adı verilenleri yeniden çeker
    node tools/look.mjs hero "?deg=60&view=hero"   # shots/hero.png dosyasını kaydeder

## Havayı yeniden hesapla

WebGPU destekli bir ekran kartı ve açık bir `npm run dev` gerekir. GTX 1050'de bir kanat konumu, kart soğusun diye verilen molalarla birlikte yaklaşık 12 dakika sürdü.

    node tools/tunnel/trial.mjs              # çözücüyü küp, küre ve kanatla dener
    node tools/tunnel/car.mjs shots/tunnel   # çizilen arabaya rüzgâr üfler, iki kanat konumunda
    node tools/tunnel/pack.mjs shots/tunnel  # sonucu uygulamanın yüklediği dosyalara çevirir

`QUICK=1` ortam değişkeniyle ikinci satır 20 mm'lik kutularla kaba bir deneme yapar.

## Filmi çek

Uygulamanın 74 saniyelik, İngilizce filmi: araç parçalarına ayrılır, krank milinden dışa doğru yeniden kurulur ve rüzgâr tüneline girer. `npm run dev`, [ffmpeg](https://ffmpeg.org) ve `numpy` ile `scipy` kurulu bir Python ister.

    node tools/film/make.mjs               # filmin tamamı, shots/film/apex-atelier.mp4 dosyasına
    node tools/film/make.mjs words join    # hazır görüntülerin üstüne yalnızca yeni yazılar

`FPS=2` hızlı bir ön izleme, `FPS=60` daha akıcı bir film verir; `WORKERS=3` aynı anda üç tarayıcıda çizer. Her parçanın ne zaman ve nereden geldiği ile kamera, `tools/film/film.js` dosyasının başındaki listelerdedir; yazılar `words.js`, ses `sound.py` ve `engine.py` içindedir.

## Adres seçenekleri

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
| `housing=0`, `cooling=0`, `flame=0` | Motor gövdesini, soğutmayı, yanmayı gizler (kapalı motorda: ateşlenen silindirin bobin kapağındaki ışığı) |
| `tunnel=1` | Rüzgâr tünelini açar |
| `smoke`, `smokeAt` | Tünelde: `all`, `row` veya `level`; sıranın yeri 0-1 |
| `colour` | Tünelde: `smoke`, `speed` veya `press` |
| `lang`, `clean=1` | `en` veya `tr`; kumandaları gizler |
| `view` | Kameranın yeri, aşağıda |

- Araba: `hero`, `front`, `rear`, `side`, `top`, `nose`, `cockpit`, `pod`, `engine`, `gearbox`, `differential`, `wheel`, `brakeLines`, `rearBrakes`, `tail`
- Güç ünitesi: `hero`, `front`, `rear`, `side`, `top`, `battery`, `motor`, `cooling`
- V6: `hero`, `front`, `rear`, `side`, `top`, `turbo`, `header`, `gears`, `bank`
- Silindir: `hero`, `front`, `crown`, `train`, `crank`, `chamber`

## Rafa kaldırılan WebGPU görünümü

`?renderer=webgpu` aynı modeli WebGPU ile çizer: temas gölgeleri, parçalar arası yansımalar ve daha durgun kenarlar. Bedeline göre az kazandırdı; bu yüzden düğmesi, rüzgâr tüneli ve 4.6 aşamasının yüzeyleri yoktur. `?fx=base` efektlerini kapatır, `?fx=ao,ssr,bloom` seçer.
