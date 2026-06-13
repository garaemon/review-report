/**
 * Serialize a value to JSON that is safe to embed inside an HTML script tag.
 *
 * Every `<` is escaped to its `<` JSON unicode escape, which neutralizes
 * both a closing `</script` tag and an HTML comment opener `<!--` while keeping
 * the output valid JSON (a literal `\!` would not be). U+2028/U+2029 are also
 * escaped, defensively, in case the data is ever read as JavaScript.
 *
 * @param value Any JSON-serializable value.
 */
export function injectJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
