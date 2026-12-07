/* Granty přehled / Grant overview: user interface. Plain JavaScript, no libraries, no network. */
(function () {
  'use strict';
  var G = window.GRANTY, T = window.GRANTY_I18N, BUILTIN = window.GRANTY_DATA, DATA = BUILTIN;
  var LS_PROFILE = 'grants.profile.v1', LS_SEEN = 'grants.seen.v1', LS_DATA = 'grants.data.v1', SS_SKIP = 'grants.skip';
  var mem = {}; // fallback when localStorage is unavailable (private mode, some file:// setups)
  var S = { lang: 'cs', view: 'calls', profile: G.defaultProfile(), hasProfile: false, storageOk: true, today: G.todayStr(), filter: G.emptyFilter(), filterDef: false, showHidden: false, flash: null, flashErr: null, skip: false, diff: null, dataCustom: null, dataErrors: null, dataPaste: '', sel: null, importErrors: null, importWarn: null, customErr: null, customVals: null };
  var $app = document.getElementById('app');

  /* ---------- storage ---------- */
  function lsGet(k) { try { var v = window.localStorage.getItem(k); return v === null ? (mem[k] === undefined ? null : mem[k]) : v; } catch (e) { S.storageOk = false; return mem[k] === undefined ? null : mem[k]; } }
  function lsSet(k, v) { mem[k] = v; try { window.localStorage.setItem(k, v); } catch (e) { S.storageOk = false; } }
  function lsDel(k) { delete mem[k]; try { window.localStorage.removeItem(k); } catch (e) { S.storageOk = false; } }
  function save() { lsSet(LS_PROFILE, JSON.stringify(S.profile)); S.hasProfile = true; }
  function load() {
    var raw = lsGet(LS_PROFILE); if (!raw) return;
    try { var r = G.validateProfile(JSON.parse(raw), DATA); if (r.profile) { S.profile = r.profile; S.hasProfile = true; } } catch (e) { /* corrupted: start fresh */ }
  }

  /* ---------- text helpers ---------- */
  function t(key, args) { var s = (T[S.lang] && T[S.lang][key]); if (s === undefined) s = T.cs[key]; if (s === undefined) return key; return typeof s === 'function' ? s(args || {}) : s; }
  var esc = G.esc;
  function num(n) { return String(Math.round(n * 10) / 10).replace('.', S.lang === 'cs' ? ',' : '.'); }
  function eur(n) { return n === null || n === undefined ? '' : Math.round(n).toLocaleString(S.lang === 'cs' ? 'cs-CZ' : 'en-GB').replace(/ /g, ' ') + ' EUR'; }
  function pct(x) { return Math.round(x * 100) + ' %'; }
  function date(s) { return G.fmtDate(s, S.lang); }
  function dict() { return G.dict(DATA, S.profile, S.lang); }
  function lab(cat, key) { var d = dict(); return (d[cat] && d[cat][key]) || key; }
  function labs(r, cat) { return G.list(r, cat).map(function (k) { return lab(cat, k); }).join(', '); }

  /* ---------- routing and filter in the address ---------- */
  function parseHash() {
    var h = (location.hash || '').replace(/^#\/?/, ''), qi = h.indexOf('?'), view = qi < 0 ? h : h.slice(0, qi), qs = qi < 0 ? '' : h.slice(qi + 1);
    var p = {}; qs.split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); var k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i)), v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); p[k] = v; });
    return { view: view || 'calls', p: p };
  }
  function setHash(view, params) {
    var qs = Object.keys(params || {}).filter(function (k) { return params[k] !== '' && params[k] !== undefined && params[k] !== null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    var h = '#/' + view + (qs ? '?' + qs : '');
    try { history.replaceState(null, '', h); } catch (e) { location.hash = h; }
  }
  function filterParams() {
    var f = S.filter, o = { f: 1 };
    if (f.typ.length) o.typ = f.typ.join(','); if (f.pro.length) o.pro = f.pro.join(','); if (f.obor.length) o.obor = f.obor.join(',');
    if (f.bp) o.bp = 1; if (f.hd) o.hd = 1; if (f.q && f.q.trim()) o.q = f.q; if (S.showHidden) o.skryte = 1;
    return o;
  }
  function syncHash() { if (S.view === 'calls') setHash('calls', S.filterDef && !G.filterOn(S.filter) ? {} : filterParams()); else if (S.view !== 'lists') setHash(S.view, {}); }
  function applyHash() {
    var r = parseHash(), v = ['calls', 'plan', 'recommendations', 'timeline', 'lists', 'settings', 'own'].indexOf(r.view) >= 0 ? r.view : 'calls';
    S.view = v; var p = r.p, d = dict();
    function lst(k, cat) { return (p[k] ? p[k].split(',') : []).filter(function (x) { return d[cat] && d[cat][x]; }); }
    if (v === 'calls' && p.f) { S.filter = { typ: lst('typ', 'typ'), pro: lst('pro', 'pro'), obor: lst('obor', 'obory'), bp: p.bp ? 1 : 0, hd: p.hd ? 1 : 0, q: p.q || '' }; S.filterDef = false; S.showHidden = !!p.skryte; }
    else if (v === 'calls') defaultFilter();
    if (v === 'lists' && p.s) { try { S.shared = JSON.parse(decodeURIComponent(escape(atob(p.s.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { S.shared = null; } }
  }
  function defaultFilter() { var f = G.emptyFilter(); f.pro = S.profile.role.slice(); f.obor = S.profile.obory.slice(); S.filter = f; S.filterDef = !!(f.pro.length || f.obor.length); S.showHidden = false; }

  /* ---------- derived data ---------- */
  function ctx() {
    var items = G.allItems(DATA, S.profile), own = G.ownStats(items, S.profile), scores = {};
    items.forEach(function (r) { scores[r.id] = G.score(r, S.profile, { today: S.today }); });
    return { items: items, own: own, scores: scores, today: S.today, profile: S.profile, dict: dict(), filter: S.filter, showHidden: S.showHidden };
  }

  /* ---------- small html pieces ---------- */
  function stavChip(r) { return '<span class="chip st-' + esc(r.stav_vyzvy || 'x') + '">' + esc(t('sv_' + (r.stav_vyzvy || 'x'))) + '</span>'; }
  function freshChip(r) {
    if (r.vlastni) return '<span class="chip own">' + esc(t('own_call')) + '</span>';
    var f = G.fresh(r, S.today);
    if (!r.overeno) return '<span class="chip old" title="' + esc(t('never_checked')) + '">' + esc(t('unverified')) + '</span>';
    return '<span class="chip ' + (f.stale ? 'old' : 'ok') + '" title="' + esc(t('checked_on', { d: date(r.overeno), n: f.age })) + '">' + esc(f.stale ? t('outdated') : t('checked')) + ' ' + esc(date(r.overeno)) + '</span>';
  }
  function deadlineCell(r) {
    var nd = G.nextDeadline(r, S.today), out = '';
    if (r.label) out += '<div>' + esc(r.label) + '</div>' + (nd && r.label.indexOf(nd.slice(0, 4)) < 0 ? '<div class="mut small">' + esc(date(nd)) + '</div>' : '');
    else if (nd) out += '<div>' + esc(date(nd)) + '</div>';
    else out += '<div class="mut">' + esc(t('no_deadline')) + '</div>';
    if (nd) { var n = G.daysBetween(S.today, nd); out += '<div class="mut">' + esc(n === 0 ? t('today') : t('in_days', { n: n })) + (r.est ? ' · ' + esc(t('estimate')) : '') + '</div>'; }
    return out;
  }
  function moneyCell(r, c) {
    var e = G.eurPerDay(r, S.profile), d = G.workDays(r, S.profile), x = G.expectedEurPerDay(r, S.profile, c.own), o = '';
    if (r.castka_eur) o += '<div>' + eur(r.castka_eur) + '</div>' + (r.castka_pozn ? '<div class="mut small">' + esc(r.castka_pozn) + '</div>' : '');
    else o += '<div class="mut">–</div>';
    if (d) o += '<div class="mut small">' + esc(t('days_work', { n: num(d) })) + (S.profile.pracnost && S.profile.pracnost[r.id] ? ' ' + esc(t('mine')) : ' ' + esc(t('default_est'))) + '</div>';
    if (e) o += '<div class="mut small">' + esc(t('eur_per_day', { n: eur(e) })) + (x !== null ? ' · ' + esc(t('exp_eur_per_day', { n: eur(x) })) : '') + '</div>';
    return o;
  }
  function successCell(r, c) {
    var o = '';
    if (typeof r.uspesnost === 'number') o += '<div>' + pct(r.uspesnost) + '</div><div class="mut small">' + esc(t('provider')) + (r.uspesnost_zdroj ? ' <span title="' + esc(r.uspesnost_zdroj) + '">ⓘ</span>' : '') + '</div>';
    else o += '<div class="mut">–</div>';
    var own = c.own; if (own.n > 0 && S.profile.stav && S.profile.stav[r.id]) { /* per-call own result is shown by status */ }
    return o;
  }
  function selectOpts(list, cur, labeler, blank) { return (blank ? '<option value="">' + esc(blank) + '</option>' : '') + list.map(function (v) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(labeler(v)) + '</option>'; }).join(''); }
  function myCell(r) {
    var st = S.profile.stav[r.id] || {}, h = S.profile.hodnoceni[r.id] || {}, pr = S.profile.pracnost[r.id];
    var o = '<label class="sr">' + esc(t('prep_state')) + '</label><select data-chg="stav" data-id="' + esc(r.id) + '" aria-label="' + esc(t('prep_state') + ': ' + r.name) + '">' + selectOpts(G.STAVY, st.stav, function (v) { return t('stav_' + v); }, t('stav_none')) + '</select>';
    o += '<details class="mine"><summary>' + esc(t('my_rating')) + (h.verdikt ? ': <b>' + esc(h.verdikt) + '</b>' : '') + (h.poznamka || st.poznamka ? ' ✎' : '') + '</summary>' +
      '<label>' + esc(t('my_verdict')) + ' <select data-chg="verdikt" data-id="' + esc(r.id) + '">' + selectOpts(G.VERDIKTY, h.verdikt, function (v) { return v; }, '–') + '</select></label> ' +
      '<label>' + esc(t('my_days')) + ' <input type="number" min="0.5" max="1000" step="0.5" value="' + (pr || '') + '" placeholder="' + esc(G.workDays({ prace_dni: r.prace_dni, id: 'x' }, {}) || '') + '" data-chg="pracnost" data-id="' + esc(r.id) + '"></label>' +
      '<label class="blk">' + esc(t('note')) + ' <input type="text" maxlength="2000" value="' + esc(h.poznamka || '') + '" data-chg="poznamka" data-id="' + esc(r.id) + '"></label></details>';
    return o;
  }
  function actionsCell(r) {
    var hid = S.profile.skryte.indexOf(r.id) >= 0, fol = S.profile.sledovane.indexOf(r.id) >= 0, o = '';
    o += '<button type="button" class="ghost" data-act="follow" data-id="' + esc(r.id) + '" aria-pressed="' + fol + '">' + esc(fol ? t('following') : t('follow')) + '</button> ';
    o += '<button type="button" class="ghost" data-act="hide" data-id="' + esc(r.id) + '">' + esc(hid ? t('unhide') : t('hide')) + '</button>';
    if (S.profile.soupisy.length) o += '<select data-chg="addsoupis" data-id="' + esc(r.id) + '" aria-label="' + esc(t('add_to_list')) + '"><option value="">' + esc(t('add_to_list')) + '</option>' + S.profile.soupisy.map(function (l) { return '<option value="' + esc(l.id) + '">' + esc(l.name) + '</option>'; }).join('') + '</select>';
    if (r.vlastni) o += ' <button type="button" class="ghost" data-act="delcustom" data-id="' + esc(r.id) + '">' + esc(t('delete')) + '</button>';
    return o;
  }
  function nameCell(r, q) {
    var nm = G.highlight(r.name, q), l = r.zdroj ? '<a href="' + esc(r.zdroj) + '" target="_blank" rel="noopener noreferrer">' + nm + ' ↗</a>' : nm;
    return '<div class="nm">' + l + '</div><div class="chips">' + stavChip(r) + ' ' + freshChip(r) + (r.group === 'veda' ? ' <span class="chip">' + esc(t('group_veda')) + '</span>' : '') + '</div>' + (r.stav_text ? '<div class="mut small">' + G.highlight(r.stav_text, q) + '</div>' : '') +
      '<div class="tags small mut">' + [labs(r, 'typ'), labs(r, 'pro'), labs(r, 'obory'), labs(r, 'partner')].filter(Boolean).map(esc).join(' · ') + '</div>';
  }
  function th(keys) { return '<tr>' + keys.map(function (k) { return '<th scope="col">' + esc(t(k)) + '</th>'; }).join('') + '</tr>'; }
  function table(items, c, extra) {
    if (!items.length) return '<p class="mut">' + esc(t('nothing')) + '</p>';
    var q = S.filter.q;
    return '<table class="calls"><thead>' + th(['col_call', 'col_deadline', 'col_money', 'col_success', 'col_mine', 'col_actions']) + '</thead><tbody>' +
      items.map(function (r) {
        var sc = c.scores[r.id];
        return '<tr id="r-' + esc(r.id) + '"><td data-label="' + esc(t('col_call')) + '">' + nameCell(r, q) + (extra ? extra(r, sc) : '') + '</td><td data-label="' + esc(t('col_deadline')) + '">' + deadlineCell(r) + '</td><td data-label="' + esc(t('col_money')) + '">' + moneyCell(r, c) + '</td><td data-label="' + esc(t('col_success')) + '">' + successCell(r, c) + '</td><td data-label="' + esc(t('col_mine')) + '">' + myCell(r) + '</td><td data-label="' + esc(t('col_actions')) + '" class="act">' + actionsCell(r) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  /* ---------- header, banners ---------- */
  function header() {
    var tabs = [['calls', 'tab_calls'], ['plan', 'tab_plan'], ['recommendations', 'tab_rec'], ['timeline', 'tab_timeline'], ['lists', 'tab_lists'], ['settings', 'tab_settings']];
    var age = G.daysBetween(DATA.snimek, S.today);
    return '<header class="top"><div class="brand"><h1>' + esc(t('title')) + '</h1><div class="mut small">' + esc(t('data_as_of', { d: date(DATA.snimek), n: age })) + (age > 60 ? ' <b class="warn">' + esc(t('data_old')) + '</b>' : '') + '</div></div>' +
      '<nav aria-label="' + esc(t('nav')) + '">' + tabs.map(function (x) { return '<a href="#/' + x[0] + '" class="tab' + (S.view === x[0] ? ' on' : '') + '"' + (S.view === x[0] ? ' aria-current="page"' : '') + '>' + esc(t(x[1])) + '</a>'; }).join('') + '</nav>' +
      '<div class="lang" role="group" aria-label="' + esc(t('language')) + '"><button type="button" class="ghost' + (S.lang === 'cs' ? ' on' : '') + '" data-act="lang" data-v="cs" aria-pressed="' + (S.lang === 'cs') + '">CS</button><button type="button" class="ghost' + (S.lang === 'en' ? ' on' : '') + '" data-act="lang" data-v="en" aria-pressed="' + (S.lang === 'en') + '">EN</button></div></header>';
  }
  function banners() {
    var o = '';
    if (!S.storageOk) o += '<div class="banner warnb" role="alert">' + esc(t('no_storage')) + '</div>';
    if (S.flash) o += '<div class="banner okb" role="status">' + esc(S.flash) + '</div>';
    if (S.diff && (S.diff.added.length || S.diff.changed.length || S.diff.removed.length)) {
      var nm = function (id) { var r = G.allItems(DATA, S.profile).filter(function (x) { return x.id === id; })[0]; return r ? r.name : id; };
      o += '<details class="banner infob" open><summary>' + esc(t('changed_since')) + '</summary><ul>' +
        S.diff.added.map(function (id) { return '<li>' + esc(t('diff_added')) + ': ' + esc(nm(id)) + '</li>'; }).join('') +
        S.diff.changed.map(function (id) { return '<li>' + esc(t('diff_changed')) + ': ' + esc(nm(id)) + '</li>'; }).join('') +
        S.diff.removed.map(function (id) { return '<li>' + esc(t('diff_removed')) + ': ' + esc(id) + '</li>'; }).join('') +
        '</ul><button type="button" data-act="seen">' + esc(t('mark_seen')) + '</button></details>';
    }
    return o;
  }

  /* ---------- welcome screen ---------- */
  function welcome() {
    var prompt = G.profilePrompt(DATA, S.lang);
    return '<main class="welcome"><div class="langbar"><button type="button" class="ghost' + (S.lang === 'cs' ? ' on' : '') + '" data-act="lang" data-v="cs" aria-pressed="' + (S.lang === 'cs') + '">Čeština</button><button type="button" class="ghost' + (S.lang === 'en' ? ' on' : '') + '" data-act="lang" data-v="en" aria-pressed="' + (S.lang === 'en') + '">English</button></div>' +
      '<h1>' + esc(t('wel_title')) + '</h1><p class="lead">' + esc(t('wel_lead')) + '</p>' + banners() +
      '<div class="paths">' +
      '<section class="path" aria-labelledby="p1"><h2 id="p1">1 · ' + esc(t('wel_ai')) + '</h2><p>' + esc(t('wel_ai_desc')) + '</p>' +
      '<button type="button" class="primary" data-act="copyprompt">' + esc(t('wel_copy')) + '</button> <span id="copied" class="mut" role="status"></span>' +
      '<details><summary>' + esc(t('wel_show_prompt')) + '</summary><textarea id="prompt" readonly rows="8" aria-label="' + esc(t('wel_show_prompt')) + '">' + esc(prompt) + '</textarea></details>' +
      '<p class="small"><a href="profile.example.json" download>profile.example.json</a> · <a href="data/schema.json" download>schema.json</a></p>' +
      importBox('wel') + '</section>' +
      '<section class="path" aria-labelledby="p2"><h2 id="p2">2 · ' + esc(t('wel_manual')) + '</h2><p>' + esc(t('wel_manual_desc')) + '</p>' + profileForm('wm', true) + '<button type="button" class="primary" data-act="createprofile">' + esc(t('wel_create')) + '</button></section>' +
      '<section class="path" aria-labelledby="p3"><h2 id="p3">3 · ' + esc(t('wel_browse')) + '</h2><p>' + esc(t('wel_browse_desc')) + '</p><button type="button" data-act="skipwelcome">' + esc(t('wel_go')) + '</button></section>' +
      '</div><footer class="mut small">' + esc(t('wel_foot')) + '<br>' + esc(t('credit')) + '</footer></main>';
  }
  function importBox(id) {
    var o = '<div class="import" id="dz-' + id + '"><h3>' + esc(t('import_title')) + '</h3><p class="small mut">' + esc(t('import_hint')) + '</p>' +
      '<input type="file" accept="application/json,.json" data-chg="importfile" aria-label="' + esc(t('import_file')) + '"> ' +
      '<details' + (S.importErrors ? ' open' : '') + '><summary>' + esc(t('import_paste')) + '</summary><textarea id="paste-' + id + '" rows="6" aria-label="' + esc(t('import_paste')) + '" placeholder="{ &quot;verze&quot;: 1, … }">' + esc(S.pasteText || '') + '</textarea><button type="button" data-act="importpaste" data-id="' + id + '">' + esc(t('import_btn')) + '</button></details>';
    if (S.importErrors) {
      o += '<div class="errbox" role="alert"><b>' + esc(t('import_failed')) + '</b><ul>' + S.importErrors.map(function (e) { return '<li><code>' + esc(e.path || '(root)') + '</code>: ' + esc(errText(e)) + '</li>'; }).join('') + '</ul><button type="button" data-act="copyerr">' + esc(t('copy_error')) + '</button> <span id="copied2" class="mut" role="status"></span></div>';
    }
    return o + '</div>';
  }
  function errText(e) { var a = Object.assign({}, e.args); if (Array.isArray(a.allowed)) a.allowed = a.allowed.join(', '); if (a.got !== undefined) a.got = String(a.got); return t('err_' + e.code, a); }
  function errPrompt() {
    var lines = S.importErrors.map(function (e) { return '- ' + (e.path || '(root)') + ': ' + errText(e); }).join('\n');
    return (S.lang === 'en' ? 'The app rejected the profile.json you gave me. Fix it and send the corrected JSON only. Problems:\n' : 'Aplikace odmítla profile.json, který jsi mi dal(a). Oprav ho a pošli jen opravený JSON. Problémy:\n') + lines;
  }
  function checkList(name, cat, sel) {
    var d = dict()[cat]; return '<fieldset class="fs"><legend>' + esc(t(name === 'role' ? 'lg_myrole' : name === 'obory' ? 'lg_myobory' : 'lg_' + name)) + '</legend>' + Object.keys(d).map(function (k) { return '<label><input type="checkbox" name="' + name + '" value="' + esc(k) + '"' + (sel.indexOf(k) >= 0 ? ' checked' : '') + '> ' + esc(d[k]) + '</label>'; }).join('') + '</fieldset>';
  }
  function profileForm(pfx, short) {
    var p = S.profile;
    var o = '<div class="form" id="form-' + pfx + '">' + checkList('role', 'pro', p.role) + checkList('obory', 'obory', p.obory);
    if (!short) o += checkList('partneri', 'partner', p.partneri);
    o += '<div class="row2"><label>' + esc(t('cap_people')) + ' <input type="number" min="1" max="50" step="1" name="osoby" value="' + p.kapacita.osoby + '"></label><label>' + esc(t('cap_days')) + ' <input type="number" min="0.5" max="5" step="0.5" name="dni_tydne" value="' + p.kapacita.dni_tydne + '"></label></div></div>';
    return o;
  }
  function readForm(pfx) {
    var f = document.getElementById('form-' + pfx); if (!f) return null;
    function checked(n) { return Array.prototype.map.call(f.querySelectorAll('input[name=' + n + ']:checked'), function (x) { return x.value; }); }
    var out = { role: checked('role'), obory: checked('obory') };
    if (f.querySelector('input[name=partneri]')) out.partneri = checked('partneri');
    var o = f.querySelector('input[name=osoby]'), d = f.querySelector('input[name=dni_tydne]');
    out.kapacita = { osoby: Math.min(50, Math.max(1, parseFloat(o.value) || 1)), dni_tydne: Math.min(5, Math.max(0.5, parseFloat(d.value) || 2)) };
    return out;
  }

  /* ---------- view: calls ---------- */
  function statusLine(v, c) {
    var st = v.stat, f = S.filter, on = G.filterOn(f), parts = [], d = dict();
    var chips = '';
    [['typ', 'typ', 'lg_typ'], ['pro', 'pro', 'lg_role'], ['obor', 'obory', 'lg_obory']].forEach(function (x) { f[x[0]].forEach(function (val) { chips += '<button type="button" class="fchip" data-act="rmf" data-k="' + x[0] + '" data-v="' + esc(val) + '" title="' + esc(t('remove_filter')) + '">' + esc(t(x[2]) + ': ' + (d[x[1]][val] || val)) + ' ×</button>'; }); });
    if (f.bp) chips += '<button type="button" class="fchip" data-act="rmf" data-k="bp" title="' + esc(t('remove_filter')) + '">' + esc(t('f_nopartner_short')) + ' ×</button>';
    if (f.hd) chips += '<button type="button" class="fchip" data-act="rmf" data-k="hd" title="' + esc(t('remove_filter')) + '">' + esc(t('f_hide_closed_short')) + ' ×</button>';
    if (f.q && f.q.trim()) chips += '<button type="button" class="fchip" data-act="rmf" data-k="q" title="' + esc(t('remove_filter')) + '">' + esc(t('search') + ': ' + f.q) + ' ×</button>';
    var line;
    if (S.showHidden) line = t('status_hidden', { n: st.shown, all: st.all });
    else {
      line = t('status_shown', { n: st.shown, all: st.all });
      if (on && st.flt) parts.push(t('status_filter', { n: st.flt })); if (st.srch) parts.push(t('status_search', { n: st.srch }));
      if (st.hid) parts.push(t('status_hid', { n: st.hid })); if (st.exp) parts.push(t('status_exp', { n: st.exp }));
      if (!parts.length && !on) parts.push(t('status_nofilter'));
      line += ' ' + parts.join(' ');
    }
    return '<div class="status' + (on ? ' on' : '') + '" role="status" aria-live="polite" id="status">' + line + (S.filterDef && on ? ' <span class="mut small">' + esc(t('status_profile')) + '</span>' : '') + (!S.showHidden && st.shown === 0 ? '<br><b>' + esc(t('status_none')) + '</b>' : '') + (chips ? '<div class="chips">' + chips + '</div>' : '') + (on ? ' <button type="button" class="ghost" data-act="resetfilter">' + esc(t('reset_filter')) + '</button>' : '') + '</div>';
  }
  function filterBar() {
    var f = S.filter, d = dict();
    function g(name, key, cat) { return '<fieldset class="fs"><legend>' + esc(t(key)) + '</legend>' + Object.keys(d[cat]).map(function (k) { return '<label><input type="checkbox" data-chg="flt" data-k="' + name + '" value="' + esc(k) + '"' + (f[name].indexOf(k) >= 0 ? ' checked' : '') + '> ' + esc(d[cat][k]) + '</label>'; }).join('') + '</fieldset>'; }
    return '<div class="searchrow"><label class="sr" for="q">' + esc(t('search')) + '</label><input id="q" type="search" data-inp="q" value="' + esc(f.q) + '" placeholder="' + esc(t('search_ph')) + '" autocomplete="off"></div>' +
      '<details class="panel"' + (!S.filterDef && (f.typ.length || f.pro.length || f.obor.length || f.bp || f.hd) ? ' open' : '') + '><summary>' + esc(t('filter')) + '</summary><div class="fgrid">' + g('typ', 'lg_typ', 'typ') + g('pro', 'lg_role', 'pro') + g('obor', 'lg_obory', 'obory') +
      '<fieldset class="fs"><legend>' + esc(t('f_more')) + '</legend><label><input type="checkbox" data-chg="fbool" data-k="bp"' + (f.bp ? ' checked' : '') + '> ' + esc(t('f_nopartner')) + '</label><label><input type="checkbox" data-chg="fbool" data-k="hd"' + (f.hd ? ' checked' : '') + '> ' + esc(t('f_hide_closed')) + '</label></fieldset></div>' +
      '<p class="small mut">' + esc(t('f_note')) + '</p></details>' +
      '<div class="toolbar"><label>' + esc(t('sort')) + ' <select data-chg="sort">' + selectOpts(G.RAZENI, S.profile.razeni, function (v) { return t('sort_' + v); }) + '</select></label>' +
      '<button type="button" class="ghost" data-act="toggleHidden">' + esc(S.showHidden ? t('back_to_calls') : t('hidden_n', { n: S.profile.skryte.length })) + '</button>' +
      '<button type="button" class="ghost" data-act="ics">' + esc(t('export_ics')) + '</button>' +
      '<a class="btn ghost" href="#/own">' + esc(t('add_call')) + '</a>' +
      '<span class="savelist"><input type="text" id="newlist" maxlength="120" placeholder="' + esc(t('list_name')) + '" aria-label="' + esc(t('list_name')) + '"><button type="button" class="ghost" data-act="savelist">' + esc(t('save_list')) + '</button></span></div>';
  }
  function resultsHtml() {
    var c = ctx(), v = G.visible(c.items, c), scores = c.scores;
    var arr = G.sortItems(v.items, S.profile.razeni, { today: S.today, profile: S.profile, own: c.own, scores: scores });
    var dated = arr.filter(function (r) { return r.end; }), undated = arr.filter(function (r) { return !r.end; });
    var arch = c.items.filter(function (r) { return G.isExpired(r, S.today); });
    var o = statusLine(v, c) + '<div id="resbody">';
    if (S.showHidden) o += table(arr, c);
    else {
      o += '<h2>' + esc(t('calls_dated')) + ' <span class="mut">(' + dated.length + ')</span></h2>' + table(dated, c) + '<h2>' + esc(t('calls_undated')) + ' <span class="mut">(' + undated.length + ')</span></h2><p class="small mut">' + esc(t('undated_hint')) + '</p>' + table(undated, c);
      o += archive(arch);
    }
    return o + '</div>';
  }
  function archive(expired) {
    var list = (DATA.archiv || []).map(function (a) { return { name: a.name, end: a.skoncila, jak: a.jak, zdroj: a.zdroj }; }).concat(expired.map(function (r) { return { name: r.name, end: r.end, jak: r.stav_text || '', zdroj: r.zdroj }; }));
    if (!list.length) return '';
    list.sort(function (a, b) { return a.end < b.end ? 1 : -1; });
    return '<details class="panel archive"><summary>' + esc(t('archive')) + ' (' + list.length + ')</summary><p class="small mut">' + esc(t('archive_hint')) + '</p><ul class="arch">' + list.map(function (a) { return '<li><b>' + (a.zdroj ? '<a href="' + esc(a.zdroj) + '" target="_blank" rel="noopener noreferrer">' + esc(a.name) + ' ↗</a>' : esc(a.name)) + '</b> · ' + esc(t('ended')) + ' ' + esc(date(a.end)) + (a.jak ? '<div class="mut small">' + esc(a.jak) + '</div>' : '') + '</li>'; }).join('') + '</ul></details>';
  }
  function viewCalls() { return '<h2 class="vh">' + esc(t('tab_calls')) + '</h2>' + ownBox() + filterBar() + '<div id="results">' + resultsHtml() + '</div>'; }
  function ownBox() {
    var o = ctx().own;
    if (!o.n && !o.podano) return '';
    return '<div class="ownbox"><b>' + esc(t('own_stats')) + '</b>: ' + esc(t('own_line', { acc: o.prijato, rej: o.zamitnuto, sub: o.podano })) + (o.rate !== null ? ' · ' + esc(t('own_rate', { r: pct(o.rate) })) : '') + (o.eurDen !== null ? ' · ' + esc(t('own_eur_day', { n: eur(o.eurDen) })) : '') + (o.n > 0 && !o.reliable ? ' <span class="warn">' + esc(t('own_unreliable', { n: G.MIN_ROZHODNUTO })) + '</span>' : '') + '</div>';
  }

  /* ---------- view: planner ---------- */
  function viewPlan() {
    var c = ctx(), pl = G.plan(c.items, S.profile, S.today), k = S.profile.kapacita;
    var o = '<h2 class="vh">' + esc(t('tab_plan')) + '</h2><p>' + esc(t('plan_intro')) + '</p>' +
      '<div class="panel cap"><label>' + esc(t('cap_people')) + ' <input type="number" min="1" max="50" step="1" value="' + k.osoby + '" data-chg="cap_osoby"></label> <label>' + esc(t('cap_days')) + ' <input type="number" min="0.5" max="5" step="0.5" value="' + k.dni_tydne + '" data-chg="cap_dni"></label> <b>' + esc(t('cap_total', { n: num(pl.cap) })) + '</b></div>';
    var cand = c.items.filter(function (r) { return !G.isExpired(r, S.today) && G.nextDeadline(r, S.today) && G.workDays(r, S.profile) && !(S.profile.stav[r.id] && S.profile.stav[r.id].stav) && S.profile.skryte.indexOf(r.id) < 0 && !pl.items.some(function (p) { return p.r.id === r.id; }); }).sort(function (a, b) { return G.nextDeadline(a, S.today) < G.nextDeadline(b, S.today) ? -1 : 1; });
    o += '<div class="toolbar"><label>' + esc(t('plan_add')) + ' <select data-chg="plan_add"><option value="">–</option>' + cand.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(date(G.nextDeadline(r, S.today)) + ' · ' + r.name) + '</option>'; }).join('') + '</select></label></div>';
    if (!pl.items.length) return o + '<p class="mut">' + esc(t('plan_empty')) + '</p>';
    o += '<table class="calls plan"><thead>' + th(['col_call', 'col_deadline', 'plan_work', 'plan_latest', 'plan_status', 'col_mine']) + '</thead><tbody>' + pl.items.map(function (p) {
      var ok = !p.late, slack = G.daysBetween(S.today, p.latest);
      var status = ok ? '<span class="chip ok">' + esc(t('plan_ok', { n: slack })) + '</span>' : p.tight ? '<span class="chip st-ohlaseno">' + esc(t('plan_tight', { n: num(p.shortBy) })) + '</span>' : '<span class="chip old">' + esc(t('plan_late', { n: num(p.shortBy), have: num(p.availDays * pl.cap / 7) })) + '</span>';
      return '<tr><td data-label="' + esc(t('col_call')) + '"><div class="nm">' + (p.r.zdroj ? '<a href="' + esc(p.r.zdroj) + '" target="_blank" rel="noopener noreferrer">' + esc(p.r.name) + ' ↗</a>' : esc(p.r.name)) + '</div>' + (p.estimated ? '<div class="mut small">' + esc(t('plan_est')) + '</div>' : '') + '</td><td data-label="' + esc(t('col_deadline')) + '">' + esc(date(p.deadline)) + '</td><td data-label="' + esc(t('plan_work')) + '">' + esc(t('days_work', { n: num(p.days) })) + '</td><td data-label="' + esc(t('plan_latest')) + '">' + esc(ok ? date(p.latest) : p.tight ? t('plan_now') : t('plan_past', { d: date(p.latest) })) + '</td><td data-label="' + esc(t('plan_status')) + '">' + status + '</td><td data-label="' + esc(t('col_mine')) + '">' + myCell(p.r) + '</td></tr>';
    }).join('') + '</tbody></table>';
    var mx = Math.max(pl.cap * 1.5, Math.max.apply(null, pl.weeks.map(function (w) { return w.load; }).concat([1])));
    o += '<h3>' + esc(t('plan_weeks')) + '</h3><div class="weeks" role="list">' + pl.weeks.map(function (w) {
      var names = w.ends.map(function (id) { var r = c.items.filter(function (x) { return x.id === id; })[0]; return r ? r.name : id; });
      return '<div class="wk" role="listitem"><span class="wl">' + esc(date(w.week)) + '</span><span class="bar"><span class="fill' + (w.over ? ' over' : '') + '" style="width:' + Math.min(100, w.load / mx * 100) + '%"></span><span class="capl" style="left:' + (pl.cap / mx * 100) + '%" title="' + esc(t('capacity')) + '"></span></span><span class="wv">' + esc(num(w.load)) + (w.over ? ' ⚠' : '') + '</span><span class="small mut">' + names.map(esc).join(', ') + '</span></div>';
    }).join('') + '</div>';
    if (pl.groups.length) {
      o += '<div class="alertbox" role="alert"><b>' + esc(t('plan_overlap')) + '</b><ul>' + pl.groups.map(function (g) {
        var names = g.ids.map(function (id) { var r = c.items.filter(function (x) { return x.id === id; })[0]; return r ? r.name : id; });
        return '<li>' + esc(t('plan_overlap_line', { from: date(g.from), to: date(G.addDays(g.to, 6)), peak: num(g.peak), cap: num(pl.cap), names: names.join(', ') })) + '</li>';
      }).join('') + '</ul></div>';
    } else o += '<p class="okline">' + esc(t('plan_fits')) + '</p>';
    return o;
  }

  /* ---------- view: recommendations ---------- */
  function reasonText(p) {
    var a = Object.assign({}, p.args), d = dict();
    if (Array.isArray(a.v)) { var cat = p.key.indexOf('role') === 0 ? 'pro' : p.key.indexOf('obor') === 0 ? 'obory' : p.key.indexOf('partner') === 0 ? 'partner' : null; a.v = a.v.map(function (x) { return cat ? (d[cat][x] || x) : x; }).join(', '); }
    return t('why_' + p.key, a);
  }
  function viewRec() {
    var c = ctx(), pf = S.profile, hint = !pf.role.length && !pf.obory.length ? '<div class="alertbox">' + esc(t('rec_noprofile')) + ' <a href="#/settings">' + esc(t('tab_settings')) + '</a></div>' : '';
    var arr = c.items.filter(function (r) { return !G.isExpired(r, S.today) && pf.skryte.indexOf(r.id) < 0; });
    arr.sort(function (a, b) { return c.scores[b.id].total - c.scores[a.id].total || a.name.localeCompare(b.name); });
    return '<h2 class="vh">' + esc(t('tab_rec')) + '</h2><p>' + esc(t('rec_intro')) + '</p>' + hint + '<ol class="rec">' + arr.map(function (r) {
      var sc = c.scores[r.id];
      return '<li><div class="recrow"><span class="score' + (sc.total < 0 ? ' neg' : '') + '" aria-label="' + esc(t('score')) + '">' + (sc.total > 0 ? '+' : '') + sc.total + '</span><div><div class="nm">' + (r.zdroj ? '<a href="' + esc(r.zdroj) + '" target="_blank" rel="noopener noreferrer">' + esc(r.name) + ' ↗</a>' : esc(r.name)) + '</div><div class="mut small">' + esc(G.nextDeadline(r, S.today) ? date(G.nextDeadline(r, S.today)) + (r.est ? ' (' + t('estimate') + ')' : '') : t('no_deadline')) + (r.castka_eur ? ' · ' + eur(r.castka_eur) : '') + '</div>' +
        '<ul class="why">' + sc.parts.filter(function (p) { return p.pts !== 0 || p.key === 'role_any'; }).map(function (p) { return '<li class="' + (p.pts > 0 ? 'plus' : p.pts < 0 ? 'minus' : '') + '"><b>' + (p.pts > 0 ? '+' : '') + p.pts + '</b> ' + esc(reasonText(p)) + '</li>'; }).join('') + '</ul></div></div></li>';
    }).join('') + '</ol>';
  }

  /* ---------- view: timeline ---------- */
  function viewTimeline() {
    var c = ctx(), v = G.visible(c.items, Object.assign({}, c, { filter: G.emptyFilter() })), arr = v.items.filter(function (r) { return G.nextDeadline(r, S.today); });
    arr.sort(function (a, b) { return G.nextDeadline(a, S.today) < G.nextDeadline(b, S.today) ? -1 : 1; });
    if (!arr.length) return '<h2 class="vh">' + esc(t('tab_timeline')) + '</h2><p class="mut">' + esc(t('nothing')) + '</p>';
    var d0 = G.dayNum(S.today), dmax = Math.min(d0 + 540, Math.max.apply(null, arr.map(function (r) { return G.dayNum(G.nextDeadline(r, S.today)); })) + 14);
    var L = 250, W = 960, R = 20, rh = 22, top = 30, H = top + arr.length * rh + 10, sx = function (n) { return L + (n - d0) / (dmax - d0) * (W - L - R); };
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(t('tab_timeline')) + '" class="tl">';
    var m = new Date(Date.UTC(+S.today.slice(0, 4), +S.today.slice(5, 7) - 1, 1));
    for (var i = 0; i < 20; i++) { var ms = Math.round(m.getTime() / 86400000); if (ms > dmax) break; if (ms >= d0 - 1) { svg += '<line x1="' + sx(ms) + '" x2="' + sx(ms) + '" y1="' + (top - 6) + '" y2="' + H + '" class="grid"/><text x="' + (sx(ms) + 3) + '" y="' + (top - 12) + '" class="mtxt">' + (S.lang === 'cs' ? (m.getUTCMonth() + 1) + '/' : '') + (S.lang === 'cs' ? String(m.getUTCFullYear()).slice(2) : m.toLocaleString('en', { month: 'short', timeZone: 'UTC' }) + ' ' + String(m.getUTCFullYear()).slice(2)) + '</text>'; } m.setUTCMonth(m.getUTCMonth() + 1); }
    svg += '<line x1="' + sx(d0) + '" x2="' + sx(d0) + '" y1="' + (top - 6) + '" y2="' + H + '" class="today"/>';
    arr.forEach(function (r, i) {
      var y = top + i * rh + 12, nd = G.dayNum(G.nextDeadline(r, S.today)), st = r.start && r.start < r.end ? Math.max(d0, G.dayNum(r.start)) : nd;
      var nm = r.name.length > 40 ? r.name.slice(0, 39) + '…' : r.name;
      svg += '<text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end" class="ltxt">' + esc(nm) + '</text>';
      if (st < nd) svg += '<rect x="' + sx(st) + '" y="' + (y - 4) + '" width="' + Math.max(2, sx(nd) - sx(st)) + '" height="8" rx="3" class="win"/>';
      svg += '<circle cx="' + sx(nd) + '" cy="' + y + '" r="5" class="dot' + (r.est ? ' est' : '') + '"><title>' + esc(r.name + ': ' + date(G.nextDeadline(r, S.today)) + (r.est ? ' (' + t('estimate') + ')' : '')) + '</title></circle>';
    });
    return '<h2 class="vh">' + esc(t('tab_timeline')) + '</h2><p class="small mut">' + esc(t('tl_hint')) + '</p><div class="tlwrap">' + svg + '</svg></div>';
  }

  /* ---------- view: lists ---------- */
  function listItems(l, c) {
    var f = { typ: l.q.typ, pro: l.q.pro, obor: l.q.obor, bp: l.q.bp, hd: l.q.hd, q: '' }, has = G.filterOn(f), out = [];
    c.items.forEach(function (r) {
      if (l.vyrazene.indexOf(r.id) >= 0) return;
      r._own_verdikt = (S.profile.hodnoceni[r.id] || {}).verdikt || null;
      if (l.ids.indexOf(r.id) >= 0 || (has && !G.isExpired(r, S.today) && G.match(r, f))) out.push(r);
    });
    return G.sortItems(out, 'termin', { today: S.today, profile: S.profile, own: c.own, scores: c.scores });
  }
  function viewLists() {
    var c = ctx(), o = '<h2 class="vh">' + esc(t('tab_lists')) + '</h2><p>' + esc(t('lists_intro')) + '</p>';
    if (S.shared) { o += '<div class="alertbox"><b>' + esc(t('shared_found', { n: S.shared.name || '' })) + '</b> <button type="button" data-act="acceptshared">' + esc(t('shared_add')) + '</button></div>'; }
    if (!S.profile.soupisy.length) o += '<p class="mut">' + esc(t('lists_empty')) + '</p>';
    S.profile.soupisy.forEach(function (l) {
      var items = listItems(l, c), d = dict();
      var q = [].concat(l.q.typ.map(function (x) { return d.typ[x] || x; }), l.q.pro.map(function (x) { return d.pro[x] || x; }), l.q.obor.map(function (x) { return d.obory[x] || x; }), l.q.bp ? [t('f_nopartner_short')] : [], l.q.hd ? [t('f_hide_closed_short')] : []).join(' · ');
      o += '<section class="list printable" id="list-' + esc(l.id) + '"><h3>' + esc(l.name) + ' <span class="mut">(' + items.length + ')</span></h3>' + (l.popis ? '<p>' + esc(l.popis) + '</p>' : '') + '<p class="small mut">' + esc(q || t('list_manual')) + '</p>' +
        '<div class="noprint toolbar"><button type="button" class="ghost" data-act="printlist" data-id="' + esc(l.id) + '">' + esc(t('print')) + '</button><button type="button" class="ghost" data-act="sharelist" data-id="' + esc(l.id) + '">' + esc(t('share_link')) + '</button><button type="button" class="ghost" data-act="exportlist" data-id="' + esc(l.id) + '">' + esc(t('export_json')) + '</button><button type="button" class="ghost" data-act="deletelist" data-id="' + esc(l.id) + '">' + esc(t('delete')) + '</button></div><span id="share-' + esc(l.id) + '" class="small"></span>' +
        '<table class="calls simple"><thead>' + th(['col_call', 'col_deadline', 'col_money', 'col_actions']) + '</thead><tbody>' + items.map(function (r) {
          return '<tr><td data-label="' + esc(t('col_call')) + '"><div class="nm">' + (r.zdroj ? '<a href="' + esc(r.zdroj) + '" target="_blank" rel="noopener noreferrer">' + esc(r.name) + ' ↗</a>' : esc(r.name)) + '</div><div class="small mut">' + esc(r.stav_text || '') + '</div></td><td data-label="' + esc(t('col_deadline')) + '">' + deadlineCell(r) + '</td><td data-label="' + esc(t('col_money')) + '">' + moneyCell(r, c) + '</td><td class="noprint" data-label="' + esc(t('col_actions')) + '"><button type="button" class="ghost" data-act="dropfromlist" data-list="' + esc(l.id) + '" data-id="' + esc(r.id) + '">' + esc(t('remove')) + '</button></td></tr>';
        }).join('') + '</tbody></table></section>';
    });
    o += '<div class="noprint">' + '<h3>' + esc(t('lists_import')) + '</h3><input type="file" accept="application/json,.json" data-chg="listfile" aria-label="' + esc(t('lists_import')) + '"></div>';
    return o;
  }

  /* ---------- view: custom call ---------- */
  function viewCustom() {
    var v = S.customVals || {}, d = dict();
    function cb(name, cat) { return '<fieldset class="fs"><legend>' + esc(t({ typ: 'lg_typ', pro: 'lg_role', obory: 'lg_obory', partner: 'lg_partneri' }[name])) + '</legend>' + Object.keys(d[cat]).map(function (k) { return '<label><input type="checkbox" name="c_' + name + '" value="' + esc(k) + '"' + ((v[name] || []).indexOf(k) >= 0 ? ' checked' : '') + '> ' + esc(d[cat][k]) + '</label>'; }).join('') + '</fieldset>'; }
    var o = '<h2 class="vh">' + esc(t('add_call')) + '</h2><p>' + esc(t('custom_intro')) + '</p>';
    if (S.customErr) o += '<div class="errbox" role="alert"><ul>' + S.customErr.map(function (e) { return '<li><code>' + esc(e.path) + '</code>: ' + esc(errText(e)) + '</li>'; }).join('') + '</ul></div>';
    o += '<form id="customform" class="form" novalidate><label class="blk">' + esc(t('c_name')) + ' *<input name="name" type="text" required maxlength="160" value="' + esc(v.name || '') + '"></label>' +
      '<div class="row2"><label>' + esc(t('c_start')) + '<input name="start" type="date" value="' + esc(v.start || '') + '"></label><label>' + esc(t('c_end')) + '<input name="end" type="date" value="' + esc(v.end || '') + '"></label><label><input name="est" type="checkbox"' + (v.est ? ' checked' : '') + '> ' + esc(t('c_est')) + '</label></div>' +
      '<div class="row2"><label>' + esc(t('c_url')) + '<input name="zdroj" type="url" placeholder="https://" value="' + esc(v.zdroj || '') + '"></label><label>' + esc(t('c_amount')) + '<input name="castka_eur" type="number" min="1" step="1" value="' + esc(v.castka_eur || '') + '"></label><label>' + esc(t('c_days')) + '<input name="prace_dni" type="number" min="0.5" step="0.5" value="' + esc(v.prace_dni || '') + '"></label></div>' +
      '<label class="blk">' + esc(t('c_text')) + '<input name="stav_text" type="text" maxlength="400" value="' + esc(v.stav_text || '') + '"></label>' +
      '<div class="fgrid">' + cb('typ', 'typ') + cb('pro', 'pro') + cb('obory', 'obory') + cb('partner', 'partner') + '</div>' +
      '<button type="button" class="primary" data-act="savecustom">' + esc(t('c_save')) + '</button></form>';
    return o;
  }
  function readCustom() {
    var f = document.getElementById('customform'), fd = {}; if (!f) return null;
    ['name', 'start', 'end', 'zdroj', 'stav_text'].forEach(function (k) { fd[k] = f.elements[k].value.trim(); });
    ['castka_eur', 'prace_dni'].forEach(function (k) { var x = f.elements[k].value; fd[k] = x === '' ? '' : parseFloat(x); });
    fd.est = f.elements.est.checked; ['typ', 'pro', 'obory', 'partner'].forEach(function (k) { fd[k] = Array.prototype.map.call(f.querySelectorAll('input[name=c_' + k + ']:checked'), function (x) { return x.value; }); });
    return fd;
  }

  /* ---------- view: settings ---------- */
  function viewSettings() {
    var p = S.profile, o = '<h2 class="vh">' + esc(t('tab_settings')) + '</h2>';
    o += '<section class="panel"><h3>' + esc(t('set_profile')) + '</h3>' + profileForm('ps', false) + '<div class="toolbar"><button type="button" class="primary" data-act="saveprofile">' + esc(t('save')) + '</button></div></section>';
    o += '<section class="panel"><h3>' + esc(t('set_export')) + '</h3><p class="small mut">' + esc(t('set_export_hint')) + '</p><button type="button" data-act="exportprofile">' + esc(t('export_profile')) + '</button>' + importBox('set') + '</section>';
    o += '<section class="panel"><h3>' + esc(t('set_weights')) + '</h3><p class="small mut">' + esc(t('set_weights_hint')) + '</p><div class="wgrid">' + Object.keys(G.DEFAULT_WEIGHTS).map(function (k) { var val = p.vahy[k] !== undefined ? p.vahy[k] : G.DEFAULT_WEIGHTS[k]; return '<label>' + esc(t('why_' + k + '_lab')) + '<input type="number" step="1" min="-1000" max="1000" value="' + val + '" data-chg="weight" data-k="' + k + '"></label>'; }).join('') + '</div><button type="button" class="ghost" data-act="resetweights">' + esc(t('reset_weights')) + '</button></section>';
    var custom = p.vlastni_vyzvy;
    o += '<section class="panel"><h3>' + esc(t('set_custom')) + ' (' + custom.length + ')</h3>' + (custom.length ? '<ul>' + custom.map(function (r) { return '<li>' + esc(r.name) + ' <button type="button" class="ghost" data-act="delcustom" data-id="' + esc(r.id) + '">' + esc(t('delete')) + '</button></li>'; }).join('') + '</ul>' : '') + '<a class="btn" href="#/own">' + esc(t('add_call')) + '</a></section>';
    o += '<section class="panel"><h3>' + esc(t('set_data')) + '</h3><p class="small">' + esc(t('set_data_line', { v: DATA.verze, d: date(DATA.snimek) })) + '</p><p class="small mut">' + esc(t('set_data_note')) + '</p><p class="small mut">' + esc(t('set_data_rate', { k: DATA.kurz_czk_eur })) + '</p><button type="button" class="ghost danger" data-act="resetall">' + esc(t('reset_all')) + '</button></section>';
    o += '<section class="panel" id="dataupd"><h3>' + esc(t('upd_title')) + '</h3>' +
      (S.dataCustom ? '<p class="small"><b>' + esc(t('upd_active', S.dataCustom)) + '</b> <button type="button" class="ghost" data-act="restoredata">' + esc(t('upd_restore')) + '</button></p>' : '') +
      '<p class="small mut">' + esc(t('upd_intro')) + '</p><p><button type="button" data-act="copydataprompt">' + esc(t('upd_copy')) + '</button> <span id="dpcopied" class="mut" role="status"></span></p>' +
      '<p><input type="file" accept="application/json,.json" data-chg="datafile" aria-label="' + esc(t('upd_file')) + '"></p>' +
      '<details' + (S.dataErrors ? ' open' : '') + '><summary>' + esc(t('upd_paste')) + '</summary><textarea id="datapaste" rows="6" aria-label="' + esc(t('upd_paste')) + '">' + esc(S.dataPaste || '') + '</textarea><button type="button" data-act="loaddata">' + esc(t('upd_load')) + '</button></details>' +
      (S.dataErrors ? '<div class="errbox" role="alert"><b>' + esc(t('upd_failed')) + '</b> ' + esc(t('upd_errors')) + ':<ul>' + S.dataErrors.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul><button type="button" data-act="copydataerr">' + esc(t('upd_copy_err')) + '</button> <span id="dperr" class="mut" role="status"></span></div>' : '') +
      '</section>';
    return o;
  }

  /* ---------- render ---------- */
  function render() {
    document.documentElement.lang = S.lang;
    document.title = t('title') + ' – ' + t('subtitle');
    if (!S.hasProfile && !S.skip) { $app.innerHTML = welcome(); return; }
    var body = { calls: viewCalls, plan: viewPlan, recommendations: viewRec, timeline: viewTimeline, lists: viewLists, settings: viewSettings, own: viewCustom }[S.view]();
    $app.innerHTML = header() + banners() + '<main id="main">' + body + '</main><footer class="mut small">' + esc(t('footer')) + '<br>' + esc(t('credit')) + '</footer>';
    S.flash = null;
  }
  function renderResults() { var el = document.getElementById('results'); if (el) el.innerHTML = resultsHtml(); else render(); syncHash(); }
  function flash(msg) { S.flash = msg; }

  /* ---------- actions ---------- */
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 100);
  }
  function copyText(text, targetId, okMsg) {
    function done() { var el = document.getElementById(targetId); if (el) el.textContent = okMsg; }
    function fallback() { var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove(); if (ok) done(); else { var el = document.getElementById(targetId); if (el) el.textContent = t('copy_manual'); var p = document.getElementById('prompt'); if (p) { p.closest('details').open = true; p.select(); } } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  function importText(text) {
    var obj; S.importErrors = null; S.importWarn = null;
    try { obj = JSON.parse(text); } catch (e) { S.importErrors = [{ path: '', code: 'bad_json', args: { msg: String(e.message).slice(0, 120) } }]; render(); return; }
    var r = G.validateProfile(obj, DATA);
    if (!r.profile) { S.importErrors = r.errors; render(); return; }
    S.profile = r.profile; S.pasteText = ''; if (r.profile.jazyk) S.lang = r.profile.jazyk; save(); S.skip = true;
    flash(t('import_ok') + (r.warnings.length ? ' ' + t('import_warn', { n: r.warnings.length }) : '')); S.view = 'calls'; defaultFilter(); setHash('calls', {}); render();
  }

  function refreshDiff() {
    var seen = lsGet(LS_SEEN); if (!seen) return;
    try { var df = G.diffSnapshots(JSON.parse(seen), G.snapshotOf(DATA)); S.diff = (df.added.length || df.changed.length || df.removed.length) ? df : null; } catch (e) { S.diff = null; }
  }
  function loadData(text) {
    S.dataErrors = null; var obj, merged;
    function fail(list) { S.dataErrors = list; S.dataPaste = text; flash(t('upd_failed')); render(); }
    try { obj = JSON.parse(text); } catch (e) { fail(['Not valid JSON: ' + String(e.message).slice(0, 120)]); return; }
    if (G.isPatch(obj)) { var m = G.mergePatch(DATA, obj); if (m.error) { fail([m.error]); return; } merged = m.data; } else merged = obj;
    var v = G.validateData(merged); if (v.errors.length) { fail(v.errors); return; }
    if (G.daysBetween(BUILTIN.snimek, merged.snimek) < 0) { fail([t('upd_older', { d: merged.snimek, b: BUILTIN.snimek })]); return; }
    DATA = merged; S.dataCustom = { v: merged.verze, d: merged.snimek }; S.dataPaste = ''; lsSet(LS_DATA, JSON.stringify(merged)); refreshDiff();
    flash(t('upd_ok', { v: merged.verze, d: merged.snimek, n: merged.rows.length + merged.programy.length })); render();
  }
  function ensureProfileSaved() { S.profile.jazyk = S.lang; save(); }
  function setStav(id, val) {
    if (!val) delete S.profile.stav[id]; else S.profile.stav[id] = { stav: val, zmena: S.today, poznamka: (S.profile.stav[id] && S.profile.stav[id].poznamka) || '' };
    save();
  }
  function listById(id) { return S.profile.soupisy.filter(function (l) { return l.id === id; })[0]; }
  function shareLink(l) { var obj = { name: l.name, popis: l.popis, q: l.q, ids: l.ids, vyrazene: l.vyrazene }; return location.href.split('#')[0] + '#/lists?s=' + btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_'); }
  function newListId() { var n = 1; while (listById('s' + n)) n++; return 's' + n; }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return; var a = el.getAttribute('data-act'), id = el.getAttribute('data-id');
    var c;
    switch (a) {
      case 'lang': S.lang = el.getAttribute('data-v'); if (S.hasProfile) { S.profile.jazyk = S.lang; save(); } render(); break;
      case 'copyprompt': copyText(G.profilePrompt(DATA, S.lang), 'copied', t('copied')); break;
      case 'copyerr': copyText(errPrompt(), 'copied2', t('copied')); break;
      case 'skipwelcome': S.skip = true; try { sessionStorage.setItem(SS_SKIP, '1'); } catch (x) { /* ignore */ } defaultFilter(); render(); break;
      case 'createprofile': case 'saveprofile': {
        var form = readForm(a === 'createprofile' ? 'wm' : 'ps'); if (!form) break;
        S.profile.role = form.role; S.profile.obory = form.obory; if (form.partneri) S.profile.partneri = form.partneri; S.profile.kapacita = form.kapacita; S.profile.jazyk = S.lang; save(); S.skip = true;
        flash(t('profile_saved')); if (a === 'createprofile') { S.view = 'calls'; setHash('calls', {}); } defaultFilter(); render(); break; }
      case 'importpaste': var ta = document.getElementById('paste-' + id); S.pasteText = ta ? ta.value : ''; importText(S.pasteText); break;
      case 'exportprofile': ensureProfileSaved(); download('profile.json', JSON.stringify(S.profile, null, 2) + '\n'); break;
      case 'resetweights': S.profile.vahy = {}; save(); render(); break;
      case 'copydataprompt': copyText(G.dataPrompt(DATA, S.lang), 'dpcopied', t('copied')); break;
      case 'copydataerr': copyText((S.dataErrors || []).join('\n'), 'dperr', t('copied')); break;
      case 'loaddata': { var dta = document.getElementById('datapaste'); loadData(dta ? dta.value : ''); break; }
      case 'restoredata': lsDel(LS_DATA); DATA = BUILTIN; S.dataCustom = null; S.dataErrors = null; refreshDiff(); flash(t('upd_restored')); render(); break;
      case 'resetall': if (window.confirm(t('confirm_reset'))) { lsDel(LS_PROFILE); S.profile = G.defaultProfile(); S.hasProfile = false; S.skip = false; try { sessionStorage.removeItem(SS_SKIP); } catch (x) { /* ignore */ } location.hash = ''; render(); } break;
      case 'seen': lsSet(LS_SEEN, JSON.stringify(G.snapshotOf(DATA))); S.diff = null; render(); break;
      case 'follow': var i = S.profile.sledovane.indexOf(id); if (i >= 0) S.profile.sledovane.splice(i, 1); else S.profile.sledovane.push(id); save(); render(); break;
      case 'hide': var j = S.profile.skryte.indexOf(id); if (j >= 0) S.profile.skryte.splice(j, 1); else { S.profile.skryte.push(id); var k2 = S.profile.sledovane.indexOf(id); if (k2 >= 0) S.profile.sledovane.splice(k2, 1); } save(); renderResults(); break;
      case 'toggleHidden': S.showHidden = !S.showHidden; render(); syncHash(); break;
      case 'rmf': { var k = el.getAttribute('data-k'), v = el.getAttribute('data-v'); if (k === 'bp' || k === 'hd') S.filter[k] = 0; else if (k === 'q') S.filter.q = ''; else S.filter[k] = S.filter[k].filter(function (x) { return x !== v; }); S.filterDef = false; render(); syncHash(); break; }
      case 'resetfilter': S.filter = G.emptyFilter(); S.filterDef = false; render(); setHash('calls', { f: 1 }); break;
      case 'ics': c = ctx(); var vis = G.visible(c.items, c).items; var pick = vis.filter(function (r) { return S.profile.sledovane.indexOf(r.id) >= 0 || (S.profile.stav[r.id] && (S.profile.stav[r.id].stav === 'napad' || S.profile.stav[r.id].stav === 'psani')); }); download('deadlines.ics', G.ics(pick.length ? pick : vis, S.today, S.lang), 'text/calendar'); break;
      case 'savelist': { var inp = document.getElementById('newlist'), name = inp && inp.value.trim(); if (!name) { if (inp) inp.focus(); break; } S.profile.soupisy.push({ id: newListId(), name: name.slice(0, 120), popis: '', q: { typ: S.filter.typ.slice(), pro: S.filter.pro.slice(), obor: S.filter.obor.slice(), bp: S.filter.bp, hd: S.filter.hd }, ids: [], vyrazene: [] }); save(); flash(t('list_saved')); S.view = 'lists'; setHash('lists', {}); render(); break; }
      case 'deletelist': S.profile.soupisy = S.profile.soupisy.filter(function (l) { return l.id !== id; }); save(); render(); break;
      case 'dropfromlist': { var l = listById(el.getAttribute('data-list')); if (l) { var ix = l.ids.indexOf(id); if (ix >= 0) l.ids.splice(ix, 1); if (l.vyrazene.indexOf(id) < 0) l.vyrazene.push(id); save(); render(); } break; }
      case 'printlist': var pe = document.getElementById('list-' + id); document.body.setAttribute('data-print', id); if (pe) pe.classList.add('print-me'); window.print(); setTimeout(function () { document.body.removeAttribute('data-print'); if (pe) pe.classList.remove('print-me'); }, 500); break;
      case 'sharelist': { var l2 = listById(id), sp = document.getElementById('share-' + id); if (l2 && sp) { var link = shareLink(l2); sp.innerHTML = '<input type="text" readonly value="' + esc(link) + '" aria-label="' + esc(t('share_link')) + '" style="width:100%">'; var inpt = sp.querySelector('input'); inpt.select(); try { if (navigator.clipboard) navigator.clipboard.writeText(link).catch(function () { /* the field is selected for manual copy */ }); } catch (x) { /* ignore */ } } break; }
      case 'exportlist': { var l3 = listById(id); if (l3) download("list-" + G.slug(l3.name) + '.json', JSON.stringify({ soupisy: [l3] }, null, 2) + '\n'); break; }
      case 'acceptshared': { var sh = S.shared; if (sh) { var r = G.validateProfile({ verze: 1, soupisy: [{ id: newListId(), name: sh.name, popis: sh.popis, q: sh.q, ids: sh.ids, vyrazene: sh.vyrazene }] }, DATA); if (r.profile) { S.profile.soupisy.push(r.profile.soupisy[0]); save(); flash(t('list_saved')); } S.shared = null; setHash('lists', {}); render(); } break; }
      case 'delcustom': S.profile.vlastni_vyzvy = S.profile.vlastni_vyzvy.filter(function (r) { return r.id !== id; }); save(); render(); break;
      case 'savecustom': {
        var fd = readCustom(); if (!fd) break; S.customVals = fd; var errs = [];
        var raw = Object.assign({}, fd); ['castka_eur', 'prace_dni'].forEach(function (k) { if (raw[k] === '' || raw[k] !== raw[k]) delete raw[k]; });
        ['start', 'end', 'zdroj', 'stav_text'].forEach(function (k) { if (!raw[k]) delete raw[k]; });
        var o = G.normalizeCustom(raw, DATA, function (p, code, args) { errs.push({ path: p, code: code, args: args }); });
        if (o) { var base = o.id, n = 2; var taken = function (x) { return G.allItems(DATA, S.profile).some(function (r) { return r.id === x; }); }; while (taken(o.id)) o.id = base + '-' + n++; S.profile.vlastni_vyzvy.push(o); save(); S.customErr = null; S.customVals = null; flash(t('custom_saved')); S.view = 'calls'; defaultFilter(); setHash('calls', {}); }
        else S.customErr = errs;
        render(); break; }
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target.closest('[data-chg]'); if (!el) return; var a = el.getAttribute('data-chg'), id = el.getAttribute('data-id');
    switch (a) {
      case 'flt': { var k = el.getAttribute('data-k'), v = el.value; var arr = S.filter[k]; var i = arr.indexOf(v); if (el.checked && i < 0) arr.push(v); if (!el.checked && i >= 0) arr.splice(i, 1); S.filterDef = false; render(); syncHash(); break; }
      case 'fbool': S.filter[el.getAttribute('data-k')] = el.checked ? 1 : 0; S.filterDef = false; render(); syncHash(); break;
      case 'sort': S.profile.razeni = el.value; save(); render(); break;
      case 'stav': setStav(id, el.value); render(); break;
      case 'verdikt': { var h = S.profile.hodnoceni[id] || {}; if (el.value) h.verdikt = el.value; else delete h.verdikt; if (h.verdikt || h.poznamka) S.profile.hodnoceni[id] = h; else delete S.profile.hodnoceni[id]; save(); render(); break; }
      case 'poznamka': { var h2 = S.profile.hodnoceni[id] || {}; if (el.value.trim()) h2.poznamka = el.value.trim(); else delete h2.poznamka; if (h2.verdikt || h2.poznamka) S.profile.hodnoceni[id] = h2; else delete S.profile.hodnoceni[id]; save(); break; }
      case 'pracnost': { var x = parseFloat(el.value); if (x > 0 && x <= 1000) S.profile.pracnost[id] = x; else delete S.profile.pracnost[id]; save(); render(); break; }
      case 'addsoupis': { var l = listById(el.value); if (l && id) { if (l.ids.indexOf(id) < 0) l.ids.push(id); var ix = l.vyrazene.indexOf(id); if (ix >= 0) l.vyrazene.splice(ix, 1); save(); flash(t('added_to_list', { n: l.name })); render(); } break; }
      case 'cap_osoby': S.profile.kapacita.osoby = Math.min(50, Math.max(1, parseFloat(el.value) || 1)); save(); render(); break;
      case 'cap_dni': S.profile.kapacita.dni_tydne = Math.min(5, Math.max(0.5, parseFloat(el.value) || 2)); save(); render(); break;
      case 'plan_add': if (el.value) { setStav(el.value, 'napad'); render(); } break;
      case 'weight': { var kk = el.getAttribute('data-k'), val = parseFloat(el.value); if (isFinite(val) && Math.abs(val) <= 1000) S.profile.vahy[kk] = val; save(); break; }
      case 'importfile': case 'listfile': case 'datafile': {
        var f = el.files && el.files[0]; if (!f) break; var fr = new FileReader();
        fr.onload = function () { if (a === 'importfile') importText(String(fr.result)); else if (a === 'datafile') loadData(String(fr.result)); else importLists(String(fr.result)); }; fr.readAsText(f); break; }
    }
  });
  document.addEventListener('input', function (e) {
    var el = e.target.closest('[data-inp]'); if (!el) return;
    if (el.getAttribute('data-inp') === 'q') { S.filter.q = el.value; S.filterDef = false; var pos = el.selectionStart; renderResults(); }
  });
  function importLists(text) {
    try { var obj = JSON.parse(text); var r = G.validateProfile({ verze: 1, soupisy: (obj.soupisy || []).map(function (l) { return Object.assign({}, l, { id: newListId() + 'x' + Math.random().toString(36).slice(2, 5) }); }) }, DATA); if (!r.profile) { S.importErrors = r.errors; flash(t('import_failed')); render(); return; } r.profile.soupisy.forEach(function (l) { S.profile.soupisy.push(l); }); save(); flash(t('list_saved')); render(); } catch (e) { flash(t('import_failed')); render(); }
  }
  // drag and drop of profile.json anywhere on the page
  ['dragover', 'drop'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (!e.dataTransfer || !e.dataTransfer.types || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return; e.preventDefault(); if (ev === 'drop') { var f = e.dataTransfer.files[0]; if (!f) return; var fr = new FileReader(); fr.onload = function () { importText(String(fr.result)); }; fr.readAsText(f); } }); });
  window.addEventListener('hashchange', function () { applyHash(); render(); });

  /* ---------- start ---------- */
  function init() {
    var rawd = lsGet(LS_DATA);
    if (rawd) { try { var dd = JSON.parse(rawd); if (!G.validateData(dd).errors.length && G.daysBetween(BUILTIN.snimek, dd.snimek) >= 0) { DATA = dd; S.dataCustom = { v: dd.verze, d: dd.snimek }; } else lsDel(LS_DATA); } catch (e) { lsDel(LS_DATA); } }
    load();
    var nav = (navigator.language || 'en').toLowerCase();
    S.lang = S.profile.jazyk || (nav.indexOf('cs') === 0 || nav.indexOf('sk') === 0 ? 'cs' : 'en');
    var qs = parseHash(); if (qs.p.dnes && /^\d{4}-\d{2}-\d{2}$/.test(qs.p.dnes)) S.today = qs.p.dnes; else if (/[?&]dnes=(\d{4}-\d{2}-\d{2})/.test(location.search)) S.today = RegExp.$1;
    if (/[?&]lang=(cs|en)/.test(location.search)) S.lang = RegExp.$1;
    try { S.skip = sessionStorage.getItem(SS_SKIP) === '1'; } catch (e) { S.skip = false; }
    var seen = lsGet(LS_SEEN), cur = G.snapshotOf(DATA);
    if (!seen) lsSet(LS_SEEN, JSON.stringify(cur)); else { try { var old = JSON.parse(seen); if (old.verze !== cur.verze || old.snimek !== cur.snimek) S.diff = G.diffSnapshots(old, cur); } catch (e) { lsSet(LS_SEEN, JSON.stringify(cur)); } }
    applyHash(); render();
  }
  window.GRANTY_APP = { state: S, render: render };
  init();
})();
