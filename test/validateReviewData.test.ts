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

  it("reports an error when a step focusPoints is not an array", () => {
    const data = makeValidData() as unknown as { steps: { focusPoints: unknown }[] };
    data.steps[0].focusPoints = "point";

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(
      expect.stringContaining("steps[0].focusPoints"),
    );
  });

  it("reports an error when a step explanation is missing", () => {
    const data = makeValidData() as unknown as { steps: Record<string, unknown>[] };
    delete data.steps[0].explanation;

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(
      expect.stringContaining("steps[0].explanation"),
    );
  });

  it("reports an error when a file additions field is missing", () => {
    const data = makeValidData() as unknown as { files: Record<string, Record<string, unknown>> };
    delete data.files["src/a.ts"].additions;

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(
      expect.stringContaining('files["src/a.ts"].additions'),
    );
  });

  it("reports an error when a step endLine is before startLine", () => {
    const data = makeValidData();
    data.steps[0].startLine = 5;
    data.steps[0].endLine = 2;

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(
      expect.stringContaining("steps[0].endLine"),
    );
  });

  it("accepts a review data object with a lang field", () => {
    const data = { ...makeValidData(), lang: "ja" };

    const result = validateReviewData(data);

    expect(result.ok).toBe(true);
  });

  it("reports an error when lang is not a string", () => {
    const data = { ...makeValidData(), lang: 42 };

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(expect.stringContaining("lang"));
  });

  it("reports an error when two steps share an id", () => {
    const data = makeValidData();
    data.steps = [data.steps[0], { ...data.steps[0] }];

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(expect.stringContaining("steps[1].id"));
  });

  it("accepts a review data object without an overview", () => {
    const result = validateReviewData(makeValidData());

    expect(result.ok).toBe(true);
  });

  it("accepts a valid overview", () => {
    const data = {
      ...makeValidData(),
      overview: {
        why: "why",
        keyChanges: ["change"],
        reviewFocus: ["focus"],
      },
    };

    const result = validateReviewData(data);

    expect(result.ok).toBe(true);
  });

  it("reports an error when overview is not an object", () => {
    const data = { ...makeValidData(), overview: "nope" };

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(expect.stringContaining("overview"));
  });

  it("reports an error when overview.why is not a string", () => {
    const data = {
      ...makeValidData(),
      overview: { why: 1, keyChanges: [], reviewFocus: [] },
    };

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(expect.stringContaining("overview.why"));
  });

  it("reports an error when overview.keyChanges is not an array of strings", () => {
    const data = {
      ...makeValidData(),
      overview: { why: "why", keyChanges: [1], reviewFocus: [] },
    };

    const result = validateReviewData(data);

    expect(result.ok ? [] : result.errors).toContainEqual(
      expect.stringContaining("overview.keyChanges"),
    );
  });
});
