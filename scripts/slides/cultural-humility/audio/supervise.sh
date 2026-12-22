#!/bin/bash
# Keeps the one voice job and its listener going. Starts the voice job only when there is room under the memory limit all
# jobs on this machine share, and marks both as the first to give way if the limit is ever reached, so no one else's work is.
A=/tmp/claude-0/s/497655249612/scratchpad/ch-slides/audio
G=/sys/fs/cgroup/memory/process_api/01a29cee-18ed-763a-a570-e5bea978140b/claude-code-bash
room() { echo $(( ( $(cat $G/memory.limit_in_bytes) - $(awk '/^total_rss /{print $2}' $G/memory.stat) - $(awk '/^total_shmem /{print $2}' $G/memory.stat) ) / 1048576 )); }
alive() { [ -s "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }
say() { echo "$(date +%H:%M:%S) $*" >> $A/run.log; }
cd /home/user/voice-work
while [ ! -e $A/STOP ]; do
  if ! alive $A/verify.pid && { [ ! -e $A/GEN_DONE ] || ls $A/redo/*.json >/dev/null 2>&1; }; then
    NO_MEDIUM=1 nohup setsid /tmp/claude-0/s/497655249612/scratchpad/asr-venv/bin/python -u $A/verify_clips.py >> $A/verify.log 2>&1 &
    echo $! > $A/verify.pid; echo 700 > /proc/$!/oom_score_adj; say "listener started ($!)"
  fi
  if ! alive $A/gen.pid && [ ! -e $A/GEN_DONE ]; then
    r=$(room)
    if [ "$r" -ge 6400 ]; then
      WORKERS=${WORKERS:-3} WTHREADS=1 OMP_WAIT_POLICY=PASSIVE MALLOC_ARENA_MAX=2 nohup setsid /home/user/voice-work/venv/bin/python3 -u $A/gen_clips.py >> $A/gen.log 2>&1 &
      echo $! > $A/gen.pid; echo 800 > /proc/$!/oom_score_adj; say "voice job started ($!), room under the shared limit was $r MB"
    else say "waiting: room under the shared limit $r MB (need 6400)"; fi
  fi
  sleep 30
done
say "STOP seen; supervisor ends"
