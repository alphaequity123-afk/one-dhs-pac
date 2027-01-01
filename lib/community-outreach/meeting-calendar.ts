// Meeting dates are local calendar days. Adding days in UTC avoids clock changes.
export const checkpoints = [
  [-42, "Choose the question", "Ask what is still open and who can approve a change. Check on earlier promises."],
  [-35, "Invite a co-chair", "Ask a community partner to help set the agenda. Agree on payment, responsibilities and how to handle disagreement."],
  [-28, "Send invitations", "Describe the choice, payment and ways to take part. Check who the invitation missed."],
  [-21, "Check access", "Ask privately about language, timing and access. Check the trip home, too."],
  [-14, "Confirm support", "Confirm arrangements and share an accessible draft. Keep accepting requests for support."],
  [-7, "Try the meeting", "Rehearse two options with a partner. Check sound, remote access, interpretation and breaks."],
  [0, "Meet with participants", "Agree on what to try, who needs to approve it and how participants can correct the notes."],
  [2, "Share the draft", "Send notes in the formats people requested. Ask what you missed. Check on payments."],
  [7, "Review corrections", "Keep disagreements visible and take unresolved questions to the person who can decide."],
  [14, "Report back", "Explain what changed and why. If the decision is pending, give a date for the next update."],
  [28, "Check the result", "Ask people who tried the change if it helped. Decide together whether to revise it, continue or stop."],
] as const;

export function suggestedDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year:"numeric", month:"numeric", day:"numeric" }).format(now).split("/").map(Number);
  const day = new Date(Date.UTC(parts[2], parts[0]-1, parts[1]));
  day.setUTCDate(day.getUTCDate()+42+(10-day.getUTCDay())%7);
  return day.toISOString().slice(0,10);
}

export function validDate(value:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1901-01-01" || value > "9998-12-31") return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function timeline(value:string) {
  if(!validDate(value)) return [];
  const start = Date.parse(value);
  const iso = (days:number) => new Date(start+days*86400000).toISOString().slice(0,10);
  return checkpoints.map(([day,title,detail]) => ({day, title, detail, date:iso(day), end:iso(day+1)}));
}

// The calendar contains generic reminders only. No names, notes or attendees.
export function calendarFile(value:string) {
  const events = timeline(value);
  if(!events.length) return "";
  const lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Community Outreach//Meeting Plan//EN","CALSCALE:GREGORIAN"];
  const stamp = new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z";
  for(const {day,title,date,end} of events){
    lines.push("BEGIN:VEVENT","UID:meeting-"+value+"-"+(day+42)+"@outreach.invalid","DTSTAMP:"+stamp,
      "DTSTART;VALUE=DATE:"+date.replaceAll("-",""),"DTEND;VALUE=DATE:"+end.replaceAll("-",""),
      "SUMMARY:Community meeting - "+title, "TRANSP:TRANSPARENT","END:VEVENT");
  }
  return [...lines,"END:VCALENDAR",""].join("\r\n");
}
