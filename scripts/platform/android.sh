#!/usr/bin/env bash
set -euo pipefail
cd "$RUNNER_TEMP/platform-consumer"
adb root
adb wait-for-device
adb install -r android/app/build/outputs/apk/release/app-release.apk
adb shell am start -W -n org.reacthash.probe/.MainActivity
for attempt in {1..90}; do
  file=$(adb shell 'find /data/data/org.reacthash.probe/files -name platform-result.json 2>/dev/null' | tr -d '\r')
  if [[ -n "$file" ]]; then
    adb exec-out cat "$file" > "$RUNNER_TEMP/android.json"
    node "$GITHUB_WORKSPACE/scripts/platform/result.cjs" "$RUNNER_TEMP/android.json" android
    exit 0
  fi
  sleep 2
done
adb logcat -d -t 300
echo "Timed out waiting for the release app" >&2
exit 1
