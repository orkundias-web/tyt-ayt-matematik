# TYT AYT Matematik — Android APK Derleme ve Kurulum Rehberi

Bu paket, `www/` klasöründeki web uygulamasını Android telefonunuza uygulama olarak kurmanız için 3 pratik yöntem sunar. Bilgisayarınızda Android Studio yoksa **Yöntem 1** veya **Yöntem 3** ile dakikalar içinde kurulum yapabilirsiniz.

---

## Yöntem 1: En Hızlı — PWABuilder ile Android Studio Kurmadan APK Üretme

Hiçbir geliştirici aracı kurmadan, tarayıcı üzerinden imzalı Android APK alabilirsiniz.

1. **`www/` klasörünü ücretsiz yayınlayın** (ikisi de HTTPS verir):
   - **Netlify Drop (En kolayı):** [app.netlify.com/drop](https://app.netlify.com/drop) sayfasını açın ve `www/` klasörünü sürükleyip bırakın. Size `https://....netlify.app` şeklinde bir adres verilir.
   - **GitHub Pages:** Yeni bir GitHub deposu açıp `www/` içeriğini yükleyin, **Settings → Pages** bölümünden yayınlayın.
2. **PWABuilder'ı açın:** [pwabuilder.com](https://www.pwabuilder.com) adresine gidin, yayınladığınız `https://...` adresini yapıştırın ve **Start** butonuna tıklayın.
3. **APK paketini oluşturun:** Analiz bitince **Package For Stores → Android (TWA) → Generate Package** adımlarını izleyin ve inen `.zip` dosyasını açın.
4. **Telefona kurun:** Arşiv içindeki `.apk` dosyasını Android telefonunuza aktarın, dokunun ve *"Bilinmeyen kaynaklardan yükleme"* iznini onaylayarak kurun.

---

## Yöntem 2: Capacitor ile Yerel APK Derleme

İnternetten bağımsız (offline) tam yerel APK üretmek için bilgisayarınızda **Node.js 18+**, **JDK 17** ve **Android Studio (Android SDK)** kurulu olmalıdır.

### Tek Komutla Derleme (macOS / Linux / Git Bash)

```bash
chmod +x build-apk.sh
./build-apk.sh
```

> Alternatif olarak `npm run build:apk` komutunu da çalıştırabilirsiniz.

### Adım Adım Manuel Derleme (Windows / macOS / Linux)

```bash
npm install && npx cap add android && npx cap sync && cd android && ./gradlew assembleDebug
```

*(Windows PowerShell / CMD kullanıyorsanız son kısımda `./gradlew` yerine `.\gradlew.bat assembleDebug` yazın.)*

### Çıktı Dosyası ve Telefona Kurulum

- Üretilen APK yolu: `android/app/build/outputs/apk/debug/app-debug.apk`
- `build-apk.sh` kullanıldıysa ayrıca proje köküne `tyt-ayt-matematik-debug.apk` olarak kopyalanır.
- Dosyayı USB veya dosya paylaşımı ile telefonunuza gönderip dokunarak kurabilirsiniz.
- `www/` içinde değişiklik yaptığınızda tekrar derlemek için `npm run sync:android` ardından `./gradlew assembleDebug` çalıştırmanız yeterlidir.

### Sık Karşılaşılan Hatalar

- **SDK bulunamadı:** Android Studio → **Settings → Languages & Frameworks → Android SDK** yolunu `ANDROID_HOME` ortam değişkeni olarak ekleyin.
- **Java sürüm hatası:** Capacitor 6 için **JDK 17** gerekir; `java -version` çıktısının 17 olduğundan emin olun.

---

## Yöntem 3: Anında Kullanım — Android Chrome "Ana Ekrana Ekle" (PWA)

APK derlemeden uygulamayı 10 saniyede telefonunuza tam ekran uygulama gibi ekleyebilirsiniz:

1. Uygulamanın yayınlandığı bağlantıyı (ör. Netlify veya GitHub Pages adresi) Android telefonunuzda **Google Chrome** ile açın.
2. Sağ üstteki **üç nokta (⋮)** menüsüne dokunun.
3. **"Ana ekrana ekle"** veya **"Uygulamayı yükle"** seçeneğine dokunup onaylayın.
4. Uygulama simgesi ana ekranınıza gelir ve tarayıcı çubuğu olmadan tam ekran çalışır.
