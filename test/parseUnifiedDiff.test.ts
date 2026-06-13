import { describe, expect, it } from "vitest";
import { parseUnifiedDiff } from "../src/diff/parseUnifiedDiff.js";

const modifiedDiff = [
  "diff --git a/src/app.ts b/src/app.ts",
  "index 1111111..2222222 100644",
  "--- a/src/app.ts",
  "+++ b/src/app.ts",
  "@@ -1,3 +1,4 @@",
  " const a = 1;",
  "-const b = 2;",
  "+const b = 3;",
  "+const c = 4;",
  " export { a };",
  "",
].join("\n");

const addedDiff = [
  "diff --git a/src/new.ts b/src/new.ts",
  "new file mode 100644",
  "index 0000000..3333333",
  "--- /dev/null",
  "+++ b/src/new.ts",
  "@@ -0,0 +1,2 @@",
  "+export const x = 1;",
  "+export const y = 2;",
  "",
].join("\n");

const deletedDiff = [
  "diff --git a/src/old.ts b/src/old.ts",
  "deleted file mode 100644",
  "index 4444444..0000000",
  "--- a/src/old.ts",
  "+++ /dev/null",
  "@@ -1,2 +0,0 @@",
  "-const gone = 1;",
  "-const away = 2;",
  "",
].join("\n");

describe("parseUnifiedDiff", () => {
  it("marks a file with new file mode as added", () => {
    const files = parseUnifiedDiff(addedDiff);

    expect(files["src/new.ts"].status).toBe("added");
  });

  it("marks a new file with isNewFile true", () => {
    const files = parseUnifiedDiff(addedDiff);

    expect(files["src/new.ts"].isNewFile).toBe(true);
  });

  it("marks a file with deleted file mode as deleted", () => {
    const files = parseUnifiedDiff(deletedDiff);

    expect(files["src/old.ts"].status).toBe("deleted");
  });

  it("marks a plain change as modified with isNewFile false", () => {
    const files = parseUnifiedDiff(modifiedDiff);

    expect(files["src/app.ts"]).toMatchObject({ status: "modified", isNewFile: false });
  });

  it("extracts the file path stripping the b/ prefix", () => {
    const files = parseUnifiedDiff(modifiedDiff);

    expect(Object.keys(files)).toContain("src/app.ts");
  });

  it("counts additions and deletions for a modified file", () => {
    const files = parseUnifiedDiff(modifiedDiff);

    expect(files["src/app.ts"]).toMatchObject({ additions: 2, deletions: 1 });
  });

  it("splits multiple file blocks into separate entries", () => {
    const files = parseUnifiedDiff([modifiedDiff, addedDiff].join("\n"));

    expect(Object.keys(files)).toHaveLength(2);
  });

  it("produces only left cells for a deleted file", () => {
    const files = parseUnifiedDiff(deletedDiff);

    expect(files["src/old.ts"].lines.every((line) => line.right === null)).toBe(true);
  });

  it("numbers added lines from the hunk header start", () => {
    const files = parseUnifiedDiff(addedDiff);

    expect(files["src/new.ts"].lines.map((line) => line.right?.lineNum)).toEqual([1, 2]);
  });
});
