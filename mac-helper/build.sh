#!/bin/bash
# Builds "Snowman Helper.app" into mac-helper/build. Needs a Mac with Xcode or its Command Line Tools.
#   ./build.sh        build the app
#   ./build.sh test   run the tests, with made-up messages and a pretend server
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
if [ "${1:-}" = test ]; then
  mkdir -p build/test && cp tests/check.swift build/test/main.swift
  swiftc -o build/test/check Messages.swift Sync.swift build/test/main.swift
  python3 tests/make_db.py build/test
  python3 tests/server.py build/test/server.log & server=$!
  trap 'kill $server' EXIT
  for _ in $(seq 50); do curl -s -o /dev/null http://127.0.0.1:8799/ && break; sleep 0.1; done
  build/test/check build/test
  exit
fi
setting() { sed -n "s/.*$1[^']*'\([^']*\)'.*/\1/p" ../web/config.js | head -1; }
APP="build/Snowman Helper.app"
rm -rf "$APP" && mkdir -p "$APP/Contents/MacOS"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Snowman Helper</string>
<key>CFBundleIdentifier</key><string>dev.pages.hallow-coordinator.snowman-helper</string>
<key>CFBundleExecutable</key><string>SnowmanHelper</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>LSUIElement</key><true/>
<key>AppURL</key><string>$(setting 'url:')</string>
<key>AppKey</key><string>$(setting 'HUB_CONFIG.key')</string>
<key>AppSite</key><string>https://hallow-coordinator.pages.dev/#snowman</string>
</dict></plist>
PLIST
plutil -lint "$APP/Contents/Info.plist"
swiftc -O -target "$(uname -m)-apple-macos13.0" -o "$APP/Contents/MacOS/SnowmanHelper" Messages.swift Sync.swift main.swift
codesign --force --sign - "$APP"
echo "Built: $PWD/$APP"
