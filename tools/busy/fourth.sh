#!/bin/bash
# Speech bubbles, the minus drawn like her hearts, "Come here" with the real mouse, and a scratcher at a window that is minimized or put aside by Stage Manager.
source "$(dirname "$0")/common.sh"
page() { panel; hand click $((px + 74)) $((py + 124 + 39 * $1)); sleep 0.4; }  # 0 feed, 1 play, 2 her place, 3 on windows, 4 decorate, 5 ask, 6 settings
spot() { echo $((px + 199 + 225 * $1 / 2)) $((py + 148 + 93 * $2)); }           # the middle of the picture in a column and a row
tile() { page "$1"; hand click $(spot "$2" "$3"); sleep 0.5; }
corner() { echo $((px + 152 + 225 * $1 / 2)) $((py + 110 + 93 * $2)); }          # the minus of that picture
things() { say "$1: $(now things)"; }
track() { local end=$(( $(date +%s) + $2 )); while [ "$(date +%s)" -lt $end ]; do echo "$(perl -MTime::HiRes=time -e 'printf "%.2f", time') $(now cat) | $(now things)"; sleep 0.1; done > "$out/$1.txt" & } # name, seconds
moved() { sed 's/.*| //' "$out/$1.txt" | tr ' ' '\n' | grep scratcher | sort | uniq -c | tr '\n' ';'; }

dist/Mikica.app/Contents/MacOS/Mikica --self-test > "$out/self-test.txt" 2>&1; tail -20 "$out/self-test.txt"
rm -rf "$HOME/Library/Application Support/Mikica"
say "Opening apps"
printf 'Dear diary,\n\ntoday a small black cat moved in.\n' > "$RUNNER_TEMP/diary.txt"
for name in Calculator Notes; do lim 20 open -a "$name"; done; lim 20 open /Applications
lim 30 open -a TextEdit "$RUNNER_TEMP/diary.txt"; sleep 12
put Notes 40 90 420 240; put Finder 960 90 440 300; put Calculator 1180 500 230 300
hand place TextEdit 480 330 640 300; front TextEdit; sleep 1; box TextEdit; say "The diary is $wid at $wx $wy, $ww x $wh"
lim 20 open -n dist/Mikica.app --args --watch "$watch"; sleep 5.5; snap 70-welcome
hand click 1120 47; sleep 0.5; hand click 1034 200; sleep 0.7; snap 70-welcome-clicked # on its words, then in its shadow: it stays
read -r ix iy < <(now icon); hand click "$ix" "$iy"; is 1; shut

say "Come here"
cat_at; say "she is at $cx $cy"; tile 5 0 0; hand move 160 $((H - 190)) 0.6; track come 9; film 71-come 8; for n in 1 2 3; do sleep 2.4; snap "71-come-$n"; done; settle; frames 71-come 4; cat_at; say "called to 160, she is at $cx $cy: $motion $doing"; shut
say "She talks"
tile 5 2 1; sleep 0.6; snap 72-meow; shut; sleep 2; cat_at; hand stroke "$cx" $((cy - 24)) 46 4 & sleep 2.6; snap 72-purr; settle
tile 0 0 0; shut; for n in 1 2 3 4; do sleep 1.6; snap "72-fish-$n"; done
page 6; hand click $((px + 148 + 240)) $((py + 106 + 143)); sleep 0.6; snap 73-settings; tile 5 2 1; sleep 0.6; snap 73-mijav; page 6; hand click $((px + 148 + 87)) $((py + 106 + 143)); sleep 0.5; shut
say "The minus"
tile 4 0 0; tile 4 0 0; tile 4 1 0; tile 2 1 0; tile 2 0 0; sleep 1; snap 74-place; page 4; snap 74-decor; hand move $(corner 0 0); sleep 0.5; snap 74-under
things "before"; hand click $(corner 0 0); sleep 0.6; snap 74-less; things "one flower pot less"; hand click $(corner 0 0); hand click $(corner 1 0); sleep 0.6; things "no pot, no fish bowl"; shut

say "Glass and springs"
for n in 0 1 2 3 4 5 6; do page $n; sleep 0.6; snap "78-page-$n"; done
page 0; sleep 1; film 78-slide 3; sleep 0.6; page 6; sleep 2.6; settle; frames 78-slide 24
film 78-choose 4; sleep 0.6; hand click $((px + 148 + 270)) $((py + 106 + 39)); sleep 0.9; hand click $((px + 148 + 298)) $((py + 106 + 193)); sleep 2.6; settle; frames 78-choose 30; snap 78-chosen
hand click $((px + 148 + 164)) $((py + 106 + 39)); hand click $((px + 148 + 298)) $((py + 106 + 193)); sleep 0.5; shut
panel; for spot in "60 60" "74 425" "300 30" "250 98"; do set -- $spot; hand click $((px + $1)) $((py + $2)); sleep 0.5; [ "$(now panel | cut -d' ' -f3)" = 1 ] && say "A click on the glass at $spot keeps the panel open" || { say "WRONG: a click on the glass at $spot closes the panel"; panel; }; done
panel; read -r ix iy < <(now icon); hand click "$ix" "$iy"; is 0 && say "A click on her picture in the menu bar closes the panel" || say "WRONG: a click on her picture in the menu bar does not close the panel"
panel; hand click $((px - 14)) $((py + 300)); is 0 && say "A click right next to the panel closes it" || say "WRONG: a click right next to the panel does not close it"
panel; hand click $((px + 60)) $((py + 440 + 60)); is 0 && say "A click below the panel closes it" || say "WRONG: a click below the panel does not close it"

say "Minimized with a scratcher at it"
front TextEdit; tile 3 0 0; shut; sleep 2; snap 75-before; things "before"
for effect in genie scale; do
  defaults write com.apple.dock mineffect -string "$effect"; killall Dock; sleep 5; front TextEdit; sleep 1
  track "75-$effect" 9; film "75-$effect" 9; sleep 1.5; hand window TextEdit minimize; sleep 3.5; snap "75-$effect-minimized"; hand window TextEdit restore; settle; snap "75-$effect-restored"; frames "75-$effect" 8
  say "$effect: the scratcher was at $(moved "75-$effect")"
done
say "Stage Manager"
defaults write com.apple.WindowManager GloballyEnabled -bool true; sleep 5; front TextEdit; sleep 3; snap 76-stage-diary; things "the diary in front"
track 76-stage 14; for name in Notes Finder TextEdit; do front "$name"; sleep 4; snap "76-stage-$name"; things "$name in front"; hand windows > "$out/76-windows-$name.txt"; done; settle
defaults write com.apple.WindowManager GloballyEnabled -bool false; sleep 4; front TextEdit; sleep 1; snap 76-back; things "without it again"
say "What it costs"
tile 5 1 2; shut; load "Running the course" 20
tile 5 2 0; shut; hand move $((W / 2)) $((H / 7)); sleep 25; load "Asleep" 25; snap 77-asleep
cp "$HOME/Library/Application Support/Mikica/mikica.log" "$out/log.txt"; cp "$HOME/Library/Application Support/Mikica/state.json" "$out/state.json"
awk -F, '$4<20{print $3}' "$watch/ticks.csv" | sort -n | awk '{a[NR]=$1} END {print "a picture takes " a[int((NR+1)/2)] " ms, 95 % under " a[int(NR*0.95)] " ms, " NR " quick pictures"}' | tee -a "$out/story.txt"
say "Done; Mikica is $(pgrep -x Mikica > /dev/null && echo alive || echo gone)"; ls "$HOME/Library/Logs/DiagnosticReports" 2>/dev/null | grep -i mikica | tee -a "$out/story.txt"
killall Mikica; [ -n "$screen" ] && kill "$screen" 2>/dev/null; exit 0
