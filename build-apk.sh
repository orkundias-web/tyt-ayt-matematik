#!/usr/bin/env bash
set -euo pipefail

# TYT AYT Matematik - Tek Komutla Android Debug APK Derleme Scripti
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=========================================="
echo "  TYT AYT Matematik - Android APK Derleme "
echo "=========================================="

# 1. Temel arac ve klasor kontrolleri
for cmd in node npm java; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[HATA] '$cmd' bulunamadi. Lutfen Node.js (18+) ve JDK 17+ kurulu oldugundan emin olun."
    exit 1
  fi
done

if [ ! -d "www" ] || [ ! -f "www/index.html" ]; then
  echo "[HATA] 'www/index.html' bulunamadi. Web dosyalarinizin 'www/' klasorunde oldugundan emin olun."
  exit 1
fi

# Android SDK kontrolu (uyari ver, local.properties varsa yine de devam et)
if [ -z "${ANDROID_HOME:-}" ] && [ -z "${ANDROID_SDK_ROOT:-}" ]; then
  if [ -d "$HOME/Android/Sdk" ]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
    export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
  elif [ -d "$HOME/Library/Android/sdk" ]; then
    export ANDROID_HOME="$HOME/Library/Android/sdk"
    export ANDROID_SDK_ROOT="$HOME/Library/Android/sdk"
  else
    echo "[UYARI] ANDROID_HOME veya ANDROID_SDK_ROOT tanimli degil."
    echo "        Android Studio kuruluysa SDK yolunu ortam degiskeni olarak ekleyin."
  fi
fi

# 2. npm bagimliliklarini yukle
if [ ! -d "node_modules" ]; then
  echo "[1/4] Bagimliliklar yukleniyor (npm install)..."
  npm install
else
  echo "[1/4] node_modules mevcut, npm install atlandi."
fi

# 3. Android platformunu ekle (yoksa)
if [ ! -d "android" ]; then
  echo "[2/4] Android projesi olusturuluyor (npx cap add android)..."
  npx cap add android
else
  echo "[2/4] android/ klasoru mevcut."
fi

# 4. Web varliklarini Android projesine senkronize et
echo "[3/4] www/ klasoru Android projesine senkronize ediliyor..."
npx cap sync android

# 5. Debug APK derle
echo "[4/4] app-debug.apk derleniyor (./gradlew assembleDebug)..."
cd android
chmod +x ./gradlew
./gradlew assembleDebug
cd "$SCRIPT_DIR"

APK_SOURCE="android/app/build/outputs/apk/debug/app-debug.apk"
APK_COPY="tyt-ayt-matematik-debug.apk"

if [ -f "$APK_SOURCE" ]; then
  cp "$APK_SOURCE" "$APK_COPY"
  echo ""
  echo "=========================================="
  echo "  DERLEME BASARILI!"
  echo "  Orijinal APK : $APK_SOURCE"
  echo "  Kopya APK    : $APK_COPY"
  echo "=========================================="
else
  echo "[HATA] Derleme tamamlandi ancak APK dosyasi bulunamadi: $APK_SOURCE"
  exit 1
fi
