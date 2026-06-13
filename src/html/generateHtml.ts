import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReviewData } from "../types.js";
import { injectJson } from "./injectJson.js";

const PLACEHOLDER = "__REVIEW_DATA__";

/**
 * Render a complete, self-contained HTML document for the given review data.
 *
 * The template lives next to this module (copied into dist during build), and
 * the data is embedded into a single placeholder inside a non-executing
 * `application/json` script tag.
 *
 * @param data Validated review data to embed.
 * @throws When the template placeholder is missing or appears more than once.
 */
export function generateHtml(data: ReviewData): string {
  const template = readTemplate();
  assertSinglePlaceholder(template);
  // Use a replacer function so `$` sequences in the embedded JSON (e.g. `$&`,
  // `$$`) are inserted verbatim rather than interpreted by String.replace.
  return template.replace(PLACEHOLDER, () => injectJson(data));
}

function readTemplate(): string {
  const moduleDir = dirname(fileURLToPath(import.meta.url));
  return readFileSync(join(moduleDir, "template.html"), "utf8");
}

function assertSinglePlaceholder(template: string): void {
  const occurrences = template.split(PLACEHOLDER).length - 1;
  if (occurrences !== 1) {
    throw new Error(
      "Template must contain exactly one " + PLACEHOLDER + " placeholder, found " + occurrences,
    );
  }
}
