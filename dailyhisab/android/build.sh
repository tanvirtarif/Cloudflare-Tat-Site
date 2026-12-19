#!/usr/bin/env bash
# DailyHisab Android APK build (no Gradle; Android SDK build-tools only)
# Needs: JDK 17+, Android SDK platform 23 + build-tools (aapt, dx, zipalign, apksigner)
#   Ubuntu: sudo apt install android-sdk-build-tools android-sdk-platform-23 apksigner zipalign
# Usage: ./android/build.sh path/to/dailyhisab.keystore   → android/build/dailyhisab.apk
# Keystore password comes from $KS_PASS (default "android"). Never commit the keystore.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
SDK="${ANDROID_SDK:-/usr/lib/android-sdk}"
BT="${BUILD_TOOLS:-$(ls -d "$SDK"/build-tools/*/ | grep -v debian | sort -V | tail -1)}"
BT="${BT%/}"
PLATFORM="${ANDROID_JAR:-$SDK/platforms/android-23/android.jar}"
KEYSTORE="${1:-${KEYSTORE:-$HERE/debug.keystore}}"
KS_PASS="${KS_PASS:-android}"
OUT="${OUT_DIR:-$HERE/build}"

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/assets/www"

# 1) web app → assets (admin pages are left out of the phone app)
( cd "$ROOT" && cp -r index.html manifest.webmanifest css js fonts icons "$OUT/assets/www/" )
rm -f "$OUT/assets/www/js/admin.js"

# 2) resources (R.java)
"$BT/aapt" package -f -m -J "$OUT/gen" -M "$HERE/AndroidManifest.xml" -S "$HERE/res" -I "$PLATFORM"

# 3) Java
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$PLATFORM" -classpath "$PLATFORM" -d "$OUT/classes" \
  "$OUT"/gen/com/tanvirtarif/dailyhisab/R.java "$HERE"/src/com/tanvirtarif/dailyhisab/*.java

# 4) DEX (build-tools dx, or Ubuntu's dalvik-exchange)
DX="$BT/dx"; [ -x "$DX" ] || DX="$(command -v dx || command -v dalvik-exchange)"
"$DX" --dex --min-sdk-version=21 --output="$OUT/classes.dex" "$OUT/classes"

# 5) package
"$BT/aapt" package -f -M "$HERE/AndroidManifest.xml" -S "$HERE/res" -A "$OUT/assets" \
  -I "$PLATFORM" -F "$OUT/unsigned.apk"
( cd "$OUT" && "$BT/aapt" add unsigned.apk classes.dex >/dev/null )

# 6) zipalign + sign
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -alias dailyhisab -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=DailyHisab, O=Tanvir Tarif, C=BD" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --ks-key-alias dailyhisab --out "$OUT/dailyhisab.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify "$OUT/dailyhisab.apk"
echo "APK: $OUT/dailyhisab.apk"
