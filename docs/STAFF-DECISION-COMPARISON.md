# One DSD and One DHS staff comparison

The comparison branch serves two separately built Next.js applications. Set PAC_UNIT to dsd or dhs **before building**. Use the existing npm build and start commands, different loopback ports and a local published-resource database. Each process must run from its own built standalone directory. The checkouts and databases used for live deployments are independent of these previews.

## Installed local previews

The packaged Windows builds and dedicated PostgreSQL catalog live under the current user’s Local AppData in OneDSDComparison/staff-decisions-20261210. Use scripts/comparison/start-local.ps1 to reopen them after a restart. The launch script binds the previews and catalog to this computer. Port 19591 serves One DSD and port 19592 serves One DHS. Port 19580 serves their read-only catalog. These packages support staff-facing review. Owner administration, feedback writes, external model synthesis and production media integrations require separately configured services for a hosted trial.

## Staff experience

The first screen offers an editable role and program, Ask and six daily decisions. Start, Ask, Learn and Library are the primary navigation. Existing destinations remain addressable. Footer directories hold the secondary routes. The six work-throughs share one set of task definitions with the recommendation and example text. Each helps create a short note, supports uncertainty, and links back to a learning pathway. A review draft can be sent to Ask after the reader inspects it.

Role and program choices are optional. The tab remembers the choices independently for each unit. Staff can type a program missing from the suggestions. A title does not establish responsibility or permission. Context is included in the private Ask request and can affect library retrieval and the answer. The screen records no individual performance. Contents of the note live in the page until the reader leaves or submits them for review.

## Source and model behavior

Each public program resource keeps its existing ID. The short title and directory lookups, duplicate passage handling and source-use instructions apply to both builds. When the reader supplies a program, Ask looks up attributed program readings alongside the work question. It can add one matching government-linked resource to the evidence pool. A program name is a retrieval cue, not evidence of a requirement. The synthesis layer asks for the next action, reason and any fact that would change the advice. Source excerpts remain inspectable. An unconfigured model uses library evidence and authored task guidance. It cannot review original prose or independently synthesize new findings. Model-generated work requires a separately configured server provider.

## Comparison

Open /compare in either build for a printable worksheet covering a program decision, a notice and a data pattern. Alternate the order in which staff try A and B. Use fictional details and retain the same task in both versions. Review the actual note, the citation that supports it, the missing evidence the reader identified and time to completion. This is a facilitator-led comparison without automatic traffic splitting or individual tracking.

## Verification receipt

Both unit-specific production builds completed. The full test suite passed 1,128 tests across 169 files. A browser exercised context selection, ordering by role, a three-step notice revision, a skipped step, a review draft, an Ask response and its source link in both applications. The checked paths returned the expected statuses across 48 One DSD and 47 One DHS requests, including a deliberately unknown task in each build. The tested pages fitted a 360-pixel viewport. This review did not include a manual screen-reader evaluation.

The isolated catalog contains 9,353 published resource records and 60,736 passages. Both units returned the same single CFSS policy summary with its attributed Minnesota DHS link for a question asking which source to consult. Both returned no citation for an invented program name. General model-generated synthesis, staff learning outcomes and comparative accuracy or speed require separate evaluation. The local checks exercised retrieval and authored practice guidance.

A local snapshot and an online service can differ in publication state, external integrations and network speed. Compare interface and work product separately from production latency. Run both variants with matched data, model access and network conditions before drawing service-speed conclusions.
