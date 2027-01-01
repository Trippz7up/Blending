import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const KEY = 'sb-oxbqkimzespayqmzecap-auth-token';

function runGate(store) {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const code = html.match(/<script id="gate">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(code, 'no gate script in index.html');
  const on = {}, redirects = [], style = {};
  vm.runInNewContext(code, {
    localStorage: { getItem: k => store[k] ?? null },
    location: { replace: url => redirects.push(url) },
    document: { documentElement: { style } },
    addEventListener: (type, fn) => { on[type] = fn; },
  });
  return { on, redirects, style };
}

test('no session: goes to the portal', () => {
  const { redirects, style } = runGate({});
  assert.equal(redirects[0], '../TermXmaster/');
  assert.equal(style.display, 'none');
});

test('saved session: stays on the page', () => {
  const { on, redirects, style } = runGate({ [KEY]: '{}' });
  on.pageshow();
  assert.deepEqual(redirects, []);
  assert.equal(style.display, undefined);
});

test('Back after logout: goes to the portal', () => {
  const store = { [KEY]: '{}' };
  const { on, redirects } = runGate(store);
  delete store[KEY];
  on.pageshow();
  assert.deepEqual(redirects, ['../TermXmaster/']);
});
