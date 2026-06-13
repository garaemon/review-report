import { describe, expect, it } from "vitest";
import { generateHtml } from "../src/html/generateHtml.js";
import type { ReviewData } from "../src/types.js";

function makeData(): ReviewData {
  return {
    prNumber: 7,
    title: "Sample",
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
        lines: [{ left: null, right: { lineNum: 1, type: "added", code: "const x = 1;" } }],
      },
    },
    steps: [],
  };
}

describe("generateHtml", () => {
  it("embeds the review data into the template placeholder", () => {
    const html = generateHtml(makeData());

    expect(html).not.toContain("__REVIEW_DATA__");
  });

  it("produces output containing the CDN script tags", () => {
    const html = generateHtml(makeData());

    expect(html).toContain("unpkg.com/react@18");
  });

  it("embeds JSON that parses back to the original data", () => {
    const html = generateHtml(makeData());
    const match = html.match(
      /<script id="review-data" type="application\/json">([\s\S]*?)<\/script>/,
    );

    expect(JSON.parse(match![1].trim())).toEqual(makeData());
  });

  it("contains the file path in the embedded data", () => {
    const html = generateHtml(makeData());

    expect(html).toContain("src/a.ts");
  });

  it("sets the html lang attribute from the data lang field", () => {
    const data = makeData();
    data.lang = "ja";

    const html = generateHtml(data);

    expect(html).toContain('<html lang="ja">');
  });

  it("defaults the html lang attribute to en when no lang is given", () => {
    const html = generateHtml(makeData());

    expect(html).toContain('<html lang="en">');
  });

  it("preserves dollar replacement patterns in code strings", () => {
    const data = makeData();
    data.files["src/a.ts"].lines[0].right!.code = "const s = `$$ $& $\\` $'`;";

    const html = generateHtml(data);
    const match = html.match(
      /<script id="review-data" type="application\/json">([\s\S]*?)<\/script>/,
    );

    expect(JSON.parse(match![1].trim())).toEqual(data);
  });
});
