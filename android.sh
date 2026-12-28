# Opens Chrome once, so its welcome screen does not close the test's tab later.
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
