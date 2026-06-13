import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// tsc does not copy non-TS assets, so the HTML template must be copied manually
// into dist so that generateHtml can resolve it relative to the compiled output.
const rootDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(rootDir, "..");

const source = join(projectRoot, "src", "html", "template.html");
const destinationDir = join(projectRoot, "dist", "html");
const destination = join(destinationDir, "template.html");

mkdirSync(destinationDir, { recursive: true });
copyFileSync(source, destination);
