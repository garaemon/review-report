import type { Priority, ReviewFile, TourStep } from "../types.js";

const LARGE_CHANGE_THRESHOLD = 100;
const SMALL_CHANGE_THRESHOLD = 5;

/**
 * Build a skeleton tour with one step per changed file.
 *
 * Focus points and explanations are intentionally left empty so that an AI can
 * enrich them afterwards (via the `--emit-json` round trip). Priority is a
 * tunable heuristic based on file novelty and change size.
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
