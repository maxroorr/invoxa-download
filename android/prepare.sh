#!/usr/bin/env bash
# Adds the native Android project (first run), copies the web app, icons and signing setup.
set -euo pipefail
cd "$(dirname "$0")"
[ -d android ] || npx cap add android
npx cap sync android
RES=android/app/src/main/res
ICON=../server/public/brand/invoxa-icon-1024.png
for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  n=${d%%:*}; s=${d##*:}
  mkdir -p $RES/mipmap-$n
  convert $ICON -resize ${s}x${s} $RES/mipmap-$n/ic_launcher.png
  cp $RES/mipmap-$n/ic_launcher.png $RES/mipmap-$n/ic_launcher_round.png
  fs=$(( s * 108 / 48 )); convert $ICON -resize ${s}x${s} -gravity center -background none -extent ${fs}x${fs} $RES/mipmap-$n/ic_launcher_foreground.png
done
mkdir -p $RES/values
cat > $RES/values/ic_launcher_background.xml <<'X'
<?xml version="1.0" encoding="utf-8"?><resources><color name="ic_launcher_background">#05100B</color></resources>
X
sed -i 's/android:label="@string\/app_name"/android:label="INVOXA"/' android/app/src/main/AndroidManifest.xml || true
# the phone only accepts an update with a higher version number: 1.5.0 -> 10500
VER=$(node -p "require('../desktop/package.json').version"); CODE=$(node -p "'$VER'.split('.').reduce((a,b)=>a*100+ +b,0)")
sed -i "s/versionCode [0-9]*/versionCode $CODE/; s/versionName \"[^\"]*\"/versionName \"$VER\"/" android/app/build.gradle
# release signing (public builds are signed again with the permanent NEXORA key before they are published: see README, Android Signing)
cat >> android/app/build.gradle <<'G'

android {
    signingConfigs {
        invoxa {
            storeFile file(System.getenv('INVOXA_KEYSTORE') ?: '../../invoxa-release.jks')
            storePassword System.getenv('INVOXA_KEYSTORE_PASS') ?: 'invoxa-nexora-2026'
            keyAlias 'invoxa'
            keyPassword System.getenv('INVOXA_KEYSTORE_PASS') ?: 'invoxa-nexora-2026'
        }
    }
    buildTypes { release { signingConfig signingConfigs.invoxa; minifyEnabled false } }
}
G

# WhatsApp sharing: a small native plugin that opens WhatsApp with the slip and PDFs attached
cp WaSharePlugin.java android/app/src/main/java/com/nexorallc/invoxa/WaSharePlugin.java
cat > android/app/src/main/java/com/nexorallc/invoxa/MainActivity.java <<'J'
package com.nexorallc.invoxa;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WaSharePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
J
MAN=android/app/src/main/AndroidManifest.xml
grep -q com.whatsapp.w4b $MAN || sed -i 's#</manifest>#    <queries><package android:name="com.whatsapp" /><package android:name="com.whatsapp.w4b" /></queries>\n</manifest>#' $MAN
grep -q com.whatsapp.w4b $MAN
# camera: scan a barcode with the phone (asked only when the scanner is opened; phones without a camera can still install it)
grep -q android.permission.CAMERA $MAN || sed -i 's#</manifest>#    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>#' $MAN
grep -q android.permission.CAMERA $MAN
