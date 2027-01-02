import { DENSITY, TANKS, VCF, blend, targets } from './blend.js';

const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f = (x, digits = 3) => x.toLocaleString('en-US', { maximumFractionDigits: digits });
const signed = (x, digits) => `${f(x, digits).replace(/^-/, '') === '0' ? '' : x > 0 ? '+' : '−'}${f(Math.abs(x), digits)}`;
const ICONS = { back: 'M20 12H4M10 6l-6 6 6 6', next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18' };
const icon = name => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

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
let open = false;
function draw() {
  const ids = picked(), all = Object.keys(TANKS[S.tab]), focus = document.activeElement?.id;
  $('#app').innerHTML = `<div class="seg" role="group" aria-label="Transfer">${Object.keys(TANKS).map((t, i) => `<button id="tab-${i}" data-tab="${t}" aria-pressed="${t === S.tab}">${t}</button>`).join('')}</div>
<div class="tanks">${ids.map((id, i) => `<section class="panel"><div class="pick"><label for="pick-${i}">Tangki ${i + 1}</label>${ids.length > 2 ? `<button class="drop" data-drop="${id}" aria-label="Buang ${id}">${icon('close')}</button>` : ''}<select id="pick-${i}" data-pick="${i}">${all.map(x => `<option ${x === id ? 'selected' : ''} ${x !== id && ids.includes(x) ? 'disabled' : ''}>${x}</option>`).join('')}</select></div>${input(id, 'a', 'Level mula (mm)')}${input(id, 'b', 'Level latest (mm)')}<p class="msg" id="msg-${id}" role="status"></p></section>`).join('')}</div>
${ids.length < all.length ? `<button id="add" class="link" data-do="add">${icon('plus')}Tambah tangki</button>` : ''}
<section class="panel"><h2>Target ratio (%)</h2><div class="pair">${ids.map((id, i) => i < ids.length - 1 ? input(id, 'r', id) : `<label>${id} (baki)<output id="rest"></output></label>`).join('')}</div><p class="msg" id="msg-goal" role="status"></p></section>
<details class="panel" id="base" ${open ? 'open' : ''}><summary>${icon('next')}VOL / Density / VCF<span id="edited"></span></summary>${ids.map(id => `<fieldset><legend>${id}</legend>${[['v', 'VOL'], ['d', 'Density'], ['c', 'VCF']].map(([x, l]) => input(id, x, l, base(id, x))).join('')}</fieldset>`).join('')}<button class="link" data-do="base">Guna nilai default</button></details>
<section id="result" aria-label="Result"></section>
<div class="act"><button id="share" class="main" data-do="share">Share</button><button id="shift" data-do="shift">Shift baru</button><button id="reset" data-do="reset">Reset</button></div>`;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  calc();
}

const typed = () => picked().slice(0, -1).map(id => get(id, 'r'));
let report = '';
function calc() {
  const ids = picked(), goals = typed();
  const B = blend(ids.map(id => ({ id, start: get(id, 'a'), latest: get(id, 'b'), vol: value(id, 'v'), density: value(id, 'd'), vcf: value(id, 'c') })), goals);
  const some = goals.some(x => x !== ''), wrong = B.rows.some(r => r.rising || r.metres);
  $('#rest').textContent = B.goal ? f(B.goal.at(-1)) : '–';
  $('#msg-goal').textContent = !B.goal && goals.every(x => x !== '') ? 'Target mesti antara 0 dan 100, dan jumlahnya tidak lebih 100%.' : '';
  $('#edited').textContent = ids.some(edited) ? 'Edited' : 'Default';
  $('#edited').className = ids.some(edited) ? 'changed' : '';
  for (const r of B.rows) {
    const msg = $(`#msg-${r.id}`), text = r.rising ? 'Level latest lebih tinggi daripada level mula.' : r.metres ? 'Level dalam mm, contoh 12500.' : '';
    if (msg.textContent !== text) msg.textContent = text;
    msg.parentNode.classList.toggle('bad', !!text);
  }
  const line = (name, text, look = '') => `<dt>${name}</dt><dd class="${look}">${text}</dd>`;
  const adjust = r => Math.abs(r.adjust) < .5 ? 'Cukup' : `${r.adjust > 0 ? 'Kurang' : 'Lebih'} ${f(Math.abs(r.adjust), 0)} mm`;
  $('#result').innerHTML = `<h2>Result</h2>${B.ready ? '' : `<p class="note">${wrong ? 'Betulkan level yang bertanda merah.' : B.rows.every(r => r.done) ? 'Level belum turun.' : 'Isi level semua tangki untuk lihat ratio.'}</p>`}
<div class="tanks">${B.rows.map(r => `<div class="panel out"><h3>${r.id}</h3>${B.ready ? `<p class="big ${r.ok === undefined ? '' : r.ok ? 'ok' : 'no'}">${f(r.ratio, 2)}%</p>${r.off === undefined ? '' : `<p class="off ${r.ok ? 'ok' : 'no'}">${signed(r.off, 2)}% dari target ${f(r.target, 2)}%</p>`}` : ''}
<dl>${line('MT dipindah', r.done ? f(r.mt) : '–')}${r.adjust === undefined ? '' : line('Patut turun', `${f(r.need, 0)} mm`) + line('Pelarasan', adjust(r), 'strong')}${line('MT semasa', r.left === null ? '–' : f(r.left))}</dl></div>`).join('')}</div>
${B.ready ? `<p class="sum">Jumlah dipindah <b>${f(B.total)} MT</b></p>${some ? '' : '<p class="note">Isi target untuk lihat pelarasan.</p>'}` : ''}`;
  report = `NAPHTHA BLENDING - ${S.tab}\n${new Date().toLocaleString('en-GB')}\n${B.rows.map(r => `${r.id}: ${f(r.mt)} MT${r.ratio === undefined ? '' : `, ${f(r.ratio)}%`}${r.target === undefined ? '' : ` (diminta ${f(r.target)}%)`}\n`).join('')}JUMLAH: ${f(B.total)} MT${wrong ? '\n! Ada level salah, semak semula.' : B.rows.every(r => r.done) ? '' : '\n! Level belum lengkap.'}`;
}

// Own question box. True only when the yes button is pressed.
const ask = (title, text, yes) => new Promise(done => {
  const box = $('#ask');
  box.innerHTML = `<h2 id="ask-t">${title}</h2><p>${text}</p><div class="act"><button>Batal</button><button class="main">${yes}</button></div>`;
  const [no, ok] = box.querySelectorAll('button');
  no.onclick = () => box.close();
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
  save();
  calc();
});
document.addEventListener('change', e => {
  const i = e.target.dataset.pick;
  if (i === undefined) return;
  const old = picked()[i], id = e.target.value, goal = get(old, 'r');
  clear([old, id], 'r'); // the target belongs to the place, not to the tank
  if (goal !== '') S[key(id, 'r')] = goal;
  picked()[i] = id;
  save();
  draw();
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'), d = b?.dataset;
  if (!d) return;
  if (d.tab) setTab(d.tab);
  else if (d.drop) { S.pick[S.tab] = picked().filter(id => id !== d.drop); clear([d.drop], 'r'); }
  else if (!d.do || await actions[d.do]() === false) return;
  save();
  draw();
});
document.addEventListener('toggle', e => { if (e.target.id === 'base') open = e.target.open; }, true);

setTab(S.tab);
draw();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
