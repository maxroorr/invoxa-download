set -x
adb install -r inv.apk
if [ "$1" = stub ]; then adb install -r stub.apk; fi
adb shell am force-stop com.nexorallc.invoxa
adb logcat -c; adb shell am start -n com.nexorallc.invoxa/.MainActivity; sleep 15
P=$(adb shell pidof com.nexorallc.invoxa | tr -d '\r'); adb forward tcp:9444 localabstract:webview_devtools_remote_$P
node t/and.mjs || true
adb exec-out screencap -p > shot-$1.png
adb shell dumpsys activity activities | grep -E "ResumedActivity" | head -3
adb logcat -d | grep -E "STUBWA|AndroidRuntime" | head -20
