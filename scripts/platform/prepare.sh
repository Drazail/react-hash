#!/usr/bin/env bash
set -euo pipefail
kind=$1
fixture="$GITHUB_WORKSPACE/scripts/platform"
artifact="$RUNNER_TEMP/package-artifact"
(cd "$artifact" && shasum -a 256 -c SHA256SUMS)
archive="$artifact/react-hash.tgz"
dest="$RUNNER_TEMP/platform-consumer"
mkdir "$dest"
cd "$dest"
cp "$fixture/shared.js" .
case "$kind" in
  android|ios)
    cp "$fixture"/mobile/* .
    npm install "$archive"
    npx expo install expo-crypto expo-file-system --npm
    npx expo prebuild --platform "$kind" --no-install
    npm install
    ;;
  browser)
    cp "$fixture"/browser.* .
    echo '{"name":"hash-browser-probe","private":true}' > package.json
    npm install "$archive" react@19.3.0 react-dom@19.3.0 esbuild@0.28.2 selenium-webdriver@4
    ;;
  *) exit 2 ;;
esac
