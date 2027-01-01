/* The page a person opens on their own computer.
 *
 * The sentence that matters here is the one shown when nothing answers. It is
 * the first thing most people will read, a blank page is what a host that
 * forgets it shows, and it carries a flag somebody pastes into a terminal, so
 * the flag is asserted whole.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe as suite, it, expect, beforeEach, vi } from 'vitest';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const LOCAL = path.resolve(HERE, '../local');
const FIXTURES = path.resolve(HERE, 'fixtures/postern_describe');
const PAGE = fs.readFileSync(path.join(LOCAL, 'index.html'), 'utf8');
const SCRIPTS = [...PAGE.matchAll(/<script src="([^"]+)">/g)].map(match => match[1]);
const ORIGIN = 'http://127.0.0.1:5173';
const RUNNER = 'http://127.0.0.1:8787';
const FLAG = '--allow-origin http://127.0.0.1:5173';

const DESCRIBE = JSON.parse(
  fs.readFileSync(path.join(FIXTURES, fs.readdirSync(FIXTURES).filter(name => name.endsWith('.json')).sort()[0]), 'utf8')
);
const STATUS = {
  postern: '0.1', level: 3, state: 'ready', entitlement: { state: 'not_required' },
  credentials: { satisfied: true, missing: [] }, limits: { max_concurrent_runs: 1 },
};

function answer(body, status) {
  return { ok: (status || 200) < 400, status: status || 200, json: () => Promise.resolve(body) };
}

/* A runner at each address in `at`; anywhere else, and for a page it was not
 * told of, what a browser gives: a `TypeError` and no reason. */
function network(at) {
  return vi.fn(url => {
    const base = Object.keys(at).find(address => url.startsWith(address + '/postern/v0/'));
    if (!base) return Promise.reject(new TypeError('Failed to fetch'));
    const reply = at[base](url.slice(base.length));
    return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply);
  });
}

const works = verb => answer(verb.endsWith('/status') ? STATUS : DESCRIBE);

function page(fetchImpl, options) {
  document.body.innerHTML = '<main id="page"></main>';
  return new window.GatehouseLocal.LocalPage(
    document.getElementById('page'), Object.assign({ fetchImpl, origin: ORIGIN }, options)
  );
}

const shown = () => document.getElementById('page').textContent;
const commands = () => [...document.querySelectorAll('.gh-local-command')].map(node => node.textContent);
const field = () => document.querySelector('.gh-local-address');

beforeEach(() => {
  delete window.Gatehouse;
  delete window.SigrixRun;
  window.localStorage.clear();
  SCRIPTS.forEach(name => {
    // eslint-disable-next-line no-new-func
    new Function(fs.readFileSync(path.join(LOCAL, name), 'utf8')).call(window);
  });
});

suite('the page itself', () => {
  it('loads nothing from outside its own folder', () => {
    const loaded = [...PAGE.matchAll(/(?:src|href)="([^"]*)"/g)].map(match => match[1]);
    expect(SCRIPTS.at(-1)).toBe('local_page.js');
    expect(loaded.length).toBe(SCRIPTS.length + 3);
    loaded.filter(name => name !== 'data:,').forEach(name => {
      expect(fs.existsSync(path.join(LOCAL, name)), name).toBe(true);
    });
  });

  it('keeps the package’s own boundary: no markup, no distributor, no second way to ask', () => {
    // It draws a refusal in the runner's words, so what holds the renderer holds it.
    const code = fs.readFileSync(path.join(LOCAL, 'local_page.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).toContain('textContent');
    expect(code + PAGE).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|DOMParser|EventSource|sigrix/i);
    expect(code).not.toMatch(/\bfetch\(/);
  });

  it('has a rule for every class it draws', () => {
    const code = fs.readFileSync(path.join(LOCAL, 'local_page.js'), 'utf8');
    const css = fs.readFileSync(path.join(LOCAL, 'local_page.css'), 'utf8');
    const drawn = new Set([...code.matchAll(/'(gh-local-[a-z]+)'|gh-block (gh-local-[a-z]+)/g)].map(match => match[1] || match[2]));
    expect(drawn.size).toBeGreaterThan(7);
    drawn.forEach(name => expect(css, name).toMatch(new RegExp('\\.' + name + '[ :.{,]')));
  });
});

suite('a runner that answers', () => {
  it('is asked at the usual address and drawn', async () => {
    const fetchImpl = network({ [RUNNER]: works });
    expect(await page(fetchImpl).open()).toBe(true);
    expect(document.querySelector('.run-title').textContent).toBe(DESCRIBE.agent.name);
    expect(field().value).toBe(RUNNER);
    expect(document.querySelector('.gh-local-status').childNodes.length).toBe(0);
    expect(fetchImpl.mock.calls.every(([url]) => url.startsWith(RUNNER + '/postern/v0/'))).toBe(true);
  });

  it('is found again next time, and the address is all that is kept', async () => {
    const at = { 'http://127.0.0.1:9000': works };
    const first = page(network(at));
    await first.open();
    expect(window.localStorage.length).toBe(0);
    await first.connect(' 127.0.0.1:9000/ ');
    expect(field().value).toBe('http://127.0.0.1:9000');
    expect(await page(network(at)).open()).toBe(true);
    expect({ ...window.localStorage }).toEqual({ 'gatehouse.runner': 'http://127.0.0.1:9000' });
  });

  it('still opens where storage is switched off', async () => {
    const denied = vi.spyOn(window.Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    const kept = vi.spyOn(window.Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied'); });
    expect(await page(network({ [RUNNER]: works })).open()).toBe(true);
    denied.mockRestore();
    kept.mockRestore();
  });

  it('is said to be somewhere else when it is', async () => {
    const opened = page(network({ 'http://10.0.0.5:8787': works, 'http://localhost:8787': works }));
    await opened.open();
    expect(await opened.connect('10.0.0.5:8787')).toBe(true);
    expect(shown()).toContain('http://10.0.0.5:8787 is not this computer');
    expect(await opened.connect('localhost:8787')).toBe(true);
    expect(shown()).not.toContain('is not this computer');
  });

  it('has its run stopped when the page leaves it', async () => {
    /* A disconnect is the only cancel there is (SPEC 4.5). */
    const opened = page(network({ [RUNNER]: works }));
    await opened.open();
    const stop = vi.spyOn(opened.renderer, 'stop');
    await opened.connect(RUNNER);
    expect(stop).toHaveBeenCalledOnce();
    expect(document.querySelectorAll('.run-shell').length).toBe(1);
  });

  it('is the last one asked for, whichever answers first', async () => {
    let late;
    const slow = new Promise(resolve => { late = resolve; });
    const fetchImpl = vi.fn(url => (url.startsWith('http://127.0.0.1:1/')
      ? slow.then(() => works(url)) : Promise.resolve(works(url))));
    const opened = page(fetchImpl);
    await opened.open();
    const first = opened.connect('127.0.0.1:1');
    await opened.connect('127.0.0.1:2');
    late();
    expect(await first).toBe(false);
    expect(field().value).toBe('http://127.0.0.1:2');
    expect(document.querySelectorAll('.run-shell').length).toBe(1);
    expect(window.localStorage.getItem('gatehouse.runner')).toBe('http://127.0.0.1:2');
  });
});

suite('nothing answers', () => {
  it('names both causes and the one flag for either', async () => {
    expect(await page(network({})).open()).toBe(false);
    expect(shown()).toContain('Nothing this page can use answers at ' + RUNNER);
    expect(shown()).toContain('no runner is started there');
    expect(shown()).toContain('it was not told to answer this page');
    expect(shown()).toContain('Stop the runner if it is running');
    expect(commands()).toEqual([FLAG]);
  });

  it('names the origin the page really has', async () => {
    await page(network({}), { origin: 'http://localhost:8080' }).open();
    expect(commands()).toEqual(['--allow-origin http://localhost:8080']);
  });

  it('does not tell a reader to restart a runner on another computer', async () => {
    const opened = page(network({}));
    await opened.open();
    await opened.connect('https://runner.example');
    expect(shown()).not.toContain('Stop the runner');
    expect(commands()).toEqual([FLAG]);
    expect(shown()).toContain('is not this computer');
  });

  it('is asked again by Connect, and the page is drawn', async () => {
    const at = {};
    await page(network(at)).open();
    at[RUNNER] = works;
    document.querySelector('.gh-local-bar').dispatchEvent(new window.Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(document.querySelector('.run-title')).not.toBeNull());
    expect(commands()).toEqual([]);
  });
});

suite('something else answers', () => {
  it('says so when it is not a runner', async () => {
    const html = () => ({ ok: true, status: 200, json: () => Promise.reject(new SyntaxError('Unexpected token <')) });
    expect(await page(network({ [RUNNER]: html })).open()).toBe(false);
    expect(shown()).toContain('What answers at ' + RUNNER + ' is not a runner');
    expect(await page(network({ [RUNNER]: () => answer({ detail: 'Not Found' }, 404) })).open()).toBe(false);
    expect(shown()).toContain('is not a runner');
    expect(commands()).toEqual([]);
  });

  it('shows a refusal in the runner’s own words', async () => {
    const refuses = () => answer({ postern: '0.1', error: { code: 'not_entitled', message: 'Not <b>yours</b>.' } }, 403);
    expect(await page(network({ [RUNNER]: refuses })).open()).toBe(false);
    expect(shown()).toContain('refused');
    expect(shown()).toContain('Not <b>yours</b>.');
    expect(document.querySelector('b')).toBeNull();
  });
});

suite('an address nobody can ask', () => {
  it.each(['', '   ', 'http://', 'ftp://127.0.0.1', 'javascript://x', 'http://a:b@127.0.0.1:8787'])(
    'is marked and never fetched, and the run on the page goes on: %j', async typed => {
      const fetchImpl = network({ [RUNNER]: works });
      const opened = page(fetchImpl);
      await opened.open();
      fetchImpl.mockClear();
      const stop = vi.spyOn(opened.renderer, 'stop');
      expect(await opened.connect(typed)).toBe(false);
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(field().getAttribute('aria-invalid')).toBe('true');
      expect(shown()).toContain('That is not a web address');
      expect(stop).not.toHaveBeenCalled();
      expect(document.querySelector('.run-shell')).not.toBeNull();
    }
  );
});

suite('opened as a file', () => {
  it.each(['null', 'file://', ''])('asks nobody and says how to serve it: origin %j', async origin => {
    const fetchImpl = network({ [RUNNER]: works });
    expect(await page(fetchImpl, { origin }).open()).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(commands()).toEqual(['python3 -m http.server 5173 --bind 127.0.0.1']);
  });
});
