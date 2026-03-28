#!/bin/bash
set -e

DEVICE_UDID="fb4b5ef6080312da5ec3725fa395720be2e4b0e9"
SCHEME="iBeaconTransmitter"
WORKSPACE="ios/iBeaconTransmitter.xcworkspace"
DERIVED_DATA="$HOME/Library/Developer/Xcode/DerivedData"

echo "▶ Building..."
# Use || true so an all-cache build (grep finds nothing → exit 1) doesn't kill the script
xcodebuild \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Debug \
  -destination "id=$DEVICE_UDID" \
  -derivedDataPath "$DERIVED_DATA" \
  build 2>&1 | grep -E "error:|warning: .*(error|failed)|Build succeeded|Build FAILED|CompileSwift|Ld " || true

# App is at the explicit derivedDataPath; fall back to Xcode's hash-suffixed default path
APP_PATH=$(ls -d "$DERIVED_DATA/Build/Products/Debug-iphoneos/$SCHEME.app" 2>/dev/null || true)
if [ -z "$APP_PATH" ]; then
  APP_PATH=$(ls -d "$HOME/Library/Developer/Xcode/DerivedData/$SCHEME-"*/Build/Products/Debug-iphoneos/$SCHEME.app 2>/dev/null | sort -t- -k2 | tail -1 || true)
fi

if [ -z "$APP_PATH" ]; then
  echo "❌ Build failed — app not found in DerivedData"
  exit 1
fi

echo "▶ Installing on device..."
ios-deploy --bundle "$APP_PATH" --id "$DEVICE_UDID" --no-wifi 2>&1 | grep -E "%|Installed|error" || true

echo "✅ Installed. Launching..."
ios-deploy --bundle "$APP_PATH" --id "$DEVICE_UDID" --no-wifi --justlaunch 2>&1 | grep -E "launch|error|Cannot" || true

echo ""
echo "✅ Done. If app doesn't open automatically:"
echo "   1. Go to Settings → General → VPN & Device Management → Trust the developer"
echo "   2. Then tap the app icon on your home screen"
