// Only the home task chooser uses these examples. Courses and briefs own their cases.
export const situations = [
    {
      id:"choice", label:"Plan with someone", image:"conversation",
      title:"Make room for the person’s own answer",
      example:"A supporter answers every question while the person is still composing a response. The meeting is almost over.",
      question:"How would you like to answer, and what would you like your supporter to help with?",
      try:"A pause, a different way to answer or another conversation may help. What can stay open until you hear from the person?",
      options:[["Finish the plan and ask for changes later.","Finishing on time may mean the person has to correct a plan they had little chance to shape. What could wait?"],["Ask how the person would like to continue.","They can decide whether they’d like more time now or another chance to talk."]],
      tool:["Practice the conversation","/practice/disability/person-centered"], more:["Compare ways to explain choices","/decisions/explain-choice"],
      fields:["Which choice is still open?","What can change about the conversation?","Who will check back, and when?"],
      check:"Could the person direct the decision and correct what others understood?",
      ask:"How can I make space for someone who uses a communication device when a supporter answers first?"
    },
    {
      id:"access",label:"Review a service",image:"plan",title:"Check whether an option works in daily life",
      example:"A service offers several activities, but the only ride leaves at the same time every day. Someone wants a different schedule.",
      question:"If you could change one part of the arrangement, what would you do differently?",
      try:"Once you know what matters to the person, who could help you find a ride that fits?",
      options:[["Check whether timing or transport can change.","A different ride may open up the activity the person wants. Let them know what you still need to confirm."],["List the available activities again.","The list may help someone choose an activity. How would they get there at the time they prefer?"]],
      tool:["Review community living options","/practice/disability/community-living"],more:["Test a proposed change","/decisions/review-change"],
      fields:["What does the person want to do?","What gets in the way? What else might work?","Who can confirm the arrangement, and when?"],
      check:"Can the person now choose where, when or with whom to participate?",
      ask:"How can a team distinguish a real service choice from an option that is hard to use?"
    },
    {
      id:"notice",label:"Write a clearer notice",image:"research",title:"Help the reader act on a notice",
      example:"A short renewal notice arrives as an image. A screen reader cannot find the due date or the link to respond.",
      question:"How would you like to receive this information, and what would make it easier to respond?",
      try:"Put the next step and due date first. Keep all conditions and review rights intact. Could someone using a screen reader follow the notice, reply and find help?",
      options:[["Replace long words and send the same scan.","Shorter words can help, but a scan can still hide the action from assistive technology."],["Offer structured text and test the next step.","A reader may now find the due date. Can they also follow the link and finish their reply? Compare the wording with the original as you test it."]],
      tool:["Revise a notice","/decisions/revise-guidance"],more:["Draft a plain-language notice","/work-packets?packet=plain-language-notice"],
      fields:["What does the reader need to do, and by when?","How can someone respond or request help?","Who will check the format and meaning before release?"],
      check:"Can a reader find the action, timing and help option without someone interpreting the notice?",
      ask:"What should a team check when turning a scanned renewal notice into an accessible message?"
    },
    {
      id:"listen",label:"Plan community input",image:"community",title:"Invite input while it can still matter",
      example:"A team is ready to circulate a final proposal. So far, it has heard only from regular provider contacts.",
      question:"What have we missed, and how would you like to take part in the decision?",
      try:"People may want to join a conversation or respond privately. What could you offer? For formal consultation with Tribal governments, follow the separate guidance for that process.",
      options:[["Reopen a specific choice and offer ways to respond.","Knowing what can change helps people decide whether to join in. When will you tell them what you learned and what changed?"],["Ask the usual contacts to speak for everyone.","Providers can share what they see. Who could help you hear directly from the people who use the service?"]],
      tool:["Prepare a community meeting","/minnesota-communities/prepare"],more:["Find a community brief","/minnesota-communities"],
      fields:["Which decision can people influence?","Whose perspective is missing and what access is needed?","How and when will the team report back?"],
      check:"Could contributors explain how their input affected the decision or why a request could not be met?",
      ask:"How can we invite people with disabilities into a decision early and explain what changed afterward?"
    },
    {
      id:"team",label:"Lead a team discussion",image:"meeting",title:"Hear a concern before deciding",
      example:"The same colleagues lead every presentation. Someone says they would like a chance but finds the preparation schedule difficult.",
      question:"What would make this opportunity easier to take up, and how else could someone contribute?",
      try:"Explain how you’ll choose presenters. Could you make time to prepare during the workday or offer a chance to present together?",
      options:[["Ask for volunteers at the end of today’s meeting.","You may hear from the usual volunteers. How could someone who needs to check their schedule express interest later?"],["Explain the choice in advance and invite alternatives.","Colleagues can consider the opportunity and suggest a different arrangement without having to explain private circumstances."]],
      tool:["Review a decision together","/learn/leadership/shared-decision-review"],more:["Choose a team exercise","/learn/leadership/team-kits"],
      fields:["What opportunity or decision is open?","What would make participation easier?","Who will revisit the process, and when?"],
      check:"Did a different perspective change the decision or the conditions for taking part?",
      ask:"How can a supervisor share visible assignments more fairly and check whether the change helped?"
    },
    {
      id:"evidence",label:"Check the evidence",image:"board",title:"Look beyond a reassuring number",
      example:"A higher share of people who started an online form finished it this month. The report says access improved for everyone.",
      question:"Whose experience is missing from the figures, and what could help us learn about it?",
      try:"Explain who the rate includes. Where else could you learn about people who had trouble starting? Protect the privacy of small groups and check possible explanations before drawing conclusions.",
      options:[["Explain whose completion rate improved and who’s missing.","You can describe the improvement for people who got started. A colleague answering calls may know what happened when others tried to open the form."],["Use the rate to recommend an online-only service.","The rate leaves out people who couldn’t start the form. What else would you want to know before closing other ways to apply?"]],
      tool:["Interpret a pattern","/decisions/interpret-pattern"],more:["Study program integrity","/program-integrity"],
      fields:["What did the evidence actually show?","Who might be missing, and what else might explain the pattern?","Who will test the assumption, and when?"],
      check:"Does the recommendation still make sense after including people who could not use the original process?",
      ask:"How should I describe a higher completion rate if we do not know who could start the online form?"
    }
  ] as const;
