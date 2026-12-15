// Only the home task chooser uses these examples. Courses and briefs own their cases.
export const situations = [
    {
      id:"choice", label:"Plan with someone", image:"conversation",
      title:"Make room for the person’s own answer",
      example:"A supporter answers every question while the person is still composing a response. The meeting is almost over.",
      question:"How would you like to answer, and what would you like your supporter to help with?",
      try:"Offer a pause or a different way to respond. Leave the decision open until you hear from the person.",
      options:[["Finish the plan and ask for changes later.","That puts the work of correcting a decision on the person who had the least time to speak."],["Ask about time, format and support before continuing.","This keeps control with the person. Check whether they want to continue now or come back to it."]],
      tool:["Practice the conversation","/practice/disability/person-centered"], more:["Compare ways to explain choices","/decisions/explain-choice"],
      fields:["Which choice is still open?","What can change about the conversation?","Who will check back, and when?"],
      check:"Could the person direct the decision and correct what others understood?",
      ask:"How can I make space for someone who uses a communication device when a supporter answers first?"
    },
    {
      id:"access",label:"Review a service",image:"plan",title:"Check whether an option works in daily life",
      example:"A service offers several activities, but the only ride leaves at the same time every day. Someone wants a different schedule.",
      question:"If you could change one part of the arrangement, what would you do differently?",
      try:"Separate the person’s goal from the schedule. Identify one alternative and who can verify whether it is available.",
      options:[["Check whether timing or transport can change.","This tests whether the option is usable. Explain what still needs approval before making a promise."],["List the available activities again.","A longer list will not change the ride. Find the point where the choice becomes difficult to use."]],
      tool:["Review community living options","/practice/disability/community-living"],more:["Test a proposed change","/decisions/review-change"],
      fields:["What does the person want to do?","Which barrier and alternative need checking?","Which role can confirm the option, and when?"],
      check:"Can the person now choose where, when or with whom to participate?",
      ask:"How can a team distinguish a real service choice from an option that is hard to use?"
    },
    {
      id:"notice",label:"Write a clearer notice",image:"research",title:"Help the reader act on a notice",
      example:"A short renewal notice arrives as an image. A screen reader cannot find the due date or the link to respond.",
      question:"How would you like to receive this information, and what would make it easier to respond?",
      try:"Put the action and timing first. Preserve conditions and review rights. Test the response link, reading order and a way to get help.",
      options:[["Replace long words and send the same scan.","Shorter words can help, but a scan can still hide the action from assistive technology."],["Offer structured text and test the next step.","Check the result against the original and confirm that a person can respond by an accessible channel."]],
      tool:["Revise a notice","/decisions/revise-guidance"],more:["Draft a plain-language notice","/work-packets?packet=plain-language-notice"],
      fields:["What action and timing must stay accurate?","How can someone respond or request help?","Who will check the format and meaning before release?"],
      check:"Can a reader find the action, timing and help option without someone interpreting the notice?",
      ask:"What should a team check when turning a scanned renewal notice into an accessible message?"
    },
    {
      id:"listen",label:"Plan community input",image:"community",title:"Invite input while it can still matter",
      example:"A team is ready to circulate a final proposal. So far, it has heard only from regular provider contacts.",
      question:"What have we missed, and how would you like to take part in the decision?",
      try:"Name a decision that can still change. Invite direct experience through more than one accessible format. Keep Tribal government consultation separate and follow the appropriate guidance.",
      options:[["Reopen a specific choice and offer ways to respond.","People can decide whether to take part when the scope and timing are clear. Commit to reporting back."],["Ask the usual contacts to speak for everyone.","Contacts can share their experience. They cannot settle what other people need or prefer."]],
      tool:["Prepare a community meeting","/minnesota-communities/prepare"],more:["Find a community brief","/minnesota-communities"],
      fields:["Which decision can people influence?","Whose perspective is missing and what access is needed?","How and when will the team report back?"],
      check:"Could contributors explain how their input affected the decision or why a request could not be met?",
      ask:"How can we invite people with disabilities into a decision early and explain what changed afterward?"
    },
    {
      id:"team",label:"Lead a team discussion",image:"meeting",title:"Hear a concern before deciding",
      example:"The same colleagues lead every presentation. Someone says they would like a chance but finds the preparation schedule difficult.",
      question:"What would make this opportunity easier to take up, and how else could someone contribute?",
      try:"Share the criteria and ask for input in more than one way. Try protected preparation time or a shared presentation.",
      options:[["Ask for volunteers at the end of today’s meeting.","An immediate answer favors people who can decide on the spot. Offer another way to respond."],["Explain the choice in advance and invite alternatives.","A clear process gives people time to participate without having to explain a personal circumstance."]],
      tool:["Review a decision together","/learn/leadership/shared-decision-review"],more:["Choose a team exercise","/learn/leadership/team-kits"],
      fields:["What opportunity or decision is open?","What would make participation easier?","Who will revisit the process, and when?"],
      check:"Did a different perspective change the decision or the conditions for taking part?",
      ask:"How can a supervisor share visible assignments more fairly and check whether the change helped?"
    },
    {
      id:"evidence",label:"Check the evidence",image:"board",title:"Look beyond a reassuring number",
      example:"More people who started an online form finished it this month. The report says access improved for everyone.",
      question:"Whose experience is missing from the figures, and what could help us learn about it?",
      try:"Name the denominator. Look for a second source about people who could not start. Protect small groups and separate patterns from possible causes.",
      options:[["Report the improvement among starters and name the gap.","This describes the evidence precisely. Ask what happened at the first point of access."],["Use the rate to recommend an online-only service.","People unable to start the form are missing from the rate. Test the assumption before changing other ways to apply."]],
      tool:["Interpret a pattern","/decisions/interpret-pattern"],more:["Study program integrity","/program-integrity"],
      fields:["What did the evidence actually show?","Who might be missing, and what else might explain the pattern?","Who will test the assumption, and when?"],
      check:"Does the recommendation still make sense after including people who could not use the original process?",
      ask:"How should I describe a higher completion rate if we do not know who could start the online form?"
    }
  ] as const;
