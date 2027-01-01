/* The page a person opens on their own computer: an address, and the run page
 * of whatever runner answers there.
 *
 * It is a host like any other. It makes a `PosternClient` for the address and
 * hands it to a `RunRenderer`, so nothing about a run is decided here. What it
 * adds is the part no host had to write, because every one of them stands in
 * front of a runner it started itself: what to say when nothing answers.
 *
 * **A browser cannot tell a runner that is down from one that refused this
 * page.** Both reject `fetch` with a `TypeError`, on purpose: a page that
 * could tell them apart could scan the ports of the computer it is open on. So
 * the page names both causes, and the one flag that settles either, with the
 * origin it is really served from (SPEC 2.3: a runner answers only the origins
 * its operator configured).
 *
 * It remembers one thing, the address, in this browser. Never a brief or an
 * answer, and it has no field for a key: SPEC 7 keeps those with the runner.
 */
(function (global) {
  const root = global || (typeof window !== 'undefined' ? window : {});
  const NS = root.Gatehouse;

  const DEFAULT_ADDRESS = 'http://127.0.0.1:8787';
  const STORAGE_KEY = 'gatehouse.runner';
  const SERVE_COMMAND = 'python3 -m http.server 5173 --bind 127.0.0.1';

  function el(tag, className, textContent) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (textContent !== undefined && textContent !== null) node.textContent = String(textContent);
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  /* What was typed, as the base URL of a runner, or null. `127.0.0.1:8787`
   * is what a runner prints and what a person types, and `new URL` reads it as
   * a scheme or refuses it, so a scheme is added when none is there. */
  function readAddress(typed) {
    const text = String(typed === null || typed === undefined ? '' : typed).trim();
    if (!text) return null;
    let url;
    try {
      url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : 'http://' + text);
    } catch (err) {
      return null;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    return url.origin + url.pathname.replace(/\/+$/, '');
  }

  function isThisComputer(address) {
    const host = new URL(address).hostname;
    return host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' || /^127(\.\d{1,3}){3}$/.test(host);
  }

  function remembered() {
    /* Storage may be switched off, and reading it then throws. */
    try {
      return readAddress(root.localStorage.getItem(STORAGE_KEY));
    } catch (err) {
      return null;
    }
  }

  function remember(address) {
    try {
      root.localStorage.setItem(STORAGE_KEY, address);
    } catch (err) {
      /* The page works without it: the address is typed again next time. */
    }
  }

  class LocalPage {
    /* `container` is where the page is drawn. `options.origin` is the origin
     * the page is served from and `options.fetchImpl` a `fetch` to use, both
     * the page's own by default. */
    constructor(container, options) {
      if (!container) throw new Error('LocalPage needs a container.');
      const settings = options || {};
      this.container = container;
      this.fetchImpl = settings.fetchImpl;
      this.origin = settings.origin !== undefined ? settings.origin : root.location.origin;
      this.renderer = null;
      this.attempt = 0;
    }

    open() {
      clear(this.container);
      /* A file has no origin a runner can name: the browser sends `null`, and
       * a runner that allowed it would be allowing every file and sandboxed
       * frame on the computer. */
      if (!/^https?:\/\//.test(String(this.origin))) {
        this.container.appendChild(this.servedAsAFile());
        return Promise.resolve(false);
      }
      const address = remembered() || DEFAULT_ADDRESS;
      this.container.appendChild(this.renderBar(address));
      this.status = el('div', 'gh-block gh-local-status');
      this.status.setAttribute('role', 'status');
      this.container.appendChild(this.status);
      this.run = el('div', 'gh-local-run');
      this.container.appendChild(this.run);
      return this.connect(address);
    }

    renderBar(address) {
      const form = el('form', 'gh-block gh-local-bar');
      const label = el('label', 'gh-local-label', 'Runner address');
      const field = el('input', 'gh-local-address');
      field.type = 'text';
      field.id = 'gh-local-address';
      field.name = 'runner';
      field.value = address;
      field.spellcheck = false;
      field.setAttribute('autocomplete', 'off');
      field.setAttribute('autocapitalize', 'off');
      field.setAttribute('inputmode', 'url');
      label.htmlFor = field.id;
      const button = el('button', 'gh-local-connect', 'Connect');
      button.type = 'submit';
      form.appendChild(label);
      form.appendChild(field);
      form.appendChild(button);
      const self = this;
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        self.connect(field.value);
      });
      this.field = field;
      return form;
    }

    /* Resolves to whether a run page was drawn, and never rejects: whatever
     * went wrong is on the page. */
    async connect(typed) {
      /* First, so that a slip in the address does not end a run somebody is
       * paying for: what is on the page stays until there is somewhere to go. */
      const address = readAddress(typed);
      this.field.classList.toggle('is-invalid', !address);
      this.field.setAttribute('aria-invalid', address ? 'false' : 'true');
      if (!address) {
        this.say([el('p', 'gh-local-text', 'That is not a web address. A runner on this computer is usually at ' +
          DEFAULT_ADDRESS + '.')]);
        return false;
      }

      /* Leaving a run is a disconnect, which is how a run is cancelled (SPEC
       * 4.5). Without this the page it was on is gone and the run goes on
       * spending, with no Stop left to press. */
      if (this.renderer) this.renderer.stop();
      this.renderer = null;
      clear(this.run);
      /* Two presses may answer in either order, and only the last one counts. */
      this.attempt += 1;
      const attempt = this.attempt;
      this.field.value = address;
      this.say([el('p', 'gh-local-text', 'Asking ' + address + ' what it runs…')]);

      const drawing = el('div', 'gh-local-run');
      const client = new NS.PosternClient(address, this.fetchImpl ? { fetchImpl: this.fetchImpl } : {});
      const renderer = new NS.RunRenderer(drawing, client);
      let failure = null;
      try {
        await renderer.load();
      } catch (err) {
        failure = err || new Error('');
      }
      if (attempt !== this.attempt) return false;
      if (failure) {
        this.say(this.explain(address, failure));
        return false;
      }
      this.renderer = renderer;
      this.run.appendChild(drawing);
      remember(address);
      this.say(isThisComputer(address) ? [] : [this.elsewhere(address)]);
      return true;
    }

    say(nodes) {
      clear(this.status);
      nodes.forEach(node => this.status.appendChild(node));
    }

    explain(address, failure) {
      if (failure instanceof NS.PosternRefusal) {
        const next = NS.refusalGuidance(failure, {});
        return [
          el('h1', 'gh-local-title', 'The runner at ' + address + ' refused'),
          el('p', 'gh-local-text', [failure.message, next.nextMove].filter(Boolean).join(' ')),
        ];
      }
      if (failure instanceof NS.PosternUnreachable && failure.cause && failure.cause.name === 'TypeError') {
        return this.noAnswer(address);
      }
      return [
        el('h1', 'gh-local-title', 'What answers at ' + address + ' is not a runner'),
        el('p', 'gh-local-text', 'Something is there, and it does not speak Postern. Check the address and the port ' +
          'against the line the runner prints when it starts.'),
      ];
    }

    noAnswer(address) {
      const here = isThisComputer(address);
      return [
        el('h1', 'gh-local-title', 'Nothing this page can use answers at ' + address),
        el('p', 'gh-local-text', 'Either no runner is started there, or one is and it was not told to answer this ' +
          'page. A browser cannot tell the two apart, and the same thing settles both.'),
        el('p', 'gh-local-text', here
          ? 'Stop the runner if it is running. Then start it again with this at the end of the command:'
          : 'Whoever runs it has to start it with this at the end of the command:'),
        el('code', 'gh-local-command', '--allow-origin ' + this.origin),
        here
          ? el('p', 'gh-local-text', 'Leave that window open, check that the address the runner prints is the one above, ' +
            'and press Connect.')
          : this.elsewhere(address),
      ];
    }

    elsewhere(address) {
      return el('p', 'gh-local-text', address + ' is not this computer. Postern has no sign-in of its own (SPEC 7), so a ' +
        'runner other people can reach should sit behind something that has one, and this page cannot sign in to it.');
    }

    servedAsAFile() {
      const block = el('div', 'gh-block gh-local-status');
      block.appendChild(el('h1', 'gh-local-title', 'This page has to be served, not opened as a file'));
      block.appendChild(el('p', 'gh-local-text', 'A runner answers only the pages it was told of by address, and a file ' +
        'has none. In a terminal, in the folder that holds this page’s folder:'));
      block.appendChild(el('code', 'gh-local-command', SERVE_COMMAND));
      block.appendChild(el('p', 'gh-local-text', 'Then open http://127.0.0.1:5173/local/ in this browser.'));
      return block;
    }
  }

  /* A name of its own: this page is a host of the package, not a part of it. */
  root.GatehouseLocal = { LocalPage };
})(typeof window !== 'undefined' ? window : globalThis);
