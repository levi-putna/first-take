import { beforeEach, describe, expect, it } from "vitest";

const memoryStorage = new Map<string, string>();

/**
 * jsdom/Node 22 can leave window.localStorage undefined; stub a Map-backed store.
 */
function installMemoryLocalStorage(): void {
  memoryStorage.clear();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memoryStorage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memoryStorage.set(key, value);
      },
      removeItem: (key: string) => {
        memoryStorage.delete(key);
      },
    },
  });
}

beforeEach(() => {
  installMemoryLocalStorage();
});
import {
  clampLabelColumnWidth,
  DOCK_LANE_HEIGHT,
  fitDockHeight,
  LABEL_COLUMN_DEFAULT_WIDTH,
  LABEL_COLUMN_MAX_WIDTH,
  LABEL_COLUMN_MIN_WIDTH,
  LABEL_COLUMN_REORDER_EXTRA,
  AUTO_SAVE_ENABLED_STORAGE_KEY,
  persistAutoSaveEnabled,
  persistSnapEnabled,
  readStoredAutoSaveEnabled,
  readStoredSnapEnabled,
  SNAP_ENABLED_STORAGE_KEY,
  labelColumnDefaultWidth,
  labelColumnMinWidth,
  MIN_TIMELINE_TRACK_WIDTH,
} from "./dockLayout.js";

describe("labelColumnMinWidth", () => {
  it("uses the readable-name floor without a reorder grip", () => {
    expect(labelColumnMinWidth({ canReorderTracks: false })).toBe(
      LABEL_COLUMN_MIN_WIDTH,
    );
  });

  it("reserves extra space for the reorder grip", () => {
    expect(labelColumnMinWidth({ canReorderTracks: true })).toBe(
      LABEL_COLUMN_MIN_WIDTH + LABEL_COLUMN_REORDER_EXTRA,
    );
  });
});

describe("labelColumnDefaultWidth", () => {
  it("matches the current compact column without a grip", () => {
    expect(labelColumnDefaultWidth({ canReorderTracks: false })).toBe(
      LABEL_COLUMN_DEFAULT_WIDTH,
    );
  });

  it("widens by the grip allowance when tracks can be reordered", () => {
    expect(labelColumnDefaultWidth({ canReorderTracks: true })).toBe(
      LABEL_COLUMN_DEFAULT_WIDTH + LABEL_COLUMN_REORDER_EXTRA,
    );
  });
});

describe("clampLabelColumnWidth", () => {
  it("clamps below the minimum up to the readable floor", () => {
    expect(
      clampLabelColumnWidth({
        width: 20,
        panelWidth: 800,
        canReorderTracks: false,
      }),
    ).toBe(LABEL_COLUMN_MIN_WIDTH);
  });

  it("clamps above the logical maximum", () => {
    expect(
      clampLabelColumnWidth({
        width: 400,
        panelWidth: 800,
        canReorderTracks: false,
      }),
    ).toBe(LABEL_COLUMN_MAX_WIDTH);
  });

  it("raises the floor when the reorder grip is showing", () => {
    expect(
      clampLabelColumnWidth({
        width: LABEL_COLUMN_MIN_WIDTH,
        panelWidth: 800,
        canReorderTracks: true,
      }),
    ).toBe(LABEL_COLUMN_MIN_WIDTH + LABEL_COLUMN_REORDER_EXTRA);
  });

  it("leaves room for the clip track on a narrow panel", () => {
    const panelWidth = MIN_TIMELINE_TRACK_WIDTH + 120;
    expect(
      clampLabelColumnWidth({
        width: LABEL_COLUMN_MAX_WIDTH,
        panelWidth,
        canReorderTracks: false,
      }),
    ).toBe(120);
  });

  it("stays at the minimum when the panel cannot fit the logical max", () => {
    expect(
      clampLabelColumnWidth({
        width: LABEL_COLUMN_MAX_WIDTH,
        panelWidth: MIN_TIMELINE_TRACK_WIDTH + 40,
        canReorderTracks: false,
      }),
    ).toBe(LABEL_COLUMN_MIN_WIDTH);
  });
});

describe("timeline snap preference", () => {
  it("defaults to on when nothing is stored", () => {
    window.localStorage.removeItem(SNAP_ENABLED_STORAGE_KEY);
    expect(readStoredSnapEnabled()).toBe(true);
  });

  it("round-trips off and on", () => {
    persistSnapEnabled({ enabled: false });
    expect(readStoredSnapEnabled()).toBe(false);
    persistSnapEnabled({ enabled: true });
    expect(readStoredSnapEnabled()).toBe(true);
  });
});

describe("studio auto-save preference", () => {
  it("defaults to on when nothing is stored", () => {
    window.localStorage.removeItem(AUTO_SAVE_ENABLED_STORAGE_KEY);
    expect(readStoredAutoSaveEnabled()).toBe(true);
  });

  it("round-trips off and on", () => {
    persistAutoSaveEnabled({ enabled: false });
    expect(readStoredAutoSaveEnabled()).toBe(false);
    persistAutoSaveEnabled({ enabled: true });
    expect(readStoredAutoSaveEnabled()).toBe(true);
  });
});

describe("fitDockHeight", () => {
  it("makes room for taller tracks", () => {
    const base = { laneCount: 3, shellHeight: 1200 };
    expect(
      fitDockHeight({ ...base, extraHeight: 24 }) - fitDockHeight(base),
    ).toBe(24);
  });

  it("grows with the number of tracks", () => {
    const shellHeight = 1000;
    expect(
      fitDockHeight({ laneCount: 7, shellHeight }) -
        fitDockHeight({ laneCount: 3, shellHeight }),
    ).toBe(DOCK_LANE_HEIGHT * 4);
  });

  it("leaves room for the preview when there are many tracks", () => {
    expect(fitDockHeight({ laneCount: 30, shellHeight: 800 })).toBe(440);
  });
});
