#!/usr/bin/env bash
# Empaqueta Dispatch.app para chip Apple y la comprime en dist/Dispatch-<versión>-mac-arm64.zip.
# Uso, en un Mac y desde la raíz, con vendor/transcriber lleno: bash scripts/build-mac.sh
set -euo pipefail

cd "$(dirname "$0")/.."
version="$(node -p "require('./package.json').version")"
folder=dist/Dispatch-darwin-arm64

npm run package:mac
# Sin certificado de Apple: firma local (ad hoc), sin la cual el chip Apple no ejecuta nada.
for tool in "$folder"/Dispatch.app/Contents/Resources/transcriber/{ffmpeg,whisper/*}; do
  codesign --force --sign - "$tool"
done
codesign --force --deep --sign - "$folder/Dispatch.app"
codesign --verify --deep --strict "$folder/Dispatch.app"

# ditto conserva los enlaces simbólicos y permisos del paquete.
ditto -c -k --keepParent "$folder" "dist/Dispatch-$version-mac-arm64.zip"
