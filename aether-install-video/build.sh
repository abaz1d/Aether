#!/bin/sh
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-/Users/traspac/lemo-opuscar}
export LIB
PY="$LIB/.venv/bin/python"

sh "$HERE/tools/fonts.sh"
mkdir -p "$HERE/voices" "$HERE/out" "$HERE/stills"

if [ ! -f "$HERE/voices/dur.json" ] || [ "$1" = "--vo" ]; then
  "$PY" "$LIB/core/tts/tts.py" "$HERE/lines.json" "$HERE/voices"
  "$PY" "$LIB/core/tts/asr_check.py" "$HERE/lines.json" "$HERE/voices" --lang en
fi

cd "$LIB"
node core/render/events.mjs "$HERE"
node core/render/readcheck.mjs "$HERE"
"$PY" "$HERE/sound.py"
node core/render/video.mjs "$HERE" --fps 30 --workers 4 --out "$HERE/out/video30.mp4"
sh core/render/mux.sh "$HERE/out/video30.mp4" "$HERE/mix.wav" "$HERE/aether-install-tutorial.mp4" 30 0
node "$HERE/tools/subs.mjs"
"$PY" core/render/srt.py "$HERE/out/subs.json" "$HERE/aether-install-tutorial.srt"
node core/render/still.mjs "$HERE" 3.5 --q nosubs=1 --prefix sf_ --out "$HERE/stills"
node core/render/still.mjs "$HERE" 16.8 --q nosubs=1 --prefix sf_ --out "$HERE/stills"
node core/render/still.mjs "$HERE" 38.5 --q nosubs=1 --prefix sf_ --out "$HERE/stills"
echo "DONE: $HERE/aether-install-tutorial.mp4"
