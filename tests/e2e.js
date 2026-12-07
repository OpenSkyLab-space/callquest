// End-to-end scenarios in Chromium (Playwright). Usage: node tests/e2e.js [shots-dir]
// Opens index.html straight from the file system, the way a user does after unzipping.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..'), URL = 'file://' + ROOT + '/index.html?dnes=2026-12-07';
const SHOTS = process.argv[2] || null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0; const errs = [];
function ok(c, m) { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); }
async function shot(p, n, opt) { await p.evaluate(() => window.scrollTo(0, 0)); if (SHOTS) await p.screenshot(Object.assign({ path: path.join(SHOTS, n + '.png') }, opt || {})); }
const txt = async (p, sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, ' ');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'cs-CZ', permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto(URL);
  // 1. first run
  ok(await p.locator('.welcome').count() === 1, 'first run shows the welcome screen');
  ok((await p.locator('.path').count()) === 3, 'three paths are offered');
  await shot(p, '01_first_run_cs', { fullPage: true });
  await p.click('[data-act=copyprompt]'); await p.waitForTimeout(200);
  const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  ok(clip.includes('profile.json') && clip.includes('doktorand'), 'the AI prompt is copied and holds the allowed values');
  ok(/Zkopírováno/.test(await txt(p, '#copied')), 'copy confirmation is shown');
  await p.click('.path:nth-child(1) details summary'); await shot(p, '02_ai_prompt_cs');
  // 2. import failures
  await p.click('summary:has-text("Vložit text profilu")'); await p.fill('#paste-wel', '{ "verze": 1, "role": ["astronaut"], "kapacita": {"osoby": 0}, }');
  await p.click('[data-act=importpaste]');
  ok(/nelze|nepodařilo|Neplatn|JSON/i.test(await txt(p, '.errbox')), 'broken JSON gives a readable error');
  await p.fill('#paste-wel', '{ "verze": 1, "role": ["astronaut"], "kapacita": {"osoby": 0}, "obory": ["dpz"] }');
  await p.click('[data-act=importpaste]');
  const et = await txt(p, '.errbox');
  ok(et.includes('role[0]') && et.includes('astronaut') && et.includes('kapacita.osoby'), 'validation names the field and the bad value');
  await shot(p, '03_import_error_cs', { fullPage: true });
  await p.click('[data-act=copyerr]'); await p.waitForTimeout(150);
  const ec = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  ok(ec.includes('role[0]') && ec.includes('Oprav'), 'error text for the AI is copied');
  ok(await p.evaluate(() => localStorage.getItem('grants.profile.v1')) === null, 'a rejected profile leaves nothing stored');
  // 3. import valid file
  const good = { verze: 1, jazyk: 'cs', role: ['doktorand'], obory: ['dpz', 'les'], partneri: [], kapacita: { osoby: 1, dni_tydne: 2 }, razeni: 'termin' };
  const tmp = path.join(require('os').tmpdir(), 'profile-test.json'); fs.writeFileSync(tmp, JSON.stringify(good));
  await p.setInputFiles('input[data-chg=importfile]', tmp); await p.waitForSelector('.status');
  ok(/Profil je načtený/.test(await txt(p, '.banner')), 'valid profile is imported');
  ok(/Platí váš výběr z profilu/.test(await txt(p, '#status')), 'the profile selection becomes the default filter');
  const st = await txt(p, '#status'); const m = st.match(/Zobrazeno (\d+) z (\d+)/); ok(m && +m[1] < +m[2] && +m[2] === 89 - 2 + 0 || (m && +m[2] > 80), 'status line shows X of N (' + (m && m[0]) + ')');
  await shot(p, '04_calls_after_import_cs', { fullPage: false });
  await p.reload(); ok(await p.locator('.welcome').count() === 0, 'profile survives a reload (localStorage)');
  // 4. search without diacritics
  await p.fill('#q', 'dalkovy pruzkum'); await p.waitForTimeout(100);
  const sm = (await txt(p, '#status')).match(/Zobrazeno (\d+)/); ok(sm && +sm[1] > 0, 'search ignores diacritics (' + (sm && sm[1]) + ' hits)'); await p.fill('#q', '');
  await p.fill('#q', 'zzzzqqq'); ok(/Nic nevyhovuje/.test(await txt(p, '#status')), 'empty search says nothing matches'); await p.fill('#q', '');
  // 5. status for a call + planner
  await p.click('a[href="#/calls"]'); await p.evaluate(() => { location.hash = '#/calls?f=1&q=SIGMA'; }); await p.waitForTimeout(200);
  const row = p.locator('tr', { hasText: 'SIGMA DC2' }).first(); ok(await row.count() === 1, 'SIGMA DC2 found via the address filter');
  await row.locator('select[data-chg=stav]').selectOption('psani');
  await p.evaluate(() => { location.hash = '#/calls?f=1&q=Fond budoucnosti'; }); await p.waitForTimeout(200);
  const r2 = p.locator('tr', { hasText: 'Česko-německý fond' }).first(); if (await r2.count()) await r2.locator('select[data-chg=stav]').selectOption('napad');
  await p.click('a[href="#/plan"]'); await p.waitForSelector('.plan');
  const pt = await txt(p, 'main'); ok(/nevychází/.test(pt), 'planner flags a call that does not fit the capacity');
  ok(/zátěž nad vaší kapacitou/.test(pt), 'planner shows weeks above capacity');
  await shot(p, '05_planner_capacity_cs', { fullPage: true });
  // 6. recommendations
  await p.click('a[href="#/recommendations"]'); await p.waitForSelector('.rec');
  const first = await txt(p, '.rec li:first-child'); ok(/obor sedí|bez omezení oboru/.test(first) && /\+\d+/.test(first), 'score lists its reasons');
  await shot(p, '06_recommendations_cs');
  // 7. timeline
  await p.click('a[href="#/timeline"]'); await p.waitForSelector('svg.tl'); ok(await p.locator('svg.tl circle').count() > 10, 'timeline draws markers'); await shot(p, '07_timeline_cs');
  // 8. custom call
  await p.evaluate(() => { location.hash = '#/own'; }); await p.waitForSelector('#customform'); await p.fill('input[name=name]', 'Moje testovací výzva'); await p.fill('input[name=end]', '2027-03-01'); await p.fill('input[name=castka_eur]', '20000'); await p.fill('input[name=prace_dni]', '6'); await p.check('input[name=c_obory][value=dpz]');
  await p.fill('input[name=zdroj]', 'ftp://bad'); await p.click('[data-act=savecustom]'); ok(/Odkaz musí začínat/.test(await txt(p, '.errbox')), 'custom form validates the link');
  await shot(p, '08_own_call_error_cs');
  await p.fill('input[name=zdroj]', 'https://example.org/call'); await p.click('[data-act=savecustom]'); await p.waitForSelector('.status');
  await p.evaluate(() => { location.hash = '#/calls?f=1&q=testovaci'; }); await p.waitForTimeout(200);
  ok(await p.locator('tr', { hasText: 'Moje testovací výzva' }).count() === 1, 'custom call is listed and found by search');
  await p.reload(); await p.evaluate(() => { location.hash = '#/calls?f=1&q=testovaci'; }); await p.waitForTimeout(150); await p.reload();
  ok(await p.locator('tr', { hasText: 'Moje testovací výzva' }).count() === 1, 'custom call survives a reload');
  // 9. own success rate
  await p.evaluate(() => { const S = window.GRANTY_APP.state; }); 
  // 10. export and re-import profile
  await p.click('a[href="#/settings"]'); const dl = p.waitForEvent('download'); await p.click('[data-act=exportprofile]'); const d = await dl; const f2 = path.join(require('os').tmpdir(), 'export-test.json'); await d.saveAs(f2);
  const exp = JSON.parse(fs.readFileSync(f2, 'utf8')); ok(exp.verze === 1 && exp.vlastni_vyzvy.length === 1 && exp.stav['sigma-dc2'].stav === 'psani', 'exported profile holds status and own call');
  await shot(p, '09_settings_cs', { fullPage: true });
  await p.click('[data-act=resetall]').catch(() => {}); // confirm dialog is auto-dismissed below
  // 11. English and mobile
  await p.goto(URL + '&lang=en'); ok(/CallQuest/.test(await p.title()) , 'English interface');
  await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { location.hash = '#/calls?f=1&obor=dpz'; }); await p.waitForTimeout(200); await shot(p, '10_mobile_en', { fullPage: false });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2); ok(!overflow, 'no horizontal page scroll at 390 px');

  // ---- second user, clean browser: manual profile, hide, follow, lists, own success, changes banner ----
  const c2 = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-GB' }); const q = await c2.newPage();
  q.on('console', m => { if (m.type() === 'error') errs.push('c2 ' + m.text()); }); q.on('pageerror', e => errs.push('c2 PAGEERR ' + e.message));
  await q.goto(URL); ok(/Welcome/.test(await txt(q, 'h1')), 'English browser gets the English welcome screen');
  await q.click('summary:has-text("Show the text that gets copied")'); ok((await q.inputValue('#prompt')).includes('Allowed values'), 'English prompt is shown');
  await q.click('input[name=role][value=doktorand]'); await q.click('input[name=obory][value=les]'); await q.fill('input[name=osoby]', '3'); await q.click('[data-act=createprofile]'); await q.waitForSelector('.status');
  const pr = JSON.parse(await q.evaluate(() => localStorage.getItem('grants.profile.v1'))); ok(pr.role[0] === 'doktorand' && pr.obory[0] === 'les' && pr.kapacita.osoby === 3 && pr.jazyk === 'en', 'manual profile is stored with language and capacity');
  await q.click('[data-act=resetfilter]'); await q.waitForSelector('tr');
  const firstName = await q.locator('tbody tr').first().locator('.nm').innerText();
  await q.locator('tbody tr').first().locator('[data-act=hide]').click(); ok(/Hidden by you: 1/.test(await txt(q, '#status')), 'hiding a call is counted in the status line');
  await q.click('[data-act=toggleHidden]'); ok((await q.locator('tbody tr').count()) === 1, 'the hidden list shows exactly the hidden call'); await q.locator('tbody tr').first().locator('[data-act=hide]').click(); await q.click('[data-act=toggleHidden]');
  await q.locator('tbody tr').first().locator('[data-act=follow]').click(); ok(/Following/.test(await txt(q, 'tbody tr')), 'following is shown on the call');
  await q.fill('input#newlist', 'Test list'); await q.evaluate(() => { location.hash = '#/calls?f=1&pro=doktorand'; }); await q.waitForTimeout(150); await q.fill('input#newlist', 'Test list'); await q.click('[data-act=savelist]');
  await q.waitForSelector('.list'); ok(/Test list/.test(await txt(q, '.list h3')) && /\(\d+\)/.test(await txt(q, '.list h3')), 'a filter is saved as a list');
  await q.click('[data-act=sharelist]'); const link = await q.inputValue('.list input[type=text]'); ok(link.includes('#/lists?s='), 'share link is created');
  const q2 = await (await b.newContext({ locale: 'cs-CZ' })).newPage(); await q2.goto(link + '&dnes=2026-12-07'); await q2.click('[data-act=skipwelcome]').catch(() => {}); await q2.evaluate((l) => { location.href = l; }, link); await q2.waitForTimeout(300);
  ok(/Odkaz obsahuje soupis/.test(await q2.locator('body').innerText()) || /Odkaz obsahuje soupis/.test(await (async () => { await q2.click('[data-act=skipwelcome]').catch(() => {}); await q2.waitForTimeout(200); return q2.locator('body').innerText(); })()), 'a shared list link opens in another browser');
  await q.evaluate(() => { location.hash = '#/calls?f=1&hd=1'; }); await q.waitForTimeout(200);
  const sel = q.locator('tbody tr select[data-chg=stav]'); for (let i = 0; i < 6; i++) { await q.locator('tbody tr').nth(i).locator('select[data-chg=stav]').selectOption(i < 2 ? 'prijato' : 'zamitnuto'); }
  ok(/2 accepted, 4 rejected/.test(await txt(q, '.ownbox')) && /success rate 33/.test(await txt(q, '.ownbox')), 'own success rate is computed from decided calls');
  await q.evaluate(() => { location.hash = '#/settings'; }); const dl2 = q.waitForEvent('download'); await q.click('[data-act=exportprofile]'); const pf = JSON.parse(fs.readFileSync(await (async () => { const d = await dl2; const f = path.join(require('os').tmpdir(), 'c2.json'); await d.saveAs(f); return f; })(), 'utf8')); ok(Object.keys(pf.stav).length === 6, 'status of six calls is in the exported profile');
  // changes banner: an older snapshot has one call with other text and misses another
  const c3 = await b.newContext({ locale: 'cs-CZ' }); const w = await c3.newPage();
  await w.addInitScript(() => { try { const D = null; localStorage.setItem('grants.seen.v1', JSON.stringify({ verze: '0.9', snimek: '2026-10-01', items: { 'cnfb': 'x', 'zrusena-vyzva': 'y' } })); localStorage.setItem('grants.profile.v1', JSON.stringify({ verze: 1 })); } catch (e) { } });
  await w.goto(URL); ok(/Co se změnilo od vaší poslední návštěvy/.test(await txt(w, '.infob')) && /Změna: Česko-německý/.test(await txt(w, '.infob')) && /Odstraněno: zrusena-vyzva/.test(await txt(w, '.infob')), 'what-changed banner lists new, changed and removed calls');
  await w.click('[data-act=seen]'); ok(await w.locator('.infob').count() === 0, 'the banner is dismissed after "mark as read"');
  await w.goto(URL + '#/plan'); ok(/Plán a kapacita/.test(await txt(w, 'h2.vh')), 'a deep link opens the planner directly');
  // optional data update in the browser: patch, whole file, errors, restore
  const c4 = await b.newContext({ locale: 'cs-CZ', viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); const u = await c4.newPage(); u.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'calls.json'), 'utf8')); const tmpd = require('os').tmpdir();
  const writeJson = (n, o) => { const f = path.join(tmpd, n); fs.writeFileSync(f, JSON.stringify(o)); return f; };
  const newRow = Object.assign({}, base.rows[0], { id: 'patch-test-call', name: 'Záplatová testovací výzva', start: '2027-03-01', end: '2027-03-15', zdroj: 'https://example.org/call', stav_text: 'Přidáno záplatou.', more: [] });
  const gonePrg = base.programy[0];
  await u.goto(URL); await u.click('[data-act=skipwelcome]'); await u.evaluate(() => { location.hash = '#/settings'; }); await u.waitForSelector('#dataupd');
  ok(await u.locator('[data-act=restoredata]').count() === 0, 'package data are used before anything is loaded');
  await u.setInputFiles('#dataupd input[type=file]', writeJson('patch-ok.json', { snimek: '2026-12-20', verze: '1.1.0', rows: [newRow], odstranit: [gonePrg.id] }));
  await u.waitForSelector('.okb'); ok(/Data načtena: verze 1\.1\.0, stav k 2026-12-20/.test(await txt(u, '.okb')), 'a patch is merged and confirmed');
  ok(/načtená v tomto prohlížeči \(verze 1\.1\.0/.test(await txt(u, '#dataupd')), 'settings say that loaded data are in use');
  await shot(u, '11_data_update_cs', { fullPage: true });
  await u.evaluate(() => { location.hash = '#/calls?f=1&q=Záplatová'; }); await u.waitForTimeout(200);
  ok(await u.locator('tr', { hasText: 'Záplatová testovací výzva' }).count() === 1, 'the new call from the patch is listed');
  await u.evaluate((n) => { location.hash = '#/calls?f=1&q=' + encodeURIComponent(n); }, gonePrg.name.split(',')[0]); await u.waitForTimeout(200);
  ok(await u.locator('tr', { hasText: gonePrg.name }).count() === 0, 'a removed programme is gone');
  await u.reload(); await u.evaluate(() => { location.hash = '#/settings'; }); await u.waitForSelector('#dataupd');
  ok(/verze 1\.1\.0/.test(await txt(u, '#dataupd')), 'loaded data survive a reload');
  await u.setInputFiles('#dataupd input[type=file]', writeJson('patch-bad.json', { snimek: '2026-12-21', rows: [Object.assign({}, newRow, { id: 'bad-one', stav_text: '', zdroj: 'javascript:alert(1)' })] }));
  await u.waitForSelector('#dataupd .errbox'); const be = await txt(u, '#dataupd .errbox');
  ok(/missing or empty stav_text/.test(be) && /not an http\(s\) link/.test(be), 'a faulty patch lists what is wrong');
  ok(/verze 1\.1\.0/.test(await txt(u, '#dataupd')), 'a faulty patch changes nothing');
  await u.setInputFiles('#dataupd input[type=file]', writeJson('patch-old.json', { snimek: '2026-01-01', rows: [] }));
  await u.waitForSelector('#dataupd .errbox'); ok(/starší než data v balíčku/.test(await txt(u, '#dataupd .errbox')), 'data older than the package are refused');
  const full = JSON.parse(JSON.stringify(base)); full.verze = '2.0.0'; full.snimek = '2026-12-30'; full.rows = full.rows.slice(0, 3);
  await u.setInputFiles('#dataupd input[type=file]', writeJson('full-ok.json', full)); await u.waitForSelector('.okb');
  ok(/verze 2\.0\.0/.test(await txt(u, '#dataupd')), 'a whole data file replaces the data');
  await u.click('[data-act=copydataprompt]'); await u.waitForTimeout(150);
  const dp = await u.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  ok(/calls\.json/.test(dp) && /odstranit/.test(dp), 'the request for a chat AI is copied');
  await u.click('[data-act=restoredata]'); await u.waitForSelector('.okb');
  ok(await u.locator('[data-act=restoredata]').count() === 0 && /Verze dat 1\.0\.0/.test(await txt(u, '#main')), 'restore brings back the package data');
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
