import { generateHtml } from "../html/generateHtml.js";
import { validateReviewData } from "../validate/validateReviewData.js";

/**
 * Generate review HTML from a pre-made review JSON document.
 *
 * @param jsonText Raw JSON text matching the review data schema.
 * @throws When the text is not valid JSON or fails schema validation.
 */
export function generateFromJson(jsonText: string): string {
  const parsed = parseJson(jsonText);
  const result = validateReviewData(parsed);
  if (!result.ok) {
    throw new Error(
      "Invalid review data:\n" + result.errors.map((line) => "  - " + line).join("\n"),
    );
  }
  return generateHtml(result.data);
}

function parseJson(jsonText: string): unknown {
  try {
    return JSON.parse(jsonText);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error("Input is not valid JSON: " + reason);
  }
}
