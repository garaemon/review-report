import type { DiffLine, FileStatus, ReviewFile } from "../types.js";
import { pairHunkLines } from "./pairHunkLines.js";

// `git diff` output is a list of per-file blocks. Each block looks like:
//
//     diff --git a/src/app.ts b/src/app.ts   <- block header (one per file)
//     new file mode 100644                   <- optional extended header lines
//     index 1a2b3c..4d5e6f 100644
//     --- a/src/app.ts                        <- before-side path (or /dev/null)
//     +++ b/src/app.ts                        <- after-side path (or /dev/null)
//     @@ -1,3 +1,4 @@                          <- hunk header
//      context line                           <- hunk body (space/-/+ lines)
//     -removed line
//     +added line
//
// Parsing is layered: split into blocks, then per block derive the status and
// path from the header lines and turn the @@ hunks into side-by-side rows.

// A new file block begins on this prefix; used to split the output into blocks.
const FILE_BLOCK_PREFIX = "diff --git ";

// A hunk header reads `@@ -<leftStart>,<leftCount> +<rightStart>,<rightCount> @@`.
// We only need the two 1-based start line numbers (capture groups 1 and 2); the
// counts are optional in the format and irrelevant here, so they go uncaptured.
const HUNK_HEADER = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

interface FileBlock {
  status: FileStatus;
  isNewFile: boolean;
  path: string;
  lines: DiffLine[];
}

/**
 * Parse the textual output of `git diff` into a map of changed files.
 *
 * Additions and deletions are counted directly from the parsed hunk rows, which
 * matches `git diff --numstat` for text files. Binary files produce no hunks and
 * are therefore absent from the result.
 *
 * @param diffText Raw unified-diff text (run with `--no-color`).
 */
export function parseUnifiedDiff(diffText: string): Record<string, ReviewFile> {
  const blocks = splitIntoFileBlocks(diffText);
  const files: Record<string, ReviewFile> = {};

  for (const blockLines of blocks) {
    const block = parseFileBlock(blockLines);
    if (block !== null) {
      files[block.path] = toReviewFile(block);
    }
  }

  return files;
}

// Group the flat line stream into one array of lines per file. A new group
// starts at each `diff --git` line; lines before the first one (there are none
// in valid output) are ignored because `current` is still null.
function splitIntoFileBlocks(diffText: string): string[][] {
  const blocks: string[][] = [];
  let current: string[] | null = null;

  for (const line of diffText.split("\n")) {
    if (line.startsWith(FILE_BLOCK_PREFIX)) {
      current = [];
      blocks.push(current);
    }
    if (current !== null) {
      current.push(line);
    }
  }

  return blocks;
}

// Derive a file's status and path from its header lines, then parse its hunks.
// Returns null (skipping the file) when no path can be recovered, e.g. a pure
// rename block that carries no ---/+++ lines.
function parseFileBlock(blockLines: string[]): FileBlock | null {
  const status = detectStatus(blockLines);
  const path = extractPath(blockLines, status);
  if (path === null) {
    return null;
  }

  const lines = parseHunks(blockLines);
  return { status, isNewFile: status === "added", path, lines };
}

// Relies on git's extended header lines ("new file mode" / "deleted file mode"),
// which `git diff` emits for added and deleted files; anything else is a
// modification.
function detectStatus(blockLines: string[]): FileStatus {
  if (blockLines.some((line) => line.startsWith("new file mode"))) {
    return "added";
  }
  if (blockLines.some((line) => line.startsWith("deleted file mode"))) {
    return "deleted";
  }
  return "modified";
}

// Known limitation: paths are read from the ---/+++ lines, so a pure rename
// (which omits them) is skipped, and a path that git quotes because it contains
// spaces or non-ASCII is returned with its surrounding quotes intact.
function extractPath(blockLines: string[], status: FileStatus): string | null {
  const preferredPrefix = status === "deleted" ? "--- a/" : "+++ b/";
  const fallbackPrefix = status === "deleted" ? "+++ b/" : "--- a/";

  const preferred = blockLines.find((line) => line.startsWith(preferredPrefix));
  if (preferred !== undefined) {
    return preferred.slice(preferredPrefix.length);
  }
  const fallback = blockLines.find((line) => line.startsWith(fallbackPrefix));
  return fallback !== undefined ? fallback.slice(fallbackPrefix.length) : null;
}

// Walk the block, collecting the body of each @@ hunk and converting it to
// side-by-side rows. Non-hunk header lines (diff --git, index, ---/+++) sit
// before the first @@ and are skipped by the "no header match" branch.
function parseHunks(blockLines: string[]): DiffLine[] {
  const lines: DiffLine[] = [];
  let index = 0;

  while (index < blockLines.length) {
    // Advance until we hit a hunk header; everything before it is file metadata.
    const header = HUNK_HEADER.exec(blockLines[index]);
    if (header === null) {
      index += 1;
      continue;
    }
    // The header gives the starting line number for each side of this hunk.
    const leftStart = Number(header[1]);
    const rightStart = Number(header[2]);

    // Collect this hunk's body lines up to (but not including) the next header,
    // then let pairHunkLines align them into before/after rows.
    const body: string[] = [];
    index += 1;
    while (index < blockLines.length && !HUNK_HEADER.test(blockLines[index])) {
      const bodyLine = blockLines[index];
      // Every well-formed hunk body line from `git diff` begins with +/-/space
      // (a change/context line) or backslash (the no-newline marker). Anything
      // else is non-diff noise from this block and is safely skipped.
      if (bodyLine.startsWith("+") || bodyLine.startsWith("-") || bodyLine.startsWith(" ")) {
        body.push(bodyLine);
      } else if (bodyLine.startsWith("\\")) {
        body.push(bodyLine);
      }
      index += 1;
    }
    lines.push(...pairHunkLines(body, leftStart, rightStart));
  }

  return lines;
}

// Tally additions/deletions from the paired rows: an added cell only ever sits
// on the right, a removed cell only on the left, so counting them gives the same
// totals as `git diff --numstat` for text files.
function toReviewFile(block: FileBlock): ReviewFile {
  const additions = block.lines.filter((line) => line.right?.type === "added").length;
  const deletions = block.lines.filter((line) => line.left?.type === "removed").length;

  return {
    status: block.status,
    additions,
    deletions,
    isNewFile: block.isNewFile,
    lines: block.lines,
  };
}
