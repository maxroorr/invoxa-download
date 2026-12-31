set -x
adb install -r inv.apk
if [ "$1" = stub ]; then adb install -r stub.apk; fi
adb shell dumpsys package com.nexorallc.invoxa | grep -i camera | head -2; adb shell pm grant com.nexorallc.invoxa android.permission.CAMERA && echo CAMERA-GRANTED
adb shell am force-stop com.nexorallc.invoxa
adb logcat -c; adb shell am start -n com.nexorallc.invoxa/.MainActivity; sleep 15
P=$(adb shell pidof com.nexorallc.invoxa | tr -d '\r'); adb forward tcp:9444 localabstract:webview_devtools_remote_$P
(sleep 14; adb exec-out screencap -p > /dev/null) & node t/and.mjs $1 || true
adb exec-out screencap -p | convert - -resize 360x -quality 60 $1.jpg; echo "IMG and-$1 $(base64 -w0 $1.jpg)"
adb shell dumpsys activity activities | grep -E "ResumedActivity" | head -3
adb logcat -d | grep -E "STUBWA|AndroidRuntime" | head -20
