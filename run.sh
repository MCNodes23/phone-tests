# Starts Appium, waits until it answers, then walks the site on the phone.
mkdir -p out
[ "$PLATFORM" = android ] && bash android.sh
npx appium --allow-insecure "uiautomator2:chromedriver_autodownload" > out/appium.log 2>&1 &
for i in $(seq 60); do curl -fs http://127.0.0.1:4723/status > /dev/null && break; sleep 1; done
node walk.mjs
