import { afterEach, describe, expect, it, vi } from "vitest";
import { main } from "../src/cli.js";

function silenceOutput(): void {
  vi.spyOn(process.stdout, "write").mockReturnValue(true);
  vi.spyOn(process.stderr, "write").mockReturnValue(true);
}

describe("main", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 0 for --help", () => {
    silenceOutput();

    expect(main(["--help"], process.cwd())).toBe(0);
  });

  it("returns a usage error code when no subcommand is given", () => {
    silenceOutput();

    expect(main([], process.cwd())).toBe(2);
  });

  it("returns a usage error code for an unknown subcommand", () => {
    silenceOutput();

    expect(main(["bogus"], process.cwd())).toBe(2);
  });

  it("returns a usage error code when from-json has no input path", () => {
    silenceOutput();

    expect(main(["from-json"], process.cwd())).toBe(2);
  });

  it("returns a failure code when pr-number is negative", () => {
    silenceOutput();

    expect(main(["from-diff", "--pr-number=-1"], process.cwd())).toBe(1);
  });

  it("returns a usage error code for a malformed flag", () => {
    silenceOutput();

    expect(main(["from-diff", "--pr-number", "-1"], process.cwd())).toBe(2);
  });

  it("emits the chosen lang in the from-diff JSON output", () => {
    const chunks: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
      chunks.push(String(chunk));
      return true;
    });
    vi.spyOn(process.stderr, "write").mockReturnValue(true);

    const exitCode = main(["from-diff", "--lang", "ja", "--emit-json"], process.cwd());

    expect(exitCode).toBe(0);
    expect(chunks.join("")).toContain('"lang":"ja"');
  });
});
