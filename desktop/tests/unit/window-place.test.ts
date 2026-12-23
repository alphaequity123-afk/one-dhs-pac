import { describe, expect, it } from "vitest";
import { placeToAsk, placeToKeep, type Area, type Asked } from "../../main/window-place.ts";

const SCREEN: Area = { x: 0, y: 0, width: 1512, height: 597 };
/** What Windows made of a size it was asked for, measured on Windows at 225 percent: 3 to 5 points more each way. */
const MADE = new Map([[640, 643], [643, 648], [648, 651], [651, 656], [400, 405], [405, 409], [409, 413], [413, 417]]);
const windows = (asked: Asked): Area => ({ x: asked.x ?? 100, y: asked.y ?? 60, width: MADE.get(asked.width) ?? asked.width + 5, height: MADE.get(asked.height) ?? asked.height + 5 });

describe("the window's place", () => {
  it("is the same each time a program is opened, on a screen where Windows makes the window larger than it was asked to be", () => {
    let kept: Area = { x: 40, y: 30, width: 640, height: 400 };
    for (let time = 0; time < 5; time++) {
      const asked = placeToAsk(kept, [SCREEN], SCREEN), made = windows(asked);
      kept = placeToKeep(asked, made, made);
      expect(kept).toEqual({ x: 40, y: 30, width: 640, height: 400 });
    }
  });

  it("is what the person made it, once they move the window or change its size", () => {
    const asked = placeToAsk({ x: 40, y: 30, width: 640, height: 400 }, [SCREEN], SCREEN), made = windows(asked);
    expect(placeToKeep(asked, made, { ...made, x: 200, y: 90 })).toEqual({ x: 200, y: 90, width: 640, height: 400 });
    expect(placeToKeep(asked, made, { ...made, width: 900 })).toEqual({ x: 40, y: 30, width: 900, height: 400 });
    // Moved, the edges fall on other points of the screen: a point more or less is not a change of size.
    expect(placeToKeep(asked, made, { x: 201, y: 91, width: made.width + 1, height: made.height - 1 })).toEqual({ x: 201, y: 91, width: 640, height: 400 });
  });

  it("is kept from the first opening on, when the system chose where the window goes", () => {
    const asked = placeToAsk(undefined, [SCREEN], { x: 0, y: 0, width: 1920, height: 1040 });
    expect(asked).toEqual({ width: 1280, height: 860 });
    expect(placeToKeep(asked, { x: 320, y: 90, width: 1281, height: 862 }, { x: 320, y: 90, width: 1281, height: 862 })).toEqual({ x: 320, y: 90, width: 1280, height: 860 });
  });

  it("is never larger than the screen, and starts at the screen's edge when it fills it", () => {
    expect(placeToAsk(undefined, [SCREEN], SCREEN)).toEqual({ width: 1280, height: 597 });
    expect(placeToAsk({ x: 40, y: 30, width: 1280, height: 860 }, [SCREEN], SCREEN)).toEqual({ x: 40, y: 0, width: 1280, height: 597 });
    expect(placeToAsk({ x: 40, y: 30, width: 2000, height: 500 }, [SCREEN], SCREEN)).toEqual({ x: 0, y: 30, width: 1512, height: 500 });
  });

  it("is on the screen it was left on; when that screen is gone the system chooses, and the size stays", () => {
    const second: Area = { x: 1512, y: 0, width: 1920, height: 1040 }, kept = { x: 1700, y: 100, width: 1300, height: 900 };
    expect(placeToAsk(kept, [SCREEN, second], SCREEN)).toEqual(kept);
    expect(placeToAsk({ ...kept, height: 500 }, [SCREEN], SCREEN)).toEqual({ width: 1300, height: 500 });
    // Too little of the window is on the screen to take hold of it.
    expect(placeToAsk({ x: 1480, y: 100, width: 900, height: 400 }, [SCREEN], SCREEN)).toEqual({ width: 900, height: 400 });
  });
});
