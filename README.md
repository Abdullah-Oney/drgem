# Highway Drive Pro — Profesyonel 3D Web Tabanlı Otoyol Sürüş Simülatörü

**Highway Drive Pro**, Three.js ve WebGL tabanlı, doğrudan tarayıcıda çalışan (masaüstü + mobil uyumlu), gerçek zamanlı 3D dikiz aynalarına, araç içi kokpite, canlı gösterge paneline, akıllı otoyol trafiğine ve fizik tabanlı sürüş dinamiğine sahip modüler bir otoyol sürüş simülatörüdür.

---

## Özellikler Özeti

- **Yalnızca Araç İçi Sürüş Kamerası:** Sürücü koltuğundan ön cam, kaput, çok katmanlı torpido, havalandırma menfezleri, kapı içleri, A sütunları, güneşlikler ve 1:1 senkronize dönen 3D direksiyon.
- **3 Adet Gerçek Zamanlı 3D Dikiz Aynası:** Sol ayna, sağ ayna ve iç dikiz aynası ayrı `PerspectiveCamera` ve `WebGLRenderTarget` kullanarak arkadaki gerçek 3D trafiği doğru yatay ayna yansımasıyla canlı gösterir.
- **Canlı Gösterge Paneli ve Multimedya Ekranı:** Hız göstergesi (0–240 km/s), devir saati (RPM), 6 ileri otomatik vites göstergesi (`D1–D6`), yakıt göstergesi, kilometre sayacı, sinyal/dörtlü/far/fren/motor/emniyet kemeri uyarı lambaları.
- **Gerçekçi Sürüş ve Çarpışma Fiziği:** Hıza duyarlı direksiyon, otomatik merkezleme, kademeli gaz/fren, aerodinamik sürüklenme, motor freni, gövde salınımı (pitch/roll), bariyer ve araç çarpışmalarında iç içe geçmeyi önleyen (non-penetration) momentum aktarımı ve hasar hesaplaması.
- **Akıllı 3 Şeritli Otoyol Trafiği:** 6 farklı araç tipi (Sedan, Hatchback, SUV, Sport Coupe, Ticari Van, Kamyonet), takip mesafesi kontrolü, fren lambaları, sinyalli şerit değiştirme ve sonsuz segment geri dönüşümü.
- **Tam Çalışan Araç Kontrolleri:** Sol/sağ sinyal, dörtlü flaşör, kısa/uzun far (gerçek SpotLight aydınlatma), korna, çok kademeli silecekler (gelecek yağmur sistemi için `rainClearFactor` altyapısı hazır), el freni.
- **Web Audio API Ses Motoru:** RPM'e bağlı motor sesi, rölanti, gaz bırakma, lastik/asfalt sesi, rüzgar, omuz şeridi titreşim sesi, fren, çift tonlu korna, mekanik sinyal rölesi ve çarpışma sesi.
- **Masaüstü + Mobil + Gamepad Desteği:** Klavye, Gamepad API, dokunmatik döner direksiyon veya yön butonları, basılı tutulabilir gaz/fren pedalları ve yatay ekran yönlendirmesi.

---

## Proje Klasör Yapısı

```text
highway-driving-simulator/
├── index.html                  # Ana giriş sayfası, HUD ve ayarlar arayüzü
├── package.json                # Proje meta verileri ve yardımcı komutlar
├── README.md                   # Kurulum, kullanım ve geliştirme rehberi
├── public/
│   ├── models/                 # İleride eklenecek özel .glb/.gltf modeller
│   ├── textures/               # İleride eklenecek özel kaplama dosyaları
│   ├── audio/                  # İleride eklenecek özel ses dosyaları
│   └── fonts/                  # İleride eklenecek özel yazı tipleri
├── src/
│   ├── main.js                 # Uygulama başlatıcı ve yükleme akışı
│   ├── style.css               # Modern masaüstü/mobil arayüz stilleri
│   ├── assets/
│   │   └── ProceduralTextures.js # PBR asfalt, deri, karbon, tabela ve çevre dokuları
│   ├── audio/
│   │   └── AudioManager.js     # Web Audio API gerçek zamanlı ses motoru
│   ├── camera/
│   │   └── DriverCamera.js     # Doğal ivme/fren/sarsıntı tepkili sürücü kamerası
│   ├── controls/
│   │   └── InputManager.js     # Klavye, dokunmatik direksiyon/pedal ve Gamepad yöneticisi
│   ├── game/
│   │   ├── Config.js           # Yol, araç, tuş, grafik, ayna ve ışık ön ayarları
│   │   └── GameEngine.js       # Ana oyun döngüsü ve tüm sistemlerin orkestrasyonu
│   ├── mirrors/
│   │   └── MirrorSystem.js     # 3 kameralı gerçek zamanlı dikiz aynası sistemi
│   ├── missions/
│   │   └── MissionManager.js   # Modüler görev ve puanlama sistemi
│   ├── physics/
│   │   ├── VehiclePhysics.js   # Motor, şanzıman, direksiyon, ağırlık transferi fiziği
│   │   └── CollisionSystem.js  # Araç-araç ve araç-bariyer çarpışma fiziği
│   ├── road/
│   │   └── HighwayManager.js   # Sonsuz 3 şeritli otoyol segment yöneticisi
│   ├── settings/
│   │   └── SettingsManager.js  # LocalStorage destekli canlı ayar yöneticisi
│   ├── traffic/
│   │   ├── TrafficVehicle.js   # 6 farklı 3D trafik aracı modeli ve ışık durumu
│   │   └── TrafficManager.js   # Trafik yapay zekâsı, sollama ve nesne havuzu
│   ├── ui/
│   │   ├── HUDManager.js       # Gösterge şeridi, görev kartı, uyarılar ve bildirimler
│   │   └── SettingsModal.js    # Ayarlar penceresi bağlantıları
│   └── vehicle/
│       ├── DashboardCanvas.js  # Yüksek çözünürlüklü canlı gösterge paneli dokusu
│       └── PlayerCar.js        # 3D kokpit, direksiyon, aynalar, silecek ve farlar
└── tests/
    └── physics-and-systems.test.mjs # Otomatik fizik, çarpışma ve görev testleri
```

---

## Kurulum ve Bilgisayarda Çalıştırma

Proje modern ES Modülleri kullanır; tarayıcı güvenlik politikaları (CORS) nedeniyle `index.html` dosyasını doğrudan çift tıklamak yerine **yerel bir HTTP sunucusu** ile açmanız gerekir.

### Yöntem 1 — Node.js ile Hızlı Başlatma (Önerilen)
Proje klasöründe terminal açın:
```bash
npm run dev
```
Ardından tarayıcıda şu adresi açın: `http://localhost:5173`

*(Alternatif olarak Vite ile geliştirme/paketleme yapmak isterseniz önce `npm install`, ardından `npm run vite` veya üretim derlemesi için `npm run build` çalıştırabilirsiniz.)*

### Yöntem 2 — Python ile (Kurulum Gerektirmez)
Bilgisayarınızda Python 3 varsa proje klasöründe şu komutu çalıştırın:
```bash
python -m http.server 8080
```
Tarayıcıda `http://localhost:8080` adresine gidin.

### Yöntem 3 — VS Code Live Server
VS Code ile `highway-driving-simulator` klasörünü açın, `index.html` dosyasına sağ tıklayıp **"Open with Live Server"** seçin.

### Otomatik Testleri Çalıştırma
Node.js 18+ yüklüyse fizik, çarpışma ve görev testlerini şu komutla çalıştırabilirsiniz:
```bash
npm test
```

---

## Kendi İnternet Sitenize Yükleme (Deployment)

Proje tamamen statik dosya yapısındadır (`index.html` + `src/` + `public/`). Herhangi bir backend gerektirmez:

1. **cPanel / FTP / Paylaşımlı Hosting:** `highway-driving-simulator` klasörünün içindeki tüm dosyaları `public_html/oyun/` (veya ana dizine) yükleyin. Doğrudan `https://siteniz.com/oyun/` adresinden oynanabilir.
2. **Netlify / Vercel / Cloudflare Pages / GitHub Pages:** Klasörü doğrudan sürükleyip bırakın veya Git reponuza bağlayın.
3. **%100 Çevrimdışı / Harici CDN Olmadan Kullanım (İsteğe Bağlı):**
   Varsayılan `index.html` yalnızca `three` çekirdek kütüphanesini jsDelivr CDN üzerinden yükler (tüm modeller, dokular ve sesler yerel prosedüreldir). CDN bağlantısını tamamen kaldırmak isterseniz:
   - `npm install` çalıştırın.
   - `node_modules/three/build/three.module.js` dosyasını `public/vendor/three.module.js` konumuna kopyalayın.
   - `index.html` içindeki `importmap` satırını `"three": "./public/vendor/three.module.js"` olarak güncelleyin (veya `npm run build` ile tek paket üretin).

---

## Klavye Kontrolleri

| Tuş | İşlev |
| --- | --- |
| `W` / `↑` | Gaz |
| `S` / `↓` | Fren |
| `A` / `←` | Sola Direksiyon |
| `D` / `→` | Sağa Direksiyon |
| `Q` | Sol Sinyal |
| `E` | Sağ Sinyal |
| `H` | Dörtlü Flaşör |
| `L` | Farlar (Kapalı → Kısa Far → Uzun Far) |
| `K` | Korna |
| `R` | Silecekler (Kapalı → Normal → Hızlı) |
| `Space` | El Freni / Yardımcı Fren |
| `Esc` / `P` | Ayarlar / Duraklat |

---

## Özelleştirme ve Genişletme Rehberi

- **Tuş Atamalarını Değiştirme:** `src/game/Config.js` içindeki `DEFAULT_KEYBINDINGS` nesnesini düzenleyin.
- **Grafik, Ayna ve Işık Ayarları:** `src/game/Config.js` içindeki `GRAPHICS_PRESETS`, `MIRROR_PRESETS` ve `LIGHTING_THEMES` tablolarından piksel oranı, gölge çözünürlüğü, sis mesafesi, trafik sayısı ve ayna yenileme sıklığını özelleştirebilirsiniz.
- **Yeni Trafik Aracı Ekleme:** `src/traffic/TrafficVehicle.js` içindeki `VEHICLE_ARCHETYPES` dizisine yeni bir araç tanımı (`type`, `width`, `length`, `height`, `minSpeedKmh`, `maxSpeedKmh`, `colors`, `allowedLanes`) ekleyin ve `buildMesh()` içine istediğiniz gövde geometrisini veya `.glb` yükleyicisini bağlayın.
- **Oyuncu Aracını Değiştirme / Geliştirme:** `src/vehicle/PlayerCar.js` içindeki `buildCockpit()` metodunu düzenleyebilir, `src/game/Config.js` içindeki `PLAYER_CAR_SPEC` değerlerinden motor gücü, vites oranları, fren kuvveti ve maksimum hızı ayarlayabilirsiniz.
- **Yeni Görev Ekleme:** `src/missions/MissionManager.js` içindeki `MISSIONS` dizisine yeni bir görev nesnesi eklemeniz yeterlidir; arayüz otomatik olarak yeni görevi listeler.
