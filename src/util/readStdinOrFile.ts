import { readFileSync } from "node:fs";

/**
 * Read input from a file path, or from stdin when the path is "-".
 *
 * @param path A filesystem path, or "-" to read from standard input.
 */
export function readStdinOrFile(path: string): string {
  if (path === "-") {
    return readFileSync(0, "utf8");
  }
  return readFileSync(path, "utf8");
}
