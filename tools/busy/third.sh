#!/bin/bash
# The eight fixes on a used desk: the welcome card, the glass panel, one thing put away and brought back, a window under the menu bar, a feather held high, a full screen film, hiding, and what all of it costs.
source "$(dirname "$0")/common.sh"
page() { panel; hand click $((px + 74)) $((py + 124 + 39 * $1)); sleep 0.4; }  # 0 feed, 1 play, 2 her place, 3 on windows, 4 decorate, 5 ask, 6 settings
spot() { echo $((px + 199 + 225 * $1 / 2)) $((py + 148 + 93 * $2)); }           # the middle of the picture in a column and a row
tile() { page "$1"; hand click $(spot "$2" "$3"); sleep 0.5; }
less() { page "$1"; hand click $((px + 153 + 225 * $2 / 2)) $((py + 111 + 93 * $3)); sleep 0.5; }
pull() { page "$1"; hand drag $(spot "$2" "$3") "$4" "$5" 1.2 0.4; sleep 0.4; }
things() { say "$1: $(now things)"; }
glass() { grep "Liquid" "$out/self-test.txt" | head -1; }

dist/Mikica.app/Contents/MacOS/Mikica --self-test > "$out/self-test.txt" 2>&1; tail -20 "$out/self-test.txt"
rm -rf "$HOME/Library/Application Support/Mikica"
say "Opening apps"
printf 'Dear diary,\n\ntoday a small black cat moved in.\n' > "$RUNNER_TEMP/diary.txt"
for name in Calculator Notes Calendar; do lim 20 open -a "$name"; done; lim 20 open /Applications
lim 20 open -a Safari "file://$PWD/tools/busy/video.html"; sleep 12; lim 30 open -a TextEdit "$RUNNER_TEMP/diary.txt"; sleep 6
put Calendar 330 60 860 560; put Notes 60 520 520 290; put Finder 760 90 600 380; put Calculator 1180 500 230 300; put Safari 60 90 620 380
for name in Notes Calendar Finder Calculator Safari; do front "$name"; sleep 0.6; done
hand place TextEdit 300 330 640 300; front TextEdit; sleep 1

say "The first time"
lim 20 open -n dist/Mikica.app --args --watch "$watch"; sleep 5.5; snap 50-welcome
read -r ix iy < <(now icon); hand click "$ix" "$iy"; is 1 || say "The panel did not open from the card"; sleep 0.6; snap 51-feed; shut
say "Pages of the panel"
tile 2 1 0; tile 2 1 0; tile 2 0 0; tile 2 2 1; tile 2 0 2; sleep 1.5; snap 52-place; things "after five clicks"
less 2 1 0; snap 53-undo; things "one cushion put away"
hand click $((px + 148 + 160)) $((py + 106 + 300)); sleep 0.6; things "perhaps undone"
for n in 1 3 4 5 6; do page $n; snap "54-page-$n"; done; shut; sleep 1; snap 55-desk
events 'tell appearance preferences to set dark mode to true'; sleep 1.5; page 2; snap 56-dark; shut; events 'tell appearance preferences to set dark mode to false'; sleep 1

say "Over a black wallpaper"
black=$(ls "/System/Library/Desktop Pictures/Solid Colors/Black.png" 2>/dev/null); [ -n "$black" ] && hand wallpaper "$black" | tee -a "$out/story.txt"
for name in TextEdit Calendar Finder Notes Calculator Safari; do hide "$name"; done; sleep 1; page 2; snap 56-black; page 6; snap 56-black-settings; shut
[ -n "$picture" ] && hand wallpaper "$picture" > /dev/null; for name in Safari Notes Finder Calendar TextEdit; do unhide "$name"; done; front TextEdit; sleep 1

say "A feather held high"
tile 1 0 1; for try in 1 2 3; do cat_at; hand move $((cx + 60)) $((cy - 165)) 0.8; sleep 2.5; snap "57-feather-$try"; cat_at; say "feather: $motion $doing at $cx $cy"; done
panel; events 'key code 53' > /dev/null; less 1 0 1; shut

say "A window that reaches the menu bar"
for name in TextEdit Calendar Finder Notes Calculator; do hide "$name"; done; hand place Safari 0 $((H * 3 / 100 + 5)) "$W" $((H - 110)); front Safari; box Safari; say "Safari is at $wx $wy"
for try in 1 2 3 4 5 6; do # she may be gone before the hand is there
  cat_at; hand drag "$cx" $((cy - 24)) $((W / 2)) $((wy + 4)) 1 0.5; sleep 1.5; cat_at; say "put on it: $motion on $on at $cx $cy, Safari is $wid"; [ "$on" = "$wid" ] && break
done; snap 58-low
for n in 1 2 3 4 5; do sleep 8; cat_at; say "$motion on $on at $cx $cy"; snap "58-low-$n"; done
say "A full screen film"
tile 3 0 0; shut; sleep 1; things "before"
hand window Safari full; sleep 6; snap 59-full; load "Behind a full screen film" 12; hand window Safari unfull; sleep 5; snap 59-back; cat_at; say "back: $motion on $on"; things "after"
say "Hidden and back"
panel; hand click $((px + 385)) $((py + 26)); sleep 1; snap 60-hidden; load "Hidden" 8
hand click "$ix" "$iy"; sleep 1; snap 60-show; hand click $((px + 385)) $((py + 26)); sleep 2; snap 60-back; shut; cat_at; say "after hiding: $motion on $on at $cx $cy" # hidden she writes nothing down, so the icon is clicked without asking
say "What it costs"
for name in TextEdit Calendar Finder Notes Calculator; do unhide "$name"; done; sleep 1
tile 5 1 2; shut; load "Running the course" 20
tile 5 1 1; shut; load "Zoomies" 10
tile 5 2 0; shut; hand move $((W / 2)) $((H / 7)); sleep 25; load "Asleep" 25; snap 61-asleep
cp "$HOME/Library/Application Support/Mikica/mikica.log" "$out/log.txt"; cp "$HOME/Library/Application Support/Mikica/state.json" "$out/state.json"
awk -F, '$4<20{print $3}' "$watch/ticks.csv" | sort -n | awk '{a[NR]=$1} END {print "a picture takes " a[int((NR+1)/2)] " ms, 95 % under " a[int(NR*0.95)] " ms, " NR " quick pictures"}' | tee -a "$out/story.txt"
say "Done; Mikica is $(pgrep -x Mikica > /dev/null && echo alive || echo gone)"; ls "$HOME/Library/Logs/DiagnosticReports" 2>/dev/null | grep -i mikica | tee -a "$out/story.txt"
killall Mikica; [ -n "$screen" ] && kill "$screen" 2>/dev/null; exit 0
