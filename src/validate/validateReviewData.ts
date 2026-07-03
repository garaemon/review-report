// This module is the trust boundary for the `from-json` path. The `from-diff`
// path builds ReviewData itself and is always well-formed, but `from-json`
// renders a JSON document written by a human or AI, whose shape is unknown.
//
// The generated HTML embeds that data and the in-browser React viewer reads it
// directly, so a missing or wrong-typed field (e.g. a step whose focusPoints is
// not an array, or a file whose additions is not a number) would not fail here
// but would crash the viewer at render time in the browser. validateReviewData
// catches every such schema violation up front at the CLI - with human-readable
// error paths and a non-zero exit - so a broken document never reaches a browser.
import type { ReviewData } from "../types.js";

const FILE_STATUSES = ["modified", "added", "deleted"];
const PRIORITIES = ["high", "medium", "low"];
const LEFT_TYPES = ["normal", "removed"];
const RIGHT_TYPES = ["normal", "added"];
const NUMERIC_TOP_FIELDS = ["prNumber", "additions", "deletions", "changedFilesCount"];
const STRING_TOP_FIELDS = ["title", "author", "branchFrom", "branchTo", "summary"];

/** Result of validating untrusted input against the review data schema. */
export type ValidationResult = { ok: true; data: ReviewData } | { ok: false; errors: string[] };

/**
 * Validate untrusted JSON against the review data schema, collecting every
 * error in a single pass so all problems can be fixed at once.
 *
 * @param input Parsed JSON value of unknown shape.
 */
export function validateReviewData(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, errors: ["root must be an object"] };
  }

  collectTopLevelErrors(input, errors);
  collectOverviewErrors(input.overview, errors);
  const files = isRecord(input.files) ? input.files : {};
  collectFilesErrors(files, errors);
  collectStepsErrors(input.steps, files, errors);

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: input as unknown as ReviewData };
}

function collectTopLevelErrors(input: Record<string, unknown>, errors: string[]): void {
  for (const field of NUMERIC_TOP_FIELDS) {
    if (typeof input[field] !== "number") {
      errors.push(field + " must be a number");
    }
  }
  for (const field of STRING_TOP_FIELDS) {
    if (typeof input[field] !== "string") {
      errors.push(field + " must be a string");
    }
  }
  // lang is optional (absent means "en"), but when present it must be a string.
  if (input.lang !== undefined && typeof input.lang !== "string") {
    errors.push("lang must be a string");
  }
  if (!isRecord(input.files)) {
    errors.push("files must be an object");
  }
  if (!Array.isArray(input.steps)) {
    errors.push("steps must be an array");
  }
}

// overview is optional, but when present every field must be well-typed so the
// viewer can render it without runtime guards.
function collectOverviewErrors(overview: unknown, errors: string[]): void {
  if (overview === undefined) {
    return;
  }
  if (!isRecord(overview)) {
    errors.push("overview must be an object");
    return;
  }
  if (typeof overview.why !== "string") {
    errors.push("overview.why must be a string");
  }
  if (!isStringArray(overview.keyChanges)) {
    errors.push("overview.keyChanges must be an array of strings");
  }
  if (!isStringArray(overview.reviewFocus)) {
    errors.push("overview.reviewFocus must be an array of strings");
  }
}

function collectFilesErrors(files: Record<string, unknown>, errors: string[]): void {
  for (const [path, file] of Object.entries(files)) {
    const scope = 'files["' + path + '"]';
    if (!isRecord(file)) {
      errors.push(scope + " must be an object");
      continue;
    }
    if (!FILE_STATUSES.includes(file.status as string)) {
      errors.push(scope + ".status must be one of " + FILE_STATUSES.join("|"));
    }
    if (typeof file.additions !== "number") {
      errors.push(scope + ".additions must be a number");
    }
    if (typeof file.deletions !== "number") {
      errors.push(scope + ".deletions must be a number");
    }
    if (typeof file.isNewFile !== "boolean") {
      errors.push(scope + ".isNewFile must be a boolean");
    }
    if (!Array.isArray(file.lines)) {
      errors.push(scope + ".lines must be an array");
      continue;
    }
    file.lines.forEach((line, index) =>
      collectLineErrors(line, scope + ".lines[" + index + "]", errors),
    );
  }
}

function collectLineErrors(line: unknown, scope: string, errors: string[]): void {
  if (!isRecord(line)) {
    errors.push(scope + " must be an object");
    return;
  }
  collectCellErrors(line.left, scope + ".left", LEFT_TYPES, errors);
  collectCellErrors(line.right, scope + ".right", RIGHT_TYPES, errors);
}

function collectCellErrors(
  cell: unknown,
  scope: string,
  allowedTypes: string[],
  errors: string[],
): void {
  if (cell === null) {
    return;
  }
  if (!isRecord(cell)) {
    errors.push(scope + " must be a cell object or null");
    return;
  }
  if (typeof cell.lineNum !== "number") {
    errors.push(scope + ".lineNum must be a number");
  }
  if (typeof cell.code !== "string") {
    errors.push(scope + ".code must be a string");
  }
  if (!allowedTypes.includes(cell.type as string)) {
    errors.push(scope + ".type must be one of " + allowedTypes.join("|"));
  }
}

function collectStepsErrors(
  steps: unknown,
  files: Record<string, unknown>,
  errors: string[],
): void {
  if (!Array.isArray(steps)) {
    return;
  }
  const seenIds = new Set<number>();
  steps.forEach((step, index) => {
    const scope = "steps[" + index + "]";
    if (!isRecord(step)) {
      errors.push(scope + " must be an object");
      return;
    }
    if (typeof step.id !== "number") {
      errors.push(scope + ".id must be a number");
    } else if (seenIds.has(step.id)) {
      errors.push(scope + ".id must be unique");
    } else {
      seenIds.add(step.id);
    }
    if (typeof step.title !== "string") {
      errors.push(scope + ".title must be a string");
    }
    if (!PRIORITIES.includes(step.priority as string)) {
      errors.push(scope + ".priority must be one of " + PRIORITIES.join("|"));
    }
    if (typeof step.startLine !== "number" || typeof step.endLine !== "number") {
      errors.push(scope + ".startLine and endLine must be numbers");
    } else if (step.endLine < step.startLine) {
      errors.push(scope + ".endLine must be greater than or equal to startLine");
    }
    if (typeof step.file !== "string" || !(step.file in files)) {
      errors.push(scope + ".file must reference an existing files key");
    }
    if (!isStringArray(step.focusPoints)) {
      errors.push(scope + ".focusPoints must be an array of strings");
    }
    if (typeof step.explanation !== "string") {
      errors.push(scope + ".explanation must be a string");
    }
  });
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
