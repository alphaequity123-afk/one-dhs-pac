import { describe, expect, it } from "vitest";
import inventory from "@/data/workforce/programs-services.json";
import routing from "@/data/equity-toolkit/routing.json";
import { AREA_IDS } from "@/lib/workforce/areas";
import { PROGRAMS, matchPrograms, programsByArea } from "@/lib/workforce/programs";

describe("the DHS programs and services inventory", () => {
  it("places every program under a known area, and every area has one", () => {
    for (const p of PROGRAMS) expect(AREA_IDS as string[], p.id).toContain(p.areaId);
    for (const id of AREA_IDS) expect(PROGRAMS.some(p => p.areaId === id), id).toBe(true);
  });

  it("has unique ids, https sources, decisions and routing decision kinds", () => {
    expect(new Set(PROGRAMS.map(p => p.id)).size).toBe(PROGRAMS.length);
    const kinds = new Set(routing.decisionKinds.map(k => k.id));
    for (const p of PROGRAMS) {
      expect(p.sourceUrl, p.id).toMatch(/^https:\/\//);
      expect(p.decisions.length, p.id).toBeGreaterThan(0);
      expect(p.decisionKinds.length, p.id).toBeGreaterThan(0);
      for (const k of p.decisionKinds) expect(kinds.has(k), `${p.id}: ${k}`).toBe(true);
    }
  });

  it("holds the core home and community-based services set", () => {
    for (const id of ["cadi-waiver", "bi-waiver", "cac-waiver", "dd-waiver", "waiver-reimagine", "person-centered-practices", "informed-choice", "mnchoices", "community-based-services-manual", "cdcs", "cfss", "employment-services"])
      expect(PROGRAMS.find(p => p.id === id), id).toBeTruthy();
  });

  it("keeps programs that left DHS out", () => {
    const names = PROGRAMS.map(p => p.name.toLowerCase());
    for (const gone of inventory.notInDhs) {
      const short = gone.name.split(/[,(:]/)[0].trim().toLowerCase();
      expect(names.some(n => n.includes(short)), short).toBe(false);
    }
  });

  it("lists the division's programs first on One DSD", () => {
    expect(programsByArea(["dsd", "adsa"]).slice(0, 2).map(a => a.id)).toEqual(["dsd", "adsa"]);
  });

  it("finds a program by the short name people use", () => {
    expect(matchPrograms("We are rewriting the CADI notice of action").map(p => p.id)).toEqual(["cadi-waiver"]);
    expect(matchPrograms("Moving people from PCA to CFSS").map(p => p.id)).toEqual(["cfss"]);
    expect(matchPrograms("How do I practice psychological safety?")).toEqual([]);
  });
});
