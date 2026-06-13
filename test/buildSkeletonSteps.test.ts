import { describe, expect, it } from "vitest";
import { buildSkeletonSteps } from "../src/diff/buildSkeletonSteps.js";
import type { ReviewFile } from "../src/types.js";

function makeModifiedFile(): ReviewFile {
  return {
    status: "modified",
    additions: 2,
    deletions: 1,
    isNewFile: false,
    lines: [
      {
        left: { lineNum: 1, type: "normal", code: "a" },
        right: { lineNum: 1, type: "normal", code: "a" },
      },
      { left: null, right: { lineNum: 2, type: "added", code: "b" } },
      { left: null, right: { lineNum: 3, type: "added", code: "c" } },
    ],
  };
}

function makeNewFile(): ReviewFile {
  return {
    status: "added",
    additions: 1,
    deletions: 0,
    isNewFile: true,
    lines: [{ left: null, right: { lineNum: 1, type: "added", code: "x" } }],
  };
}

function makeDeletedFile(): ReviewFile {
  return {
    status: "deleted",
    additions: 0,
    deletions: 1,
    isNewFile: false,
    lines: [{ left: { lineNum: 1, type: "removed", code: "x" }, right: null }],
  };
}

describe("buildSkeletonSteps", () => {
  it("creates one step per changed file", () => {
    const steps = buildSkeletonSteps({ "a.ts": makeModifiedFile(), "b.ts": makeNewFile() });

    expect(steps).toHaveLength(2);
  });

  it("numbers step ids sequentially from one", () => {
    const steps = buildSkeletonSteps({ "a.ts": makeModifiedFile(), "b.ts": makeNewFile() });

    expect(steps.map((step) => step.id)).toEqual([1, 2]);
  });

  it("marks a new file as high priority", () => {
    const steps = buildSkeletonSteps({ "b.ts": makeNewFile() });

    expect(steps[0].priority).toBe("high");
  });

  it("sets startLine and endLine to the first and last added right-side lines", () => {
    const steps = buildSkeletonSteps({ "a.ts": makeModifiedFile() });

    expect(steps[0]).toMatchObject({ startLine: 2, endLine: 3 });
  });

  it("defaults start and end to one for a pure deletion", () => {
    const steps = buildSkeletonSteps({ "old.ts": makeDeletedFile() });

    expect(steps[0]).toMatchObject({ startLine: 1, endLine: 1 });
  });

  it("leaves focusPoints empty and explanation blank", () => {
    const steps = buildSkeletonSteps({ "a.ts": makeModifiedFile() });

    expect(steps[0]).toMatchObject({ focusPoints: [], explanation: "" });
  });

  it("references the file path as the step file key", () => {
    const steps = buildSkeletonSteps({ "src/a.ts": makeModifiedFile() });

    expect(steps[0].file).toBe("src/a.ts");
  });
});
