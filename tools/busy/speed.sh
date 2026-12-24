#!/bin/bash
# Is the script compiled inside the app, and does it get faster when the app is allowed to? And does she stay away from a full screen film?
source "$(dirname "$0")/common.sh"
middle() { sort -n | awk '{a[NR]=$1} END {print a[int((NR+1)/2)]}'; }
jsc=$(ls /System/Library/Frameworks/JavaScriptCore.framework/Versions/*/Helpers/jsc 2>/dev/null | head -1)
loop='var t=preciseTime(),s=0;(function(){for(var i=0;i<3e7;i++){s=(s+i*7)&1048575}})();print(Math.round((preciseTime()-t)*1000)+" ms")'
[ -n "$jsc" ] && say "macOS's own script tool: compiled $(lim 20 "$jsc" -e "$loop"), not compiled $(lim 30 "$jsc" --useJIT=0 -e "$loop")"
try() { # name, how it is signed
  rm -rf "$RUNNER_TEMP/$1"; mkdir -p "$RUNNER_TEMP/$1"; cp -R dist/Mikica.app "$RUNNER_TEMP/$1/"; [ -n "$2" ] && codesign --force --sign - $2 "$RUNNER_TEMP/$1/Mikica.app"
  lim 20 open -n "$RUNNER_TEMP/$1/Mikica.app" --args --watch "$out/watch-$1"; sleep 6; pid=$(pgrep -x Mikica)
  used=$(top -l 2 -s 18 -pid "$pid" -stats cpu | tail -1); sleep 1; killall Mikica; sleep 2
  say "$1: test script $(cat "$out/watch-$1/script.txt"), a picture $(awk -F, '$4<20{print $3}' "$out/watch-$1/ticks.csv" | middle) ms of which script $(awk -F, '$4<20{print $13}' "$out/watch-$1/ticks.csv" | middle) ms, $(wc -l < "$out/watch-$1/ticks.csv") pictures, $used % of a core"
}
try now ""; try allowed "--entitlements tools/busy/allow-jit.plist"; try hardened "--options runtime --entitlements tools/busy/allow-jit.plist"; try now-again ""; try allowed-again "--entitlements tools/busy/allow-jit.plist"
say "A full screen film, with the trial"
lim 20 open -a Safari "file://$PWD/tools/busy/video.html"; sleep 10; front Safari
lim 20 open -n dist/Mikica.app --args --watch "$watch" --trial-full; sleep 10; snap 40-before
hand window Safari full; sleep 6; snap 41-full; load "Behind a full screen film, with the trial" 12; hand window Safari unfull; sleep 5; snap 42-back
say "Done; Mikica is $(pgrep -x Mikica > /dev/null && echo alive || echo gone)"
killall Mikica; [ -n "$screen" ] && kill "$screen" 2>/dev/null; exit 0
