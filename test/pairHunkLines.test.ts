import { describe, expect, it } from "vitest";
import { pairHunkLines } from "../src/diff/pairHunkLines.js";

describe("pairHunkLines", () => {
  it("pairs a removed line followed by an added line into one row", () => {
    const rows = pairHunkLines(["-old", "+new"], 1, 1);

    expect(rows).toEqual([
      {
        left: { lineNum: 1, type: "removed", code: "old" },
        right: { lineNum: 1, type: "added", code: "new" },
      },
    ]);
  });

  it("emits a pure addition as right-only when no pending removal exists", () => {
    const rows = pairHunkLines(["+added"], 1, 1);

    expect(rows[0]).toEqual({
      left: null,
      right: { lineNum: 1, type: "added", code: "added" },
    });
  });

  it("emits a context line on both sides and advances both counters", () => {
    const rows = pairHunkLines([" ctx", "+added"], 5, 8);

    expect(rows).toEqual([
      {
        left: { lineNum: 5, type: "normal", code: "ctx" },
        right: { lineNum: 8, type: "normal", code: "ctx" },
      },
      {
        left: null,
        right: { lineNum: 9, type: "added", code: "added" },
      },
    ]);
  });

  it("emits trailing removals as left-only rows at hunk end", () => {
    const rows = pairHunkLines([" ctx", "-gone"], 1, 1);

    expect(rows[1]).toEqual({
      left: { lineNum: 2, type: "removed", code: "gone" },
      right: null,
    });
  });

  it("leaves extra removals left-only when removals outnumber additions", () => {
    const rows = pairHunkLines(["-a", "-b", "+c"], 1, 1);

    expect(rows).toEqual([
      {
        left: { lineNum: 1, type: "removed", code: "a" },
        right: { lineNum: 1, type: "added", code: "c" },
      },
      {
        left: { lineNum: 2, type: "removed", code: "b" },
        right: null,
      },
    ]);
  });

  it("leaves extra additions right-only when additions outnumber removals", () => {
    const rows = pairHunkLines(["-a", "+b", "+c"], 1, 1);

    expect(rows).toEqual([
      {
        left: { lineNum: 1, type: "removed", code: "a" },
        right: { lineNum: 1, type: "added", code: "b" },
      },
      {
        left: null,
        right: { lineNum: 2, type: "added", code: "c" },
      },
    ]);
  });

  it("flushes pending removals when a context line interrupts them", () => {
    const rows = pairHunkLines(["-a", " ctx"], 1, 1);

    expect(rows).toEqual([
      {
        left: { lineNum: 1, type: "removed", code: "a" },
        right: null,
      },
      {
        left: { lineNum: 2, type: "normal", code: "ctx" },
        right: { lineNum: 1, type: "normal", code: "ctx" },
      },
    ]);
  });

  it("ignores a no-newline-at-end-of-file marker", () => {
    const rows = pairHunkLines(["+added", "\\ No newline at end of file"], 1, 1);

    expect(rows).toHaveLength(1);
  });

  it("assigns correct after-side line numbers across a mixed hunk", () => {
    const rows = pairHunkLines([" a", "-b", "+c", "+d", " e"], 10, 20);

    expect(rows.map((row) => row.right?.lineNum ?? null)).toEqual([20, 21, 22, 23]);
  });
});
