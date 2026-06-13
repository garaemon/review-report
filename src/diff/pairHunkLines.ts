import type { DiffCell, DiffLine } from "../types.js";

const NO_NEWLINE_MARKER = "\\ No newline at end of file";

/**
 * Convert the body lines of a single unified-diff hunk into side-by-side rows.
 *
 * A unified-diff hunk body is a flat sequence of lines, each tagged by its first
 * character: " " (space) for a context line present on both sides, "-" for a
 * line removed from the before (left) side, and "+" for a line added on the
 * after (right) side. Within a hunk, git emits a block of removals immediately
 * followed by the matching block of additions, e.g.
 *
 *     " unchanged"     // context: same on both sides
 *     "-const a = 1;"  // removed from the left
 *     "-const b = 2;"  // removed from the left
 *     "+const a = 10;" // added on the right
 *     " trailing"      // context
 *
 * The goal is to turn that 1-D stream into 2-D rows that line up the before and
 * after sides, the way GitHub's split view shows them: a removed line paired
 * with the addition that replaced it on the same row, removals with no matching
 * addition as left-only rows, and additions with no matching removal as
 * right-only rows.
 *
 * The challenge is that when we read a "-" line we do not yet know whether a "+"
 * line will follow to pair with it. So removals are held in a queue and only
 * committed to a row once we know their fate: a following "+" pairs with the
 * oldest pending removal (a modify row), while a context line or the end of the
 * hunk means the remaining removals had no replacement (left-only rows).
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
  // Removals seen but not yet matched to an addition; FIFO so the first removed
  // line pairs with the first added line.
  const pendingRemovals: DiffCell[] = [];
  // Independent cursors: removals advance the before-side number, additions the
  // after-side number, and context lines advance both.
  let leftNum = leftStart;
  let rightNum = rightStart;

  // Emit any still-unmatched removals as left-only rows. Called when a context
  // line or the end of the hunk proves no more additions will pair with them.
  const flushRemovals = (): void => {
    while (pendingRemovals.length > 0) {
      rows.push({ left: pendingRemovals.shift() as DiffCell, right: null });
    }
  };

  for (const bodyLine of bodyLines) {
    // "\ No newline at end of file" is metadata, not a real line: it belongs to
    // neither side and must not advance either cursor.
    if (bodyLine === NO_NEWLINE_MARKER) {
      continue;
    }
    const marker = bodyLine[0] ?? " ";
    const code = bodyLine.slice(1);

    // A "-" line is a before-side line that was removed. We do not know yet if a
    // later "+" will replace it, so queue it and consume only a left-side number.
    if (marker === "-") {
      pendingRemovals.push({ lineNum: leftNum, type: "removed", code });
      leftNum += 1;
      continue;
    }

    // A "+" line is an after-side line that was added. If a removal is pending,
    // pair them on one row (a modification); otherwise it is a pure insertion
    // with an empty left side. Either way it consumes a right-side number.
    if (marker === "+") {
      const addition: DiffCell = { lineNum: rightNum, type: "added", code };
      rightNum += 1;
      const pairedRemoval = pendingRemovals.shift();
      rows.push({ left: pairedRemoval ?? null, right: addition });
      continue;
    }

    // Anything else is a context (" ") line: identical on both sides. It ends
    // the current removal block, so flush leftovers first, then emit the shared
    // row and advance both cursors.
    flushRemovals();
    rows.push({
      left: { lineNum: leftNum, type: "normal", code },
      right: { lineNum: rightNum, type: "normal", code },
    });
    leftNum += 1;
    rightNum += 1;
  }

  // The hunk ended while removals were still pending (a trailing removal block
  // with no additions after it): emit them as left-only rows.
  flushRemovals();
  return rows;
}
