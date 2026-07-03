/**
 * Schema types for the AI Code Review Tour Guide.
 *
 * These types are the single source of truth for the JSON data that the
 * generated HTML consumes. They mirror the documented data schema exactly.
 */

/** Change status of a file within a pull request. */
export type FileStatus = "modified" | "added" | "deleted";

/**
 * Type of a single diff cell.
 *
 * A left cell is never "added" and a right cell is never "removed"; this
 * positional constraint is enforced by {@link validateReviewData}.
 */
export type LineType = "normal" | "removed" | "added";

/** Review priority assigned to a tour step. */
export type Priority = "high" | "medium" | "low";

/** A single side (left or right) of a side-by-side diff row. */
export interface DiffCell {
  /** 1-based line number within the file for this side. */
  lineNum: number;
  /** Change type for this cell. */
  type: LineType;
  /** Source code text without the leading diff marker character. */
  code: string;
}

/**
 * One row of a side-by-side diff.
 *
 * Either side may be null when a row only exists on one side (a pure
 * addition has a null left, a pure removal has a null right).
 */
export interface DiffLine {
  left: DiffCell | null;
  right: DiffCell | null;
}

/** A single changed file with its side-by-side diff rows. */
export interface ReviewFile {
  status: FileStatus;
  additions: number;
  deletions: number;
  /** When true, the viewer renders the file as a single full-width column. */
  isNewFile: boolean;
  lines: DiffLine[];
}

/** A single guided step of the review tour. */
export interface TourStep {
  id: number;
  title: string;
  /** Key into {@link ReviewData.files}; must match an existing file. */
  file: string;
  priority: Priority;
  /** First after-side (right) line number to highlight. */
  startLine: number;
  /** Last after-side (right) line number to highlight. */
  endLine: number;
  /** Points the reviewer should pay attention to. */
  focusPoints: string[];
  /** AI explanation of the change intent and design trade-offs. */
  explanation: string;
}

/**
 * Extra orientation shown above the tour, complementing the top-level
 * {@link ReviewData.summary} (which serves as the "what"). Rendered as stacked
 * sections. Optional so older documents and the from-diff skeleton (before AI
 * enrichment) remain valid; the viewer hides the panel when every field is empty.
 */
export interface ReviewOverview {
  /** "Why" section: the motivation or background behind the change. */
  why: string;
  /** "Key Changes" section: the main changes as bullet points. */
  keyChanges: string[];
  /** "Review Focus" section: aspects the reviewer should pay attention to. */
  reviewFocus: string[];
}

/** Top-level review data embedded into the generated HTML. */
export interface ReviewData {
  /**
   * BCP-47 language tag for the report (e.g. "en", "ja"). Drives the rendered
   * document's `lang` attribute. Optional for backward compatibility; consumers
   * treat an absent value as "en".
   */
  lang?: string;
  /**
   * Optional overview giving a bird's-eye view of the change, shown above the
   * tour. Absent on older documents and the pre-enrichment skeleton.
   */
  overview?: ReviewOverview;
  prNumber: number;
  title: string;
  author: string;
  branchFrom: string;
  branchTo: string;
  additions: number;
  deletions: number;
  changedFilesCount: number;
  summary: string;
  files: Record<string, ReviewFile>;
  steps: TourStep[];
}
