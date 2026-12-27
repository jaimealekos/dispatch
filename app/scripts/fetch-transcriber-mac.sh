#!/usr/bin/env bash
# Llena vendor/transcriber en un Mac con chip Apple: compila ffmpeg (LGPL, solo lo que
# trae de serie) y whisper.cpp, y saca los modelos de la descarga de Windows ya publicada.
# Uso, desde la raíz: bash scripts/fetch-transcriber-mac.sh   (requiere Xcode y cmake)
set -euo pipefail

FFMPEG_VERSION=8.1.3
FFMPEG_SHA256=7138d28c96d9d3e3af4ee3d8cad72741f8ffb40da90c1112235dea3ecd3178a3
WHISPER_COMMIT=927cfce34f31707e17f2bff35c349632fb9e2c3a # b5130, la misma versión que en Windows
MODELS_URL=https://github.com/jaimealekos/dispatch/releases/download/v2.0.1/Dispatch-2.0.1-win-x64.zip
WHISPER_MODEL_SHA256=24bc434f372355688ab9a623077a63e5361a1c41f4d8d648977e39f9b060f09e
VAD_MODEL_SHA256=2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987
export MACOSX_DEPLOYMENT_TARGET=14.0

root="$(cd "$(dirname "$0")/.." && pwd)"
dest="$root/vendor/transcriber"
work="$root/dist/transcriber-build"
jobs="$(sysctl -n hw.ncpu)"
mkdir -p "$dest/whisper" "$dest/models" "$dest/licenses" "$work"

check_sha256() { echo "$2  $1" | shasum -a 256 -c -; }

build_ffmpeg() {
  cd "$work"
  curl -fsSL --retry 3 -o ffmpeg.tar.xz "https://ffmpeg.org/releases/ffmpeg-$FFMPEG_VERSION.tar.xz"
  check_sha256 ffmpeg.tar.xz "$FFMPEG_SHA256"
  tar -xf ffmpeg.tar.xz
  cd "ffmpeg-$FFMPEG_VERSION"
  ./configure --disable-autodetect --enable-zlib --disable-doc --disable-debug \
    --disable-network --disable-ffplay --disable-ffprobe > configure.out
  make -j"$jobs" ffmpeg > make.out 2>&1 || { tail -30 make.out; return 1; }
  cp ffmpeg "$dest/ffmpeg"
  cp COPYING.LGPLv2.1 "$dest/licenses/ffmpeg-LICENSE.txt"
}

build_whisper() {
  cd "$work"
  git init -q whisper.cpp
  cd whisper.cpp
  git fetch -q --depth 1 https://github.com/ggml-org/whisper.cpp "$WHISPER_COMMIT"
  git checkout -q FETCH_HEAD
  # Sin GGML_NATIVE: el resultado debe servir en cualquier chip Apple, no solo en el que compila.
  cmake -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF \
    -DGGML_NATIVE=OFF -DGGML_CPU_ARM_ARCH=armv8.2-a+dotprod+fp16 -DGGML_OPENMP=OFF \
    -DGGML_METAL=ON -DGGML_METAL_EMBED_LIBRARY=ON > cmake.out
  cmake --build build -j "$jobs" --target whisper-cli whisper-vad-speech-segments > make.out 2>&1 \
    || { tail -30 make.out; return 1; }
  cp build/bin/whisper-cli build/bin/whisper-vad-speech-segments "$dest/whisper/"
}

fetch_models() {
  curl -fsSL --retry 3 -o "$work/models.zip" "$MODELS_URL"
  unzip -q -o -j "$work/models.zip" '*/transcriber/models/*' -d "$dest/models"
  rm "$work/models.zip"
  check_sha256 "$dest/models/ggml-large-v3-q8_0.bin" "$WHISPER_MODEL_SHA256"
  check_sha256 "$dest/models/ggml-silero-v6.2.0.bin" "$VAD_MODEL_SHA256"
}

# Los tres pasos son independientes: en paralelo, y falla si falla alguno.
pids=()
(build_ffmpeg) & pids+=($!)
(build_whisper) & pids+=($!)
(fetch_models) & pids+=($!)
failed=0
for pid in "${pids[@]}"; do wait "$pid" || failed=1; done
if [ "$failed" -ne 0 ]; then
  echo "No se han podido preparar las herramientas de transcripción: mira el error de arriba." >&2
  exit 1
fi

# Solo pueden depender de bibliotecas del propio macOS.
if otool -L "$dest/ffmpeg" "$dest"/whisper/* | grep '^\s' | grep -vE '^\s+(/usr/lib|/System)/'; then
  echo "Alguna herramienta depende de bibliotecas que no trae macOS." >&2
  exit 1
fi
