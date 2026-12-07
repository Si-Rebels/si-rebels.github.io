#!/bin/bash
# Giggle Garden colours voice: real Chrome on an Android emulator (API 33). Based on the SC-050 emulator script.
URL=${1}
DEADLINE=${DEADLINE:-180}
cd "$(dirname "$0")"
diag() { adb devices -l 2>&1; adb logcat -d -t 40 2>&1 | tail -40; adb exec-out screencap -p > emulator.png 2>/dev/null || true; }
wait_for() { local d=$1 l=$2; shift 2; local e=$(( $(date +%s) + l )); until "$@" >/dev/null 2>&1; do [ "$(date +%s)" -ge "$e" ] && return 1; sleep 2; done; echo "ready: $d"; }
booted() { [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r\n ')" = "1" ]; }
socket_up() { adb shell cat /proc/net/unix 2>/dev/null | grep -q chrome_devtools_remote; }
version_up() { curl -sf http://127.0.0.1:9222/json/version; }
npm i --silent puppeteer-core ws || exit 2
timeout "$DEADLINE" adb wait-for-device || exit 2
wait_for boot "$DEADLINE" booted || exit 2
adb shell 'echo "_ --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line'
adb shell chmod 755 /data/local/tmp/chrome-command-line
adb shell settings put global window_animation_scale 0
adb shell pm clear com.android.chrome
adb shell am set-debug-app --persistent com.android.chrome
adb shell am force-stop com.android.chrome
adb shell am start -a android.intent.action.VIEW -d "about:blank" com.android.chrome
wait_for socket "$DEADLINE" socket_up || { diag; exit 2; }
adb forward tcp:9222 localabstract:chrome_devtools_remote
wait_for version 60 version_up || { diag; exit 2; }
adb shell getprop ro.build.version.release | sed 's/^/android version: /'
adb shell dumpsys package com.android.chrome | grep versionName | head -1
CONNECT=http://127.0.0.1:9222 node colours_voice.js "$URL" real; rc=$?
adb exec-out screencap -p > emulator.png 2>/dev/null || true
[ "$rc" = 0 ] && exit 0
[ "$rc" = 1 ] && { echo "TEST FAIL (real)"; diag; exit 1; }
diag; exit 2
