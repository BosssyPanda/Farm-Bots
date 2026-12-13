#!/bin/bash
# Runs the proof jobs one at a time, each behind the memory gate and the machine-wide heavy lock, and saves the real
# output. Usage: run-proof.sh <tag> <job>...   jobs: lint verify engine-test coverage examples vitest
# Logs go to proof/content-first-pass/logs/<job>-<tag>.log, each ending in "exit <code>".
set -u
cd "$(dirname "$0")/../../.." || exit 2
TAG="$1"; shift
LOGS=proof/content-first-pass/logs
LOCK="$HOME/Developer/.farm-bots-heavy.lock"
JAVA_HOME_17=$(node scripts/java-env.mjs --print)
# The memory gate is a helper script outside the repo; FB_GATE names it.
source "${FB_GATE:?set FB_GATE to the memory-gate script}"
mkdir -p "$LOGS"
for JOB in "$@"; do
  case "$JOB" in
    lint) CMD=(npm run content:lint) ;;
    verify) CMD=(npm run content:verify) ;;
    engine-test) CMD=(npm run engine:test) ;;
    coverage) CMD=(npm run engine:test -- --coverage) ;;
    examples) CMD=(node proof/content-first-pass/tools/check-examples.mjs "$PWD" "$JAVA_HOME_17") ;;
    vitest) CMD=(env VITEST_MAX_WORKERS=2 npm run test) ;;
    *) echo "unknown job $JOB"; exit 2 ;;
  esac
  tries=0
  until fb_gate; do
    tries=$((tries + 1))
    if [ "$tries" -ge 40 ]; then echo "gate stayed closed; giving up before $JOB"; exit 3; fi
    sleep 30
  done
  echo "== $JOB ($TAG) $(date '+%H:%M:%S')"
  lockf -k -t 1800 "$LOCK" "${CMD[@]}" > "$LOGS/$JOB-$TAG.log" 2>&1
  CODE=$?
  echo "exit $CODE" >> "$LOGS/$JOB-$TAG.log"
  echo "== $JOB ($TAG) exit $CODE $(date '+%H:%M:%S')"
done
