import { buildSkeletonSteps } from "../diff/buildSkeletonSteps.js";
import { parseUnifiedDiff } from "../diff/parseUnifiedDiff.js";
import { runGit, runGitOrDefault } from "../diff/runGit.js";
import { generateHtml } from "../html/generateHtml.js";
import { injectJson } from "../html/injectJson.js";
import type { ReviewData } from "../types.js";

/** Metadata that overrides git-derived defaults when generating from a diff. */
export interface DiffMetadata {
  prNumber: number;
  title: string;
  author: string;
  branchFrom: string;
  branchTo: string;
  summary: string;
  /** BCP-47 language tag for the report (e.g. "en", "ja"). */
  lang: string;
}

/** Options for the from-diff command. */
export interface FromDiffOptions {
  base?: string;
  head?: string;
  metadata: DiffMetadata;
}

/**
 * Assemble review data from raw diff text and resolved metadata.
 *
 * Pure and side-effect free so the assembly logic can be unit-tested without
 * touching git.
 *
 * @param diffText Raw unified-diff text.
 * @param metadata Already-resolved PR metadata.
 */
export function assembleReviewData(diffText: string, metadata: DiffMetadata): ReviewData {
  const files = parseUnifiedDiff(diffText);
  const steps = buildSkeletonSteps(files);
  const totals = Object.values(files).reduce(
    (accumulator, file) => ({
      additions: accumulator.additions + file.additions,
      deletions: accumulator.deletions + file.deletions,
    }),
    { additions: 0, deletions: 0 },
  );

  return {
    lang: metadata.lang,
    // Empty overview for the AI enrichment pass to fill in, mirroring the empty
    // focusPoints/explanation on skeleton steps.
    overview: { why: "", keyChanges: [], reviewFocus: [] },
    prNumber: metadata.prNumber,
    title: metadata.title,
    author: metadata.author,
    branchFrom: metadata.branchFrom,
    branchTo: metadata.branchTo,
    additions: totals.additions,
    deletions: totals.deletions,
    changedFilesCount: Object.keys(files).length,
    summary: metadata.summary,
    files,
    steps,
  };
}

/**
 * Read a git diff, assemble review data, and return both the HTML and the
 * skeleton JSON so the caller can choose which to write.
 *
 * @param options Diff range and metadata overrides.
 * @param cwd Repository working directory.
 */
export function generateFromDiff(
  options: FromDiffOptions,
  cwd: string,
): { html: string; json: string } {
  const diffText = runGit(buildDiffArgs(options.base, options.head), cwd);
  const metadata = resolveMetadata(options, cwd);
  const data = assembleReviewData(diffText, metadata);
  return { html: generateHtml(data), json: injectJson(data) };
}

// head is only honored when base is also given (base...head); with base alone
// the range is base...HEAD, and with neither it is a working-tree diff. A
// head without a base is not a meaningful range and falls through to the
// working-tree diff.
function buildDiffArgs(base?: string, head?: string): string[] {
  const baseArgs = ["diff", "--no-color", "-U3"];
  if (base !== undefined && head !== undefined) {
    return [...baseArgs, base + "..." + head];
  }
  if (base !== undefined) {
    return [...baseArgs, base + "...HEAD"];
  }
  return baseArgs;
}

function resolveMetadata(options: FromDiffOptions, cwd: string): DiffMetadata {
  const fallbackBranchTo = runGitOrDefault(["rev-parse", "--abbrev-ref", "HEAD"], cwd, "");
  return {
    prNumber: options.metadata.prNumber,
    title: options.metadata.title || runGitOrDefault(["log", "-1", "--format=%s"], cwd, ""),
    author: options.metadata.author || runGitOrDefault(["log", "-1", "--format=%an"], cwd, ""),
    // branchFrom echoes the base positional argument verbatim, and is empty for
    // a working-tree diff (no base given). It is a display label, not a resolved
    // merge-base.
    branchFrom: options.metadata.branchFrom || (options.base ?? ""),
    branchTo: options.metadata.branchTo || fallbackBranchTo,
    summary: options.metadata.summary,
    lang: options.metadata.lang,
  };
}
