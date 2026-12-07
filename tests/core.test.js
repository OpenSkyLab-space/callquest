// Logic tests without a browser. Usage: node tests/core.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const G = require('../app/core.js');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/calls.json'), 'utf8'));
const exp = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/filter_expected.json'), 'utf8'));
let n = 0; function t(name, fn) { try { fn(); n++; console.log('ok  ', name); } catch (e) { console.log('FAIL', name, '\n    ', e.message); process.exitCode = 1; } }
const today = '2026-12-07', P = () => G.defaultProfile(), items = G.allItems(data, P());

t('filters give the same ids as the reference implementation of the filter logic (' + exp.length + ' combinations)', () => {
  exp.forEach(e => { const f = Object.assign({ q: '' }, e.f); const ids = items.filter(r => G.match(r, f)).map(r => r.id); assert.deepStrictEqual(ids, e.ids, JSON.stringify(e.f)); });
});
t('"vse" fits every field filter, empty labels fit every filter', () => {
  assert.ok(G.match({ id: 'a', obory: ['vse'], pro: [], typ: [], partner: [] }, { typ: [], pro: ['doktorand'], obor: ['les'], bp: 0, hd: 0 }));
  assert.ok(!G.match({ id: 'a', obory: ['dpz'], partner: [] }, { typ: [], pro: [], obor: ['les'], bp: 0, hd: 0 }));
});
t('accent-insensitive search with several words', () => {
  const r = { name: 'Dálkový průzkum Země', stav_text: 'Otevřeno do března' };
  const hay = G.searchHaystack(r, { typ: {}, pro: {}, obory: {}, partner: {} }, P());
  assert.ok(G.searchMatch(hay, 'dalkovy pruzkum')); assert.ok(G.searchMatch(hay, 'BREZNA otevreno')); assert.ok(!G.searchMatch(hay, 'les'));
  assert.strictEqual(G.highlight('Průzkum', 'pruzkum'), '<mark>Průzkum</mark>');
  assert.strictEqual(G.highlight('<b>', 'x'), '&lt;b&gt;');
});
t('next deadline uses further deadlines of the same call', () => {
  assert.strictEqual(G.nextDeadline({ end: '2026-11-01', more: ['2027-02-01', '2026-12-10'] }, today), '2026-12-10');
  assert.strictEqual(G.nextDeadline({ end: '2026-11-01' }, today), null);
});
t('expired calls drop out of the visible list and are counted', () => {
  const profile = P(), c = { filter: G.emptyFilter(), profile, today: '2028-06-01', dict: G.dict(data, profile, 'cs') };
  const v = G.visible(G.allItems(data, profile), c); assert.ok(v.stat.exp > 30); assert.strictEqual(v.stat.shown + v.stat.exp + v.stat.flt + v.stat.hid + v.stat.srch, v.stat.all);
});
t('planner: latest start, lateness and overlap', () => {
  const p = P(); p.kapacita = { osoby: 1, dni_tydne: 2 }; p.stav = { 'sigma-dc2': { stav: 'psani' }, 'cnfb': { stav: 'napad' } };
  const pl = G.plan(G.allItems(data, p), p, today);
  assert.strictEqual(pl.items.length, 2); assert.ok(pl.items.every(x => x.late)); assert.ok(pl.groups.length >= 1);
  const sigma = pl.items.find(x => x.r.id === 'sigma-dc2'); assert.ok(sigma.shortBy > 5);
  p.kapacita = { osoby: 8, dni_tydne: 5 }; const pl2 = G.plan(G.allItems(data, p), p, today);
  assert.ok(pl2.items.every(x => !x.late)); assert.strictEqual(pl2.groups.length, 0);
  // total load equals the sum of work days
  const sum = pl2.weeks.reduce((a, w) => a + w.load, 0), days = pl2.items.reduce((a, x) => a + x.days, 0); assert.ok(Math.abs(sum - days) < 0.6, sum + ' vs ' + days);
});
t('a small shortfall is tight, not impossible', () => {
  const p = P(); p.kapacita = { osoby: 1, dni_tydne: 2 }; p.stav = { 'cnfb': { stav: 'napad' } };
  const x = G.plan(G.allItems(data, p), p, today).items[0]; assert.ok(x.late && x.shortBy <= 0.2 && x.tight && !x.hard);
  p.pracnost = { cnfb: 12 }; const y = G.plan(G.allItems(data, p), p, today).items[0]; assert.ok(y.hard && !y.tight);
  assert.ok(G.score(G.allItems(data, p).find(r => r.id === 'cnfb'), Object.assign(P(), { kapacita: { osoby: 1, dni_tydne: 2 } }), { today }).parts.some(q => q.key === 'kapacita_ok'));
});
t('planner ignores submitted, hidden and dateless calls', () => {
  const p = P(); p.stav = { 'sigma-dc2': { stav: 'podano' }, 'cnfb': { stav: 'psani' } }; p.skryte = ['cnfb'];
  assert.strictEqual(G.plan(G.allItems(data, p), p, today).items.length, 0);
});
t('own success rate and real EUR per day', () => {
  const p = P(); const some = items.filter(r => r.castka_eur && r.prace_dni).slice(0, 6);
  some.forEach((r, i) => { p.stav[r.id] = { stav: i < 2 ? 'prijato' : 'zamitnuto' }; });
  const o = G.ownStats(items, p); assert.strictEqual(o.n, 6); assert.ok(Math.abs(o.rate - 2 / 6) < 1e-9); assert.ok(o.reliable);
  const eur = some[0].castka_eur + some[1].castka_eur, days = some.reduce((a, r) => a + r.prace_dni, 0); assert.strictEqual(o.eurDen, Math.round(eur / days));
  const q = P(); q.stav[some[0].id] = { stav: 'prijato' }; assert.ok(!G.ownStats(items, q).reliable);
  assert.strictEqual(G.successRate({ uspesnost: 0.1 }, { rate: 0.5, n: 2 }), 0.1); assert.strictEqual(G.successRate({ uspesnost: 0.1 }, { rate: 0.5, n: 7 }), 0.5);
});
t('score has only visible reasons and the total is their sum', () => {
  const p = P(); p.role = ['doktorand']; p.obory = ['dpz']; p.partneri = [];
  items.forEach(r => { const s = G.score(r, p, { today }); assert.strictEqual(s.total, s.parts.reduce((a, x) => a + x.pts, 0)); });
  const r = { id: 'x', pro: ['doktorand'], obory: ['dpz'], partner: [], end: '2027-06-01', prace_dni: 3 }; const s = G.score(r, p, { today });
  assert.deepStrictEqual(s.parts.map(x => x.key), ['role_match', 'obor_match', 'partner_none', 'kapacita_ok']);
  const w = P(); w.role = ['doktorand']; w.vahy = { role_match: 99 }; assert.strictEqual(G.score({ pro: ['doktorand'] }, w, { today }).parts[0].pts, 99);
  const miss = G.score({ id: 'y', pro: ['senior'], obory: ['les'], partner: ['firma'] }, p, { today }); assert.ok(miss.total < 0);
});
t('profile validation: good, partial, bad', () => {
  assert.ok(G.validateProfile(JSON.parse(fs.readFileSync(path.join(__dirname, '../profile.example.json'), 'utf8')), data).profile);
  assert.ok(G.validateProfile({ verze: 1 }, data).profile);
  const bad = G.validateProfile({ verze: 1, role: ['x'], kapacita: { osoby: 0 }, stav: { 'sigma-dc2': { stav: 'zzz' } }, razeni: 'q' }, data);
  assert.strictEqual(bad.profile, null); assert.deepStrictEqual(bad.errors.map(e => e.path).sort(), ['kapacita.osoby', 'razeni', 'role[0]', 'stav.sigma-dc2.stav']);
  assert.strictEqual(G.validateProfile({ verze: 99 }, data).errors[0].code, 'newer_version');
  assert.strictEqual(G.validateProfile([], data).errors[0].code, 'not_object');
  const w = G.validateProfile({ verze: 1, skryte: ['neexistuje'], neznamy: 1 }, data); assert.strictEqual(w.warnings.length, 2); assert.ok(w.profile);
});
t('own labels extend the dictionary and are accepted in the profile', () => {
  const r = G.validateProfile({ verze: 1, stitky: { obory: { moje: { cs: 'Moje téma', en: 'My topic' } } }, obory: ['moje'] }, data);
  assert.ok(r.profile, JSON.stringify(r.errors)); assert.strictEqual(G.dict(data, r.profile, 'en').obory.moje, 'My topic');
});
t('own calls are validated and merged', () => {
  const errs = []; assert.strictEqual(G.normalizeCustom({ name: '' }, data, (p, c) => errs.push(p + ':' + c)), null); assert.deepStrictEqual(errs, ['name:required']);
  const e2 = []; assert.strictEqual(G.normalizeCustom({ name: 'X', start: '2027-02-01', end: '2027-01-01', zdroj: 'ftp://x' }, data, (p, c) => e2.push(c)), null); assert.deepStrictEqual(e2.sort(), ['date_order', 'url']);
  const ok = G.normalizeCustom({ name: 'Má výzva', end: '2027-03-01', castka_eur: 10000 }, data, () => { assert.fail('unexpected'); }); assert.strictEqual(ok.id, 'vlastni-ma-vyzva');
  const p = P(); p.vlastni_vyzvy.push(ok); assert.strictEqual(G.allItems(data, p).length, items.length + 1);
});
t('what changed since the last visit', () => {
  const a = G.snapshotOf(data), b = JSON.parse(JSON.stringify(a)); delete b.items['cnfb']; b.items['zzz'] = 'x'; const first = Object.keys(a.items)[3]; b.items[first] = 'changed';
  const d = G.diffSnapshots(b, a); assert.deepStrictEqual(d.added, ['cnfb']); assert.deepStrictEqual(d.removed, ['zzz']); assert.deepStrictEqual(d.changed, [first]);
});
t('ics export holds the next deadline as an all-day event', () => {
  const s = G.ics([items.find(r => r.id === 'cnfb')], today, 'cs'); assert.ok(/DTSTART;VALUE=DATE:20261231/.test(s)); assert.ok(s.includes('BEGIN:VEVENT') && s.endsWith('END:VCALENDAR\r\n'));
});
t('the AI prompt lists every allowed value', () => {
  const s = G.profilePrompt(data, 'cs'); Object.keys(data.slovnik.cs.obory).forEach(k => assert.ok(s.includes(k))); assert.ok(s.includes('profile.json')); assert.ok(G.profilePrompt(data, 'en').includes('Allowed values'));
});
t('both languages have the same labels and every label used by a call exists', () => {
  ['typ', 'pro', 'obory', 'partner'].forEach(c => { assert.deepStrictEqual(Object.keys(data.slovnik.cs[c]).sort(), Object.keys(data.slovnik.en[c]).sort()); items.forEach(r => (r[c] || []).forEach(v => assert.ok(data.slovnik.cs[c][v], c + ':' + v))); });
});
t('the packaged data pass the same checks the app runs on loaded data', () => {
  const v = G.validateData(data); assert.deepStrictEqual(v.errors, []);
});
t('data check catches the usual mistakes', () => {
  const bad = JSON.parse(JSON.stringify(data));
  bad.rows[0].stav_text = ''; bad.rows[1].zdroj = 'javascript:alert(1)'; bad.rows[2].obory = ['neexistuje']; bad.rows[3].end = '2026-02-30'; bad.programy[0].id = bad.rows[4].id;
  const e = G.validateData(bad).errors.join('\n');
  assert.ok(/stav_text/.test(e) && /http\(s\)/.test(e) && /not in slovnik/.test(e) && /end is not a date/.test(e) && /duplicate id/.test(e), e);
  assert.ok(G.validateData([]).errors.length && G.validateData({}).errors.length);
});
t('a patch replaces by id, adds, removes and archives', () => {
  const row = Object.assign({}, data.rows[0], { stav_text: 'Nový text.' }), added = Object.assign({}, data.rows[1], { id: 'nova-vyzva', end: '2027-02-02', start: '2027-01-01' });
  const arch = { id: data.rows[2].id, name: data.rows[2].name, skoncila: '2026-12-10', jak: 'Skončila.', zdroj: 'https://example.org/' };
  const m = G.mergePatch(data, { snimek: '2026-12-20', verze: '1.1.0', rows: [row, added], archiv: [arch], odstranit: [data.programy[0].id] });
  assert.ok(!m.error, m.error); const d = m.data;
  assert.strictEqual(d.rows.find(r => r.id === row.id).stav_text, 'Nový text.');
  assert.ok(d.rows.some(r => r.id === 'nova-vyzva')); assert.ok(!d.rows.some(r => r.id === arch.id));
  assert.ok(!d.programy.some(r => r.id === data.programy[0].id)); assert.ok(d.archiv.some(a => a.id === arch.id));
  assert.strictEqual(d.snimek, '2026-12-20'); assert.strictEqual(d.verze, '1.1.0'); assert.deepStrictEqual(G.validateData(d).errors, []);
  assert.strictEqual(data.rows.find(r => r.id === row.id).stav_text !== 'Nový text.', true, 'the original is not changed');
  assert.ok(G.mergePatch(data, { snimek: '2026-12-20', neznamy: 1 }).error);
  assert.ok(G.isPatch({ snimek: '2026-12-20' }) && !G.isPatch(data));
});
t('the request for a chat AI holds the allowed values in both languages', () => {
  ['cs', 'en'].forEach(l => { const p = G.dataPrompt(data, l); assert.ok(/odstranit/.test(p) && /pevny_termin/.test(p) && /doktorand/.test(p) && /calls\.json/.test(p)); });
});
console.log(process.exitCode ? 'FAILED' : 'ALL ' + n + ' PASSED');
