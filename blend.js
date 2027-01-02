// Blending rules. No browser code. The formula and the tank values are those of the first version of this app.
// MT = level (mm) x VOL (m3 per mm) x Density x VCF. The actual ratio comes from the MT that left each tank.
export const TANKS = {
  'Transfer T1': { 'TK-A': 1.142, 'TK-B': 1.142, 'TK-C': 1.142, 'TK-D': 1.142 },
  'Transfer T3': { 'TK-E': 1.102, 'TK-F': 2.559, 'TK-G': 1.797, 'TK-H': 1.797 },
};
export const DENSITY = 0.67, VCF = 0.98, LIMIT = 2; // LIMIT: accepted difference from the target, in %

const number = x => { const n = parseFloat(x); return Number.isFinite(n) ? n : null; };
// Targets as typed, without the last tank. The last tank gets the rest. null: a target is missing, or the sum is over 100.
export function targets(typed) {
  const list = typed.map(number), rest = 100 - list.reduce((t, x) => t + x, 0);
  return list.includes(null) || list.some(x => x < 0) || rest < 0 ? null : [...list, +rest.toFixed(6)];
}

// tanks: [{ id, start, latest, vol, density, vcf }] with text or numbers, typed: see targets()
export function blend(tanks, typed) {
  const goal = targets(typed);
  const rows = tanks.map(t => {
    const factor = (number(t.vol) ?? 0) * (number(t.density) ?? 0) * (number(t.vcf) ?? 0), start = number(t.start), latest = number(t.latest);
    const both = start !== null && latest !== null, rising = both && latest > start;
    const metres = [start, latest].some(x => x > 0 && x < 100), done = both && !rising && !metres;
    return { id: t.id, factor, start, latest, rising, done, metres,
      drop: done ? start - latest : 0, left: latest === null || metres ? null : latest * factor };
  });
  for (const r of rows) r.mt = r.drop * r.factor;
  const total = rows.reduce((t, r) => t + r.mt, 0), ready = rows.every(r => r.done) && total > 0;
  if (ready) rows.forEach((r, i) => {
    r.ratio = r.mt * 100 / total;
    if (!goal) return;
    r.target = goal[i];
    r.off = r.ratio - r.target;
    r.ok = Math.abs(r.off) <= LIMIT;
    if (r.factor) { r.need = total * r.target / 100 / r.factor; r.adjust = r.need - r.drop; } // adjust: + lacks, - is over, in mm
  });
  return { rows, total, ready, goal };
}
