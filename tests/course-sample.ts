import { readFileSync } from "node:fs";

/**
 * A sample course with every kind of block package 4 added, in a course file as the builder saves it: tables, charts,
 * whole pictures, pictures beside words, a timeline, dividers and part headings, a practice conversation, the new
 * looks of Key message and Quotation, a bulleted list, and a plain text download kept inside the course. Some blocks
 * sit on light blue and navy. Its pictures and documents are the application's own, so it exports as it is.
 */
const photo = (n: string, alt: string) => ({ base: `/equity-toolkit-player/photos/lesson-${n}`, alt, width: 3840, height: 2560 });
const notes = "Meeting notes\n\nWho came, what we heard, and what we will do next.\n";
export const SAMPLE_NOTES = "meeting-notes-5a1e0c2d.txt";
export const SAMPLE_PORTRAIT = "portrait-7b3f9a10.webp";

export function sampleCourse() {
  return {
    title: "Sample of every new block", summary: "A short course that shows each new kind of block.", description: ["For anyone checking how the new blocks look and work."],
    outcomes: ["See each new block at work."], sources: [], sections: ["Sample"],
    lessons: [
      { id: "words", title: "Words and lists", minutes: 4, section: "Sample", blocks: [
        { kind: "text", heading: "Words first", intro: "A heading, then words under it.", paragraphs: ["A paragraph of the lesson."] },
        { kind: "text", heading: "A smaller heading on its own", level: 3, paragraphs: [] },
        { kind: "statement", text: "Ask who is affected before you decide.", look: "lines" },
        { kind: "statement", text: "Listen first, then act together.", look: "panel" },
        { kind: "quote", text: "We were asked what we needed, and then it changed.", who: "A parent", role: "Member of a community advisory group", portrait: { cast: 4 }, look: "panel" },
        { kind: "quote", text: "Plain words help everyone.", who: "An equity professional", portrait: { cast: 2 } },
        { kind: "bulleted", heading: "Things to bring", intro: "Bring these to the first meeting.", items: ["The proposal", "Who it affects", "Questions you have"] },
        { kind: "numbered", heading: "Steps to take", items: ["Read the proposal.", "Name who it affects.", "Ask them."] },
        { kind: "divider", part: "Reading the data" },
        { kind: "text", paragraphs: ["Words in the first part."] },
        { kind: "divider" },
        { kind: "divider", part: "Acting on it" },
        { kind: "divider", part: "A fresh start", restart: true },
        { kind: "text", paragraphs: ["Words in the last part."] },
      ] },
      { id: "numbers", title: "Tables and charts", minutes: 4, section: "Sample", blocks: [
        { kind: "table", heading: "Who answered", caption: "Answers to the listening survey, by county", rowHeaders: true,
          columns: ["County", "Asked", "Answered", "Share"], rows: [["Ramsey", "120", "84", "70%"], ["Hennepin", "200", "130", "65%"], ["Saint Louis", "60", "45", "75%"]] },
        { kind: "table", caption: "What people asked for", columns: ["Request", "How often", "What we will do"],
          rows: [["Plain letters", "Often", "Rewrite the letters with people who read them"], ["Evening hours", "Sometimes", "Open two evenings a month"]] },
        { kind: "barChart", heading: "Share who answered", caption: "Share of people who answered, by county", unit: "%",
          values: [{ label: "Ramsey", value: 70 }, { label: "Hennepin", value: 65 }, { label: "Saint Louis", value: 75 }, { label: "Dakota", value: 58 }] },
        { kind: "lineChart", caption: "People at listening sessions, month by month", unit: "people",
          values: [{ label: "Jan", value: 12 }, { label: "Feb", value: 18 }, { label: "Mar", value: 25 }, { label: "Apr", value: 22 }, { label: "May", value: 31 }, { label: "Jun", value: 40 }] },
        { kind: "barChart", caption: "Requests heard, by kind", values: [{ label: "Plain letters", value: 42 }, { label: "Evening hours", value: 17 }, { label: "Interpreters at the front desk", value: 29 }] },
        { kind: "lineChart", caption: "Answers by week of the survey", values: [{ label: "First week of the survey", value: 30 }, { label: "Second week of the survey", value: 52 }, { label: "Third week", value: 61 }] },
      ] },
      { id: "pictures", title: "Pictures and time", minutes: 4, section: "Sample", blocks: [
        { kind: "wholePicture", photo: photo("05", "A colleague points to a chart on a screen while two others take notes."), caption: "Looking at the numbers by group.", credit: "Photograph: Minnesota Department of Human Services" },
        { kind: "pictureBeside", heading: "Listening in the neighborhood", paragraphs: ["The words come first, and the picture sits beside them.", "On a narrow screen the picture moves above the words."],
          photo: photo("06", "Two people talk over coffee at a table in a community center.") },
        { kind: "pictureBeside", paragraphs: ["The same block, with the picture on the right."], side: "right", photo: photo("07", "Three colleagues look at a laptop together at a table."), caption: "Weighing the options." },
        { kind: "timeline", heading: "How the plan came together", events: [
          { date: "March 2024", title: "First listening session", body: "Twelve people came and told us what was hard." },
          { date: "2024-06-05", title: "Survey sent", body: "The survey went to every county.", picture: photo("08", "Three people talk together around a table with a laptop and notes.") },
          { date: "Fall 2024", title: "Plan shared", body: "The plan went back to the people who helped write it.", picture: { src: `/course-media/in-file/${SAMPLE_PORTRAIT}`, alt: "A colleague stands and speaks with open hands.", width: 600, height: 1066 } },
        ] },
        { kind: "downloads", heading: "Take it with you", items: [
          { title: "Planning sheet", type: "Word", pages: 4, href: "/equity-toolkit-player/downloads/Equity-Analysis-Planning-Sheet.docx" },
          { title: "Planning sheet", type: "PDF", pages: 4, href: "/equity-toolkit-player/downloads/Equity-Analysis-Planning-Sheet.pdf" },
          { title: "Meeting notes", type: "Plain text", bytes: notes.length, href: `/course-media/in-file/${SAMPLE_NOTES}` },
        ] },
      ] },
      { id: "talk", title: "A practice conversation", minutes: 4, section: "Sample", blocks: [
        { kind: "conversation", heading: "Talk it through", intro: "Choose what you would say. Every choice is fine to try.", steps: [
          { id: "s1", role: "Program lead", portrait: { cast: 5 }, says: "We need to send this letter out on Friday. Can you look it over?", choices: [
            { text: "Who will read it, and have any of them seen it?", response: "Good question. Nobody outside the team has seen it yet.", next: "s2" },
            { text: "It looks fine to me.", response: "The letter goes out. Some people call, unsure what it asks of them.", end: "Try again, and ask who reads it first." },
          ] },
          { id: "s2", role: "Program lead", portrait: { cast: 5 }, says: "What would you do before Friday?", choices: [
            { text: "Ask two people who will get it to read it with us.", response: "They point out two words nobody understood.", next: "s3" },
            { text: "Send it, and fix it next time.", response: "That works for this time, and the questions come in.", end: "There is often time for one short check." },
            { text: "Go back to the start.", response: "Let's look at it again.", next: "s1" },
          ] },
          { id: "s3", role: "Community member", portrait: { src: `/course-media/in-file/${SAMPLE_PORTRAIT}`, width: 600, height: 1066 }, says: "Thank you for asking us. This reads much better now.", choices: [
            { text: "Thank you for your time.", response: "They are glad to help again.", end: "The letter goes out on Friday, clearer for everyone." },
            { text: "Could we ask you again next time?", response: "Yes, they would like that.", end: "You have a way to check the next letter too." },
          ] },
        ] },
      ] },
    ],
  };
}

/** The sample as the course builder saves it, with its backgrounds and the files kept inside it. */
export function sampleFile() {
  return {
    format: "course-builder", version: 2, course: sampleCourse(),
    look: { backgrounds: {
      words: ["white", "white", "blue", "navy", "blue", "navy", "blue", "white", "white", "white", "white", "navy", "white", "white"],
      numbers: ["white", "blue", "blue", "white", "navy", "white"],
      pictures: ["white", "white", "blue", "white", "navy"],
      talk: ["blue"],
    } },
    media: {
      [SAMPLE_NOTES]: { type: "text/plain", name: "Meeting notes.txt", data: Buffer.from(notes).toString("base64") },
      [SAMPLE_PORTRAIT]: { type: "image/webp", name: "Colleague.webp", data: readFileSync("public/equity-toolkit-player/images/C6.webp").toString("base64") },
    },
  };
}
