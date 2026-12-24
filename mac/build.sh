#!/bin/bash
# Builds dist/Mikica.app and dist/Mikica.zip on a Mac: first `node tools/build.mjs`, then this.
set -euo pipefail
cd "$(dirname "$0")/.."
app=dist/Mikica.app

# Liquid Glass is only known to the tools for macOS 26; without them she gets frosted glass everywhere.
if [ -z "${DEVELOPER_DIR:-}" ] && [ "$(xcrun --show-sdk-version | cut -d. -f1)" -lt 26 ]; then
  for xcode in /Applications/Xcode_26*.app; do if [ -d "$xcode" ]; then export DEVELOPER_DIR="$xcode/Contents/Developer"; fi; done
fi
echo "Building with the tools for macOS $(xcrun --show-sdk-version)"

rm -rf "$app" dist/Mikica.zip
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"

for arch in arm64 x86_64; do
  swiftc -O -swift-version 5 -target "$arch-apple-macos13.0" mac/Sources/*.swift -o "dist/Mikica-$arch"
done
lipo -create dist/Mikica-arm64 dist/Mikica-x86_64 -output "$app/Contents/MacOS/Mikica"
rm dist/Mikica-arm64 dist/Mikica-x86_64

cp mac/Info.plist "$app/Contents/Info.plist"
cp dist/mikica.js notes.txt LICENSE "$app/Contents/Resources/"
cp -R dist/sounds "$app/Contents/Resources/sounds"
iconutil -c icns dist/Mikica.iconset -o "$app/Contents/Resources/Mikica.icns"

# Allowed to compile her script, which makes every picture about four times cheaper.
codesign --force --sign - --entitlements mac/Mikica.entitlements "$app"
codesign --verify --strict "$app"
codesign --display --entitlements - "$app" 2>&1 | grep -q allow-jit
ditto -c -k --keepParent "$app" dist/Mikica.zip
