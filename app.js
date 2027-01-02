import { DENSITY, TANKS, VCF, blend, targets } from './blend.js';

const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f = (x, digits = 3) => x.toLocaleString('en-US', { maximumFractionDigits: digits });
const signed = (x, digits) => `${f(x, digits).replace(/^-/, '') === '0' ? '' : x > 0 ? '+' : '−'}${f(Math.abs(x), digits)}`;
const ICONS = {
  next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', water: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11',
  tank: 'M5 8v12h14V8M5 8c0-2 3-4 7-4s7 2 7 4zM5 14h14', reset: 'M4 4v5h5M4.5 9a8 8 0 1 1-.5 5', chart: 'M5 20v-5M10 20v-9M15 20V8M20 20V4M3 20h19', calc: 'M5 3h14v18H5zM8 6.5h8v3H8zM8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M10.3 3h3.4l.5 2.6 2 1.1 2.5-.9 1.7 3-2 1.7v2.9l2 1.7-1.7 3-2.5-.9-2 1.1-.5 2.7h-3.4l-.5-2.7-2-1.1-2.5.9-1.7-3 2-1.7v-2.9l-2-1.7 1.7-3 2.5.9 2-1.1z',
  target: 'M20 9.5A9 9 0 1 1 14.5 4M16 11a4.5 4.5 0 1 1-3-3M12 12l6-6M18 6V3l3-1v3l-3 1', warn: 'M12 3 2 20h20zM12 10v4M12 17h.01', ok: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 12l3 3 5-6',
};
const icon = name => `<svg class="i ${name}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

// ---------- Saved input ----------
// Keys as in the first version: transfer + tank + a (start), b (latest), r (target), v (VOL), d (density), c (VCF). pick: the tanks on screen.
let S = {};
try { S = JSON.parse(localStorage.t3b || '{}') ?? {}; } catch { /* unreadable: start empty */ }
const save = () => { try { localStorage.t3b = JSON.stringify(S); } catch { /* storage is full or off */ } };
const key = (id, x) => S.tab + id + x, get = (id, x) => S[key(id, x)] ?? '';
const base = (id, x) => ({ v: TANKS[S.tab][id], d: DENSITY, c: VCF })[x];
const value = (id, x) => get(id, x) === '' ? base(id, x) : get(id, x);
const edited = id => ['v', 'd', 'c'].some(x => +value(id, x) !== base(id, x));
function setTab(tab) {
  S.tab = TANKS[tab] ? tab : 'Transfer T1';
  const all = Object.keys(TANKS[S.tab]);
  S.pick = { ...S.pick };
  let now = (S.pick[S.tab] ?? all.filter(id => get(id, 'a') !== '' || get(id, 'b') !== '')).filter(id => all.includes(id));
  for (const id of all) if (now.length < 2 && !now.includes(id)) now.push(id);
  S.pick[S.tab] = now;
}
const picked = () => S.pick[S.tab];

// ---------- Screen ----------
const input = (id, x, label, hint = '') => `<label>${label}<input id="${x}-${id}" data-k="${id} ${x}" type="number" step="any" min="0" inputmode="decimal" autocomplete="off" placeholder="${hint}" value="${esc(get(id, x))}"></label>`;
let open = false, shown = false; // shown: the result belongs to the input on screen. Any change hides it until CALCULATE.
function draw() {
  const ids = picked(), all = Object.keys(TANKS[S.tab]), two = ids.length === 2, focus = document.activeElement?.id;
  const choose = ids.map((id, i) => `<div class="panel pick"><label for="pick-${i}">Tank ${'ABCD'[i]}</label>${two ? '' : `<button class="drop" data-drop="${id}" aria-label="Buang ${id}">${icon('close')}</button>`}<select id="pick-${i}" data-pick="${i}">${
    all.map(x => `<option ${x === id ? 'selected' : ''} ${x !== id && ids.includes(x) ? 'disabled' : ''}>${x}</option>`).join('')}</select></div>`);
  $('#app').innerHTML = `<div class="transfer"><span>Transfer</span><div class="seg" role="group" aria-label="Transfer">${Object.keys(TANKS).map((t, i) => `<button id="tab-${i}" data-tab="${t}" aria-pressed="${t === S.tab}">${t}</button>`).join('')}</div></div>
<div class="${two ? 'swap-row' : 'tanks'}">${choose.join(two ? `<button id="swap" data-do="swap" aria-label="Tukar Tank A dan Tank B">${icon('swap')}</button>` : '')}</div>
<div class="title"><h2>${icon('water')}Input Level</h2>${ids.length < all.length ? `<button id="add" class="link" data-do="add">${icon('plus')}Tambah tangki</button>` : ''}</div>
<div class="tanks">${ids.map((id, i) => `<section class="panel level"><h3>${icon('tank')}Tank ${'ABCD'[i]} – ${id}</h3><div class="pair">${input(id, 'a', 'Level Mula (mm)')}${input(id, 'b', 'Level Latest (mm)')}</div><p class="msg" id="msg-${id}" role="status"></p></section>`).join('')}</div>
<details class="panel" id="base" ${open ? 'open' : ''}><summary>${icon('gear')}<span><b>Nilai Asas Tangki (<i id="edited"></i>)</b><small>VOL / Density / VCF <u>(${ids.join(' & ')})</u></small></span><em>Edit jika perlu${icon('next')}</em></summary>${ids.map(id => `<fieldset><legend>${id}</legend>${[['v', 'VOL'], ['d', 'Density'], ['c', 'VCF']].map(([x, l]) => input(id, x, l, base(id, x))).join('')}</fieldset>`).join('')}<button class="link" data-do="base">Guna nilai default</button></details>
<section class="panel goal">${icon('target')}<div><h2>Target Ratio (${'ABCD'.slice(0, ids.length).split('').join(' : ')})</h2><div class="goals">${ids.map((id, i) => i < ids.length - 1
    ? `<span><input id="r-${id}" data-k="${id} r" type="number" step="any" min="0" max="100" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Target ${id} (%)" value="${esc(get(id, 'r'))}"> %</span>` : '<span><output id="rest"></output> %</span>').join('<b>:</b>')}</div><p class="msg" id="msg-goal" role="status"></p></div></section>
<div class="act"><button id="calc" class="main" data-do="calculate">${icon('calc')}CALCULATE</button><button id="reset" data-do="reset">${icon('reset')}RESET</button></div>
<section id="result" class="panel" aria-live="polite"></section>`;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  calc();
}

const typed = () => picked().slice(0, -1).map(id => get(id, 'r'));
let report = '';
function calc() {
  const ids = picked(), goals = typed();
  const B = blend(ids.map(id => ({ id, start: get(id, 'a'), latest: get(id, 'b'), vol: value(id, 'v'), density: value(id, 'd'), vcf: value(id, 'c') })), goals);
  const wrong = B.rows.some(r => r.rising || r.metres);
  $('#rest').textContent = B.goal ? f(B.goal.at(-1)) : '–';
  $('#msg-goal').textContent = !B.goal && goals.every(x => x !== '') ? 'Target mesti antara 0 dan 100, dan jumlahnya tidak lebih 100%.' : '';
  $('#edited').textContent = ids.some(edited) ? 'Edited' : 'Default';
  $('#edited').className = ids.some(edited) ? 'changed' : '';
  for (const r of B.rows) {
    const msg = $(`#msg-${r.id}`), text = r.rising ? 'Level latest lebih tinggi daripada level mula.' : r.metres ? 'Level dalam mm, contoh 12500.' : '';
    if (msg.textContent !== text) msg.textContent = text;
    msg.parentNode.classList.toggle('bad', !!text);
  }
  const adjust = r => Math.abs(r.adjust) < .5 ? 'Cukup' : `${r.adjust > 0 ? 'Kurang' : 'Lebih'} ${f(Math.abs(r.adjust), 0)} mm`;
  const note = !shown ? 'Tekan CALCULATE untuk lihat keputusan.' : B.ready ? '' : wrong ? 'Betulkan level yang bertanda merah.' : B.rows.every(r => r.done) ? 'Level belum turun.' : 'Isi level semua tangki dahulu.';
  // With two tanks the difference of B is always the opposite of A
  const far = B.rows.reduce((a, r) => Math.abs(r.off) > Math.abs(a.off) + 1e-9 ? r : a), fine = B.rows.every(r => r.ok);
  $('#result').innerHTML = `<h2>${icon('chart')}Result – Comparison</h2>${note ? `<p class="note">${note}</p>` : `<div class="panel columns">${B.rows.map(r => `<div><h3>${r.id}</h3><p>MT Dipindah</p><strong class="mt">${f(r.mt, 2)} MT</strong><p>Actual Ratio</p><strong class="ratio">${f(r.ratio, 2)} %</strong>${
    r.adjust === undefined ? '' : `<p>Pelarasan</p><strong class="adjust">${adjust(r)}</strong><small>Patut turun ${f(r.need, 0)} mm</small>`}<small>MT semasa ${f(r.left, 2)}</small></div>`).join('')}</div>
<div class="panel verdict">${far.off === undefined ? '<p class="note">Isi Target Ratio untuk lihat beza dan pelarasan.</p>' : `<p>Beza dari Target <u>(${far.id})</u><b class="pill ${fine ? 'ok' : 'no'}">${signed(far.off, 2)} %</b></p><div class="status ${fine ? 'ok' : 'no'}">${icon(fine ? 'ok' : 'warn')}<p>Status<b>${fine ? 'Dalam had ±2%' : 'Perlu Semakan'}</b></p></div>`}</div>
<p class="sum">Jumlah dipindah <b>${f(B.total, 2)} MT</b></p>`}`;
  report = `NAPHTHA BLENDING - ${S.tab}\n${new Date().toLocaleString('en-GB')}\n${B.rows.map(r => `${r.id}: ${f(r.mt)} MT${r.ratio === undefined ? '' : `, ${f(r.ratio)}%`}${r.target === undefined ? '' : ` (diminta ${f(r.target)}%)`}\n`).join('')}JUMLAH: ${f(B.total)} MT${wrong ? '\n! Ada level salah, semak semula.' : B.rows.every(r => r.done) ? '' : '\n! Level belum lengkap.'}`;
}

// Own question box. True only when the yes button is pressed.
const ask = (title, text, yes) => new Promise(done => {
  const box = $('#ask');
  box.innerHTML = `<button class="drop" aria-label="Tutup">${icon('close')}</button><div class="question"><span>${icon('reset')}</span><div><h2 id="ask-t">${title}</h2><p>${text}</p></div></div><div class="act"><button>Batal</button><button class="main">${yes}</button></div>`;
  const [cross, no, ok] = box.querySelectorAll('button');
  cross.onclick = no.onclick = () => box.close();
  ok.onclick = () => box.close('yes');
  box.returnValue = '';
  box.onclose = () => done(box.returnValue === 'yes');
  box.showModal();
});

// ---------- Events ----------
const clear = (ids, parts) => { for (const id of ids) for (const x of parts) delete S[key(id, x)]; };
const actions = {
  add() {
    const ids = picked(), goal = targets(typed()), last = ids.at(-1);
    clear([last], 'r');
    if (goal) S[key(last, 'r')] = String(goal.at(-1)); // the rest becomes a typed target, the new tank starts at 0
    ids.push(Object.keys(TANKS[S.tab]).find(id => !ids.includes(id)));
  },
  base() { clear(picked(), 'vdc'); },
  swap() {
    const goal = targets(typed()), [a, b] = picked();
    clear([a, b], 'r');
    if (goal) S[key(b, 'r')] = String(goal[1]); // each tank keeps its own target
    picked().reverse();
  },
  calculate() {
    shown = true;
    calc();
    $('#result').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    return false;
  },
  async shift() {
    if (!await ask('Mula shift baru?', 'Level latest akan jadi level mula. Level latest dikosongkan.', 'Shift baru')) return;
    for (const id of picked()) if (get(id, 'b') !== '') { S[key(id, 'a')] = get(id, 'b'); clear([id], 'b'); }
  },
  async reset() {
    if (await ask('Reset semua input dan keputusan?', `Level, target dan nilai sementara ${S.tab} akan dikosongkan.`, 'Reset')) clear(Object.keys(TANKS[S.tab]), 'abrvdc');
  },
  async share() {
    try {
      if (navigator.share) await navigator.share({ text: report });
      else { await navigator.clipboard.writeText(report); $('#share').textContent = 'Disalin'; setTimeout(() => { $('#share').textContent = 'Share'; }, 1500); }
    } catch { /* the share sheet was closed */ }
    return false;
  },
};
document.addEventListener('input', e => {
  const k = e.target.dataset.k?.split(' ');
  if (!k) return;
  S[key(...k)] = e.target.value;
  shown = false;
  save();
  calc();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.k) { e.target.blur(); actions.calculate(); } });
document.addEventListener('change', e => {
  const i = e.target.dataset.pick;
  if (i === undefined) return;
  const old = picked()[i], id = e.target.value, goal = get(old, 'r');
  clear([old, id], 'r'); // the target belongs to the place, not to the tank
  if (goal !== '') S[key(id, 'r')] = goal;
  picked()[i] = id;
  shown = false;
  save();
  draw();
});
document.addEventListener('click', async e => {
  if (!e.target.closest('#menu summary')) $('#menu').open = false;
  const b = e.target.closest('button'), d = b?.dataset;
  if (!d) return;
  if (d.tab) setTab(d.tab);
  else if (d.drop) { S.pick[S.tab] = picked().filter(id => id !== d.drop); clear([d.drop], 'r'); }
  else if (!d.do || await actions[d.do]() === false) return;
  shown = false;
  save();
  draw();
});
document.addEventListener('toggle', e => { if (e.target.id === 'base') open = e.target.open; }, true);

setTab(S.tab);
draw();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
