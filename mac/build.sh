#!/bin/bash
# Builds dist/Mikica.app and dist/Mikica.zip on a Mac: first `node tools/build.mjs`, then this.
set -euo pipefail
cd "$(dirname "$0")/.."
app=dist/Mikica.app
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

codesign --force --sign - "$app"
codesign --verify --strict "$app"
ditto -c -k --keepParent "$app" dist/Mikica.zip
