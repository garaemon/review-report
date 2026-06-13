import type { DiffCell, DiffLine } from "../types.js";

const NO_NEWLINE_MARKER = "\\ No newline at end of file";

/**
 * Convert the body lines of a single unified-diff hunk into side-by-side rows.
 *
 * Removals are queued until a following addition can be paired with them, which
 * yields GitHub-style rows: paired modify rows when both sides exist, left-only
 * rows for pure removals, and right-only rows for pure additions. Context lines
 * appear on both sides.
 *
 * @param bodyLines Hunk body lines including their leading +/-/space marker.
 * @param leftStart 1-based line number of the first before-side line.
 * @param rightStart 1-based line number of the first after-side line.
 */
export function pairHunkLines(
  bodyLines: string[],
  leftStart: number,
  rightStart: number,
): DiffLine[] {
  const rows: DiffLine[] = [];
  const pendingRemovals: DiffCell[] = [];
  let leftNum = leftStart;
  let rightNum = rightStart;

  const flushRemovals = (): void => {
    while (pendingRemovals.length > 0) {
      rows.push({ left: pendingRemovals.shift() as DiffCell, right: null });
    }
  };

  for (const bodyLine of bodyLines) {
    if (bodyLine === NO_NEWLINE_MARKER) {
      continue;
    }
    const marker = bodyLine[0] ?? " ";
    const code = bodyLine.slice(1);

    if (marker === "-") {
      pendingRemovals.push({ lineNum: leftNum, type: "removed", code });
      leftNum += 1;
      continue;
    }

    if (marker === "+") {
      const addition: DiffCell = { lineNum: rightNum, type: "added", code };
      rightNum += 1;
      const pairedRemoval = pendingRemovals.shift();
      rows.push({ left: pairedRemoval ?? null, right: addition });
      continue;
    }

    flushRemovals();
    rows.push({
      left: { lineNum: leftNum, type: "normal", code },
      right: { lineNum: rightNum, type: "normal", code },
    });
    leftNum += 1;
    rightNum += 1;
  }

  flushRemovals();
  return rows;
}
