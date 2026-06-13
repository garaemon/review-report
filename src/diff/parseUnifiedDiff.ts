import type { DiffLine, FileStatus, ReviewFile } from "../types.js";
import { pairHunkLines } from "./pairHunkLines.js";

const FILE_BLOCK_PREFIX = "diff --git ";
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

function parseFileBlock(blockLines: string[]): FileBlock | null {
  const status = detectStatus(blockLines);
  const path = extractPath(blockLines, status);
  if (path === null) {
    return null;
  }

  const lines = parseHunks(blockLines);
  return { status, isNewFile: status === "added", path, lines };
}

function detectStatus(blockLines: string[]): FileStatus {
  if (blockLines.some((line) => line.startsWith("new file mode"))) {
    return "added";
  }
  if (blockLines.some((line) => line.startsWith("deleted file mode"))) {
    return "deleted";
  }
  return "modified";
}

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

function parseHunks(blockLines: string[]): DiffLine[] {
  const lines: DiffLine[] = [];
  let index = 0;

  while (index < blockLines.length) {
    const header = HUNK_HEADER.exec(blockLines[index]);
    if (header === null) {
      index += 1;
      continue;
    }
    const leftStart = Number(header[1]);
    const rightStart = Number(header[2]);

    const body: string[] = [];
    index += 1;
    while (index < blockLines.length && !HUNK_HEADER.test(blockLines[index])) {
      const bodyLine = blockLines[index];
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
