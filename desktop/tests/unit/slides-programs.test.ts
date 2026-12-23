import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { about, asked, desktop, PROGRAMS, root } from "../../scripts/programs";

// Two programs are built from desktop/: Course Builder and Slide Builder (scripts/programs.ts). Every script takes the
// program as its first argument. With none it means Course Builder, exactly as before there were two.
const course = PROGRAMS["course-builder"], slides = PROGRAMS["slide-builder"];

describe("which program a script is asked for", () => {
  it("with no program named it is Course Builder, and every other argument is passed on as it was given", () => {
    expect(asked([])).toEqual({ program: course, rest: [] });
    // The delivery folder of package.mjs, Electron's arguments of start.mjs, Vitest's of unit.mjs: none of them is a program.
    expect(asked(["/some/folder"])).toEqual({ program: course, rest: ["/some/folder"] });
    expect(asked(["--self-check", "/a folder"])).toEqual({ program: course, rest: ["--self-check", "/a folder"] });
    expect(asked(["tests/unit/store.test.ts", "slide-builder"])).toEqual({ program: course, rest: ["tests/unit/store.test.ts", "slide-builder"] });
  });

  it("a program's name comes first, and is taken off the arguments", () => {
    expect(asked(["slide-builder"])).toEqual({ program: slides, rest: [] });
    expect(asked(["slide-builder", "--self-check", "/a folder"])).toEqual({ program: slides, rest: ["--self-check", "/a folder"] });
    expect(asked(["course-builder", "/some/folder"])).toEqual({ program: course, rest: ["/some/folder"] });
  });

  it("the arguments it was given are left as they were, so two scripts run one after the other read the same", () => {
    const given = ["slide-builder", "x"];
    asked(given); asked(given);
    expect(given).toEqual(["slide-builder", "x"]);
  });
});

describe("Course Builder, as it was before there were two programs", () => {
  it("is built into desktop/dist and delivered into desktop/out, from desktop/ itself", () => {
    expect(course.name).toBe("Course Builder");
    expect(course.folder).toBe(desktop);
    expect(course.dist).toBe(join(desktop, "dist"));
    expect(course.out).toBe(join(desktop, "out"));
    expect(course.assets).toBe(join(desktop, "assets"));
  });

  it("keeps its file names: the payload, the two scripts, the marks an install leaves, its checks", () => {
    expect(course.payload("0.1.0")).toBe("course-builder-app-0.1.0.zip");
    expect(course.scripts).toEqual(["install-course-builder.ps1", "uninstall-course-builder.ps1"]);
    expect(course.marker).toBe("course-builder-install.json");
    expect(course.tsconfig).toBe(join(desktop, "tsconfig.json"));
    expect(course.vitest).toBe(join(desktop, "vitest.config.mts"));
    expect(course.journey).toBe(join(desktop, "tests/e2e/journey.ts"));
    expect(course.npm).toBe("desktop");
    expect(course.courseFolders).toEqual(["Courses", "Published"]);
  });

  it("is named in desktop/package.json as it always was", () => {
    expect(about(course)).toMatchObject({ name: "course-builder-desktop", productName: "Course Builder", version: "0.1.0", electronVersion: "45.8.2" });
    expect(JSON.parse(readFileSync(join(desktop, "package.json"), "utf8")).main).toBe("dist/main.cjs");
  });
});

describe("Slide Builder, a program of its own", () => {
  it("has the name, the program file and the delivery files that were decided", () => {
    expect(slides.name).toBe("Slide Builder");
    expect(`${slides.name}.exe`).toBe("Slide Builder.exe");
    expect(slides.marker).toBe("slide-builder-install.json");
    expect(slides.payload("0.1.0")).toBe("slide-builder-app-0.1.0.zip");
    expect(slides.scripts).toEqual(["install-slide-builder.ps1", "uninstall-slide-builder.ps1"]);
    expect(slides.npm).toBe("slide-builder");
  });

  it("is built, delivered, checked and tested in folders and files of its own", () => {
    expect(slides.folder).toBe(join(desktop, "slides"));
    expect(slides.dist).toBe(join(desktop, "slides/dist"));
    expect(slides.out).toBe(join(desktop, "slides/out"));
    expect(slides.assets).toBe(join(desktop, "slides/assets"));
    expect(slides.tsconfig).toBe(join(desktop, "slides/tsconfig.json"));
    expect(slides.vitest).toBe(join(desktop, "slides/vitest.config.mts"));
    expect(slides.journey).toBe(join(desktop, "tests/e2e/slides-journey.ts"));
    for (const name of ["folder", "dist", "out", "assets", "tsconfig", "vitest", "journey", "marker"] as const) expect(slides[name], name).not.toBe(course[name]);
    expect(slides.scripts.filter(name => course.scripts.includes(name))).toEqual([]);
  });

  it("is named Slide Builder in its own package.json, so its own data is kept under that name, and it starts from its own dist", () => {
    const named = JSON.parse(readFileSync(join(slides.folder, "package.json"), "utf8"));
    expect(named).toMatchObject({ name: "slide-builder-desktop", productName: "Slide Builder", version: "0.1.0", private: true, type: "module", main: "dist/main.cjs" });
    // The tools are installed once, in desktop/, for both programs: this file asks for none of its own.
    expect(named.dependencies).toBeUndefined();
    expect(named.devDependencies).toBeUndefined();
    expect(about(slides)).toMatchObject({ name: "slide-builder-desktop", productName: "Slide Builder", version: "0.1.0" });
  });

  it("is built for the one Electron both programs are built and tested with", () => {
    expect(about(slides).electronVersion).toBe(about(course).electronVersion);
    expect(about(slides).electronVersion).toBe(JSON.parse(readFileSync(join(desktop, "package.json"), "utf8")).devDependencies.electron);
  });

  it("names the folders that hold courses, so its install and uninstall scripts never take them", () => {
    expect(slides.courseFolders).toEqual(expect.arrayContaining(["Courses", "Published"]));
  });
});

describe("the repository's own commands for the two programs", () => {
  const scripts = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts as Record<string, string>;
  const own = JSON.parse(readFileSync(join(desktop, "package.json"), "utf8")).scripts as Record<string, string>;

  it("Course Builder's are as they were", () => {
    expect(Object.fromEntries(Object.entries(scripts).filter(([name]) => name.startsWith("desktop:")))).toEqual({
      "desktop:build": "node desktop/scripts/run.mjs build",
      "desktop:package": "node desktop/scripts/run.mjs package",
      "desktop:start": "node desktop/scripts/run.mjs start",
      "desktop:test": "node desktop/scripts/run.mjs test",
      "desktop:typecheck": "node desktop/scripts/run.mjs typecheck",
    });
    expect(own).toMatchObject({
      build: "node scripts/build.mjs", start: "node scripts/start.mjs", typecheck: "node scripts/typecheck.mjs", "test:unit": "node scripts/unit.mjs",
      "test:e2e": "node scripts/e2e.mjs", test: "npm run test:unit && npm run test:e2e", package: "node scripts/package.mjs", icons: "node scripts/icons.mjs",
    });
  });

  it("Slide Builder has the same five, each naming the program", () => {
    expect(Object.fromEntries(Object.entries(scripts).filter(([name]) => name.startsWith("slide-builder:")))).toEqual({
      "slide-builder:build": "node desktop/scripts/run.mjs build slide-builder",
      "slide-builder:package": "node desktop/scripts/run.mjs package slide-builder",
      "slide-builder:start": "node desktop/scripts/run.mjs start slide-builder",
      "slide-builder:test": "node desktop/scripts/run.mjs test slide-builder",
      "slide-builder:typecheck": "node desktop/scripts/run.mjs typecheck slide-builder",
    });
    for (const task of ["build", "start", "typecheck", "package", "icons"]) expect(own[`${task}:slide-builder`], task).toBe(`node scripts/${task}.mjs slide-builder`);
    expect(own["test:unit:slide-builder"]).toBe("node scripts/unit.mjs slide-builder");
    expect(own["test:e2e:slide-builder"]).toBe("node scripts/e2e.mjs slide-builder");
    expect(own["test:slide-builder"]).toBe("npm run test:unit:slide-builder && npm run test:e2e:slide-builder");
  });
});
