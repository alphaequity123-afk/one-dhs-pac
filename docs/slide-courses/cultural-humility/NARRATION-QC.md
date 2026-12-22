# Cultural Humility slide course: narration record

Written by `audio/assemble.py`. One row for every narration clip: a slide, or a panel that opens on a slide.

## Result

- Narration clips in the course: **586** (39,918 words). Recorded so far: **28** (3,279 words, 19.0 minutes). Not yet recorded: **558**.
- Of the recorded clips, **18** were cut from the recording on the page today and **10** were made new, all in the same voice.
- Words match the script word for word (speech to text, then compared): **28 of 28**. Clips that differ are listed below with what was heard.
- Loudness of clips of 3 seconds or more: -16.3 to -16.0 LUFS (target -16); median -16.1.

- Voice measure of the new clips against the reader's reference (the route keeps a piece at 0.93 or above): lowest 0.979, median 0.991.
- Format: MP3, one channel, 24 kHz, 48 kbit/s. Captions are the script itself, timed from the listener’s word times; a clip is marked “captions checked” only when its words match.

## Whose voice is on the page today

The recording on the page today has two speakers (repo record `data/media/releases/cultural-humility-v3-v4-provenance.json.gz`: “the two speakers in the user-selected program podcast recording”). Twelve seconds from the middle of each scene were measured against the reader's reference with the engine's own speaker measure: every scene of the first speaker, every third scene of the second.

- First speaker (a woman, 19 scenes): 0.981 to 0.985. Two of her scenes were also measured whole and by halves: 0.982 to 0.984.
- Second speaker (a man, 5 scenes measured): 0.920 to 0.926.
- Rule used: the first speaker counts as the reader only at 0.96 or more on every piece and at least 0.02 clear of the second speaker (other approved voices reach 0.94 on this measure; the reader's own recordings read 0.986 to 0.991, per docs/KELLY-READINGS.md). Result: **the first speaker is the reader; her 18 scenes were cut from the recording**.

## How the words were compared

Every piece was transcribed by a speech recogniser (Whisper small.en) and compared with its script word by word, ignoring capitals, punctuation and accents. A piece whose words differed was recorded again, up to three takes, and the first take that matched was kept.

- Second hearing. The recogniser writes “here's” for a plainly spoken “here is” (in one piece the word lasts 0.7 seconds). A piece that differed was therefore heard a second time by the same recogniser after seven plain sentences in full forms, none of them from the course. Of 36 pieces in the recorded clips, 2 matched on the second hearing; takes that still differed were recorded again. A larger second recogniser (medium.en) was used for the cut scenes; it could not run beside the voice job within this machine's shared memory limit.
- Same sounds. “ask someone” and “asks someone” cannot be told apart by ear or by the recogniser (a final s runs into the s that starts the next word), so that one pattern is not counted as a difference.
- Spellings the recogniser may choose for the same sounds, counted as the same word: “52” for “fifty two”; “70” for “seventy”; “1998” for “nineteen ninety eight”; “1436” for “fourteen thirty six”; “1436” for “one thousand four hundred (and )?thirty six”; “1433” for “fourteen thirty three”; “1433” for “one thousand four hundred (and )?thirty three”; “14's” for “fourteen's”; “14” for “fourteen”; “okay” for “ok”; “dhs” for “d h s”; “ada” for “a d a”; “tervalon” for “turvelin”; “cirleen deblaere” for “serline deblair”. The two surnames are source authors named in the scenes.
- Clips where at least one piece needed more than one take: 1.

## Scenes not cut although the reader already reads them

- `scene-wrong-sideways`: The recording on the page today says “you're still caring or fair” where the words are “you are still caring or fair” (two listeners heard it), so this scene is recorded again.

## By section

| Section | Clips | Recorded | Cut | Made | Minutes | Words match |
|---|---:|---:|---:|---:|---:|---:|
| The course: start, six parts, practice chooser, action plan, closing, sources | 74 | 28 | 18 | 10 | 19.0 | 28 of 28 |
| Practice: All staff | 52 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: admin-support | 50 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: data-research | 50 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: eligibility-public | 50 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: enterprise-services | 50 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: executive | 42 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: finance-contracts | 50 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: licensing-integrity | 42 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: managers | 42 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: policy-program | 42 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| Practice: supervisors | 42 | 0 | 0 | 0 | 0.0 | 0 of 0 |
| **All** | 586 | 28 | 18 | 10 | 19.0 | 28 of 28 |

## Clips whose words differ from the script

None.


## Not yet recorded

- The course: start, six parts, practice chooser, action plan, closing, sources: 46 clips
- Practice: All staff: 52 clips
- Practice: admin-support: 50 clips
- Practice: data-research: 50 clips
- Practice: eligibility-public: 50 clips
- Practice: enterprise-services: 50 clips
- Practice: executive: 42 clips
- Practice: finance-contracts: 50 clips
- Practice: licensing-integrity: 42 clips
- Practice: managers: 42 clips
- Practice: policy-program: 42 clips
- Practice: supervisors: 42 clips

## Every clip

| Clip | Where | Source | Seconds | LUFS | Voice | Takes | Words match |
|---|---|---|---:|---:|---:|---:|---|
| `title` | Title slide | made | 8.6 | -16.1 | 0.994 | 1 | yes |
| `about` | About this course | made | 38.8 | -16.3 | 0.991 | 1 | yes |
| `objectives` | What you will practice | made | 42.0 | -16.3 | 0.979 | 3 | yes |
| `how` | How this course works | made | 34.8 | -16.2 | 0.991 | 1 | yes |
| `menu` | Course menu | made | 12.9 | -16.2 | 0.994 | 1 | yes |
| `scene-welcome-open` | Part 1, Cultural Humility | cut (v3 0.13-47.02s) | 47.0 | -16.0 | measured above |  | yes |
| `scene-welcome-entrance` | Part 1, Correct and still hard to use | cut (v3 47.10-97.62s) | 50.6 | -16.0 | measured above |  | yes |
| `scene-welcome-research` | Part 1, Two sides of humility | cut (v3 97.62-151.19s) | 53.6 | -16.0 | measured above |  | yes |
| `scene-welcome-path` | Part 1, The path ahead | cut (v3 151.19-202.75s) | 51.6 | -16.1 | measured above |  | yes |
| `check-1-everyone-needs-change` | Part 1 check, choice A | made | 15.8 | -16.3 | 0.986 | 1 | yes |
| `check-1-address-settles-it` | Part 1 check, choice B | made | 19.3 | -16.2 | 0.99 | 1 | yes |
| `check-1-both-questions` | Part 1 check, choice C | made | 17.5 | -16.2 | 0.992 | 1 | yes |
| `check-1` | Part 1 check | made | 34.8 | -16.1 | 0.993 | 1 | yes |
| `reflect-1` | Part 1 reflection | made | 17.4 | -16.2 | 0.991 | 1 | yes |
| `scene-is-origins` | Part 2, Three commitments | not recorded | | | | | |
| `scene-is-ongoing` | Part 2, Two friends and one offer | cut (v3 258.14-306.98s) | 48.9 | -16.0 | measured above |  | yes |
| `scene-is-not` | Part 2, What it is not | not recorded | | | | | |
| `scene-is-competence` | Part 2, Knowledge and meaning | cut (v3 352.14-404.86s) | 52.8 | -16.0 | measured above |  | yes |
| `scene-is-stance` | Part 2, A stance, not a credential | not recorded | | | | | |
| `check-2-admit-not-knowing` | Part 2 check, choice A | not recorded | | | | | |
| `check-2-master-facts` | Part 2 check, choice B | not recorded | | | | | |
| `check-2-set-aside-expertise` | Part 2 check, choice C | not recorded | | | | | |
| `check-2-ongoing-practice` | Part 2 check, choice D | not recorded | | | | | |
| `check-2` | Part 2 check | not recorded | | | | | |
| `reflect-2` | Part 2 reflection | not recorded | | | | | |
| `scene-assume-observation` | Part 3, Observation or added reason | cut (v3 451.19-495.79s) | 44.7 | -16.1 | measured above |  | yes |
| `scene-assume-counter` | Part 3, What was asked, what was added | not recorded | | | | | |
| `scene-assume-learned` | Part 3, Learned meanings | cut (v3 544.78-594.84s) | 50.1 | -16.1 | measured above |  | yes |
| `scene-assume-self-critique` | Part 3, Three paths after a reaction | cut (v3 594.99-646.67s) | 51.7 | -16.1 | measured above |  | yes |
| `scene-assume-meaning-preference` | Part 3, A request, not a reason | cut (v3 646.71-695.41s) | 48.8 | -16.1 | measured above |  | yes |
| `scene-assume-rewrite` | Part 3, Narrow the label | cut (v3 695.47-745.01s) | 49.6 | -16.0 | measured above |  | yes |
| `check-3-request-vs-inference` | Part 3 check, choice A | not recorded | | | | | |
| `check-3-group-explanation` | Part 3 check, choice B | not recorded | | | | | |
| `check-3-prepared-answer` | Part 3 check, choice C | not recorded | | | | | |
| `check-3` | Part 3 check | not recorded | | | | | |
| `reflect-3` | Part 3 reflection | not recorded | | | | | |
| `scene-practice-purpose` | Part 4, A question with a purpose | not recorded | | | | | |
| `scene-practice-disclosure` | Part 4, Help without a story | cut (v4 45.25-93.10s) | 47.9 | -16.1 | measured above |  | yes |
| `scene-practice-brief` | Part 4, A brief prepares your questions | not recorded | | | | | |
| `scene-practice-opportunities` | Part 4, Cultural opportunities | not recorded | | | | | |
| `scene-practice-influence` | Part 4, Being heard is not the same as influence | not recorded | | | | | |
| `scene-practice-role` | Part 4, Carrying a question forward | not recorded | | | | | |
| `check-4-pause-help` | Part 4 check, choice A | not recorded | | | | | |
| `check-4-return-to-task` | Part 4 check, choice B | not recorded | | | | | |
| `check-4-infer-distrust` | Part 4 check, choice C | not recorded | | | | | |
| `check-4` | Part 4 check | not recorded | | | | | |
| `reflect-4` | Part 4 reflection | not recorded | | | | | |
| `scene-wrong-will-happen` | Part 5, Missed moments will happen | cut (v4 290.09-332.29s) | 42.3 | -16.0 | measured above |  | yes |
| `scene-wrong-correction` | Part 5, A correction is information | cut (v4 332.29-379.95s) | 47.7 | -16.1 | measured above |  | yes |
| `scene-wrong-sideways` | Part 5, Three sideways repairs | not recorded | | | | | |
| `scene-wrong-downstream` | Part 5, Where the first reading went | cut (v4 427.81-476.23s) | 48.5 | -16.0 | measured above |  | yes |
| `scene-wrong-formal` | Part 5, A misunderstanding or a formal concern | cut (v4 476.25-534.51s) | 58.3 | -16.1 | measured above |  | yes |
| `scene-wrong-comfort` | Part 5, Build comfort step by step | cut (v4 534.61-586.05s) | 51.5 | -16.1 | measured above |  | yes |
| `check-5-apologize-close` | Part 5 check, choice A | not recorded | | | | | |
| `check-5-explain-intent` | Part 5 check, choice B | not recorded | | | | | |
| `check-5-name-inference` | Part 5 check, choice C | not recorded | | | | | |
| `check-5` | Part 5 check | not recorded | | | | | |
| `reflect-5` | Part 5 reflection | not recorded | | | | | |
| `scene-work-both-true` | Part 6, A fact sheet is not a person | not recorded | | | | | |
| `scene-work-checklist` | Part 6, Arrangement or access | not recorded | | | | | |
| `scene-work-partnership` | Part 6, Partnership with honest limits | not recorded | | | | | |
| `scene-work-capacity` | Part 6, Openness needs capacity | not recorded | | | | | |
| `scene-work-responsibilities` | Part 6, A request needs no special words | not recorded | | | | | |
| `scene-work-follow-through` | Part 6, Learned, did, still unknown | not recorded | | | | | |
| `check-6-contract-enough` | Part 6 check, choice A | not recorded | | | | | |
| `check-6-drop-checklist` | Part 6 check, choice B | not recorded | | | | | |
| `check-6-keep-and-ask` | Part 6 check, choice C | not recorded | | | | | |
| `check-6` | Part 6 check | not recorded | | | | | |
| `reflect-6` | Part 6 reflection | not recorded | | | | | |
| `chooser` | Practice for your role | not recorded | | | | | |
| `action-plan` | Your action plan | not recorded | | | | | |
| `scene-closing` | Closing | cut (v4 886.17-936.54s) | 50.4 | -16.0 | measured above |  | yes |
| `sources` | Sources and guides | not recorded | | | | | |
| `chooser2` | Practice for another role | not recorded | | | | | |
| `sim-all-staff-role` | All staff practice, your role | not recorded | | | | | |
| `sim-all-staff-background` | All staff practice, background | not recorded | | | | | |
| `sim-all-staff-d1-email-setup` | All staff practice, situation 1 | not recorded | | | | | |
| `sim-all-staff-d1-email-d1-ask-background-coaching` | All staff practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-all-staff-d1-email-d1-ask-background-happens` | All staff practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-all-staff-d1-email-d1-rewrite-all-coaching` | All staff practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-all-staff-d1-email-d1-rewrite-all-happens` | All staff practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-all-staff-d1-email-d1-ask-route-coaching` | All staff practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-all-staff-d1-email-d1-ask-route-happens` | All staff practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-all-staff-d1-email-d1-thank-close-coaching` | All staff practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-all-staff-d1-email-d1-thank-close-happens` | All staff practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-all-staff-d1-email-prompt` | All staff practice, decision 1 | not recorded | | | | | |
| `sim-all-staff-r1-reply-setup` | All staff practice, adjust your approach 1 | not recorded | | | | | |
| `sim-all-staff-r1-reply-r1-suggest-question-coaching` | All staff practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-all-staff-r1-reply-r1-suggest-question-happens` | All staff practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-all-staff-r1-reply-r1-let-it-go-coaching` | All staff practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-all-staff-r1-reply-r1-let-it-go-happens` | All staff practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-all-staff-r1-reply-prompt` | All staff practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-all-staff-d2-comments-setup` | All staff practice, situation 2 | not recorded | | | | | |
| `sim-all-staff-d2-comments-d2-explain-for-them-coaching` | All staff practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-all-staff-d2-comments-d2-explain-for-them-happens` | All staff practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-all-staff-d2-comments-d2-content-and-need-coaching` | All staff practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-all-staff-d2-comments-d2-content-and-need-happens` | All staff practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-all-staff-d2-comments-d2-private-comfort-coaching` | All staff practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-all-staff-d2-comments-d2-private-comfort-happens` | All staff practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-all-staff-d2-comments-d2-back-the-room-coaching` | All staff practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-all-staff-d2-comments-d2-back-the-room-happens` | All staff practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-all-staff-d2-comments-prompt` | All staff practice, decision 2 | not recorded | | | | | |
| `sim-all-staff-r2-correction-setup` | All staff practice, adjust your approach 2 | not recorded | | | | | |
| `sim-all-staff-r2-correction-r2-defend-coaching` | All staff practice, adjust your approach 2, decision, choice A, coaching | not recorded | | | | | |
| `sim-all-staff-r2-correction-r2-defend-happens` | All staff practice, adjust your approach 2, decision, choice A, what happens | not recorded | | | | | |
| `sim-all-staff-r2-correction-r2-name-and-fix-coaching` | All staff practice, adjust your approach 2, decision, choice B, coaching | not recorded | | | | | |
| `sim-all-staff-r2-correction-r2-name-and-fix-happens` | All staff practice, adjust your approach 2, decision, choice B, what happens | not recorded | | | | | |
| `sim-all-staff-r2-correction-prompt` | All staff practice, adjust your approach 2, decision | not recorded | | | | | |
| `sim-all-staff-r2-label-setup` | All staff practice, adjust your approach 3 | not recorded | | | | | |
| `sim-all-staff-r2-label-r2-label-defend-coaching` | All staff practice, adjust your approach 3, decision, choice A, coaching | not recorded | | | | | |
| `sim-all-staff-r2-label-r2-label-defend-happens` | All staff practice, adjust your approach 3, decision, choice A, what happens | not recorded | | | | | |
| `sim-all-staff-r2-label-r2-label-name-and-fix-coaching` | All staff practice, adjust your approach 3, decision, choice B, coaching | not recorded | | | | | |
| `sim-all-staff-r2-label-r2-label-name-and-fix-happens` | All staff practice, adjust your approach 3, decision, choice B, what happens | not recorded | | | | | |
| `sim-all-staff-r2-label-prompt` | All staff practice, adjust your approach 3, decision | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-setup` | All staff practice, situation 3 | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-d3-hand-to-visitor-coaching` | All staff practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-d3-hand-to-visitor-happens` | All staff practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-d3-honest-loop-coaching` | All staff practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-d3-honest-loop-happens` | All staff practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-d3-promise-sign-coaching` | All staff practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-d3-promise-sign-happens` | All staff practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-d3-close-it-coaching` | All staff practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-d3-close-it-happens` | All staff practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-all-staff-d3-follow-through-prompt` | All staff practice, decision 3 | not recorded | | | | | |
| `sim-all-staff-practiced` | All staff practice, what you practiced | not recorded | | | | | |
| `sim-all-staff-week` | All staff practice, apply this in your work | not recorded | | | | | |
| `sim-admin-support-role` | Administrative support practice, your role | not recorded | | | | | |
| `sim-admin-support-background` | Administrative support practice, background | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-setup` | Administrative support practice, situation 1 | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-hear-and-help-coaching` | Administrative support practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-hear-and-help-happens` | Administrative support practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-promise-full-hour-coaching` | Administrative support practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-promise-full-hour-happens` | Administrative support practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-point-to-address-coaching` | Administrative support practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-point-to-address-happens` | Administrative support practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-late-rule-coaching` | Administrative support practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-late-rule-happens` | Administrative support practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-admin-support-d1-at-the-desk-prompt` | Administrative support practice, decision 1 | not recorded | | | | | |
| `sim-admin-support-r1-the-door-setup` | Administrative support practice, adjust your approach 1 | not recorded | | | | | |
| `sim-admin-support-r1-the-door-apologize-reschedule-coaching` | Administrative support practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-admin-support-r1-the-door-apologize-reschedule-happens` | Administrative support practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-admin-support-r1-the-door-ask-which-part-coaching` | Administrative support practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-admin-support-r1-the-door-ask-which-part-happens` | Administrative support practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-admin-support-r1-the-door-point-to-sign-coaching` | Administrative support practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-admin-support-r1-the-door-point-to-sign-happens` | Administrative support practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-admin-support-r1-the-door-prompt` | Administrative support practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-setup` | Administrative support practice, situation 2 | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-book-from-file-coaching` | Administrative support practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-book-from-file-happens` | Administrative support practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-ask-the-visitor-coaching` | Administrative support practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-ask-the-visitor-happens` | Administrative support practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-skip-interpreter-coaching` | Administrative support practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-skip-interpreter-happens` | Administrative support practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-ask-condition-coaching` | Administrative support practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-ask-condition-happens` | Administrative support practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-admin-support-d2-next-visit-prompt` | Administrative support practice, decision 2 | not recorded | | | | | |
| `sim-admin-support-r2-the-booking-setup` | Administrative support practice, adjust your approach 2 | not recorded | | | | | |
| `sim-admin-support-r2-the-booking-ask-and-rebook-coaching` | Administrative support practice, adjust your approach 2, decision, choice A, coaching | not recorded | | | | | |
| `sim-admin-support-r2-the-booking-ask-and-rebook-happens` | Administrative support practice, adjust your approach 2, decision, choice A, what happens | not recorded | | | | | |
| `sim-admin-support-r2-the-booking-explain-file-coaching` | Administrative support practice, adjust your approach 2, decision, choice B, coaching | not recorded | | | | | |
| `sim-admin-support-r2-the-booking-explain-file-happens` | Administrative support practice, adjust your approach 2, decision, choice B, what happens | not recorded | | | | | |
| `sim-admin-support-r2-the-booking-cancel-quietly-coaching` | Administrative support practice, adjust your approach 2, decision, choice C, coaching | not recorded | | | | | |
| `sim-admin-support-r2-the-booking-cancel-quietly-happens` | Administrative support practice, adjust your approach 2, decision, choice C, what happens | not recorded | | | | | |
| `sim-admin-support-r2-the-booking-prompt` | Administrative support practice, adjust your approach 2, decision | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-setup` | Administrative support practice, situation 3 | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-fix-the-route-coaching` | Administrative support practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-fix-the-route-happens` | Administrative support practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-just-this-visitor-coaching` | Administrative support practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-just-this-visitor-happens` | Administrative support practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-edit-template-coaching` | Administrative support practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-edit-template-happens` | Administrative support practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-note-confused-coaching` | Administrative support practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-note-confused-happens` | Administrative support practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-admin-support-d3-the-routine-prompt` | Administrative support practice, decision 3 | not recorded | | | | | |
| `sim-admin-support-practiced` | Administrative support practice, what you practiced | not recorded | | | | | |
| `sim-admin-support-week` | Administrative support practice, apply this in your work | not recorded | | | | | |
| `sim-data-research-role` | Data and research practice, your role | not recorded | | | | | |
| `sim-data-research-background` | Data and research practice, background | not recorded | | | | | |
| `sim-data-research-d1-the-finding-setup` | Data and research practice, situation 1 | not recorded | | | | | |
| `sim-data-research-d1-the-finding-drop-results-coaching` | Data and research practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-data-research-d1-the-finding-drop-results-happens` | Data and research practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-data-research-d1-the-finding-observation-and-questions-coaching` | Data and research practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-data-research-d1-the-finding-observation-and-questions-happens` | Data and research practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-data-research-d1-the-finding-add-brief-coaching` | Data and research practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-data-research-d1-the-finding-add-brief-happens` | Data and research practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-data-research-d1-the-finding-keep-draft-coaching` | Data and research practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-data-research-d1-the-finding-keep-draft-happens` | Data and research practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-data-research-d1-the-finding-prompt` | Data and research practice, decision 1 | not recorded | | | | | |
| `sim-data-research-r1-rewrite-setup` | Data and research practice, adjust your approach 1 | not recorded | | | | | |
| `sim-data-research-r1-rewrite-rewrite-observation-coaching` | Data and research practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-data-research-r1-rewrite-rewrite-observation-happens` | Data and research practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-data-research-r1-rewrite-defend-standard-coaching` | Data and research practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-data-research-r1-rewrite-defend-standard-happens` | Data and research practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-data-research-r1-rewrite-soften-words-coaching` | Data and research practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-data-research-r1-rewrite-soften-words-happens` | Data and research practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-data-research-r1-rewrite-prompt` | Data and research practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-data-research-d2-the-session-setup` | Data and research practice, situation 2 | not recorded | | | | | |
| `sim-data-research-d2-the-session-seek-signoff-coaching` | Data and research practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-data-research-d2-the-session-seek-signoff-happens` | Data and research practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-data-research-d2-the-session-promise-rerun-coaching` | Data and research practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-data-research-d2-the-session-promise-rerun-happens` | Data and research practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-data-research-d2-the-session-explain-whats-open-coaching` | Data and research practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-data-research-d2-the-session-explain-whats-open-happens` | Data and research practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-data-research-d2-the-session-ask-to-represent-coaching` | Data and research practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-data-research-d2-the-session-ask-to-represent-happens` | Data and research practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-data-research-d2-the-session-prompt` | Data and research practice, decision 2 | not recorded | | | | | |
| `sim-data-research-r2-whats-it-for-setup` | Data and research practice, adjust your approach 2 | not recorded | | | | | |
| `sim-data-research-r2-whats-it-for-say-whats-open-coaching` | Data and research practice, adjust your approach 2, decision, choice A, coaching | not recorded | | | | | |
| `sim-data-research-r2-whats-it-for-say-whats-open-happens` | Data and research practice, adjust your approach 2, decision, choice A, what happens | not recorded | | | | | |
| `sim-data-research-r2-whats-it-for-hand-them-draft-coaching` | Data and research practice, adjust your approach 2, decision, choice B, coaching | not recorded | | | | | |
| `sim-data-research-r2-whats-it-for-hand-them-draft-happens` | Data and research practice, adjust your approach 2, decision, choice B, what happens | not recorded | | | | | |
| `sim-data-research-r2-whats-it-for-follow-up-email-coaching` | Data and research practice, adjust your approach 2, decision, choice C, coaching | not recorded | | | | | |
| `sim-data-research-r2-whats-it-for-follow-up-email-happens` | Data and research practice, adjust your approach 2, decision, choice C, what happens | not recorded | | | | | |
| `sim-data-research-r2-whats-it-for-prompt` | Data and research practice, adjust your approach 2, decision | not recorded | | | | | |
| `sim-data-research-d3-the-report-setup` | Data and research practice, situation 3 | not recorded | | | | | |
| `sim-data-research-d3-the-report-claim-nothing-coaching` | Data and research practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-data-research-d3-the-report-claim-nothing-happens` | Data and research practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-data-research-d3-the-report-accurate-claims-coaching` | Data and research practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-data-research-d3-the-report-accurate-claims-happens` | Data and research practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-data-research-d3-the-report-use-managers-line-coaching` | Data and research practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-data-research-d3-the-report-use-managers-line-happens` | Data and research practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-data-research-d3-the-report-accurate-no-followup-coaching` | Data and research practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-data-research-d3-the-report-accurate-no-followup-happens` | Data and research practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-data-research-d3-the-report-prompt` | Data and research practice, decision 3 | not recorded | | | | | |
| `sim-data-research-practiced` | Data and research practice, what you practiced | not recorded | | | | | |
| `sim-data-research-week` | Data and research practice, apply this in your work | not recorded | | | | | |
| `sim-eligibility-public-role` | Eligibility and public service practice, your role | not recorded | | | | | |
| `sim-eligibility-public-background` | Eligibility and public service practice, background | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-setup` | Eligibility and public service practice, situation 1 | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-explain-letter-coaching` | Eligibility and public service practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-explain-letter-happens` | Eligibility and public service practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-talk-to-son-coaching` | Eligibility and public service practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-talk-to-son-happens` | Eligibility and public service practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-ask-how-coaching` | Eligibility and public service practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-ask-how-happens` | Eligibility and public service practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-guess-language-coaching` | Eligibility and public service practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-guess-language-happens` | Eligibility and public service practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-eligibility-public-d1-opening-prompt` | Eligibility and public service practice, decision 1 | not recorded | | | | | |
| `sim-eligibility-public-r1-regain-setup` | Eligibility and public service practice, adjust your approach 1 | not recorded | | | | | |
| `sim-eligibility-public-r1-regain-long-apology-coaching` | Eligibility and public service practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-eligibility-public-r1-regain-long-apology-happens` | Eligibility and public service practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-eligibility-public-r1-regain-name-and-ask-coaching` | Eligibility and public service practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-eligibility-public-r1-regain-name-and-ask-happens` | Eligibility and public service practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-eligibility-public-r1-regain-slow-down-coaching` | Eligibility and public service practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-eligibility-public-r1-regain-slow-down-happens` | Eligibility and public service practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-eligibility-public-r1-regain-prompt` | Eligibility and public service practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-setup` | Eligibility and public service practice, situation 2 | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-list-options-coaching` | Eligibility and public service practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-list-options-happens` | Eligibility and public service practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-ask-about-home-coaching` | Eligibility and public service practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-ask-about-home-happens` | Eligibility and public service practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-task-only-coaching` | Eligibility and public service practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-task-only-happens` | Eligibility and public service practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-promise-reopen-coaching` | Eligibility and public service practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-promise-reopen-happens` | Eligibility and public service practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-eligibility-public-d2-the-facts-prompt` | Eligibility and public service practice, decision 2 | not recorded | | | | | |
| `sim-eligibility-public-r2-redirect-setup` | Eligibility and public service practice, adjust your approach 2 | not recorded | | | | | |
| `sim-eligibility-public-r2-redirect-explain-why-coaching` | Eligibility and public service practice, adjust your approach 2, decision, choice A, coaching | not recorded | | | | | |
| `sim-eligibility-public-r2-redirect-explain-why-happens` | Eligibility and public service practice, adjust your approach 2, decision, choice A, what happens | not recorded | | | | | |
| `sim-eligibility-public-r2-redirect-return-to-task-coaching` | Eligibility and public service practice, adjust your approach 2, decision, choice B, coaching | not recorded | | | | | |
| `sim-eligibility-public-r2-redirect-return-to-task-happens` | Eligibility and public service practice, adjust your approach 2, decision, choice B, what happens | not recorded | | | | | |
| `sim-eligibility-public-r2-redirect-send-form-again-coaching` | Eligibility and public service practice, adjust your approach 2, decision, choice C, coaching | not recorded | | | | | |
| `sim-eligibility-public-r2-redirect-send-form-again-happens` | Eligibility and public service practice, adjust your approach 2, decision, choice C, what happens | not recorded | | | | | |
| `sim-eligibility-public-r2-redirect-prompt` | Eligibility and public service practice, adjust your approach 2, decision | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-setup` | Eligibility and public service practice, situation 3 | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-new-label-coaching` | Eligibility and public service practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-new-label-happens` | Eligibility and public service practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-her-words-forward-coaching` | Eligibility and public service practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-her-words-forward-happens` | Eligibility and public service practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-accurate-but-stop-coaching` | Eligibility and public service practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-accurate-but-stop-happens` | Eligibility and public service practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-renewal-explained-coaching` | Eligibility and public service practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-renewal-explained-happens` | Eligibility and public service practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-eligibility-public-d3-the-note-prompt` | Eligibility and public service practice, decision 3 | not recorded | | | | | |
| `sim-eligibility-public-practiced` | Eligibility and public service practice, what you practiced | not recorded | | | | | |
| `sim-eligibility-public-week` | Eligibility and public service practice, apply this in your work | not recorded | | | | | |
| `sim-enterprise-services-role` | Enterprise services practice, your role | not recorded | | | | | |
| `sim-enterprise-services-background` | Enterprise services practice, background | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-setup` | Enterprise services practice, situation 1 | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-sister-answers-coaching` | Enterprise services practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-sister-answers-happens` | Enterprise services practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-assume-interpreter-coaching` | Enterprise services practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-assume-interpreter-happens` | Enterprise services practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-check-and-explain-coaching` | Enterprise services practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-check-and-explain-happens` | Enterprise services practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-standard-script-coaching` | Enterprise services practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-standard-script-happens` | Enterprise services practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-enterprise-services-d1-opening-prompt` | Enterprise services practice, decision 1 | not recorded | | | | | |
| `sim-enterprise-services-r1-who-are-you-setup` | Enterprise services practice, adjust your approach 1 | not recorded | | | | | |
| `sim-enterprise-services-r1-who-are-you-repeat-script-coaching` | Enterprise services practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-enterprise-services-r1-who-are-you-repeat-script-happens` | Enterprise services practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-enterprise-services-r1-who-are-you-pause-and-explain-coaching` | Enterprise services practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-enterprise-services-r1-who-are-you-pause-and-explain-happens` | Enterprise services practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-enterprise-services-r1-who-are-you-explain-later-coaching` | Enterprise services practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-enterprise-services-r1-who-are-you-explain-later-happens` | Enterprise services practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-enterprise-services-r1-who-are-you-prompt` | Enterprise services practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-setup` | Enterprise services practice, situation 2 | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-cultural-explanation-coaching` | Enterprise services practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-cultural-explanation-happens` | Enterprise services practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-yes-no-coaching` | Enterprise services practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-yes-no-happens` | Enterprise services practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-plain-follow-up-coaching` | Enterprise services practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-plain-follow-up-happens` | Enterprise services practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-let-it-pass-coaching` | Enterprise services practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-let-it-pass-happens` | Enterprise services practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-enterprise-services-d2-testimony-prompt` | Enterprise services practice, decision 2 | not recorded | | | | | |
| `sim-enterprise-services-r2-she-was-answering-setup` | Enterprise services practice, adjust your approach 2 | not recorded | | | | | |
| `sim-enterprise-services-r2-she-was-answering-acknowledge-and-invite-coaching` | Enterprise services practice, adjust your approach 2, decision, choice A, coaching | not recorded | | | | | |
| `sim-enterprise-services-r2-she-was-answering-acknowledge-and-invite-happens` | Enterprise services practice, adjust your approach 2, decision, choice A, what happens | not recorded | | | | | |
| `sim-enterprise-services-r2-she-was-answering-procedural-reminder-coaching` | Enterprise services practice, adjust your approach 2, decision, choice B, coaching | not recorded | | | | | |
| `sim-enterprise-services-r2-she-was-answering-procedural-reminder-happens` | Enterprise services practice, adjust your approach 2, decision, choice B, what happens | not recorded | | | | | |
| `sim-enterprise-services-r2-she-was-answering-thank-and-proceed-coaching` | Enterprise services practice, adjust your approach 2, decision, choice C, coaching | not recorded | | | | | |
| `sim-enterprise-services-r2-she-was-answering-thank-and-proceed-happens` | Enterprise services practice, adjust your approach 2, decision, choice C, what happens | not recorded | | | | | |
| `sim-enterprise-services-r2-she-was-answering-prompt` | Enterprise services practice, adjust your approach 2, decision | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-setup` | Enterprise services practice, situation 3 | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-omit-issue-coaching` | Enterprise services practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-omit-issue-happens` | Enterprise services practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-accurate-and-plain-coaching` | Enterprise services practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-accurate-and-plain-happens` | Enterprise services practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-standard-template-coaching` | Enterprise services practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-standard-template-happens` | Enterprise services practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-rule-for-her-coaching` | Enterprise services practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-rule-for-her-happens` | Enterprise services practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-enterprise-services-d3-decision-prompt` | Enterprise services practice, decision 3 | not recorded | | | | | |
| `sim-enterprise-services-practiced` | Enterprise services practice, what you practiced | not recorded | | | | | |
| `sim-enterprise-services-week` | Enterprise services practice, apply this in your work | not recorded | | | | | |
| `sim-executive-role` | Executive leadership practice, your role | not recorded | | | | | |
| `sim-executive-background` | Executive leadership practice, background | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-setup` | Executive leadership practice, situation 1 | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-take-silence-as-agreement-coaching` | Executive leadership practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-take-silence-as-agreement-happens` | Executive leadership practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-ask-who-disagrees-coaching` | Executive leadership practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-ask-who-disagrees-happens` | Executive leadership practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-name-what-is-open-coaching` | Executive leadership practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-name-what-is-open-happens` | Executive leadership practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-withdraw-until-endorsed-coaching` | Executive leadership practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-withdraw-until-endorsed-happens` | Executive leadership practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-executive-d1-the-quiet-room-prompt` | Executive leadership practice, decision 1 | not recorded | | | | | |
| `sim-executive-r1-the-late-concern-setup` | Executive leadership practice, adjust your approach 1 | not recorded | | | | | |
| `sim-executive-r1-the-late-concern-ask-counties-for-a-plan-coaching` | Executive leadership practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-executive-r1-the-late-concern-ask-counties-for-a-plan-happens` | Executive leadership practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-executive-r1-the-late-concern-appendix-after-decision-coaching` | Executive leadership practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-executive-r1-the-late-concern-appendix-after-decision-happens` | Executive leadership practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-executive-r1-the-late-concern-reopen-and-say-why-coaching` | Executive leadership practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-executive-r1-the-late-concern-reopen-and-say-why-happens` | Executive leadership practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-executive-r1-the-late-concern-prompt` | Executive leadership practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-executive-d2-the-public-record-setup` | Executive leadership practice, situation 2 | not recorded | | | | | |
| `sim-executive-d2-the-public-record-keep-no-one-loses-access-coaching` | Executive leadership practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-executive-d2-the-public-record-keep-no-one-loses-access-happens` | Executive leadership practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-executive-d2-the-public-record-keep-the-draft-line-coaching` | Executive leadership practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-executive-d2-the-public-record-keep-the-draft-line-happens` | Executive leadership practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-executive-d2-the-public-record-back-partnership-with-a-detail-coaching` | Executive leadership practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-executive-d2-the-public-record-back-partnership-with-a-detail-happens` | Executive leadership practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-executive-d2-the-public-record-say-what-is-known-coaching` | Executive leadership practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-executive-d2-the-public-record-say-what-is-known-happens` | Executive leadership practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-executive-d2-the-public-record-prompt` | Executive leadership practice, decision 2 | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-setup` | Executive leadership practice, situation 3 | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-name-the-gap-and-route-it-coaching` | Executive leadership practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-name-the-gap-and-route-it-happens` | Executive leadership practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-count-the-listening-session-coaching` | Executive leadership practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-count-the-listening-session-happens` | Executive leadership practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-send-a-warm-thank-you-coaching` | Executive leadership practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-send-a-warm-thank-you-happens` | Executive leadership practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-ask-a-staff-member-coaching` | Executive leadership practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-ask-a-staff-member-happens` | Executive leadership practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-executive-d3-the-tribal-nation-letter-prompt` | Executive leadership practice, decision 3 | not recorded | | | | | |
| `sim-executive-practiced` | Executive leadership practice, what you practiced | not recorded | | | | | |
| `sim-executive-week` | Executive leadership practice, apply this in your work | not recorded | | | | | |
| `sim-finance-contracts-role` | Finance and contracts practice, your role | not recorded | | | | | |
| `sim-finance-contracts-background` | Finance and contracts practice, background | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-setup` | Finance and contracts practice, situation 1 | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-promise-waiver-coaching` | Finance and contracts practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-promise-waiver-happens` | Finance and contracts practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-same-for-all-coaching` | Finance and contracts practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-same-for-all-happens` | Finance and contracts practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-requirement-or-habit-coaching` | Finance and contracts practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-requirement-or-habit-happens` | Finance and contracts practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-suggest-lead-partner-coaching` | Finance and contracts practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-suggest-lead-partner-happens` | Finance and contracts practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-finance-contracts-d1-the-question-prompt` | Finance and contracts practice, decision 1 | not recorded | | | | | |
| `sim-finance-contracts-r1-should-not-bother-setup` | Finance and contracts practice, adjust your approach 1 | not recorded | | | | | |
| `sim-finance-contracts-r1-should-not-bother-resend-solicitation-coaching` | Finance and contracts practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-finance-contracts-r1-should-not-bother-resend-solicitation-happens` | Finance and contracts practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-finance-contracts-r1-should-not-bother-check-and-date-coaching` | Finance and contracts practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-finance-contracts-r1-should-not-bother-check-and-date-happens` | Finance and contracts practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-finance-contracts-r1-should-not-bother-forward-quietly-coaching` | Finance and contracts practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-finance-contracts-r1-should-not-bother-forward-quietly-happens` | Finance and contracts practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-finance-contracts-r1-should-not-bother-prompt` | Finance and contracts practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-setup` | Finance and contracts practice, situation 2 | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-back-to-criteria-coaching` | Finance and contracts practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-back-to-criteria-happens` | Finance and contracts practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-side-with-second-reviewer-coaching` | Finance and contracts practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-side-with-second-reviewer-happens` | Finance and contracts practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-adjust-later-coaching` | Finance and contracts practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-adjust-later-happens` | Finance and contracts practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-let-scores-stand-coaching` | Finance and contracts practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-let-scores-stand-happens` | Finance and contracts practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-finance-contracts-d2-the-panel-prompt` | Finance and contracts practice, decision 2 | not recorded | | | | | |
| `sim-finance-contracts-r2-the-scores-setup` | Finance and contracts practice, adjust your approach 2 | not recorded | | | | | |
| `sim-finance-contracts-r2-the-scores-average-and-move-coaching` | Finance and contracts practice, adjust your approach 2, decision, choice A, coaching | not recorded | | | | | |
| `sim-finance-contracts-r2-the-scores-average-and-move-happens` | Finance and contracts practice, adjust your approach 2, decision, choice A, what happens | not recorded | | | | | |
| `sim-finance-contracts-r2-the-scores-flag-supervisor-coaching` | Finance and contracts practice, adjust your approach 2, decision, choice B, coaching | not recorded | | | | | |
| `sim-finance-contracts-r2-the-scores-flag-supervisor-happens` | Finance and contracts practice, adjust your approach 2, decision, choice B, what happens | not recorded | | | | | |
| `sim-finance-contracts-r2-the-scores-tie-to-criteria-coaching` | Finance and contracts practice, adjust your approach 2, decision, choice C, coaching | not recorded | | | | | |
| `sim-finance-contracts-r2-the-scores-tie-to-criteria-happens` | Finance and contracts practice, adjust your approach 2, decision, choice C, what happens | not recorded | | | | | |
| `sim-finance-contracts-r2-the-scores-prompt` | Finance and contracts practice, adjust your approach 2, decision | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-setup` | Finance and contracts practice, situation 3 | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-acknowledge-and-carry-coaching` | Finance and contracts practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-acknowledge-and-carry-happens` | Finance and contracts practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-defend-fairness-coaching` | Finance and contracts practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-defend-fairness-happens` | Finance and contracts practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-thank-and-note-coaching` | Finance and contracts practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-thank-and-note-happens` | Finance and contracts practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-promise-next-round-coaching` | Finance and contracts practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-promise-next-round-happens` | Finance and contracts practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-finance-contracts-d3-the-debrief-prompt` | Finance and contracts practice, decision 3 | not recorded | | | | | |
| `sim-finance-contracts-practiced` | Finance and contracts practice, what you practiced | not recorded | | | | | |
| `sim-finance-contracts-week` | Finance and contracts practice, apply this in your work | not recorded | | | | | |
| `sim-licensing-integrity-role` | Licensing and integrity practice, your role | not recorded | | | | | |
| `sim-licensing-integrity-background` | Licensing and integrity practice, background | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-setup` | Licensing and integrity practice, situation 1 | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-ask-why-she-needs-one-coaching` | Licensing and integrity practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-ask-why-she-needs-one-happens` | Licensing and integrity practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-use-her-daughter-coaching` | Licensing and integrity practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-use-her-daughter-happens` | Licensing and integrity practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-proceed-in-english-coaching` | Licensing and integrity practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-proceed-in-english-happens` | Licensing and integrity practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-go-by-what-she-asked-coaching` | Licensing and integrity practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-go-by-what-she-asked-happens` | Licensing and integrity practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d1-the-interpreter-request-prompt` | Licensing and integrity practice, decision 1 | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-setup` | Licensing and integrity practice, situation 2 | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-write-what-you-saw-coaching` | Licensing and integrity practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-write-what-you-saw-happens` | Licensing and integrity practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-keep-the-draft-note-coaching` | Licensing and integrity practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-keep-the-draft-note-happens` | Licensing and integrity practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-skip-the-citation-coaching` | Licensing and integrity practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-skip-the-citation-happens` | Licensing and integrity practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-ask-about-her-background-coaching` | Licensing and integrity practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-ask-about-her-background-happens` | Licensing and integrity practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d2-the-medication-record-prompt` | Licensing and integrity practice, decision 2 | not recorded | | | | | |
| `sim-licensing-integrity-r1-the-supervisors-question-setup` | Licensing and integrity practice, adjust your approach 1 | not recorded | | | | | |
| `sim-licensing-integrity-r1-the-supervisors-question-stand-by-it-coaching` | Licensing and integrity practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-licensing-integrity-r1-the-supervisors-question-stand-by-it-happens` | Licensing and integrity practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-licensing-integrity-r1-the-supervisors-question-say-what-you-observed-coaching` | Licensing and integrity practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-licensing-integrity-r1-the-supervisors-question-say-what-you-observed-happens` | Licensing and integrity practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-licensing-integrity-r1-the-supervisors-question-soften-the-word-coaching` | Licensing and integrity practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-licensing-integrity-r1-the-supervisors-question-soften-the-word-happens` | Licensing and integrity practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-licensing-integrity-r1-the-supervisors-question-prompt` | Licensing and integrity practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-setup` | Licensing and integrity practice, situation 3 | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-correct-the-word-keep-the-order-coaching` | Licensing and integrity practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-correct-the-word-keep-the-order-happens` | Licensing and integrity practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-it-is-not-personal-coaching` | Licensing and integrity practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-it-is-not-personal-happens` | Licensing and integrity practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-withdraw-the-order-coaching` | Licensing and integrity practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-withdraw-the-order-happens` | Licensing and integrity practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-ask-for-forgiveness-coaching` | Licensing and integrity practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-ask-for-forgiveness-happens` | Licensing and integrity practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-licensing-integrity-d3-the-exit-interview-prompt` | Licensing and integrity practice, decision 3 | not recorded | | | | | |
| `sim-licensing-integrity-practiced` | Licensing and integrity practice, what you practiced | not recorded | | | | | |
| `sim-licensing-integrity-week` | Licensing and integrity practice, apply this in your work | not recorded | | | | | |
| `sim-managers-role` | Managers practice, your role | not recorded | | | | | |
| `sim-managers-background` | Managers practice, background | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-setup` | Managers practice, situation 1 | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-fund-a-fix-now-coaching` | Managers practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-fund-a-fix-now-happens` | Managers practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-drop-the-checklist-coaching` | Managers practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-drop-the-checklist-happens` | Managers practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-leave-it-checked-coaching` | Managers practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-leave-it-checked-happens` | Managers practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-ask-how-it-works-coaching` | Managers practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-ask-how-it-works-happens` | Managers practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-managers-d1-the-checked-box-prompt` | Managers practice, decision 1 | not recorded | | | | | |
| `sim-managers-r1-the-call-notes-setup` | Managers practice, adjust your approach 1 | not recorded | | | | | |
| `sim-managers-r1-the-call-notes-trace-one-call-coaching` | Managers practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-managers-r1-the-call-notes-trace-one-call-happens` | Managers practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-managers-r1-the-call-notes-add-a-monitor-note-coaching` | Managers practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-managers-r1-the-call-notes-add-a-monitor-note-happens` | Managers practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-managers-r1-the-call-notes-target-a-group-coaching` | Managers practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-managers-r1-the-call-notes-target-a-group-happens` | Managers practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-managers-r1-the-call-notes-prompt` | Managers practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-setup` | Managers practice, situation 2 | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-rewrite-without-asking-coaching` | Managers practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-rewrite-without-asking-happens` | Managers practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-split-the-money-coaching` | Managers practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-split-the-money-happens` | Managers practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-requirement-or-habit-coaching` | Managers practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-requirement-or-habit-happens` | Managers practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-defer-to-policy-lead-coaching` | Managers practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-defer-to-policy-lead-happens` | Managers practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-managers-d2-the-budget-call-prompt` | Managers practice, decision 2 | not recorded | | | | | |
| `sim-managers-d3-no-complaints-setup` | Managers practice, situation 3 | not recorded | | | | | |
| `sim-managers-d3-no-complaints-ask-county-to-survey-coaching` | Managers practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-managers-d3-no-complaints-ask-county-to-survey-happens` | Managers practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-managers-d3-no-complaints-report-what-is-known-coaching` | Managers practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-managers-d3-no-complaints-report-what-is-known-happens` | Managers practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-managers-d3-no-complaints-call-it-an-exception-coaching` | Managers practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-managers-d3-no-complaints-call-it-an-exception-happens` | Managers practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-managers-d3-no-complaints-send-the-success-report-coaching` | Managers practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-managers-d3-no-complaints-send-the-success-report-happens` | Managers practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-managers-d3-no-complaints-prompt` | Managers practice, decision 3 | not recorded | | | | | |
| `sim-managers-practiced` | Managers practice, what you practiced | not recorded | | | | | |
| `sim-managers-week` | Managers practice, apply this in your work | not recorded | | | | | |
| `sim-policy-program-role` | Policy and program practice, your role | not recorded | | | | | |
| `sim-policy-program-background` | Policy and program practice, background | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-setup` | Policy and program practice, situation 1 | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-ask-an-advocate-to-write-it-coaching` | Policy and program practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-ask-an-advocate-to-write-it-happens` | Policy and program practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-cut-all-culture-coaching` | Policy and program practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-cut-all-culture-happens` | Policy and program practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-questions-not-answers-coaching` | Policy and program practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-questions-not-answers-happens` | Policy and program practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-add-the-section-coaching` | Policy and program practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-add-the-section-happens` | Policy and program practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-policy-program-d1-the-fact-sheet-prompt` | Policy and program practice, decision 1 | not recorded | | | | | |
| `sim-policy-program-r1-the-email-setup` | Policy and program practice, adjust your approach 1 | not recorded | | | | | |
| `sim-policy-program-r1-the-email-ask-about-his-background-coaching` | Policy and program practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-policy-program-r1-the-email-ask-about-his-background-happens` | Policy and program practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-policy-program-r1-the-email-consider-it-later-coaching` | Policy and program practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-policy-program-r1-the-email-consider-it-later-happens` | Policy and program practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-policy-program-r1-the-email-change-it-and-credit-the-point-coaching` | Policy and program practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-policy-program-r1-the-email-change-it-and-credit-the-point-happens` | Policy and program practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-policy-program-r1-the-email-prompt` | Policy and program practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-setup` | Policy and program practice, situation 2 | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-defend-the-label-coaching` | Policy and program practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-defend-the-label-happens` | Policy and program practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-use-what-is-open-coaching` | Policy and program practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-use-what-is-open-happens` | Policy and program practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-promise-a-new-label-coaching` | Policy and program practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-promise-a-new-label-happens` | Policy and program practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-thank-and-keep-coaching` | Policy and program practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-thank-and-keep-happens` | Policy and program practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-policy-program-d2-the-field-label-prompt` | Policy and program practice, decision 2 | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-setup` | Policy and program practice, situation 3 | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-hold-for-everything-coaching` | Policy and program practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-hold-for-everything-happens` | Policy and program practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-send-the-thank-you-coaching` | Policy and program practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-send-the-thank-you-happens` | Policy and program practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-call-it-co-designed-coaching` | Policy and program practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-call-it-co-designed-happens` | Policy and program practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-report-back-plainly-coaching` | Policy and program practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-report-back-plainly-happens` | Policy and program practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-policy-program-d3-closing-the-loop-prompt` | Policy and program practice, decision 3 | not recorded | | | | | |
| `sim-policy-program-practiced` | Policy and program practice, what you practiced | not recorded | | | | | |
| `sim-policy-program-week` | Policy and program practice, apply this in your work | not recorded | | | | | |
| `sim-supervisors-role` | Supervisors practice, your role | not recorded | | | | | |
| `sim-supervisors-background` | Supervisors practice, background | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-setup` | Supervisors practice, situation 1 | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-check-the-work-and-ask-coaching` | Supervisors practice, decision 1, choice A, coaching | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-check-the-work-and-ask-happens` | Supervisors practice, decision 1, choice A, what happens | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-explain-it-by-background-coaching` | Supervisors practice, decision 1, choice B, coaching | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-explain-it-by-background-happens` | Supervisors practice, decision 1, choice B, what happens | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-keep-the-sentence-coaching` | Supervisors practice, decision 1, choice C, coaching | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-keep-the-sentence-happens` | Supervisors practice, decision 1, choice C, what happens | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-say-nothing-give-it-away-coaching` | Supervisors practice, decision 1, choice D, coaching | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-say-nothing-give-it-away-happens` | Supervisors practice, decision 1, choice D, what happens | not recorded | | | | | |
| `sim-supervisors-d1-the-feedback-draft-prompt` | Supervisors practice, decision 1 | not recorded | | | | | |
| `sim-supervisors-r1-the-correction-setup` | Supervisors practice, adjust your approach 1 | not recorded | | | | | |
| `sim-supervisors-r1-the-correction-name-it-and-fix-the-record-coaching` | Supervisors practice, adjust your approach 1, decision, choice A, coaching | not recorded | | | | | |
| `sim-supervisors-r1-the-correction-name-it-and-fix-the-record-happens` | Supervisors practice, adjust your approach 1, decision, choice A, what happens | not recorded | | | | | |
| `sim-supervisors-r1-the-correction-apologize-and-close-it-coaching` | Supervisors practice, adjust your approach 1, decision, choice B, coaching | not recorded | | | | | |
| `sim-supervisors-r1-the-correction-apologize-and-close-it-happens` | Supervisors practice, adjust your approach 1, decision, choice B, what happens | not recorded | | | | | |
| `sim-supervisors-r1-the-correction-defend-the-intention-coaching` | Supervisors practice, adjust your approach 1, decision, choice C, coaching | not recorded | | | | | |
| `sim-supervisors-r1-the-correction-defend-the-intention-happens` | Supervisors practice, adjust your approach 1, decision, choice C, what happens | not recorded | | | | | |
| `sim-supervisors-r1-the-correction-prompt` | Supervisors practice, adjust your approach 1, decision | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-setup` | Supervisors practice, situation 2 | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-let-it-pass-coaching` | Supervisors practice, decision 2, choice A, coaching | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-let-it-pass-happens` | Supervisors practice, decision 2, choice A, what happens | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-separate-said-from-added-coaching` | Supervisors practice, decision 2, choice B, coaching | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-separate-said-from-added-happens` | Supervisors practice, decision 2, choice B, what happens | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-call-it-out-and-move-on-coaching` | Supervisors practice, decision 2, choice C, coaching | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-call-it-out-and-move-on-happens` | Supervisors practice, decision 2, choice C, what happens | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-ask-a-colleague-to-confirm-coaching` | Supervisors practice, decision 2, choice D, coaching | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-ask-a-colleague-to-confirm-happens` | Supervisors practice, decision 2, choice D, what happens | not recorded | | | | | |
| `sim-supervisors-d2-the-case-review-prompt` | Supervisors practice, decision 2 | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-setup` | Supervisors practice, situation 3 | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-fix-it-yourself-coaching` | Supervisors practice, decision 3, choice A, coaching | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-fix-it-yourself-happens` | Supervisors practice, decision 3, choice A, what happens | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-put-it-to-the-team-coaching` | Supervisors practice, decision 3, choice B, coaching | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-put-it-to-the-team-happens` | Supervisors practice, decision 3, choice B, what happens | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-forward-and-change-what-you-can-coaching` | Supervisors practice, decision 3, choice C, coaching | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-forward-and-change-what-you-can-happens` | Supervisors practice, decision 3, choice C, what happens | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-ask-for-documentation-coaching` | Supervisors practice, decision 3, choice D, coaching | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-ask-for-documentation-happens` | Supervisors practice, decision 3, choice D, what happens | not recorded | | | | | |
| `sim-supervisors-d3-the-one-to-one-request-prompt` | Supervisors practice, decision 3 | not recorded | | | | | |
| `sim-supervisors-practiced` | Supervisors practice, what you practiced | not recorded | | | | | |
| `sim-supervisors-week` | Supervisors practice, apply this in your work | not recorded | | | | | |
