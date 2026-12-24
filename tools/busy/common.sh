# What both days at the busy desk need: the mouse, pictures, films and numbers. Sourced by run.sh and again.sh.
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
  "$RUNNER_TEMP/screen" 1470 956 > "$out/screen.txt" 2>&1 & screen=$!; sleep 7; cat "$out/screen.txt"; hand can | tee -a "$out/story.txt"
  read -r W H scale < <(hand size); lim 12 screencapture -x "$out/00-screen.png"; say "Now: $W x $H, $scale pixels per point, picture $(sips -g pixelWidth "$out/00-screen.png" 2>/dev/null | tail -1)"
  if [ "$W" != 1470 ] || [ ! -s "$out/00-screen.png" ]; then kill $screen; sleep 3; read -r W H scale < <(hand size); say "Back to the Mac's own screen: $W x $H"; fi
fi
for less in reduceTransparency reduceMotion; do defaults write com.apple.universalaccess $less -bool false || true; done # test Macs show no glass and no movement by default
defaults write -g NSQuitAlwaysKeepsWindows -bool false
defaults write com.apple.dock tilesize -int 48; defaults write com.apple.dock show-recents -bool false; killall Dock; sleep 3
picture=$(ls /System/Library/Desktop\ Pictures/*.heic /System/Library/Desktop\ Pictures/*/*.heic 2>/dev/null | head -1); ls /System/Library/Desktop\ Pictures | head -30 >> "$out/story.txt"
[ -n "$picture" ] && hand wallpaper "$picture" | tee -a "$out/story.txt"

