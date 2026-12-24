#!/bin/bash
# Lives with Mikica on a Mac that is really used: many open apps, a real mouse, windows that are moved, covered, closed and full screen.
# Leaves pictures, films and numbers in shots/. Nothing here may stop the rest, so there is no set -e.
cd "$(dirname "$0")/../.."
out="$PWD/shots"; mkdir -p "$out/films"; watch="$out/watch"
swiftc -O -swift-version 5 tools/busy/hand.swift -o "$RUNNER_TEMP/hand" || exit 1
clang -fobjc-arc -framework Foundation -framework CoreGraphics tools/busy/screen.m -o "$RUNNER_TEMP/screen" || echo "no virtual screen"

began=$(date +%s)
say() { echo "[$(( $(date +%s) - began )) s] $*" | tee -a "$out/story.txt"; }
lim() { perl -e 'alarm shift; exec @ARGV or die' "$@"; }                  # at most so many seconds, then the command is stopped
hand() { lim 25 "$RUNNER_TEMP/hand" "$@"; }
events() { lim 12 osascript -e "tell application \"System Events\" to $1" 2>&1; }
blind=0
snap() { # a picture, and where she is in it; after four failures there is no use in trying
  [ "$blind" -ge 4 ] && return
  if lim 12 screencapture -x -C -t jpg "$out/$1.jpg"; then echo "$(perl -MTime::HiRes=time -e 'printf "%.2f", time') $1 | $(grep -E '^cat' "$watch/now.txt" 2>/dev/null)" >> "$out/snaps.txt"
  else blind=$((blind + 1)); say "No picture $1, windows now:"; hand windows | head -30 | tee -a "$out/story.txt"; fi
}
film() { [ "$blind" -ge 4 ] || lim $(( $2 + 10 )) screencapture -x -C -v -V "$2" "$out/films/$1.mov" > /dev/null 2>&1 & }     # name, seconds
frames() { [ -f "$out/films/$1.mov" ] && lim 90 "$RUNNER_TEMP/hand" frames "$out/films/$1.mov" "$out/films/$1-" "$2" | sed "s/^/$1: /" | tee -a "$out/story.txt"; } # name, pictures per second
now() { grep -E "^$1 " "$watch/now.txt" | cut -d' ' -f2-; }
cat_at() { read -r cx cy motion on doing < <(now cat); }
cpu() { ps -A -o cputime=,comm= | grep -E "$1" | awk '{ split($1, t, /[:.]/); s += t[1] * 60 + t[2] + t[3] / 100 } END { print s + 0 }'; }
mikica='Mikica.app/Contents/MacOS/Mikica$'
settle() { local job; for job in $(jobs -p); do [ "$job" = "${screen:-0}" ] || wait "$job"; done; } # until the film and the hand are done
load() { # what, seconds
  local a b c d; a=$(cpu "$mikica"); b=$(cpu 'WindowServer$'); sleep "$2"; c=$(cpu "$mikica"); d=$(cpu 'WindowServer$')
  local all; all=$(top -l 2 -s 3 -n 0 | grep 'CPU usage' | tail -1)
  local pid; pid=$(pgrep -x Mikica); local mem=0; [ -n "$pid" ] && mem=$(( $(ps -o rss= -p "$pid") / 1024 ))
  echo "$1 | Mikica $(echo "($c - $a) * 100 / $2" | bc -l | cut -c1-5) % of one core, $mem MB | WindowServer $(echo "($d - $b) * 100 / $2" | bc -l | cut -c1-5) % | $all" | tee -a "$out/load.txt"
}
is() { for _ in 1 2 3 4 5 6 7 8; do read -r px py open < <(now panel); [ "$open" = "$1" ] && return 0; sleep 0.25; done; return 1; } # whether the panel is open, 1 or 0
panel() { read -r px py open < <(now panel); [ "$open" = 1 ] && return; read -r ix iy < <(now icon); hand click "$ix" "$iy"; is 1 || say "The panel did not open"; sleep 0.3; }
shut() { sleep 0.3; read -r px py open < <(now panel); [ "$open" = 1 ] && events "key code 53" > /dev/null; is 0 || say "The panel did not close"; }
page() { panel; hand click $((px + 58)) $((py + 122 + 34 * $1)); sleep 0.4; }  # 0 feed, 1 play, 2 her place, 3 on windows, 4 decorate, 5 ask, 6 settings
tile() { page "$1"; hand click $((px + 172 + 96 * $2)) $((py + 145 + 88 * $3)); sleep 0.4; }           # page, column, row
pull() { page "$1"; hand drag $((px + 172 + 96 * $2)) $((py + 145 + 88 * $3)) "$4" "$5" 1.2 0.4; sleep 0.4; } # and where to
front() { events "set frontmost of process \"$1\" to true" > /dev/null; }
hide() { events "set visible of process \"$1\" to false" > /dev/null; }
unhide() { events "set visible of process \"$1\" to true" > /dev/null; }
put() { hand place "$1" $(( $2 * W / 1440 )) $(( $3 * H / 900 )) $(( $4 * W / 1440 )) $(( $5 * H / 900 )) 2>&1; } # app and place, as on a screen of 1440 x 900
box() { read -r wx wy ww wh wid < <(hand box "$1"); }

say "$(sw_vers -productVersion) $(uname -m), $(sysctl -n hw.ncpu) cores, $(( $(sysctl -n hw.memsize) / 1073741824 )) GB, $(sysctl -n machdep.cpu.brand_string)"
hand can | tee -a "$out/story.txt"
read -r W H scale < <(hand size); say "The Mac's own screen: $W x $H, $scale pixels per point"
if [ "$scale" != 2 ] && [ -x "$RUNNER_TEMP/screen" ]; then
  "$RUNNER_TEMP/screen" 1440 900 > "$out/screen.txt" 2>&1 & screen=$!; sleep 7; cat "$out/screen.txt"; hand can | tee -a "$out/story.txt"
  read -r W H scale < <(hand size); lim 12 screencapture -x "$out/00-screen.png"; say "Now: $W x $H, $scale pixels per point, picture $(sips -g pixelWidth "$out/00-screen.png" 2>/dev/null | tail -1)"
  if [ "$W" != 1440 ] || [ ! -s "$out/00-screen.png" ]; then kill $screen; sleep 3; read -r W H scale < <(hand size); say "Back to the Mac's own screen: $W x $H"; fi
fi
defaults write -g NSQuitAlwaysKeepsWindows -bool false
defaults write com.apple.dock tilesize -int 48; defaults write com.apple.dock show-recents -bool false; killall Dock; sleep 3
picture=$(ls /System/Library/Desktop\ Pictures/*.heic /System/Library/Desktop\ Pictures/*/*.heic 2>/dev/null | head -1); ls /System/Library/Desktop\ Pictures | head -30 >> "$out/story.txt"
[ -n "$picture" ] && hand wallpaper "$picture" | tee -a "$out/story.txt"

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
