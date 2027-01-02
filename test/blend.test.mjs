import test from 'node:test';
import assert from 'node:assert/strict';
import { TANKS, blend, targets } from '../blend.js';

const tank = (id, start, latest, vol) => ({ id, start, latest, vol, density: .67, vcf: .98 });
const near = (a, b, d = .001) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);

test('tank values are those of the first version', () => {
  assert.deepEqual(TANKS, { 'Transfer T1': { 'TK-A': 1.142, 'TK-B': 1.142, 'TK-C': 1.142, 'TK-D': 1.142 }, 'Transfer T3': { 'TK-E': 1.102, 'TK-F': 2.559, 'TK-G': 1.797, 'TK-H': 1.797 } });
});

test('MT, ratio and adjustment worked out by hand', () => {
  const { rows: [a, b], total } = blend([tank('TK-A', '12500', '10300', 1.142), tank('TK-B', '16800', '15200', 1.142)], ['40']);
  near(a.mt, 2200 * 1.142 * .67 * .98); near(total, 3800 * 1.142 * .67 * .98);
  near(a.ratio, 2200 / 38); near(a.off, 2200 / 38 - 40); near(a.need, 1520); near(a.adjust, -680); near(b.adjust, 680);
  assert.equal(a.ok, false);
});

test('2% is accepted, more is not', () => {
  const at = drop => blend([tank('A', 1000, 1000 - drop, 1), tank('B', 1000, drop, 1)], ['40']).rows[0].ok;
  assert.deepEqual([at(420), at(421), at(380), at(379)], [true, false, true, false]);
});

test('no ratio until every level is right', () => {
  const ready = (...levels) => blend([tank('A', 5000, 4000, 1), tank('B', ...levels, 1)], ['50']).ready;
  assert.deepEqual([ready('', ''), ready(5000, ''), ready(4000, 5000), ready(5000, 5000), ready(5000, 4000)], [false, false, false, true, true]);
  assert.equal(blend([tank('A', 5000, 5000, 1), tank('B', 5000, 5000, 1)], ['50']).ready, false);
});

test('the last target is the rest', () => {
  assert.deepEqual(targets(['40']), [40, 60]);
  assert.deepEqual(targets(['33.3', '33.3']), [33.3, 33.3, 33.4]);
  assert.deepEqual([targets(['']), targets(['101']), targets(['60', '50']), targets(['-5'])], [null, null, null, null]);
});

test('levels typed in metres are noticed', () => {
  const metres = (...l) => blend([tank('A', ...l, 1)], []).rows[0].metres;
  assert.deepEqual([metres('12.5', ''), metres('12500', '10300'), metres('12500', '0')], [true, false, false]);
  assert.equal(blend([tank('A', 5000, 4000, 1), tank('B', '12.5', '10.3', 1)], ['50']).ready, false);
});
