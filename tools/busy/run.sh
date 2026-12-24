#!/bin/bash
# Lives with Mikica on a Mac that is really used: many open apps, a real mouse, windows that are moved, covered, closed and full screen.
# Leaves pictures, films and numbers in shots/. Nothing here may stop the rest, so there is no set -e.
source "$(dirname "$0")/common.sh"

hand windows > "$out/windows-before.txt"
say "Opening apps"
printf 'Shopping\n\nmilk\nbread\ncat food\nflowers\n' > "$RUNNER_TEMP/list.txt"; printf 'Dear diary,\n\n' > "$RUNNER_TEMP/diary.txt"
lim 20 open -a Safari https://en.wikipedia.org/wiki/Black_cat; lim 20 open -a TextEdit "$RUNNER_TEMP/list.txt" "$RUNNER_TEMP/diary.txt"
lim 20 open "$HOME"; lim 20 open /Applications; lim 20 open -a Calculator; lim 20 open -a Notes; lim 20 open -a Calendar; lim 20 open -a Terminal; lim 20 open -a "System Settings"; lim 20 open -a Music; lim 20 open -a Maps; lim 20 open -a "Activity Monitor"
lim 20 open -na "Google Chrome" --args --no-first-run --no-default-browser-check --disable-session-crashed-bubble --user-data-dir="$RUNNER_TEMP/chrome" "file://$PWD/tools/busy/video.html"
sleep 25; say "All apps are open"; snap 00-as-opened
for one in "Calendar 330 60 860 560" "Notes 60 470 560 330" "Terminal 820 520 520 270" "Finder 700 90 640 380" "Music 260 150 760 480" "Maps 500 200 700 480" "System Settings 640 120 700 560" "Activity Monitor 200 300 640 420"; do
  name=${one% * * * *}; put "$name" ${one#"$name"} | tee -a "$out/story.txt"
done
hide Maps; hide Music; hide "Activity Monitor"; hide "System Settings"
put "Google Chrome" 740 70 640 430; put Calculator 1160 540 230 300; put TextEdit 80 560 420 230; put Safari 70 130 760 470
for name in Notes Calendar Terminal Finder Calculator "Google Chrome" TextEdit Safari; do front "$name"; sleep 0.7; done
sleep 2; snap 01-desk; hand windows > "$out/windows.txt"
load "Apps alone, without her" 20

say "She arrives"
lim 20 open -n dist/Mikica.app --args --watch "$watch"
for n in 1 2 3 4 5 6 7 8; do sleep 2.5; snap "02-arrives-$n"; done
load "With her, left alone" 30
for n in 1 2 3 4 5 6; do sleep 3; snap "03-alone-$n"; done

say "Panel with the real mouse"
panel; snap 04-panel-feed
for n in 1 2 3 4 5 6; do page $n; snap "04-panel-$n"; done
page 0; hand move $((px + 172)) $((py + 145)); sleep 0.5; snap 04-panel-hover
events 'keystroke tab'; sleep 0.3; snap 04-panel-tab-key; shut
events 'tell appearance preferences to set dark mode to true'; sleep 1.5; panel; snap 05-dark-panel; shut; sleep 1; snap 05-dark-desk
events 'tell appearance preferences to set dark mode to false'; sleep 1
read -r ix iy < <(now icon); hand right "$ix" "$iy"; sleep 0.8; snap 05-plain-menu; events 'key code 53'; sleep 0.5

say "Fish on the edge of Safari, pulled out of the panel"
front Safari; sleep 0.8; box Safari; film 06-fish 16
sleep 1; pull 0 0 0 $((wx + 330)) $((wy - 12)); shut; for n in 1 2 3 4; do sleep 2.6; snap "06-fish-$n"; done; settle; frames 06-fish 4

say "Petting, tapping and lifting"
cat_at; hand stroke "$cx" $((cy - 22)) 46 4 & sleep 2.8; snap 07-petting; settle
cat_at; hand click "$cx" $((cy - 22)); sleep 0.6; snap 07-tapped; echo "in front after a click on her: $(hand front)" | tee -a "$out/story.txt"; sleep 2
box Safari; cat_at; film 08-lift 9; sleep 1; hand drag "$cx" $((cy - 24)) $((wx + 500)) $((wy - 90)) 1.6 1 & sleep 1.9; snap 08-lifted; settle; frames 08-lift 5; snap 08-dropped; cat_at; say "dropped over Safari: $motion on $on"

say "Scratcher at Safari, then the window is really dragged and resized with her on it"
tile 3 0 0; shut; sleep 1; snap 09-scratcher
box Safari; pull 2 1 0 $((wx + 600)) $((wy - 20)); shut; sleep 1; snap 09-cushion
front Safari; for try in 1 2 3; do box Safari; cat_at; [ "$on" = "$wid" ] && break; hand drag "$cx" $((cy - 24)) $((wx + 420)) $((wy - 60)) 1 0.5; sleep 2.5; done
cat_at; box Safari; say "before the drag: $motion on $on, window $wid"; film 10-drag 9; sleep 1.5
hand drag $((wx + 260)) $((wy + 14)) $((wx + 520)) $((wy + 90)) 1.6 0.5 "$out/drag.csv" "$wid"; sleep 0.3; snap 10-dragged; settle; frames 10-drag 10; cat_at; say "after the drag: $motion on $on"
box Safari; film 11-fast 7; sleep 1.5; hand drag $((wx + 260)) $((wy + 14)) $((wx + 20)) $((wy + 30)) 0.35 0.4 "$out/drag-fast.csv" "$wid"; settle; frames 11-fast 10; cat_at; say "after a quick drag: $motion on $on"
box Safari; film 12-resize 9; sleep 1.5; hand drag $((wx + ww - 1)) $((wy + 260)) $((wx + ww - 260)) $((wy + 260)) 1.5 0.5 "$out/resize.csv" "$wid"; settle; frames 12-resize 8; snap 12-resized; cat_at; say "after the resize: $motion on $on"

say "Other windows cover, hide, minimize and close"
front "Google Chrome"; sleep 1.2; snap 13-chrome-in-front; front Safari; sleep 1
hand window Safari minimize; sleep 0.5; snap 13-minimized-0; sleep 2; snap 13-minimized-1; cat_at; say "her window is minimized: $motion on $on"
hand window Safari restore; sleep 3; snap 13-restored
for name in Maps Music "System Settings" "Activity Monitor"; do unhide "$name"; front "$name"; sleep 0.8; done; sleep 2; snap 14-many-windows
load "Twelve apps, many windows" 20
for name in Maps Music "System Settings" "Activity Monitor"; do hide "$name"; done; sleep 1

say "Typing while she is mad with catnip"
front TextEdit; sleep 0.8; box TextEdit; hand click $((wx + 200)) $((wy + 120)); tile 1 0 2; shut; front TextEdit; sleep 0.5; hand move $((W / 2)) $((H / 3))
film 15-catnip 30; text="The quick brown cat jumps over the lazy dog again and again. "
for n in 1 2 3 4 5 6 7; do events "keystroke \"$text\""; sleep 1; snap "15-catnip-$n"; done
settle; frames 15-catnip 2
events 'get value of text area 1 of scroll area 1 of window 1 of process "TextEdit"' > "$out/typed.txt" 2>&1
grep -c "" "$out/typed.txt"; say "typed letters that arrived: $(tr -cd 'a-zA-Z' < "$out/typed.txt" | wc -c)"

say "A course between the windows"
hide Calendar; tile 2 1 2; tile 2 0 2; tile 2 2 1; tile 2 1 1; tile 2 2 2; shut; sleep 1; snap 16-course; film 16-run 20; tile 5 1 2; shut; for n in 1 2 3 4 5 6; do sleep 2; snap "16-course-$n"; done; load "Running the course" 10; settle; frames 16-run 3

say "Mission Control, full screen, Dock and Stage Manager"
open -a "Mission Control"; sleep 1.5; snap 17-mission-control; events 'key code 53'; sleep 1.5
hand window "Google Chrome" full; sleep 4; snap 18-full-screen; load "Behind a full screen film" 15; hand window "Google Chrome" unfull; sleep 4; snap 18-back; cat_at; say "after full screen: $motion on $on"
defaults write com.apple.dock autohide -bool true; killall Dock; sleep 5; snap 19-dock-hidden; cat_at; say "Dock hidden: $motion on $on at $cy"
defaults write com.apple.dock orientation left; defaults write com.apple.dock autohide -bool false; killall Dock; sleep 6; snap 19-dock-left; cat_at; say "Dock at the left: $motion on $on at $cx $cy"
defaults write com.apple.dock orientation bottom; killall Dock; sleep 5; snap 19-dock-back
defaults write com.apple.WindowManager GloballyEnabled -bool true; sleep 5; snap 20-stage-manager; front Notes; sleep 3; snap 20-stage-manager-2; defaults write com.apple.WindowManager GloballyEnabled -bool false; sleep 3

say "Everything at once: every core is busy"
for n in $(seq "$(sysctl -n hw.ncpu)"); do yes > /dev/null & done 2>/dev/null; sleep 2; echo "busy $(date +%s)" >> "$out/marks.txt"; tile 5 1 1; shut; film 21-busy 8; load "Every core busy" 15; echo "calm $(date +%s)" >> "$out/marks.txt"; killall yes; settle; frames 21-busy 5

say "Asleep on a busy desk"
tile 5 2 0; shut; hand move $((W / 2)) $((H / 7)); sleep 25; snap 22-asleep; load "Asleep, apps open" 30
for n in 1 2 3; do sleep 2; snap "23-end-$n"; done
hand windows > "$out/windows-end.txt"; cp "$HOME/Library/Application Support/Mikica/mikica.log" "$out/log.txt"; cp "$HOME/Library/Application Support/Mikica/"*.json "$out/" 2>/dev/null
say "Done; Mikica is $(pgrep -x Mikica > /dev/null && echo alive || echo gone)"; ls "$HOME/Library/Logs/DiagnosticReports" 2>/dev/null | grep -i mikica | tee -a "$out/story.txt"
killall Mikica; [ -n "$screen" ] && kill "$screen" 2>/dev/null; exit 0
