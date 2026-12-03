#!/usr/bin/env bash
# Builds the game and generates ios/ElTigre.xcodeproj (needs Node and XcodeGen: `brew install xcodegen`).
set -euo pipefail
cd "$(dirname "$0")"
(cd .. && npm ci && npm run build)
mkdir -p www
cp ../el-tigre-adventures.html www/index.html
cp ../assets/icons/icon-1024.png ElTigre/Assets.xcassets/AppIcon.appiconset/icon-1024.png
xcodegen generate
