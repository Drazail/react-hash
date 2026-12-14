#!/usr/bin/env bash
set -euo pipefail
cd "$RUNNER_TEMP/platform-consumer"
adb wait-for-device
adb install -r android/app/build/outputs/apk/release/app-release.apk
adb shell am start -W -n org.reacthash.probe/.MainActivity
for attempt in {1..60}; do
  if adb shell uiautomator dump /sdcard/hash-probe.xml >/dev/null &&
      adb exec-out cat /sdcard/hash-probe.xml > "$RUNNER_TEMP/hash-probe.xml" &&
      python3 "$GITHUB_WORKSPACE/scripts/platform/android-result.py" "$RUNNER_TEMP/hash-probe.xml" "$RUNNER_TEMP/android.json"; then
    node "$GITHUB_WORKSPACE/scripts/platform/result.cjs" "$RUNNER_TEMP/android.json" android
    exit 0
  fi
  sleep 2
done
adb logcat -d -s ReactNativeJS AndroidRuntime | tail -n 100
echo "Timed out waiting for the release app" >&2
exit 1
