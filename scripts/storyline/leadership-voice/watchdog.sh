#!/bin/bash
# Keeps the two leadership recorders running: starts one that has pieces left and is not running, restarts one whose
# memory passes 6.5 GB (finished pieces are kept, so at most one piece is redone), and logs every 30 seconds. When all
# 416 are done it records the African American course's rewritten slides and remakes that course's audio.
S=/tmp/claude-0/s/497655249612/scratchpad/lead/voice
T=/tmp/claude-0/s/497655249612/scratchpad
cd /home/user/voice-work
start() {
  CACHE=$S/cache OUT=$S/wav JOBS=$S/jobs-ordered.json WORKER=$1 WORKERS=2 THREADS=2 HF_HUB_OFFLINE=1 \
    nohup setsid /home/user/voice-work/venv/bin/python $S/lead_voice.py >> $S/run-$1.log 2>&1 < /dev/null &
  echo "$!" > $S/worker-$1.pid
  echo "$(date -u +%m-%d_%H:%M:%S) started worker $1 (pid $!)" >> $S/watchdog.log
}
while true; do
  read total w0 w1 done_count < <(python3 -I $S/left.py)
  if [ "$total" -eq 0 ]; then
    echo "$(date -u +%m-%d_%H:%M:%S) all 416 done; recording the African American slides" >> $S/watchdog.log
    CACHE=$S/cache OUT=$T/sl-voice/wav JOBS=$T/sl-voice/jobs3.json WORKER=0 WORKERS=1 THREADS=4 HF_HUB_OFFLINE=1 \
      /home/user/voice-work/venv/bin/python $S/lead_voice.py > $T/sl-voice/run3.log 2>&1 < /dev/null
    cd /home/user/lead-courses/scripts/storyline && /home/user/voice-work/venv/bin/python -I audio.py courses/african-american \
      $T/sl-voice/wav $T/music-dl/course $T/sl-pack > $T/sl-voice/export3.log 2>&1
    echo "$(date -u +%m-%d_%H:%M:%S) African American audio remade" >> $S/watchdog.log
    exit 0
  fi
  for w in 0 1; do
    [ "$w" -eq 0 ] && mine=$w0 || mine=$w1
    pid=$(cat $S/worker-$w.pid 2>/dev/null)
    if [ -z "$pid" ] || ! kill -0 "$pid" 2>/dev/null; then
      [ "$mine" -gt 0 ] && start $w
    else
      rss=$(awk '/VmRSS/ {print int($2/1024)}' /proc/$pid/status 2>/dev/null)
      if [ -n "$rss" ] && [ "$rss" -gt 6500 ]; then
        echo "$(date -u +%m-%d_%H:%M:%S) worker $w at ${rss} MB, restarting" >> $S/watchdog.log
        kill "$pid"; sleep 5; start $w
      fi
    fi
  done
  echo "$(date -u +%m-%d_%H:%M:%S) done=$done_count left=$total $(free -m | awk '/Mem/ {print "used=" $3 "MB avail=" $7 "MB"}')" >> $S/memory.log
  sleep 30
done
