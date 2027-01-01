<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/sigrix-io/gatehouse/main/.github/assets/logo-on-dark.svg">
    <img src="https://raw.githubusercontent.com/sigrix-io/gatehouse/main/.github/assets/logo.svg" alt="Gatehouse" width="120">
  </picture>
</p>

# Gatehouse

[![npm](https://img.shields.io/npm/v/@sigrix-io/gatehouse)](https://www.npmjs.com/package/@sigrix-io/gatehouse)
[![CI](https://github.com/sigrix-io/gatehouse/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sigrix-io/gatehouse/actions/workflows/ci.yml)
[![Licence](https://img.shields.io/github/license/sigrix-io/gatehouse)](https://github.com/sigrix-io/gatehouse/blob/main/LICENSE)

A browser client for [Postern](https://github.com/sigrix-io/postern). Given a runner's `describe` and `status` documents, Gatehouse draws a run page (a form, a run button, the steps as they happen, the result and its usage) and connects it to Postern's four verbs over `fetch`. It holds nothing else.

Beside the run page, four blocks a host draws from its own data, for a page that shows several apps at once: a card per app, a list of them, a run history and a usage summary. They are handed documents rather than clients, so drawing a page of apps wakes none of their runners.

And one block for a playbook, a process a business runs by hand and sells as files: handed its `playbook.json`, it draws what is inside, the files in the order a person works through them and the placeholders a buyer fills in, and never a file's text.

Six scripts and a stylesheet. No build step, no runtime dependency, no second origin.

> **0.x.** Nothing is stable before 1.0; pin the minor. See `VERSIONING.md`.

## Use it

```sh
npm install @sigrix-io/gatehouse
```

Serve the seven files it installs in `node_modules/@sigrix-io/gatehouse/src/` (or copy them from this repository's `src/`; there is nothing to build). A run page loads four of the scripts, in this order:

```html
<link rel="stylesheet" href="gatehouse.css">
<div id="run"></div>

<script src="postern_client.js"></script>
<script src="run_view_model.js"></script>
<script src="refusal_copy.js"></script>
<script src="run_renderer.js"></script>
<script>
  const client = new Gatehouse.PosternClient('http://127.0.0.1:8765');
  const renderer = new Gatehouse.RunRenderer(document.getElementById('run'), client, {
    composition: uiJson, // optional: the seller's ui.json, read from the bundle by the host
  });
  renderer.load();
</script>
```

Each script is an IIFE that adds to one global, `window.Gatehouse`. `window.SigrixRun` names the same object and goes at 1.0.

**Where the page is served from matters.** A Postern runner answers a browser only from the origins its operator configured, and never allows every origin by default (SPEC §2.3), because any web page can reach a loopback port. Either start the runner with the page's origin allowed, or put a proxy on the page's own origin in front of it; `PosternClient`'s `headers` option carries what that proxy needs, a CSRF token say.

| Constructor | Arguments |
| --- | --- |
| `PosternClient(baseUrl, options)` | `baseUrl`: where the runner (or the proxy) answers; every request goes to it under `/postern/v0`. `options.headers`: extra headers for every request. `options.fetchImpl`: a `fetch` to use instead of the page's. |
| `RunRenderer(container, client, options)` | `container`: the element to draw into. `client`: anything with the four verbs. `options.composition`, `options.choice`, `options.hosted`, `options.conversation`: below. `options.titleLevel`: the heading level of the bundle's name, 1 to 6, default 1 (see [The title's level](#the-titles-level)). |

`renderer.load()` reads `describe` and `status` and draws the page. Running, stopping and retrying are the page's own buttons.

A page of apps loads `host_blocks.js`, alone or after the four; see [Host blocks](#host-blocks). A page showing a playbook loads `playbook_contents.js`, alone or beside the others; see [A playbook's contents](#a-playbooks-contents).

## On your own computer

`local/` is a finished page around the run page, for one person with a runner on their own computer: an address, a Connect button, and what to do when nothing answers. It is a host like any other, so it is not in the npm package. Clone or download this repository, and in its folder run:

```sh
python3 -m http.server 5173 --bind 127.0.0.1
```

Start the runner with that page allowed. In a bundle bought on Sigrix, with its virtual environment active, that is:

```sh
python -m sigrix_runtime.postern --allow-origin http://127.0.0.1:5173
```

Then open <http://127.0.0.1:5173/local/>. In a `docker run` command, `--allow-origin http://127.0.0.1:5173` goes after the image's name.

Opening `local/index.html` as a file does not work, and says so: a file has no origin, and a runner that allowed one would be allowing every file on the computer. The page asks the runner and nobody else, keeps the last address in the browser and nothing you type into a run, and has no field for a key: those stay in the runner's own `.env`.

## The rules that are easy to erode

Each is held by a test rather than by memory (`tests/contract.test.js` and the suites beside it).

- **The base URL is a constructor argument.** Every request goes to it and to the protocol's own path prefix. A font, an icon CDN or a "check for updates" call would each be a second origin, so a test intercepts `fetch` and asserts the origin of everything.
- **No markup from the agent.** `innerHTML` appears nowhere. Agent output and every streamed `delta.text` reach the page through `textContent`.
- **No `EventSource`, and no retry loop around the stream.** It cannot POST and it reconnects on its own, and a reopened stream is a new run: the way a client spends someone's money twice. A disconnect is a cancel, so Stop is an `AbortController`.
- **Zero imports, and no distributor.** Nothing here names a marketplace or a listing.
- **Documents are handed in.** The composition and the choice arrive as data from whoever mounted the page, and so does everything the host blocks and the playbook block draw. Fetching them here would be reaching for a fifth verb, and Postern has four.
- **A link goes only to a web address.** An address a runner's author wrote becomes a link only when it is an absolute `http` or `https` one, so a `javascript:` address in `describe` is never something a click runs.

## The title's level

The run page draws the bundle's name as `<h1 class="run-title">`, which is right for a page that is nothing but the run page. A host page that already has an `<h1>` of its own passes `titleLevel: 2` (or any whole number from 1 to 6), and the name is drawn as that level instead, with the same class and the same text:

```js
new Gatehouse.RunRenderer(container, client, { titleLevel: 2 });
```

A number or numeric text (`'2'`) is read as a level; anything that does not read as a whole number from 1 to 6 (absent, `0`, `7`, `2.5`, other text) is the default, 1. Pass 2 for a page that has an `<h1>` of its own; from 3 on, the heading above the examples is an `<h2>` and outranks the name. A result's own headings (Markdown output) sit beneath the name, except at `titleLevel: 6`, where no level is left and they are `<h6>`, level with it: `#` is drawn one level below it, each `#` after it one level further, over three levels, and nothing is drawn past `<h6>` (what would be stays at `<h6>`). At the default level that is `<h2>` to `<h4>`, as ever; at `titleLevel: 2`, `#` is an `<h3>` and `##` an `<h4>`. The heading above the examples stays an `<h2>`. The renderer draws no other `<h1>`.

## The composition

`options.composition` is a seller's `ui.json`: how a runner's inputs and result are *presented*. A seller writes it, so the client re-checks everything in it rather than trusting the file it was handed.

| Member | Does | Refuses to |
| --- | --- | --- |
| `inputs[].widget`: `line`, `box`, `number`, `choice` | pick among the controls a field's declared type can wear | change what a field means; a hint outside its type's row is named on the page and not applied |
| `inputs[].help`, `inputs[].placeholder` | seller prose beside the control | be anything but text |
| `run_label` | name the action | |
| `output.mode`: `text`, `markdown`, `file` | choose how a text result is shown | touch `bytes` or an unrecognised type |
| `template`: `form-to-result` | | anything else; a template this client cannot draw falls back to the standard one, with a notice naming what was asked for |
| `version` | be carried as data a caller may show | be compared: a version family names a distributor, and gating on one would refuse another vendor's document |

Two properties are structural. **It cannot hide a field**: the form is walked from `describe.inputs`, and the composition is a lookup by key. **Markdown is block structure only**: headings, paragraphs, lists and fenced code, built with `createElement` and `textContent`. Inline markers are left as the agent typed them, because inline markdown's useful half is the link, and an anchor whose `href` comes from agent output is exactly the escape hatch `innerHTML` is banned to prevent.

## The choice

`options.choice` says that one `select` input chooses which of the others apply, as an MCP server's `tool` does when each tool takes arguments of its own. `describe` has no member that says so, so the host hands the fact in as data:

```json
{"key": "tool", "groups": {"watch_models": {"inputs": ["watch_models.provider"],
  "required": ["watch_models.provider"], "about": "Lists the models a provider released."}}}
```

The form shows only the chosen option's inputs; a chosen option's `required` adds to `describe`'s own and never removes one, and its `about` goes under the picker. A run sends every input no option governs, plus the chosen option's. A group that is not one of the select's options is ignored, so no choice can put an input out of reach.

## Hosted runs

`options.hosted: true` says the page's operator runs the runner, not the person reading it. It changes only what a failure may quote back: an `agent_error` is the one refusal whose message carries what a model provider said about the *operator's* credentials, so on a hosted page it is withheld and the reader sees the next move alone.

## A conversation

No verb takes a run's `run_id` (SPEC §4.5), so a client cannot point a run at the one before it, and a page that sends one brief and shows one answer gives a reader nothing to answer an agent's question with; each new brief replaces the last answer. `options.conversation: true` keeps the exchange on the page instead:

- **Each brief and its answer become a turn**, drawn above the form, oldest first, the answer as the result panel would draw it (structure in the `markdown` output mode, text otherwise). The box empties for the reply, and the result panel is emptied rather than showing the answer twice.
- **A reply carries the turns before it.** The reserved `prompt` input is sent as one brief holding the earlier turns, oldest first and each said by whom, then the new message: `Gatehouse.viewModel.conversationBrief(turns, message, limit)` composes it, so the agent reads the whole exchange as its brief. Every other input is sent as it is.
- **What a reply carries is bounded**: by the brief's own `max_length`, which the runner enforces, and by `options.conversation.maxChars` (`{ maxChars: 8000 }`), or 16,000 characters when neither is set (`CONVERSATION_MAX_CHARS`). The oldest turns are left out first, every turn stays on the page, and a note says how many no longer fit. The new message is never cut.
- **Only an answer the page can show as text is a turn.** A refusal, a stop, a file or an output type this client cannot draw leaves the brief in its box to send again.
- **The page holds it, and nothing else does.** The turns live in the renderer, so leaving the page forgets them; a reader starts over sooner with **New conversation**.

A runner whose `describe` declares no text `prompt` has nothing to reply into, and its page stays the one-run page whatever the host asked for.

## Several apps on one page

A `RunRenderer` writes its ids under a scope of its own (`run-1-field-prompt` for the first renderer a page makes, `run-2-field-prompt` for the second), so two on one page never share one and each `<label>` stays bound to its own field. To find a field, look for its `name`, which is its input's key, inside the container you handed in: `container.querySelector('[name="prompt"]')`. The id is the renderer's own business.

## Host blocks

A page listing several apps should not ask each runner how it is: a runner that is asleep would be woken to draw one card. These blocks are drawn from documents the host builds from what it already holds, and they fetch nothing.

```html
<link rel="stylesheet" href="gatehouse.css">
<div id="apps"></div>
<div id="usage"></div>
<div id="runs"></div>

<script src="host_blocks.js"></script>
<script>
  new Gatehouse.AppList(document.getElementById('apps'), data.apps).render();
  new Gatehouse.UsageSummary(document.getElementById('usage'), data.usage).render();
  new Gatehouse.RunHistory(document.getElementById('runs'), data.runs).render();
</script>
```

| Constructor | Draws | Options |
| --- | --- | --- |
| `AppCard(container, summary, options)` | one app summary | `headingLevel` (2 to 6, default 3), `openLabel` (default `Open`), `locale`, `timeZone` |
| `AppList(container, summaries, options)` | a card per summary, in the order given | `emptyText`, and `AppCard`'s |
| `RunHistory(container, rows, options)` | a table of run rows, in the order given | `showApp` (default `true`), `emptyText`, `locale`, `timeZone` |
| `UsageSummary(container, usage, options)` | a period's figures, its caps, its runs per day and a table by app | `headingLevel`, `locale`, `timeZone` |

Each has `render()`, and `update(data)`, which replaces its document and draws again. `locale` and `timeZone` default to the reader's own. `Gatehouse.hostData` carries the readers the blocks use (`readAppSummary`, `readRunRow`, `readUsageSummary`, each answering `{ value }` or `{ refusal }`), so a host can test what it builds against them.

### The documents

Each carries `"v": 1`. A block refuses a document in a version it does not read, or one missing what its shape requires, whole, in a sentence saying why; a list draws the rest and says how many it left out. A member a shape does not name is ignored.

**App summary.** `app_id`, `name` and `state` are required. `state` is `ready`, `needs_key`, `starting`, `unavailable` or `ended`; one this client does not know is shown as spelled, in no tone. `access_ends_at` and `last_run_at` may be null, and `run_url` may be a path on the host's own page.

```json
{
  "v": 1,
  "app_id": "the host's id, opaque here",
  "name": "Property copy",
  "summary": "Writes a property's description from the agent's notes.",
  "by": "fernhill",
  "state": "needs_key",
  "missing_keys": [{"env": "CRM_API_KEY", "purpose": "Reads your contacts", "signup_url": "https://crm.example.com/keys"}],
  "access_ends_at": "2027-10-01T00:00:00Z",
  "last_run_at": "2026-09-30T15:47:12Z",
  "run_url": "/apps/a-property-copy/run"
}
```

**Run row.** `app_id`, `app_name`, `started_at`, `input_tokens`, `output_tokens` and `outcome` are required. `outcome` is `done`, `timed_out`, `failed` or `cancelled`; `duration_seconds`, `model`, `cost_estimate` and `detail` may be null; `currency`, an ISO 4217 code, goes beside a cost. `credits`, a count, is what the host's credits paid for the run, left out or null when they paid nothing for it: `RunHistory` draws a Credits column beside the tokens once any row carries one, and a dash for a row that does not. `detail` is the host's own sentence about how the run ended, drawn as given, so it is written for the person reading. A runner's error message is not one: on a hosted run it can carry what a provider said about the operator's key (see [Hosted runs](#hosted-runs)).

```json
{
  "v": 1,
  "run_id": "r-77ae",
  "app_id": "a-lead-digest",
  "app_name": "Lead digest",
  "started_at": "2026-09-30T11:02:40Z",
  "duration_seconds": 240,
  "model": "claude-sonnet-4-6",
  "input_tokens": 52210,
  "output_tokens": 0,
  "cost_estimate": 0.15663,
  "currency": "USD",
  "outcome": "timed_out",
  "detail": "Stopped at the 240-second limit."
}
```

**Usage summary.** A `caps` member that is null or absent draws no meter. `runs_used` is what the host's own limit counts, over the last 24 hours, and the sentence above its meter says so. A bare date (`period.start`, `by_day[].date`) names a day and is written as that day in any time zone.

```json
{
  "v": 1,
  "period": {"label": "September 2026", "start": "2026-09-01", "end": "2026-09-30"},
  "runs": 128,
  "runs_done": 124,
  "input_tokens": 1391600,
  "output_tokens": 396700,
  "cost_estimate": 8.46,
  "currency": "USD",
  "caps": {"runs_per_day": 10, "runs_used": 3, "spend_per_period": 25.0},
  "by_app": [{"app_id": "a-property-copy", "app_name": "Property copy", "runs": 71, "input_tokens": 852000, "output_tokens": 248500, "cost_estimate": 4.62}],
  "by_day": [{"date": "2026-09-01", "runs": 5}]
}
```

### What every block keeps

- **Text only.** Every string reaches the page through `textContent`: an app's name and summary are its author's prose, and a model's name is whatever a runner reported.
- **A cost is an estimate, and says so.** It is the host's sum from token counts and a price list, not a bill, and the specification calls a runner's own `cost_usd` advisory too.
- **A link is a web address.** `signup_url` must be an absolute `http` or `https` address, and `run_url` may also be a path on the host's page; anything else draws no link.
- **Nothing is fetched.** A test spies on `fetch` while every block draws.

## A playbook's contents

A playbook is a process a business runs by hand, sold as the files a person works through: the steps, the copy to send, the checklists, an offline tool or two. Its `playbook.json`, in the Muster format, says what each file is for and which placeholders a buyer fills in. This block draws that document, so a page can show what is inside a playbook to someone deciding whether to buy it, without handing over a file.

```html
<link rel="stylesheet" href="gatehouse.css">
<div id="inside"></div>

<script src="playbook_contents.js"></script>
<script>
  new Gatehouse.PlaybookContents(document.getElementById('inside'), playbookJson, {
    fileNotes: { 'tools/reconcile.html': 'Its scripts run under a policy that blocks every network request.' },
  }).render();
</script>
```

| Constructor | Draws | Options |
| --- | --- | --- |
| `PlaybookContents(container, playbook, options)` | the files in `order`, each with its role, then the placeholders by when a buyer fills them in | `headingLevel` (2 to 6, default 3; the placeholders' kinds take the level below), `fileNotes` |

It has `render()` and `update(playbook)`, as the host blocks do. `Gatehouse.playbookData.readPlaybook` answers `{ value }` or `{ refusal }` as the block reads a document, so a host can test what it hands in.

### The document

A playbook's own `playbook.json`, parsed, in format 0.x. The block reads `format_version`, `files` (each one's `path`, `role`, `same_as` and `self_contained`), `order` and the two lists of `slots`, `setup` and `message`, and ignores every other member, as a reader of the format may: a minor version only adds members an earlier reader can ignore, so any 0.x is drawn, and a major it does not know is refused whole, saying so.

- **The files, in `order`.** Each with its role in words (`guide`, `steps`, `checklist`, `copy`, `reference`, `tool`, `license`, `changelog`; a role it does not know is shown as spelled). A file that is another form of one (`same_as`) says which, and an `.html` file says it opens in a browser, and that it works offline only when the document calls it `self_contained`.
- **The placeholders, by when they are filled in.** `setup` once, for the buyer's business, and `message` each time the playbook is used, each token as the files write it beside its label. Two tokens one case apart, `[NAME]` and `[name]`, are two placeholders, and the block says so.
- **What it refuses.** A document in another major, or one whose `files`, `order` or `slots` are missing or not what the format says they are, or whose `order` and `same_as` name a file `files` does not list (paths match exactly, as in the format). It checks what drawing needs and no more: whether the files really say what the document claims is a checker's question, asked of the files, which the block never has.
- **`fileNotes`.** A sentence of the host's own about a file, keyed by its path and drawn beside it: something the host knows that the document does not say, such as what it found when it read the file. A note for a path the playbook does not hold is not drawn.

### What it keeps

The host blocks' rules: every string reaches the page through `textContent`, no attribute is written from the document, and nothing is fetched. And one of its own: it never reads or draws a file's text, only what the document says the files are.

## Styling

`gatehouse.css` styles every class the scripts draw, the run page's `run-*` and the blocks' `gh-*`, and `tests/stylesheet.test.js` fails when one has no rule. Colours are custom properties on `.run-shell` and on `.gh-block`, the root of every block: each `--run-*` reads a host's `--sx-*` token when the page defines one and falls back to its own value, so the file works alone and a host can theme it. A status colour comes as a fill (`--run-ok`, `--run-warn`, `--run-danger`) for borders and bars, and as an ink (`--run-ok-text` and the rest, from a host's `--sx-*-text`) for words. Dark values apply under `[data-theme="dark"]` on any ancestor.

## Where it fits

Gatehouse is one of the open-source projects [Sigrix](https://sigrix.io) publishes, and the page between a person and a runner. On Sigrix it draws the buyer's run page and the seller's preview; elsewhere it meets:

- **[Postern](https://github.com/sigrix-io/postern)**, the protocol whose four verbs it calls. Its [§2.3](https://github.com/sigrix-io/postern/blob/main/SPEC.md#23-browser-clients) says what a runner owes a browser client, and why the default is to refuse.
- **[sigrix-runtime](https://github.com/sigrix-io/sigrix-runtime)** (`pip install sigrix-runtime`), a runner to point it at: the one inside every bundle Sigrix delivers, which can also serve an MCP server's tools as one agent. Start it with `--allow-origin` set to the page's origin.
- **[postern-conformance](https://pypi.org/project/postern-conformance/)** (`pip install postern-conformance`), which reports the level a runner really meets before you draw a page for it.
- **[Bailey](https://github.com/sigrix-io/bailey)** (`uvx bailey`), the open-source assistant, which draws a solution's apps with Gatehouse.
- **[Muster](https://github.com/sigrix-io/muster)**, the format a playbook's `playbook.json` is written in, which the playbook block reads. Its schema is at [sigrix.io/schemas/muster/0.1/playbook.schema.json](https://sigrix.io/schemas/muster/0.1/playbook.schema.json).

Every project Sigrix publishes, and a map of how they connect: [sigrix.io/open-source](https://sigrix.io/open-source).

## Tests

```sh
npm ci
npm test
```

The scripts are loaded the way a browser loads them, read and evaluated in order, rather than imported. The fixtures in `tests/fixtures/postern_describe/` are real documents: the Postern conformance fake's, a pipeline crew's, and an MCP server's as a runner builds it from a real `tools/list` answer. Those in `tests/fixtures/host_blocks/` are the three documents a host hands the blocks, one of each state and outcome among them, and `tests/fixtures/playbooks/` holds a `playbook.json` as an author writes one.

## Licence

Apache-2.0. The Sigrix name and logo are not covered by the licence; see `NOTICE`.
