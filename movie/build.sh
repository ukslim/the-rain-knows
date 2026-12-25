#!/bin/sh
# Narration -> soundtrack -> what the page plays. usage: sh movie/build.sh <kokoro dir> <work dir with clips/ and snd/>   (see MAKING_OF.md)
set -e; K=$1; S=$2
"$K/v/bin/python" tools/say.py "$K" "$S/voice" 2>/dev/null
.venv/bin/python tools/soundtrack.py "$S/voice" "$S/clips" "$S/snd" "$S/sound.wav" public/movie/film.json
ffmpeg -y -loglevel error -i "$S/sound.wav" -c:a aac -b:a 112k -movflags +faststart public/movie/sound.m4a
