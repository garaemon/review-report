import { describe, expect, it } from "vitest";
import { validateReviewData } from "../src/validate/validateReviewData.js";
import type { ReviewData } from "../src/types.js";

function makeValidData(): ReviewData {
  return {
    prNumber: 1,
    title: "Title",
    author: "author",
    branchFrom: "feature",
    branchTo: "main",
    additions: 1,
    deletions: 0,
    changedFilesCount: 1,
    summary: "summary",
    files: {
      "src/a.ts": {
        status: "added",
        additions: 1,
        deletions: 0,
        isNewFile: true,
        lines: [{ left: null, right: { lineNum: 1, type: "added", code: "x" } }],
      },
    },
    steps: [
      {
        id: 1,
        title: "Step",
        file: "src/a.ts",
        priority: "high",
        startLine: 1,
        endLine: 1,
        focusPoints: ["point"],
        explanation: "why",
      },
    ],
  };
}

describe("validateReviewData", () => {
  it("accepts a valid review data object", () => {
    const result = validateReviewData(makeValidData());

    expect(result.ok).toBe(true);
  });

  it("reports an error when prNumber is missing", () => {
    const data = makeValidData() as Record<string, unknown>;
    delete data.prNumber;

    const result = validateReviewData(data);

    expect(result.ok).toBe(false);
  });

  it("reports an error when a file status is not a known enum", () => {
    const data = makeValidData();
    (data.files["src/a.ts"] as { status: string }).status = "renamed";

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(
      expect.stringContaining('files["src/a.ts"].status'),
    );
  });

  it("reports an error when a step references an unknown file", () => {
    const data = makeValidData();
    data.steps[0].file = "missing.ts";

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(expect.stringContaining("steps[0].file"));
  });

  it("reports an error when a left cell type is added", () => {
    const data = makeValidData();
    data.files["src/a.ts"].lines[0].left = { lineNum: 1, type: "added", code: "x" };

    const result = validateReviewData(data);

    expect(result.ok).toBe(false);
  });

  it("collects multiple errors in a single pass", () => {
    const result = validateReviewData({ files: {}, steps: [] });

    expect(result.ok ? [] : result.errors.length).toBeGreaterThan(1);
  });

  it("rejects a non-object input", () => {
    const result = validateReviewData(null);

    expect(result.ok).toBe(false);
  });
});
