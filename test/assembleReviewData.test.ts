import { describe, expect, it } from "vitest";
import { assembleReviewData } from "../src/commands/fromDiff.js";

const diff = [
  "diff --git a/src/app.ts b/src/app.ts",
  "index 1111111..2222222 100644",
  "--- a/src/app.ts",
  "+++ b/src/app.ts",
  "@@ -1,2 +1,3 @@",
  " const a = 1;",
  "-const b = 2;",
  "+const b = 3;",
  "+const c = 4;",
  "",
].join("\n");

const metadata = {
  prNumber: 5,
  title: "Title",
  author: "author",
  branchFrom: "feature",
  branchTo: "main",
  summary: "summary",
  lang: "en",
};

describe("assembleReviewData", () => {
  it("counts changed files", () => {
    const data = assembleReviewData(diff, metadata);

    expect(data.changedFilesCount).toBe(1);
  });

  it("sums additions across files", () => {
    const data = assembleReviewData(diff, metadata);

    expect(data.additions).toBe(2);
  });

  it("sums deletions across files", () => {
    const data = assembleReviewData(diff, metadata);

    expect(data.deletions).toBe(1);
  });

  it("creates a skeleton step per file", () => {
    const data = assembleReviewData(diff, metadata);

    expect(data.steps).toHaveLength(1);
  });

  it("carries the provided metadata onto the result", () => {
    const data = assembleReviewData(diff, metadata);

    expect(data.prNumber).toBe(5);
  });

  it("carries the provided lang onto the result", () => {
    const data = assembleReviewData(diff, { ...metadata, lang: "ja" });

    expect(data.lang).toBe("ja");
  });

  it("emits an empty overview skeleton for the AI to fill in", () => {
    const data = assembleReviewData(diff, metadata);

    expect(data.overview).toEqual({ why: "", keyChanges: [], reviewFocus: [] });
  });
});
