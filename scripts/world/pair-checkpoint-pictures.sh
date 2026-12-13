#!/bin/zsh
# Pairs each approved checkpoint picture (left) with ours (right) at the approved height (500 px), with a one-line
# label band over each, into proof/M2/play/world/work/port/pairs/<name>.png. Ours come from
#   BLOCKY_PICTURES_DIR=<repo>/proof/M2/play/world/work/port npx playwright test e2e/world/blocky.pw.ts --project=w1440
# Needs ImageMagick 7 at /opt/homebrew/bin/magick.
# The approved JPEGs carry a Display P3 profile ("Display P3 Gamut with sRGB Transfer"); ours are untagged sRGB.
# Every picture is converted to sRGB (an untagged one is taken as sRGB) and stripped, so both halves show and
# sample in one colour space: read raw, the P3 numbers look less saturated than the same colour in sRGB.
set -eu
M=/opt/homebrew/bin/magick
ROOT=${0:A:h:h:h}
APPROVED=$ROOT/proof/M2/play/work/lane/kit-final
OURS=$ROOT/proof/M2/play/world/work/port
OUT=$OURS/pairs
FONT=/System/Library/Fonts/Supplemental/Arial.ttf
SRGB="/System/Library/ColorSync/Profiles/sRGB Profile.icc"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p $OUT
band() { # input, label, output
  $M "$1" -profile "$SRGB" -strip -resize x500 -background '#1f1a17' -gravity north -splice 0x30 \
    -font $FONT -pointsize 16 -fill '#fff4e6' -annotate +0+7 "$2" +repage "$3"
}
for entry in \
  "1440-1-ready|ready: hero pose, golden hour, kit open (440 px)" \
  "1440-2-running|running: 3.65 s, Bossy planting row 1, kit folded (64 px)" \
  "1440-3-passed|passed: win pose 3 s after the win, kit folded (64 px)"; do
  name=${entry%%|*}
  moment=${entry#*|}
  band $APPROVED/$name.jpg "APPROVED (kit-final, with the kit) - $moment" $TMP/$name-left.png
  band $OURS/$name.png "OURS (/dev/world/blocky, world only) - $moment" $TMP/$name-right.png
  $M $TMP/$name-left.png $TMP/$name-right.png +append +repage $OUT/$name.png
  $M identify $OUT/$name.png
done
