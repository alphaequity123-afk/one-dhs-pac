import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentUnit, unitId } from "../lib/unit";

describe("application unit", () => {
  // The defaults are checked with no unit configured, whichever unit the suite runs as.
  beforeEach(() => { vi.stubEnv("PAC_UNIT", ""); vi.stubEnv("NEXT_PUBLIC_PAC_UNIT", ""); });
  afterEach(() => { vi.unstubAllEnvs(); });
  it("defaults to One DHS when PAC_UNIT is missing or unknown", () => {
    expect(unitId(undefined)).toBe("dhs");
    expect(unitId("")).toBe("dhs");
    expect(unitId("agency")).toBe("dhs");
    expect(currentUnit("dhs").name).toBe("One DHS People, Access and Culture");
  });

  it("serves One DSD when PAC_UNIT is dsd, in any case or spacing", () => {
    expect(unitId(" DSD ")).toBe("dsd");
    const unit = currentUnit("dsd");
    expect(unit.short).toBe("One DSD");
    expect(unit.name).toBe("One DSD People, Access and Culture");
    expect(unit.organization).toContain("Disability Services Division");
  });
});
