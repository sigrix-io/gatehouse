# Changelog

Format is [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); this project
follows [VERSIONING.md](VERSIONING.md), which is worth reading before pinning.

## [Unreleased]

### Added

- `local/`, a page a person opens on their own computer to run the agent on it:
  an address, the run page of whatever runner answers there, and, when nothing
  does, the `--allow-origin` flag that settles it. It is a host of the package
  and not a part of it, so nothing in `src/`, in the exports or in the npm
  tarball changes. See *On your own computer* in the README.

## [0.5.1] — 2026-11-22

### Fixed

- With `options.titleLevel` set above 1, a Markdown result's headings now sit
  beneath the title instead of beside it. They were clamped to `<h2>`–`<h4>`
  whatever the title's level was, so at `titleLevel: 2` a result's top heading
  was an `<h2>`, the same level as the run's name. `#` is now drawn one level
  below the title and each `#` after it one level further, over three levels,
  and never past `<h6>`. With no level given nothing changes (`<h2>` to
  `<h4>`). At `titleLevel: 6` there is no level below the title, so a result's
  headings are `<h6>`. The stylesheet styles them by class, so nothing looks
  different. A host that styles a result's headings by tag, not by
  `.run-md-heading`, sees them move down by the title's level minus one.

## [0.5.0] — 2026-11-21

### Added

- A run row may carry `credits`, a count: what the host's credits paid for the
  run. `RunHistory` draws a Credits column beside the tokens once any row
  carries one, and a dash for a row whose run they paid nothing for. A history
  with no such row is drawn as before, so a host that sends none needs no
  change.
- `options.titleLevel` on `RunRenderer`, 1 to 6: the level of the heading the
  bundle's name is drawn as. It is 1 by default, so a page that asks for
  nothing is drawn as before, with its `<h1 class="run-title">`; a host page
  that has an `<h1>` of its own passes 2 and no longer has two. Anything
  that does not read as a whole number from 1 to 6 is the default (numeric
  text such as `'2'` is read, as `headingLevel` does in the host blocks).
  The class is kept, so the stylesheet still dresses the name at every level.

### Changed

- The README's *Where it fits* says Bailey draws a solution's apps with
  Gatehouse, and how to start it, now that its 0.1 is out; it had called
  that app planned. The README is the npm page too, so the next release
  carries it there. Nothing in the package changes.

## [0.4.0] — 2026-10-25

### Added

- A conversation on the run page, behind `options.conversation`. Each brief
  and its answer stay on the page as a turn, above the form, and a reply
  sends the turns before it with the new message in the reserved `prompt`
  input, composed by `Gatehouse.viewModel.conversationBrief`. What a reply
  carries is bounded by the brief's `max_length` and by
  `options.conversation.maxChars` (16,000 characters when neither is set),
  the oldest turns left out first and the page saying how many. A refusal, a
  stop or a file is no turn. Off by default, so a page that asks for nothing
  is drawn as before; the stylesheet styles it as `run-conversation`,
  `run-turn*` and `run-conversation-*`, and the run grid gains a
  `conversation` row above the form, which takes no height when empty.

### Changed

- The README carries the project's logo above its title, and readers in
  GitHub's dark mode are shown a version drawn for it. The README is the npm
  page too, so the next release carries the logo there. Nothing in the package
  changes.

## [0.3.0] — 2026-10-20

### Added

- A playbook block, in a sixth script, `playbook_contents.js`:
  `PlaybookContents` draws what is inside a playbook from its `playbook.json`
  (the Muster format, 0.x). The files come in the order a person works
  through them, each with its role in words, the file another is a form of,
  and whether a page opens offline; then the placeholders a buyer fills in,
  by when they fill them in, saying when two are one case apart. It fetches
  nothing and never draws a file's text, so a page can show a playbook's
  contents before it is bought. A host can add a sentence of its own beside a
  file (`fileNotes`). A document in a major it does not read, or missing what
  drawing needs, is refused whole, in a sentence saying why.
  `Gatehouse.playbookData` carries the reader it uses. The README's *A
  playbook's contents* has the shape, and the stylesheet styles it as
  `gh-playbook-*` classes, themed through the same tokens.

## [0.2.0] — 2026-10-10

### Added

- Host blocks, in a fifth script, `host_blocks.js`: `AppCard`, `AppList`,
  `RunHistory` and `UsageSummary`, for a page that shows several apps at once.
  They are drawn from documents a host builds from its own data (an app
  summary, a run row and a usage summary, each at `"v": 1`) rather than from a
  runner, so drawing a page of apps wakes none of them. They fetch nothing,
  draw every string as text, call every cost an estimate, and refuse a
  document in a version they do not read, whole and saying why.
  `Gatehouse.hostData` carries the readers they use. The README's *Host
  blocks* has the shapes; the stylesheet styles them as `gh-*` classes, themed
  through the same tokens as the run page.
- Status inks, `--run-ok-text`, `--run-warn-text` and `--run-danger-text`,
  reading a host's `--sx-*-text` tokens, for words; the fills stay for borders
  and bars.
- `CODE_OF_CONDUCT.md`, issue forms and a pull request template, the set the
  other open repositories carry. Blank issues are off: a report is a defect, a
  change, or a dependent saying so, which is the issue `VERSIONING.md` asks
  anyone building on 0.x to open. A security report goes to
  security@sigrix.io, and a question about the specification to
  `sigrix-io/postern`. Nothing in the package changes.

### Changed

- **Breaking: a `RunRenderer`'s ids are its own.** It wrote document-wide ids
  (`run-field-<key>`, `run-write-confirm`), so two renderers on one page bound
  each other's labels. It now writes them under a scope per renderer:
  `run-1-field-prompt` for the first a page makes, `run-2-field-prompt` for
  the second. **Migration:** find a field by its `name`, which is its input's
  key, inside the renderer's container (`[name="prompt"]`), not by id.
- `--run-ok` is the ok fill, `var(--sx-ok, #1F9D55)`, as `--run-warn` and
  `--run-danger` are fills. It was an ink until now; the satisfied
  credential's tick, its one reader, paints in `--run-ok-text` and looks as it
  did.
- The README opens with badges for the npm release, CI and the licence, and
  *Use it* starts with `npm install @sigrix-io/gatehouse` rather than
  mentioning the package in passing. A new *Where it fits* section names the
  projects a page meets: Postern, a runner to point it at, the conformance
  checker and Bailey. The README is the npm page too, so the next release
  carries it there. Nothing in the package changes.
- Dependabot opens one pull request per ecosystem, npm and GitHub Actions,
  instead of one per dependency. The branch ruleset only merges a pull request
  that is up to date with `main`, so each separate update merged put every
  other one behind. Nothing in the package changes.

### Fixed

- A missing credential's "not set" was painted in `--run-danger`, a host's
  `--sx-danger` fill, which reads 4.38:1 on `--sx-surface-2`. It takes
  `--run-danger-text` now, and a test holds every rule that colours words off
  the three fills.
- A credential's `signup_url` became a link whatever its scheme, so a
  `javascript:` address in a runner's `describe` was a link a click would run
  wherever a page's own policy did not stop it. Only an absolute `http` or
  `https` address is linked now; the credential is listed either way.

## [0.1.1] — 2026-09-29

### Changed

- Every GitHub Action the workflows run is pinned to a commit, with its release
  named beside it, and a test fails if one stops being. The release refuses to
  run in a fork and is never cancelled mid-publish. Nothing in the package
  changes.

### Fixed

Two rules 0.1.0 left to the host page's own stylesheet, so it looked right
inside the host it came from and wrong on a page that links `gatehouse.css`
alone.

- Fields stay inside their card. Everything within `.run-shell` is now sized
  `border-box`; a browser draws `input` and `textarea` `content-box`, so the
  text box and the text inputs spilled 24px past the card while the select
  beside them fitted.
- The link beside a missing credential takes the colour of the words around
  it, underlined, instead of the browser's link blue, which read 1.9:1 on the
  dark surface.

## [0.1.0] — 2026-09-29

First release. The code is not new: it is the run renderer of the Sigrix
platform, where it draws the buyer's run page, the seller's preview and the
admin preview, extracted as a package once a second application needed it.

### Added

- `postern_client.js`: the four verbs over `fetch`, SSE framing read from the
  response body, `PosternRefusal` and `PosternUnreachable`.
- `run_view_model.js`: `describe` and `status` to what to draw, with no DOM and
  no network, so every protocol rule can be exercised without a page.
- `refusal_copy.js`: a next move for each error code, and the status-class arm
  for a code it has never seen.
- `run_renderer.js`: the DOM, run, stop and retry, the timeline, the result, the
  seller's composition (`ui.json`), the input choice (`options.choice`) and the
  hosted mode (`options.hosted`).
- `gatehouse.css`: the stylesheet those classes expect, themable through
  `--sx-*` custom properties.

### Changed

- The global is `window.Gatehouse`. `window.SigrixRun`, the name inside its
  first host, remains as a deprecated alias for the same object and is removed
  at 1.0.
