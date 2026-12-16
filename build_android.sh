#!/usr/bin/env bash
# Builds the APK in tiers so a problem in an optional native feature never blocks the app:
#  full   = core native features + Google Play services features
#  core   = core native features only
#  stable = plain app (previous behaviour)
set -u
A=android
M=$A/app/src/main/AndroidManifest.xml
G=$A/app/build.gradle
J=$A/app/src/main/java/com/lab/tasks
R=$A/app/src/main/res
SUM="${GITHUB_STEP_SUMMARY:-/dev/null}"
cp "$M" /tmp/M.base
cp "$G" /tmp/G.base

clean() {
  rm -f $J/LabNative.java $J/AlarmReceiver.java $J/BootReceiver.java $J/TasksWidget.java $J/LabGms.java $J/GeofenceReceiver.java $J/GeoBootReceiver.java
  rm -f $R/layout/widget_tasks.xml $R/xml/tasks_widget_info.xml $R/drawable/widget_bg.xml
  cp /tmp/M.base "$M"
  cp /tmp/G.base "$G"
}
apply1() {
  mkdir -p $R/layout $R/xml $R/drawable
  cp android-extra/core/*.java $J/
  cp -r android-extra/res/* $R/
  python3 scripts/patch_android.py $A 1 || return 1
}
apply2() {
  cp android-extra/gms/*.java $J/
  python3 scripts/patch_android.py $A 2 || return 1
}
build() {
  (cd $A && ./gradlew assembleDebug --no-daemon --console=plain) 2>&1 | tee "/tmp/build_$1.log"
  return ${PIPESTATUS[0]}
}
fail() {
  { echo "#### Build attempt '$1' failed"; echo '```'; grep -E "error:|What went wrong|FAILED|Execution failed" -A3 "/tmp/build_$1.log" | head -40; echo '```'; } >> "$SUM"
}

TIER=""
clean; apply1 && apply2
if build full; then TIER=full; else
  fail full
  clean; apply1
  if build core; then TIER=core; else
    fail core
    clean
    if build stable; then TIER=stable; fi
  fi
fi
echo "### Native tier built: ${TIER:-none}" >> "$SUM"
echo "Native tier built: ${TIER:-none}"
[ -n "$TIER" ]
