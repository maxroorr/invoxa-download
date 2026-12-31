set -x
adb install t/old.apk; adb shell dumpsys package com.nexorallc.invoxa | grep -m1 versionName
curl -sSL -o new.apk https://github.com/maxroorr/invoxa-download/releases/latest/download/INVOXA-Android.apk
echo "APKUPDATE $(adb install -r new.apk 2>&1 | tail -1) $(adb shell dumpsys package com.nexorallc.invoxa | grep -m1 versionName)"
adb logcat -c; adb shell am start -n com.nexorallc.invoxa/.MainActivity; sleep 25
adb exec-out screencap -p > s.png; convert s.png -resize 400x -quality 70 s.jpg; base64 -w1000 s.jpg | sed 's/^/IMG apk /'
echo "APKRUN pid=$(adb shell pidof com.nexorallc.invoxa) crashes=$(adb logcat -d | grep -c 'FATAL EXCEPTION')"
