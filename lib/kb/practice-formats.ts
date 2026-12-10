export const PRACTICE_FORMATS = {
  "job-aids": { title: "Job aids and checklists", kinds: ["job_aid", "tool", "checklist"], heading: "Job aid", anchor: "job-aid" },
  reflections: { title: "Reflection activities", kinds: ["reflection"], heading: "Practice and reflection", anchor: "practice-and-reflection" },
} as const;

export function practiceFormat(id: string) {
  return Object.hasOwn(PRACTICE_FORMATS, id) ? PRACTICE_FORMATS[id as keyof typeof PRACTICE_FORMATS] : null;
}
