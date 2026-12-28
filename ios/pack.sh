#!/bin/bash
# Packs the iPhone app for the store, on a Mac: build/App.xcarchive. `npm run ios` comes first. It has no real signature yet:
# testflight.yml adds that in a job of its own, so that nothing downloaded from npm ever runs beside the key.
set -euo pipefail
BUILD=${1:?which build number}
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath build/real -archivePath build/App.xcarchive CURRENT_PROJECT_VERSION="$BUILD" CODE_SIGNING_ALLOWED=NO archive
APP=build/App.xcarchive/Products/Applications/App.app
# What the app may do is read from its signature when the real one is made, so an empty one carries it there.
if [ -d "$APP/Frameworks" ]; then find "$APP/Frameworks" -mindepth 1 -maxdepth 1 -exec codesign --force --sign - {} \;; fi
codesign --force --sign - --entitlements ios/App/App/App.entitlements --generate-entitlement-der "$APP"
codesign --display --entitlements - --xml "$APP" | plutil -convert xml1 -o - -
