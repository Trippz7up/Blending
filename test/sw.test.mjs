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
