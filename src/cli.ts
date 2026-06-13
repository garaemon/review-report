#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { generateFromDiff } from "./commands/fromDiff.js";
import { generateFromJson } from "./commands/fromJson.js";
import { readStdinOrFile } from "./util/readStdinOrFile.js";

const USAGE = [
  "Usage:",
  "  review-report from-json <input.json|-> [-o out.html]",
  "  review-report from-diff [<base>] [<head>] [-o out.html]",
  "                          [--emit-json] [--emit-json-out file]",
  "                          [--pr-number N] [--title S] [--author S]",
  "                          [--branch-from S] [--branch-to S] [--lang S]",
].join("\n");

/** Parse arguments, dispatch to a subcommand, and return the process exit code. */
export function main(argv: string[], cwd: string): number {
  let parsed: ReturnType<typeof parseCliArgs>;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    process.stderr.write(
      (error instanceof Error ? error.message : String(error)) + "\n" + USAGE + "\n",
    );
    return 2;
  }
  if (parsed.values.help || parsed.positionals.length === 0) {
    process.stdout.write(USAGE + "\n");
    return parsed.values.help ? 0 : 2;
  }

  const [subcommand, ...rest] = parsed.positionals;
  try {
    if (subcommand === "from-json") {
      return runFromJson(rest, parsed.values);
    }
    if (subcommand === "from-diff") {
      return runFromDiff(rest, parsed.values, cwd);
    }
    process.stderr.write("Unknown subcommand: " + subcommand + "\n" + USAGE + "\n");
    return 2;
  } catch (error) {
    process.stderr.write((error instanceof Error ? error.message : String(error)) + "\n");
    return 1;
  }
}

type CliValues = ReturnType<typeof parseCliArgs>["values"];

function parseCliArgs(argv: string[]) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      out: { type: "string", short: "o" },
      "emit-json": { type: "boolean" },
      "emit-json-out": { type: "string" },
      "pr-number": { type: "string" },
      title: { type: "string" },
      author: { type: "string" },
      "branch-from": { type: "string" },
      "branch-to": { type: "string" },
      lang: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
}

function runFromJson(positionals: string[], values: CliValues): number {
  const inputPath = positionals[0];
  if (inputPath === undefined) {
    process.stderr.write("from-json requires an input path (or - for stdin)\n");
    return 2;
  }
  const html = generateFromJson(readStdinOrFile(inputPath));
  writeOutput(values.out, html);
  return 0;
}

function runFromDiff(positionals: string[], values: CliValues, cwd: string): number {
  if (positionals.length > 2) {
    process.stderr.write("Ignoring extra arguments after <base> <head>\n");
  }
  const prNumber = parsePrNumber(values["pr-number"]);
  const result = generateFromDiff(
    {
      ...(positionals[0] !== undefined ? { base: positionals[0] } : {}),
      ...(positionals[1] !== undefined ? { head: positionals[1] } : {}),
      metadata: {
        prNumber,
        title: values.title ?? "",
        author: values.author ?? "",
        branchFrom: values["branch-from"] ?? "",
        branchTo: values["branch-to"] ?? "",
        summary: "",
        lang: values.lang ?? "en",
      },
    },
    cwd,
  );
  writeDiffOutput(values, result);
  return 0;
}

function writeDiffOutput(values: CliValues, result: { html: string; json: string }): void {
  if (values.out !== undefined) {
    writeFileWithLog(values.out, result.html, "HTML");
  }
  if (values["emit-json-out"] !== undefined) {
    writeFileWithLog(values["emit-json-out"], result.json, "JSON");
  }
  if (values["emit-json"]) {
    process.stdout.write(result.json + "\n");
  } else if (values.out === undefined && values["emit-json-out"] === undefined) {
    process.stdout.write(result.html + "\n");
  }
}

function writeOutput(outPath: string | undefined, html: string): void {
  if (outPath !== undefined) {
    writeFileWithLog(outPath, html, "HTML");
    return;
  }
  process.stdout.write(html + "\n");
}

function writeFileWithLog(path: string, contents: string, label: string): void {
  writeFileSync(path, contents);
  process.stderr.write("Wrote " + label + " to " + path + "\n");
}

function parsePrNumber(raw: string | undefined): number {
  if (raw === undefined) {
    return 0;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error("--pr-number must be a non-negative integer");
  }
  return value;
}

const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  process.exit(main(process.argv.slice(2), process.cwd()));
}
