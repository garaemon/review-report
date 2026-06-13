import { describe, expect, it } from "vitest";
import { injectJson } from "../src/html/injectJson.js";

describe("injectJson", () => {
  it("escapes a closing script tag inside string data", () => {
    const output = injectJson({ code: "</script>" });

    expect(output).not.toContain("</script>");
  });

  it("escapes a closing script tag case-insensitively", () => {
    const output = injectJson({ code: "</SCRIPT>" });

    expect(output.toLowerCase()).not.toContain("</script");
  });

  it("produces output that round-trips through JSON parse", () => {
    const data = { code: "</script>", nested: { value: 1 } };

    expect(JSON.parse(injectJson(data))).toEqual(data);
  });

  it("preserves dollar-brace sequences in code strings verbatim", () => {
    const output = injectJson({ code: "idempotency:${request.idempotencyKey}" });

    expect(JSON.parse(output).code).toBe("idempotency:${request.idempotencyKey}");
  });

  it("escapes the line separator U+2028", () => {
    const output = injectJson({ code: "a\u2028b" });

    expect(output).not.toContain("\u2028");
  });

  it("escapes an html comment opener", () => {
    const output = injectJson({ code: "<!--" });

    expect(output).not.toContain("<!--");
  });

  it("stays valid JSON when data contains an html comment opener", () => {
    const data = { code: "<!doctype html>\n<!-- a comment -->" };

    expect(JSON.parse(injectJson(data))).toEqual(data);
  });
});
