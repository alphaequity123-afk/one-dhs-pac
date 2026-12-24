"""Pieces still to record: total, worker 0's share, worker 1's share (the recorders split the job list by position)."""
import json, os, sys
S = "/tmp/claude-0/s/497655249612/scratchpad/lead/voice"
jobs = json.load(open(f"{S}/jobs-ordered.json"))
have = {n[:-4] for n in os.listdir(f"{S}/wav") if n.endswith(".wav")}
left = [i for i, j in enumerate(jobs) if j["id"] not in have]
print(len(left), sum(i % 2 == 0 for i in left), sum(i % 2 == 1 for i in left), len(jobs) - len(left))
