import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReviewData } from "../types.js";
import { injectJson } from "./injectJson.js";

const PLACEHOLDER = "__REVIEW_DATA__";
const LANG_PLACEHOLDER = "__REVIEW_LANG__";
const DEFAULT_LANG = "en";

/**
 * Render a complete, self-contained HTML document for the given review data.
 *
 * The template lives next to this module (copied into dist during build), and
 * the data is embedded into a single placeholder inside a non-executing
 * `application/json` script tag.
 *
 * @param data Validated review data to embed.
 * @throws When either template placeholder is missing or appears more than once.
 */
export function generateHtml(data: ReviewData): string {
  const template = readTemplate();
  assertSinglePlaceholder(template, PLACEHOLDER);
  assertSinglePlaceholder(template, LANG_PLACEHOLDER);
  // Substitute the lang attribute before the data so a diff that happens to
  // contain the lang placeholder text is never rewritten.
  const withLang = template.replace(LANG_PLACEHOLDER, escapeAttribute(data.lang ?? DEFAULT_LANG));
  // Use a replacer function so `$` sequences in the embedded JSON (e.g. `$&`,
  // `$$`) are inserted verbatim rather than interpreted by String.replace.
  return withLang.replace(PLACEHOLDER, () => injectJson(data));
}

// Neutralize the characters that could break out of the double-quoted lang
// attribute. The value is normally a simple BCP-47 tag, but it originates from
// untrusted JSON, so it is escaped defensively.
function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function readTemplate(): string {
  const moduleDir = dirname(fileURLToPath(import.meta.url));
  return readFileSync(join(moduleDir, "template.html"), "utf8");
}

function assertSinglePlaceholder(template: string, placeholder: string): void {
  const occurrences = template.split(placeholder).length - 1;
  if (occurrences !== 1) {
    throw new Error(
      "Template must contain exactly one " + placeholder + " placeholder, found " + occurrences,
    );
  }
}
