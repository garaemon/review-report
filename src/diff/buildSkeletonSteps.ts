import type { Priority, ReviewFile, TourStep } from "../types.js";

// Change-size thresholds (added + deleted line count) for the provisional
// priority label.
const LARGE_CHANGE_THRESHOLD = 100;
const SMALL_CHANGE_THRESHOLD = 5;

/**
 * Build a skeleton tour with one step per changed file.
 *
 * Focus points and explanations are intentionally left empty so that an AI can
 * enrich them afterwards (via the `--emit-json` round trip). As a first pass,
 * each step is given a high/medium/low priority label once, based purely on the
 * number of changed lines (see {@link choosePriority}); this is a rough starting
 * point meant to be refined during that enrichment, not a final judgement.
 *
 * @param files Map of changed files produced by {@link parseUnifiedDiff}.
 */
export function buildSkeletonSteps(files: Record<string, ReviewFile>): TourStep[] {
  return Object.entries(files).map(([path, file], index) => {
    const range = findAddedRange(file);
    return {
      id: index + 1,
      title: "Review " + path,
      file: path,
      priority: choosePriority(file),
      startLine: range.startLine,
      endLine: range.endLine,
      focusPoints: [],
      explanation: "",
    };
  });
}

// Assigns one provisional priority label from the change size:
//   - high   : a brand-new file, or a large change (> 100 changed lines)
//   - low    : a pure deletion (no additions), or a tiny change (< 5 lines)
//   - medium : everything in between
// This is a deliberately crude first cut; a reviewer or AI is expected to
// re-prioritise during enrichment.
function choosePriority(file: ReviewFile): Priority {
  const changeSize = file.additions + file.deletions;
  if (file.isNewFile || changeSize > LARGE_CHANGE_THRESHOLD) {
    return "high";
  }
  if (file.additions === 0 || changeSize < SMALL_CHANGE_THRESHOLD) {
    return "low";
  }
  return "medium";
}

// Returns the first..last added line as an approximate range. When additions
// span several hunks this also covers the unchanged lines between them; that is
// acceptable for a skeleton step that an AI is expected to refine afterwards.
function findAddedRange(file: ReviewFile): { startLine: number; endLine: number } {
  const addedLineNumbers = file.lines
    .filter((line) => line.right?.type === "added")
    .map((line) => line.right!.lineNum);

  if (addedLineNumbers.length === 0) {
    return { startLine: 1, endLine: 1 };
  }
  return {
    startLine: addedLineNumbers[0],
    endLine: addedLineNumbers[addedLineNumbers.length - 1],
  };
}
