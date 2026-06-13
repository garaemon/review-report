/**
 * Serialize a value to JSON that is safe to embed inside an HTML script tag.
 *
 * Escapes the only sequences that could break out of the surrounding
 * `<script type="application/json">` element or be misinterpreted by the HTML
 * parser: a closing script tag, an HTML comment opener, and the U+2028/U+2029
 * line separators (defensive, in case the data is ever read as JavaScript).
 *
 * @param value Any JSON-serializable value.
 */
export function injectJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/<\/script/gi, "<\\/script")
    .replace(/<!--/g, "<\\!--")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
