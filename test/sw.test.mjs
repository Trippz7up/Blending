import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

test('stores the logo and only files that exist', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const files = vm.runInNewContext(sw + ';F', { self: { addEventListener() {} } });
  assert.ok(files.includes('logo.webp'));
  for (const name of files) assert.ok(existsSync(new URL('../' + name, import.meta.url)), name);
});

test('no answer from the network: uses the stored copy', { timeout: 2000 }, async () => {
  const on = {}, listen = (type, fn) => { on[type] = fn; };
  const stored = { stored: true };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), {
    self: { addEventListener: listen }, URL, location: { origin: 'https://x.test' },
    caches: { match: async () => stored }, fetch: () => new Promise(() => {}), setTimeout: fn => setTimeout(fn, 1),
  });
  let answer;
  on.fetch({ request: { method: 'GET', url: 'https://x.test/a' }, respondWith: p => { answer = p; }, waitUntil() {} });
  assert.equal(await answer, stored);
});
