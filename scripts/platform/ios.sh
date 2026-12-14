#!/usr/bin/env bash
set -euo pipefail
cd "$RUNNER_TEMP/platform-consumer"
(cd ios && pod install)
simulator=$(xcrun simctl list devices available -j | node -e '
  const {devices} = JSON.parse(require("node:fs").readFileSync(0));
  const iphone = Object.entries(devices).filter(([runtime]) => runtime.includes("iOS"))
    .flatMap(([, list]) => list).find(device => device.isAvailable && device.name.startsWith("iPhone"));
  if (!iphone) throw new Error("No available iPhone simulator");
  console.log(iphone.udid);
')
build="$RUNNER_TEMP/ios-build"
xcodebuild -workspace ios/HashProbe.xcworkspace -scheme HashProbe -configuration Release \
  -destination "id=$simulator" -derivedDataPath "$build" CODE_SIGNING_ALLOWED=NO build
xcrun simctl boot "$simulator" || xcrun simctl bootstatus "$simulator" -b
xcrun simctl bootstatus "$simulator" -b
xcrun simctl install "$simulator" "$build/Build/Products/Release-iphonesimulator/HashProbe.app"
xcrun simctl launch "$simulator" org.reacthash.probe
data=$(xcrun simctl get_app_container "$simulator" org.reacthash.probe data)
for attempt in {1..90}; do
  if [[ -s "$data/Documents/platform-result.json" ]]; then
    cp "$data/Documents/platform-result.json" "$RUNNER_TEMP/ios.json"
    node "$GITHUB_WORKSPACE/scripts/platform/result.cjs" "$RUNNER_TEMP/ios.json" ios
    exit 0
  fi
  sleep 2
done
echo "Timed out waiting for the release app" >&2
exit 1
