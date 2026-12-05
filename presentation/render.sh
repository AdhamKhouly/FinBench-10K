#!/bin/sh
# Render the deck to PDF and one PNG per slide (LibreOffice + poppler).
# Headless LibreOffice on this Mac does not see the system fonts, so we give it a throwaway
# profile (.lo-profile, git-ignored) that holds copies of the four font families the deck uses.
cd "$(dirname "$0")" || exit 1
PROFILE="$PWD/.lo-profile"
if [ ! -d "$PROFILE/user/fonts" ]; then
  mkdir -p "$PROFILE/user/fonts"
  cp /System/Library/Fonts/Supplemental/Georgia*.ttf "/System/Library/Fonts/Avenir Next.ttc" \
     /System/Library/Fonts/Menlo.ttc "$PROFILE/user/fonts/" 2>/dev/null
fi
soffice "-env:UserInstallation=file://$PROFILE" --headless --convert-to pdf FinBench-10K.pptx >/dev/null 2>&1 || exit 1
rm -rf rendered && mkdir rendered
pdftoppm -r 100 -png FinBench-10K.pdf rendered/slide
echo "rendered $(ls rendered | wc -l | tr -d ' ') slides"
