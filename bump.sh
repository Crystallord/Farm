#!/bin/sh
# Stamp the version (the number of this commit: 335, 336…) into the app and the bot before a commit: ./bump.sh
python3 "$(dirname "$0")/tools/csscheck.py" || exit 1 # ⛔ CSS class collisions, see tools/CSS.md
V=$(( $(git -C "$(dirname "$0")" rev-list --count HEAD) + 1 ))
sed -i "s/^const APP_VER='[^']*';/const APP_VER='$V';/" app.html
sed -i "s/^const BOT_VER = '[^']*';/const BOT_VER = '$V';/" bot/farm_reminder_bot.gs
cp app.html v2/index.html
echo "$V"
