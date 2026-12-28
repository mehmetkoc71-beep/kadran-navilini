# Kadran Auto — Windows 10 / Android Studio Kurulum Rehberi

Bu proje **Capacitor 8.7.2** + **Android for Cars App Library 1.8.0** (`androidx.car.app`) kullanılarak hem Android telefon/tablet uygulamasını hem de sürüş güvenliğine uygun Android Auto şablon arayüzünü tek bir **Android Studio** projesinde (`android/`) birleştirir.

## Temel Teknik Bilgiler
- **Uygulama Adı:** `Kadran Auto`
- **Paket Adı (`applicationId` / `namespace`):** `com.mkoc.kadranauto`
- **Minimum Android Sürümü:** **Android 7.0 (`minSdkVersion = 24`)** — `ac8227l` multimedya cihazlarında sahte sürüm bilgisi (ör. Android 15.0) yerine gerçek eski Android altyapısında sorunsuz kurulup çalışır.
- **İşlemci Mimarisi (`abiFilters`):** `"armeabi-v7a"` (32-bit Naviline `ac8227l`) ve `"arm64-v8a"` (64-bit modern telefonlar)
- **Derleme / Hedef SDK:** `compileSdkVersion = 36`, `targetSdkVersion = 36` (Capacitor `8.7.2`, `@capacitor/geolocation 8.2.7` ve `androidx.car.app 1.8.0` ile çakışmasız)
- **Gradle / AGP / Kotlin / JDK:** Gradle `8.14.3`, AGP `8.13.0`, Kotlin `2.2.20`, **JDK 21**
- **1024×600 ve 2 GB RAM Optimizasyonu:** `landscape-car` düzeniyle `1024×600` yatay araç ekranında taşma yapmaz; düşük RAM'li `ac8227l` cihazlarda `backdrop-filter: blur`, 3D perspektif katmanları ve gereksiz reflow yükü hafifletildi; eski WebView sürümleri için `100vh` geri dönüşü eklendi.
- **Ekran Uyumluluğu:** Dikey ve yatay kullanım destekli (`screenOrientation="fullSensor"`), `configChanges` ile yön değişiminde WebView durumu korunur, donanım hızlandırma (`hardwareAccelerated="true"` ve `FLAG_HARDWARE_ACCELERATED`) aktiftir.
- **İzinler:** `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` (GPS donanımı `required="false"` olduğundan GPS çipi olmayan tabletlerde de kurulur).

## Korunan Özellikler
- **11 Kadran Modu:** Tüm mevcut dijital/3D kadranlar, **Navigasyon 3D** (sol küçük devir saati, orta büyük hız göstergesi, sağda dikey canlı Google Maps + yön oku + canlı trafik katmanı)
- **8 Koyu Kokpit Arka Plan Seçeneği**
- **Canlı GPS Hız Takibi & Yol Bilgisayarı** (Android'de `BridgeWebChromeClient` üzerinden otomatik konum izni akışı)
- **48 kHz / 24-bit Motor Sesi Sentezleyici & Vites Geçişleri**
- **Hava Durumu (Open-Meteo), Hız Limiti, Pusula, HUD Ayna Modu ve İstatistikler**

## Önemli: Android Auto Uyumluluğu ve Teknik Sınırlar (Dürüst Bildirim)
- **Telefon Arayüzünün Birebir Aynısı Mümkün mü?** Hayır. Google, güvenlik politikaları gereği Android Auto ekranında `WebView`, React/HTML arayüzü, serbest ekran yansıtma veya anlık güncellenen özel 3D hız/devir kadranı çalıştırılmasına teknik olarak izin vermez.
- **Sahte Kategori / Sahte Yansıtma Yoktur:** Uygulama desteklenmeyen bir kategoriye (`NAVIGATION` veya `IOT`) ya da sahte ekran yansıtma yapısına kaydedilmemiştir. Gerçek **Open-Meteo** hava durumu ve sürüş güvenliği özelliğine dayalı olarak resmi **`androidx.car.app.category.WEATHER`** (`minCarApiLevel = 7`) altındadır.
- **Resmi Yöntemlerle En Yakın Kokpit Görünümü:** Basit metin kartları yerine **Android for Cars App Library 1.8.0** şablonları (`GridTemplate`, `PaneTemplate`, `ListTemplate`) üzerinde Kadran Auto'nun koyu metalik renk paletini (`#060709`, `#0EA5E9`, `#10B981`, `#F59E0B`, `#F43F5E`), dairesel ibre/kadran halkalarını ve pusula çizimini üreten **`CarGaugeRenderer`** eklendi:
  - **`CockpitGridScreen` (`GridTemplate` — Ana Ekran):** 6 adet koyu metalik dairesel kadran kartı (`Sıcaklık`, `Rüzgar`, `Nem`, `Hissedilen/Saatlik`, `Yol Güvenliği` ve seyrek yenilemeli `Pusula & Konum`).
  - **`WeatherConditionScreen` (`PaneTemplate` — Detay):** Üçlü koyu kokpit paneli görseli (`Rüzgar • Sıcaklık • Nem` + durum şeridi), en fazla 4 satır ve 2 düğme.
  - **`HourlyForecastScreen` (`ListTemplate` — Saatlik):** Her satırda özel renkli dairesel sıcaklık/yağış mini-kadranı (en fazla 6 satır).
  - **`LocationSummaryScreen` (`PaneTemplate` — Konum):** Kadran Auto pusula tasarımına uyumlu dairesel pusula görseli, rakım, yön ve GPS doğruluğu (sürüş güvenliği kuralları gereği en az **5 saniye** aralıklarla yenilenir; anlık hız kadranı değildir).
- **Canlı Hız Kadranı ve Google Maps:** 11 adet orijinal 3D kadran, **Navigasyon 3D**, canlı trafik haritası, devir saatleri ve 48 kHz motor sesleri değiştirilmeden yalnızca **telefon/tablet ekranında** (`MainActivity`) çalışır.

## Proje Yapısı
- `android/` — Android Studio'da doğrudan açılacak **tek birleşik** proje (`com.mkoc.kadranauto`)
  - `settings.gradle`, `build.gradle`, `gradle.properties`, `variables.gradle`
  - `gradlew`, `gradlew.bat`, `gradle/wrapper/`
  - `capacitor-modules/` — Node/npm gerektirmeden doğrudan derlenen birebir Capacitor `8.7.2` ve `@capacitor/geolocation 8.2.7` modülleri
  - `app/build.gradle`, `app/proguard-rules.pro`
  - `app/src/main/AndroidManifest.xml`
  - `app/src/main/assets/public/` — Değiştirilmemiş en güncel telefon web uygulaması dosyaları
  - `app/src/main/java/com/mkoc/kadranauto/MainActivity.java` — Ana uygulama (yatay/dikey, ekran açık kalma korumalı)
  - `app/src/main/java/com/mkoc/kadranauto/car/` — Resmi Android for Cars App Library servisi, koyu kokpit çizim motoru ve ekranları (`KadranCarAppService`, `KadranCarSession`, `CarGaugeRenderer`, `CockpitGridScreen`, `CarWeatherRepository`, `WeatherConditionScreen`, `HourlyForecastScreen`, `LocationSummaryScreen`)
  - `app/src/main/res/` — İkonlar, açılış ekranları, temalar, `strings.xml`, `automotive_app_desc.xml`, `file_paths.xml`
- `src/`, `public/`, `package.json`, `capacitor.config.json`, `vite.config.ts`, `tsconfig.json`, `index.html` — Web uygulamasının tam kaynak kodları

## Windows 10 + Android Studio ile APK Oluşturma
1. `kadran-auto-android.zip` dosyasını Windows 10'da kısa bir klasör yoluna çıkartın (ör. `C:\Projeler\KadranAuto`). Türkçe karakter ve çok uzun klasör yollarından kaçının.
2. **Android Studio**'yu açın ve **Open** diyerek **`android`** klasörünü seçin (`C:\Projeler\KadranAuto\android`).
3. İlk açılışta ayarları doğrulayın:
   - **Gradle JDK:** `JDK 21` (**File → Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK**)
   - **Android SDK:** `Android 16 (API 36)` (**File → Settings → Languages & Frameworks → Android SDK → SDK Platforms**)
4. İnternet bağlantısı açıkken Gradle senkronizasyonunun tamamlanmasını bekleyin.
5. Menüden **Build > Generate App Bundles or APKs > Generate APKs** seçeneğine tıklayın.
6. Oluşan APK konumu: `android\app\build\outputs\apk\debug\app-debug.apk`

## Google Maps Notu (Web Kaynak Kodundan Yeniden Derleme Yaparsanız)
- `android/app/src/main/assets/public/` içinde en güncel derlenmiş arayüz hazır gelir.
- İleride web kaynak kodlarını (`src/`) değiştirip `npm install && npm run build` çalıştırmak isterseniz, canlı Google Maps haritasının çalışması için proje kökünde `.env.local` dosyasına `VITE_GOOGLE_MAPS_API_KEY="ANAHTARINIZ"` ekleyip ardından `dist/` içeriğini `android/app/src/main/assets/public/` içine kopyalayın (veya `npm run cap:sync` sonrası `android/variables.gradle` içindeki `minSdkVersion = 24` ve `android/app/capacitor.build.gradle` içindeki `JavaVersion.VERSION_21` ayarlarını koruyun).

## Yaygın Derleme Sorunları ve Çözümleri
- **`Unsupported class file major version` / `Invalid Gradle JDK`:** Gradle JDK'yı **21** seçip **Sync Project with Gradle Files** yapın.
- **`Failed to find target with hash string 'android-36'`:** SDK Manager üzerinden **Android 16 (API 36)** paketini yükleyin.
- **Capacitor modül hatası:** `android/settings.gradle`, `node_modules` bulunmadığında otomatik olarak `android/capacitor-modules/` klasöründeki kopyaları kullanır. Eski önbelleği temizlemek için **File → Invalidate Caches... → Invalidate and Restart** uygulayın.
- **`local.properties`:** ZIP içine makineye özel `local.properties` dahil edilmemiştir; Android Studio projeyi açtığında Windows SDK yolunuza göre otomatik oluşturur.

## Android Auto Desktop Head Unit (DHU) Testi
1. Android Studio SDK Manager → **SDK Tools → Android Auto Desktop Head Unit Emulator** paketini kurun.
2. Telefonda **Ayarlar → Android Auto → Sürüm** alanına 10 kez dokunarak geliştirici ayarlarını açın; **Bilinmeyen kaynaklar** ve **Head unit sunucusunu başlat** seçeneklerini etkinleştirin.
3. Komut satırında çalıştırın:
   ```bat
   adb forward tcp:5277 tcp:5277
   desktop-head-unit.exe
   ```
4. Telefonda **Kadran Auto** uygulamasını açıp konum iznini verin; ardından DHU ekranında **Kadran Auto** şablon arayüzünü test edin.
