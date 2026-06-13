import { execFileSync } from "node:child_process";

/**
 * Run a git subcommand and return its stdout as a string.
 *
 * Uses execFile (not a shell) so arguments are passed verbatim and never
 * interpreted by a shell.
 *
 * @param args Git arguments, e.g. ["diff", "--no-color", "main...HEAD"].
 * @param cwd Working directory to run git in.
 */
export function runGit(args: string[], cwd: string): string {
  return execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

/**
 * Return the value of a git command, or a fallback when git fails.
 *
 * Used for optional metadata lookups that should never abort generation.
 */
export function runGitOrDefault(args: string[], cwd: string, fallback: string): string {
  try {
    return runGit(args, cwd).trim();
  } catch {
    return fallback;
  }
}
