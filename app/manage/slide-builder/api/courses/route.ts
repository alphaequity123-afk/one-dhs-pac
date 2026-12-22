import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { answer, ownerRequest } from "@/lib/slides/server/guard";
import { listed, startCourse, type Start } from "@/lib/slides/server/courses";
import { listCourses } from "@/lib/slides/server/store";

/** The owner's slide courses (GET), and a new one (POST): new, from a course file, from a slide script, or a copy. */
export async function GET(request: Request) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  const rows = await listCourses();
  return answer({ courses: rows.filter(row => !row.deleted_at).map(listed), deleted: rows.filter(row => row.deleted_at).map(listed) });
}

export async function POST(request: Request) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  if (!databaseConfigured()) return answer({ problems: [WORDS.list.unavailable] }, 503);
  let body: Start;
  try { body = await request.json(); } catch { return answer({ problems: [WORDS.list.unreadable] }, 400); }
  const started = await startCourse(body);
  if (!started.ok) return answer({ problems: started.problems }, started.status);
  return answer({ course: listed(started.row), notes: started.notes ?? 0, slides: started.course.sections.reduce((n, s) => n + s.slides.length, 0), sections: started.course.sections.length }, 201);
}
