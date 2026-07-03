# review-report

Generate a self-contained, interactive HTML "tour guide" that helps a human
reviewer read a large pull-request diff in a logical order instead of
alphabetical file order.

The generated HTML is a single file with zero setup: open it directly in a
browser. It reproduces a GitHub-style UI (file tree, side-by-side diff, inline
review comments) and adds an AI navigation layer that walks the reviewer through
the change one step at a time, auto-scrolling and highlighting each target range.

## Features

- GitHub dark-theme UI (file tree, side-by-side diff, inline comments).
- Optional overview: a collapsible panel above the tour that gives a bird's-eye
  view of the change (what, why, key changes, review focus).
- Guided tour: step through changes in dependency order with the on-screen
  buttons or the left/right arrow keys.
- Inline AI review comments injected after the relevant changed lines.
- New files render as a single full-width column automatically.
- Self-contained output: React, Babel, Tailwind and FontAwesome load from a CDN.

## Install

```sh
npm install
npm run build
```

## Usage

The CLI has two subcommands.

### from-diff (build a skeleton from a local git diff)

Reads a real git diff, builds the file data, and generates a skeleton tour with
one step per file (focus points and explanations are left empty for an AI to
fill in later). It also emits an empty `overview` skeleton for the AI to fill.

```sh
# Compare a base branch against HEAD and write the HTML.
node dist/cli.js from-diff main HEAD -o review.html

# Also emit the skeleton JSON so an AI can enrich the steps.
node dist/cli.js from-diff main HEAD -o review.html --emit-json-out review.json

# Override metadata that git cannot supply.
node dist/cli.js from-diff main HEAD --pr-number 412 --title "My change" -o review.html

# Set the report language (BCP-47 tag) used for the document's lang attribute.
node dist/cli.js from-diff main HEAD --lang ja -o review.html
```

`--lang` defaults to `en` and only sets the document `lang` attribute; the
on-screen UI labels stay in English. The report content (summary and steps) is
whatever language you author it in. For `from-json`, set the optional top-level
`lang` field in the JSON instead.

With no refs, the working-tree diff is used. Branch comparisons use the
three-dot (merge-base) range, matching pull-request semantics.

### from-json (render a pre-made review document)

Reads a JSON document matching the review schema and renders the HTML. This is
the mode to use after an AI has enriched the skeleton steps.

```sh
node dist/cli.js from-json review.json -o review.html
node dist/cli.js from-json - < review.json > review.html   # read from stdin
```

## Data schema

See `src/types.ts` for the authoritative type definitions. The top-level shape
is `ReviewData` (PR metadata, a `files` map of side-by-side diff rows, and an
ordered list of `steps`).

`ReviewData.overview` is optional and complements `summary`: `summary` is the
"what", and the overview's `why`, `keyChanges`, and `reviewFocus` fields render
with it as stacked sections above the tour. The panel is hidden when every
overview field is empty, so older documents and the unenriched skeleton show
nothing (the summary then stays in the header).

## Development

```sh
npm test         # run the vitest unit tests
npm run typecheck
npm run lint
npm run build
```

### Manual end-to-end check

The viewer loads React/Babel/Tailwind from a CDN, so verify it in a real browser
(file:// is often blocked; serve over HTTP):

```sh
node dist/cli.js from-json test/fixtures/sample-review.json -o /tmp/sample.html
cd /tmp && python3 -m http.server 8765
# open http://localhost:8765/sample.html and step through with the arrow keys
```
