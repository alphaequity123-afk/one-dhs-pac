import { describe, expect, it } from "vitest";
import { withoutSystemNotices } from "../lib/kb/system-notices";

describe("readings carry no participation boilerplate", () => {
  it("removes the exact boilerplate sentences and keeps the rest", () => {
    expect(withoutSystemNotices("Learning is voluntary. Arrange a qualified interpreter early.")).toBe("Arrange a qualified interpreter early.");
    expect(withoutSystemNotices("Start here.\nParticipation is optional.\nThen plan the meeting.")).toBe("Start here.\n\nThen plan the meeting.");
    expect(withoutSystemNotices("Participation is voluntary and lessons can be opened in any order.")).toBe("Lessons can be opened in any order.");
    expect(withoutSystemNotices("• Participation in this learning is voluntary.\n• Bring the agenda.")).toBe("• Bring the agenda.");
  });
  it("leaves sentences that pair those words with a real duty, and unrelated text", () => {
    for (const text of [
      "Managers and supervisors must immediately report allegations to HR; optional support does not replace that duty.",
      "Optional learning does not delay a report or determine maltreatment.",
      "A voluntary agreement can be withdrawn at any time.",
      "Plain text with nothing to change.",
    ]) expect(withoutSystemNotices(text)).toBe(text);
  });
});
