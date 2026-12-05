#!/bin/bash
# SC-050 emulator check v3. Runs INSIDE the emulator (android-emulator-runner script).
# Exit codes: 0 = PASS, 1 = real test FAIL (never retried), 2 = infrastructure failure (retried once by the workflow).
# Every failure prints a reason, `adb devices -l` and the last 60 lines of logcat, and saves a screenshot.
# Waits are on conditions with a total deadline (DEADLINE seconds per wait), not fixed sleeps.
URL=${1:-https://si-rebels.github.io/t/sn-4f9k2q7xw/v8.html}
DEADLINE=${DEADLINE:-180}
cd "$(dirname "$0")"
rm -f last-exit.txt
diag() {
  echo "--- adb devices -l"; adb devices -l 2>&1
  echo "--- logcat (last 60 lines)"; adb logcat -d -t 60 2>&1 | tail -60
  adb exec-out screencap -p > emulator.png 2>/dev/null || true
}
finish() { echo "$1" > last-exit.txt; exit "$1"; }
infra() { echo "INFRA FAILURE: $1"; diag; finish 2; }
# wait_for DESC DEADLINE_SECONDS CMD...   polls every 2 s until CMD succeeds or the deadline passes
wait_for() {
  local desc=$1 limit=$2; shift 2
  local end=$(( $(date +%s) + limit ))
  until "$@" >/dev/null 2>&1; do
    [ "$(date +%s)" -ge "$end" ] && return 1
    sleep 2
  done
  echo "ready: $desc"
}
booted() { [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r\n ')" = "1" ]; }
socket_up() { adb shell cat /proc/net/unix 2>/dev/null | grep -q chrome_devtools_remote; }
version_up() { curl -sf http://127.0.0.1:9222/json/version; }

npm i --silent puppeteer-core ws || infra "npm install failed"
timeout "$DEADLINE" adb wait-for-device || infra "no adb device within ${DEADLINE}s"
wait_for "sys.boot_completed" "$DEADLINE" booted || infra "sys.boot_completed not 1 within ${DEADLINE}s"
adb shell 'echo "_ --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line'
adb shell chmod 755 /data/local/tmp/chrome-command-line
adb shell settings put global window_animation_scale 0
adb shell pm clear com.android.chrome
adb shell am set-debug-app --persistent com.android.chrome

# Chrome launch + DevTools + page check. Infra problems inside it (no socket, hang up, no tab) get ONE in-script restart.
for attempt in 1 2; do
  adb shell am force-stop com.android.chrome
  adb shell am start -a android.intent.action.VIEW -d "$URL" com.android.chrome
  if ! wait_for "DevTools socket" "$DEADLINE" socket_up; then
    echo "NO DEVTOOLS SOCKET (attempt $attempt)"; [ "$attempt" = 2 ] && infra "no DevTools socket within ${DEADLINE}s on 2 launches"; continue
  fi
  adb forward tcp:9222 localabstract:chrome_devtools_remote
  if ! wait_for "DevTools /json/version" 60 version_up; then
    echo "NO /json/version (attempt $attempt)"; [ "$attempt" = 2 ] && infra "DevTools HTTP never answered on 2 launches"; continue
  fi
  adb shell screencap -p /sdcard/s.png && adb pull /sdcard/s.png ./emulator.png >/dev/null 2>&1 || true
  curl -s -X PUT "http://127.0.0.1:9222/json/new?$URL" > /dev/null || true
  sleep 15
  node emulator_check.v3.js "$URL"; rc=$?
  if [ "$rc" = 0 ]; then adb exec-out screencap -p > emulator.png 2>/dev/null || true; finish 0; fi
  if [ "$rc" = 1 ]; then echo "TEST FAIL (real, not retried)"; diag; finish 1; fi
  echo "INFRA: node check ended with code $rc (attempt $attempt)"
  [ "$attempt" = 2 ] && infra "page check hit an infrastructure error on 2 launches"
done
infra "fell through"
