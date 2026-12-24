#!/bin/bash
# The open questions of the first day: a window dragged and resized by its real title bar with her on it, minimized, a window as big as the screen, a full screen film.
source "$(dirname "$0")/common.sh"
mark() { echo "$(perl -MTime::HiRes=time -e 'printf "%.2f", time') $*" >> "$out/marks.txt"; }

say "Opening apps"
printf 'Dear diary,\n\ntoday a small black cat moved in.\n' > "$RUNNER_TEMP/diary.txt"
for name in Calculator Notes Calendar Terminal Music "System Settings"; do lim 20 open -a "$name"; done; lim 20 open /Applications
lim 20 open -a Safari "file://$PWD/tools/busy/video.html"; sleep 12; lim 30 open -a TextEdit "$RUNNER_TEMP/diary.txt"; sleep 8
hide Music; hide "System Settings"; put Calendar 330 60 860 560; put Notes 60 520 520 290; put Terminal 860 560 480 240; put Finder 760 90 600 380; put Calculator 1180 500 230 300; put Safari 60 90 620 380
for name in Notes Calendar Terminal Finder Calculator Safari; do front "$name"; sleep 0.7; done
for try in 1 2 3 4; do box TextEdit; [ -n "$wid" ] && break; lim 30 open -a TextEdit "$RUNNER_TEMP/diary.txt"; sleep 8; done
say "$(hand place TextEdit 300 330 640 300 2>&1)"; front TextEdit; sleep 1; snap 30-desk
lim 20 open -n dist/Mikica.app --args --watch "$watch"; sleep 9

climb_on() { # puts her on the diary and asks her to sit there
  for try in 1 2 3 4; do
    front TextEdit; box TextEdit; cat_at; [ "$on" = "$wid" ] || { hand drag "$cx" $((cy - 24)) $((wx + $1)) $((wy - 70)) 1 0.6; sleep 2.2; cat_at; }
    [ "$on" = "$wid" ] && break
  done
  tile 5 1 0; shut; front TextEdit; sleep 1.6; cat_at; box TextEdit; say "ready: $motion on $on at $cx $cy, the diary is $wid at $wx $wy, $ww wide"
}
say "Dragged like a person does"
climb_on 320; film 31-drag 7; sleep 1.5; hand drag $((wx + ww * 4 / 5)) $((wy + 13)) $((wx + ww * 4 / 5 + 300)) $((wy + 103)) 1.6 0.5 "$out/drag.csv" "$wid"; settle; frames 31-drag 12; cat_at; say "after it: $motion on $on"
climb_on 320; film 32-fast 6; sleep 1.5; hand drag $((wx + ww * 4 / 5)) $((wy + 13)) $((wx + ww * 4 / 5 - 380)) $((wy - 47)) 0.35 0.5 "$out/drag-fast.csv" "$wid"; settle; frames 32-fast 15; cat_at; say "after it: $motion on $on"
say "Made narrower until the edge reaches her"
climb_on 420; film 33-resize 8; sleep 1.5; hand drag $((wx + ww - 2)) $((wy + wh / 2)) $((wx + 260)) $((wy + wh / 2)) 2 0.5 "$out/resize.csv" "$wid"; settle; frames 33-resize 10; cat_at; say "after it: $motion on $on"
say "Minimized with a scratcher at it"
hand place TextEdit 300 330 640 300; sleep 1; climb_on 320; tile 3 0 0; shut; sleep 2; snap 34-before; film 34-minimize 8; sleep 1.5; mark minimize; hand window TextEdit minimize; sleep 4; snap 34-minimized; settle; frames 34-minimize 8; cat_at; say "after it: $motion on $on at $cx $cy; $(now things)"
hand window TextEdit restore; sleep 3; snap 34-restored; cat_at; say "restored: $motion on $on at $cx $cy; $(now things)"
say "A window as big as the screen"
hide TextEdit; hide Calendar; hide Finder; hide Notes; hide Terminal; hide Calculator; hand place Safari 0 24 $W $((H - 97)); front Safari; sleep 2; mark big; sleep 60; mark big-end; snap 35-big; cat_at; say "after a minute: $motion on $on"
say "A full screen film"
hand window Safari full; sleep 5; mark full; snap 36-full; load "Behind a full screen film" 20; mark full-end; hand window Safari unfull; sleep 4; snap 36-back; cat_at; say "after it: $motion on $on"
say "Asleep"
tile 5 2 0; shut; hand move $((W / 2)) $((H / 7)); sleep 20; mark asleep; load "Asleep" 30; mark asleep-end; snap 37-asleep
cp "$HOME/Library/Application Support/Mikica/mikica.log" "$out/log.txt"
say "Done; Mikica is $(pgrep -x Mikica > /dev/null && echo alive || echo gone)"
killall Mikica; [ -n "$screen" ] && kill "$screen" 2>/dev/null; exit 0
