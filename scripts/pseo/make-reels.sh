#!/bin/bash
# 카드 PNG(7장) → 9:16 릴스 mp4. 사용: bash make-reels.sh <slug ...>
FF="/c/Users/STORY/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.0.1-full_build/bin/ffmpeg.exe"
cd "$(dirname "$0")/../.." || exit 1
mkdir -p docs/social/reel
for s in "$@"; do
  SRC="docs/social/png/$s"
  [ -f "$SRC/card-0.png" ] || { echo "$s: 카드 없음"; continue; }
  W="docs/social/reel/_w_$s"; mkdir -p "$W"
  n=$(ls "$SRC"/card-*.png 2>/dev/null | wc -l)
  for i in $(seq 0 $((n-1))); do
    "$FF" -y -i "$SRC/card-$i.png" -filter_complex \
"split=2[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:2,eq=brightness=-0.28[bgb];[fg]scale=1040:1040[fgs];[bgb][fgs]overlay=(W-w)/2:(H-h)/2" \
      "$W/r-$i.png" >/dev/null 2>&1
  done
  { echo "file 'r-0.png'"; echo "duration 2.4"
    for i in $(seq 1 $((n-2))); do echo "file 'r-$i.png'"; echo "duration 2.3"; done
    echo "file 'r-$((n-1)).png'"; echo "duration 2.6"; echo "file 'r-$((n-1)).png'"; } > "$W/list.txt"
  "$FF" -y -f concat -safe 0 -i "$W/list.txt" -vf "fps=30,format=yuv420p" -c:v libx264 -preset medium -crf 21 -movflags +faststart "docs/social/reel/$s-reel.mp4" >/dev/null 2>&1
  rm -rf "$W"
  echo "$s: $([ -f docs/social/reel/$s-reel.mp4 ] && echo OK || echo 실패)"
done
echo "완료: $(ls docs/social/reel/*-reel.mp4 2>/dev/null | wc -l)개"
