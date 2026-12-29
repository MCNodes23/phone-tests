# Opens Chrome once, so its welcome screen does not close the test's tab later.
echo "_ --disable-fre --no-first-run --no-default-browser-check" > flags
adb push flags /data/local/tmp/chrome-command-line
adb shell chmod 644 /data/local/tmp/chrome-command-line
# Android 13 and later: without this Chrome opens with a question about notifications.
adb shell pm grant com.android.chrome android.permission.POST_NOTIFICATIONS || true
adb shell am set-debug-app --persistent com.android.chrome
# "small" is a cheap phone: 360 by 640 points.
if [ "$SIZE" = small ]; then
  adb shell wm size 720x1280
  adb shell wm density 320
fi
adb shell am start -W -a android.intent.action.VIEW -d about:blank com.android.chrome
sleep 12
adb exec-out screencap -p > out/00-chrome-starts.png
adb shell am force-stop com.android.chrome
