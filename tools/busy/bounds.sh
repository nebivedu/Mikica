#!/bin/bash
# What macOS says about the place of a window while it is minimized, restored, or put aside by Stage Manager.
source "$(dirname "$0")/common.sh"
swiftc -O -swift-version 5 tools/busy/bounds.swift -o "$RUNNER_TEMP/bounds" || exit 1
printf 'Dear diary,\n' > "$RUNNER_TEMP/diary.txt"
lim 20 open -a Notes; lim 20 open /Applications; lim 20 open -a Calculator; lim 30 open -a TextEdit "$RUNNER_TEMP/diary.txt"; sleep 12
put Notes 60 420 520 390; put Finder 700 90 700 420; put Calculator 1180 500 230 300; hand place TextEdit 300 330 640 300; front TextEdit; sleep 2; hand windows | tee "$out/before.txt"
follow() { lim $(( $2 + 10 )) "$RUNNER_TEMP/bounds" "$2" > "$out/$1.txt" & }
for effect in genie scale; do
  defaults write com.apple.dock mineffect -string "$effect"; killall Dock; sleep 5; front TextEdit; sleep 1
  follow "$effect-minimize" 4; sleep 1; hand window TextEdit minimize; settle; snap "$effect-minimized"
  follow "$effect-restore" 4; sleep 1; hand window TextEdit restore; settle; snap "$effect-restored"
done
follow hide 3; sleep 1; hide TextEdit; settle; follow unhide 3; sleep 1; unhide TextEdit; settle
front TextEdit; follow mission 5; sleep 1; open -a "Mission Control"; sleep 2; snap mission; events "key code 53" > /dev/null; settle
front TextEdit; follow stage-on 7; sleep 1; defaults write com.apple.WindowManager GloballyEnabled -bool true; settle; snap stage-on; hand windows > "$out/stage-on-all.txt"
for name in Notes TextEdit Finder; do follow "stage-$name" 4; sleep 1; front "$name"; settle; snap "stage-$name"; done
follow stage-minimize 4; sleep 1; hand window Finder minimize; settle; snap stage-minimized
front TextEdit; sleep 2; follow stage-off 6; sleep 1; defaults write com.apple.WindowManager GloballyEnabled -bool false; settle; snap stage-off
tail -n +1 "$out"/{genie,scale,hide,unhide,mission,stage}*.txt; [ -n "$screen" ] && kill "$screen" 2>/dev/null; exit 0
