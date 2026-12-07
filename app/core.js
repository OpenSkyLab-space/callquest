/* Granty přehled / Grant overview: core logic. No DOM, no network. Works in the browser (window.GRANTY) and in Node (tests). */
(function (root) {
  'use strict';
  var G = {};
  G.PROFILE_VERSION = 1;
  G.STAVY = ['napad', 'psani', 'podano', 'prijato', 'zamitnuto', 'nepodano'];
  G.VERDIKTY = ['A', 'B', 'C', 'D'];
  G.RAZENI = ['termin', 'eurden', 'uspesnost', 'nazev', 'skore'];
  G.FRESH_DAYS = 30;
  G.TOL_REL = 0.1; G.TOL_ABS = 0.5; // a shortfall up to 10 % of the work, or half a day, still counts as tight, not as impossible
  G.shortTol = function (days) { return Math.max(G.TOL_ABS, G.TOL_REL * days); };
  G.MIN_ROZHODNUTO = 5; // below this many decided applications the own success rate is flagged as unreliable

  G.DEFAULT_WEIGHTS = {
    role_match: 30, role_miss: -40, obor_vse: 10, obor_match: 25, obor_miss: -30,
    partner_none: 15, partner_have: 10, partner_miss: -25,
    kapacita_ok: 10, kapacita_short: -30, uspesnost_good: 5, odhad: -5, uzavreno: -100
  };

  /* ---------- dates ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  G.todayStr = function (override) {
    if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
    var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  G.dayNum = function (s) { var p = String(s).split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); };
  G.fromDayNum = function (n) { var d = new Date(n * 86400000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  G.daysBetween = function (a, b) { return G.dayNum(b) - G.dayNum(a); };
  G.addDays = function (s, n) { return G.fromDayNum(G.dayNum(s) + n); };
  G.mondayOf = function (s) { var n = G.dayNum(s); var wd = (n + 3) % 7; /* 1970-01-01 = Thursday */ return G.fromDayNum(n - wd); };
  G.fmtDate = function (s, lang) {
    if (!s) return ''; var p = s.split('-');
    return lang === 'en' ? p[0] + '-' + p[1] + '-' + p[2] : (+p[2]) + '. ' + (+p[1]) + '. ' + p[0];
  };
  G.nextDeadline = function (r, today) {
    if (!r.end) return null;
    var c = [r.end].concat(r.more || []).filter(Boolean).sort();
    for (var i = 0; i < c.length; i++) if (c[i] >= today) return c[i];
    return null;
  };

  /* ---------- text ---------- */
  G.norm = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  G.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  G.slug = function (s) { return G.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'vyzva'; };
  G.list = function (r, k) { return Array.isArray(r[k]) ? r[k].filter(function (x) { return typeof x === 'string'; }) : []; };
  function inter(a, b) { return a.some(function (x) { return b.indexOf(x) >= 0; }); }

  /* ---------- dictionary ---------- */
  G.dict = function (data, profile, lang) {
    var base = (data.slovnik && (data.slovnik[lang] || data.slovnik.cs)) || {};
    var out = {};
    ['typ', 'pro', 'obory', 'partner'].forEach(function (k) {
      out[k] = Object.assign({}, base[k] || {});
      var extra = (profile && profile.stitky && profile.stitky[k]) || {};
      Object.keys(extra).forEach(function (key) {
        var v = extra[key]; out[k][key] = typeof v === 'string' ? v : (v && (v[lang] || v.cs || v.en)) || key;
      });
    });
    return out;
  };

  /* ---------- items ---------- */
  G.allItems = function (data, profile) {
    var items = [];
    (data.rows || []).forEach(function (r) { items.push(Object.assign({ _src: 'data' }, r)); });
    (data.programy || []).forEach(function (r) { items.push(Object.assign({ _src: 'data' }, r)); });
    ((profile && profile.vlastni_vyzvy) || []).forEach(function (r) { items.push(Object.assign({}, r, { _src: 'vlastni', vlastni: true })); });
    var seen = {}; return items.filter(function (r) { if (seen[r.id]) return false; seen[r.id] = 1; return true; });
  };
  G.isExpired = function (r, today) { return !!r.end && G.nextDeadline(r, today) === null; };
  G.isClosed = function (r) { return r.stav_vyzvy === 'uzavreno' || r.stav_vyzvy === 'ukonceno'; };
  G.workDays = function (r, profile) {
    var o = profile && profile.pracnost && profile.pracnost[r.id];
    if (typeof o === 'number' && o > 0) return o;
    return typeof r.prace_dni === 'number' && r.prace_dni > 0 ? r.prace_dni : null;
  };
  G.eurPerDay = function (r, profile) {
    var d = G.workDays(r, profile); if (!r.castka_eur || !d) return null; return Math.round(r.castka_eur / d);
  };
  G.successRate = function (r, own) {
    if (own && own.rate !== null && own.n >= G.MIN_ROZHODNUTO) return own.rate;
    return typeof r.uspesnost === 'number' ? r.uspesnost : null;
  };
  G.expectedEurPerDay = function (r, profile, own) {
    var e = G.eurPerDay(r, profile), s = G.successRate(r, own); if (e === null || s === null) return null; return Math.round(e * s);
  };
  G.fresh = function (r, today) {
    if (!r.overeno) return { stale: true, age: null };
    var age = G.daysBetween(r.overeno, today); return { stale: age > G.FRESH_DAYS, age: age };
  };

  /* ---------- filters (port of the original filter logic) ---------- */
  G.emptyFilter = function () { return { typ: [], pro: [], obor: [], bp: 0, hd: 0, q: '' }; };
  G.filterOn = function (f) { return !!(f.typ.length || f.pro.length || f.obor.length || f.bp || f.hd || (f.q && f.q.trim())); };
  G.match = function (r, f) {
    var t = G.list(r, 'typ'), p = G.list(r, 'pro'), o = G.list(r, 'obory');
    if (f.typ.length && t.length && !inter(f.typ, t)) return false;
    if (f.pro.length && p.length && !inter(f.pro, p)) return false;
    if (f.obor.length && o.length && o.indexOf('vse') < 0 && !inter(f.obor, o)) return false; // "vse" fits every field filter
    if (f.bp && G.list(r, 'partner').length) return false;
    if (f.hd && (G.isClosed(r) || (r._own_verdikt === 'D'))) return false;
    return true;
  };
  G.searchHaystack = function (r, dict, profile) {
    var parts = [r.name, r.stav_text, r.label, r.sekce, r.castka_pozn, r.id];
    ['typ', 'pro', 'obory', 'partner'].forEach(function (k) {
      G.list(r, k).forEach(function (v) { parts.push((dict[k] && dict[k][v]) || v); });
    });
    var h = profile && profile.hodnoceni && profile.hodnoceni[r.id]; if (h && h.poznamka) parts.push(h.poznamka);
    var s = profile && profile.stav && profile.stav[r.id]; if (s && s.poznamka) parts.push(s.poznamka);
    return G.norm(parts.filter(Boolean).join(' '));
  };
  G.searchMatch = function (hay, q) {
    var toks = G.norm(q).split(/\s+/).filter(Boolean);
    return toks.every(function (t) { return hay.indexOf(t) >= 0; });
  };
  G.highlight = function (text, q) {
    var toks = G.norm(q).split(/\s+/).filter(Boolean); text = String(text == null ? '' : text);
    if (!toks.length) return G.esc(text);
    var low = G.norm(text), mask = new Array(text.length).fill(false);
    // normalize() can change length for some characters; only highlight when lengths agree
    if (low.length !== text.length) return G.esc(text);
    toks.forEach(function (t) { var i = -1; while ((i = low.indexOf(t, i + 1)) >= 0) for (var j = 0; j < t.length; j++) mask[i + j] = true; });
    var out = '', open = false;
    for (var i = 0; i < text.length; i++) {
      if (mask[i] && !open) { out += '<mark>'; open = true; }
      if (!mask[i] && open) { out += '</mark>'; open = false; }
      out += G.esc(text[i]);
    }
    return open ? out + '</mark>' : out;
  };
  // decides what the table shows and why the rest is hidden; returns arrays plus counts for the status line
  G.visible = function (items, ctx) {
    var f = ctx.filter, profile = ctx.profile, today = ctx.today, showHidden = !!ctx.showHidden;
    var skryte = {}; (profile.skryte || []).forEach(function (id) { skryte[id] = 1; });
    var st = { all: items.length, shown: 0, flt: 0, hid: 0, exp: 0, srch: 0 };
    var out = [];
    items.forEach(function (r) {
      var h = (profile.hodnoceni && profile.hodnoceni[r.id]) || {};
      r._own_verdikt = h.verdikt || null;
      if (showHidden) { if (skryte[r.id]) { st.shown++; out.push(r); } return; }
      if (skryte[r.id]) { st.hid++; return; }
      if (G.isExpired(r, today)) { st.exp++; return; }
      if (!G.match(r, f)) { st.flt++; return; }
      if (f.q && f.q.trim() && !G.searchMatch(G.searchHaystack(r, ctx.dict, profile), f.q)) { st.srch++; return; }
      st.shown++; out.push(r);
    });
    return { items: out, stat: st };
  };
  G.sortItems = function (arr, mode, ctx) {
    var today = ctx.today, profile = ctx.profile, own = ctx.own;
    function nd(r) { return G.nextDeadline(r, today); }
    var cmp = {
      termin: function (a, b) { var x = nd(a), y = nd(b); if (x === y) return a.name.localeCompare(b.name); if (x === null) return 1; if (y === null) return -1; return x < y ? -1 : 1; },
      eurden: function (a, b) { var x = G.expectedEurPerDay(a, profile, own), y = G.expectedEurPerDay(b, profile, own); x = x === null ? -1 : x; y = y === null ? -1 : y; return y - x || a.name.localeCompare(b.name); },
      uspesnost: function (a, b) { var x = G.successRate(a, own), y = G.successRate(b, own); x = x === null ? -1 : x; y = y === null ? -1 : y; return y - x || a.name.localeCompare(b.name); },
      nazev: function (a, b) { return a.name.localeCompare(b.name); },
      skore: function (a, b) { return (ctx.scores[b.id] ? ctx.scores[b.id].total : -999) - (ctx.scores[a.id] ? ctx.scores[a.id].total : -999) || a.name.localeCompare(b.name); }
    };
    return arr.slice().sort(cmp[mode] || cmp.termin);
  };

  /* ---------- own statistics ---------- */
  G.ownStats = function (items, profile) {
    var byId = {}; items.forEach(function (r) { byId[r.id] = r; });
    var st = profile.stav || {}, acc = 0, rej = 0, sub = 0, eur = 0, days = 0;
    Object.keys(st).forEach(function (id) {
      var s = st[id] && st[id].stav, r = byId[id]; if (!r) return;
      if (s === 'podano') sub++;
      if (s === 'prijato' || s === 'zamitnuto') {
        if (s === 'prijato') { acc++; eur += r.castka_eur || 0; } else rej++;
        days += G.workDays(r, profile) || 0;
      }
    });
    var n = acc + rej;
    return { prijato: acc, zamitnuto: rej, podano: sub, n: n, rate: n ? acc / n : null, reliable: n >= G.MIN_ROZHODNUTO, eur: eur, dny: days, eurDen: days ? Math.round(eur / days) : null };
  };

  /* ---------- planner and capacity ---------- */
  G.capacity = function (profile) { var k = profile.kapacita || {}; return (k.osoby || 1) * (k.dni_tydne || 2); };
  G.plannedItems = function (items, profile, today) {
    var skryte = {}; (profile.skryte || []).forEach(function (id) { skryte[id] = 1; });
    var follow = {}; (profile.sledovane || []).forEach(function (id) { follow[id] = 1; });
    var out = [];
    items.forEach(function (r) {
      if (skryte[r.id]) return;
      var s = profile.stav && profile.stav[r.id] && profile.stav[r.id].stav;
      var picked = s === 'napad' || s === 'psani';
      var done = s === 'podano' || s === 'prijato' || s === 'zamitnuto' || s === 'nepodano';
      if (done || !(picked || (follow[r.id] && !s))) return;
      var dl = G.nextDeadline(r, today); if (!dl) return;
      var days = G.workDays(r, profile); if (!days) return;
      out.push({ r: r, deadline: dl, days: days, estimated: !!r.est, stav: s || null });
    });
    out.sort(function (a, b) { return a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0; });
    return out;
  };
  G.plan = function (items, profile, today) {
    var cap = G.capacity(profile), perCalDay = cap / 7;
    var pl = G.plannedItems(items, profile, today);
    var weeks = {}, w0 = G.mondayOf(today);
    var res = pl.map(function (p) {
      var needCal = Math.ceil(p.days / perCalDay);                 // calendar days of work at full capacity
      var avail = G.daysBetween(today, p.deadline);
      var latest = G.addDays(p.deadline, -needCal);
      var late = latest < today;
      var from = late ? today : latest;
      var start = G.dayNum(from), end = G.dayNum(p.deadline);
      var span = Math.max(1, end - start + 1);
      for (var d = start; d <= end; d++) {
        var wk = G.mondayOf(G.fromDayNum(d)); weeks[wk] = (weeks[wk] || 0) + p.days / span;
      }
      var shortBy = late ? Math.max(0, Math.round((p.days - avail * perCalDay) * 10) / 10) : 0;
      return Object.assign({}, p, { latest: latest, late: late, availDays: avail, needCal: needCal, shortBy: shortBy, tight: late && shortBy <= G.shortTol(p.days), hard: late && shortBy > G.shortTol(p.days) });
    });
    var keys = Object.keys(weeks).sort();
    var wk = [], overloaded = [];
    if (keys.length) {
      for (var d = G.dayNum(w0); d <= G.dayNum(keys[keys.length - 1]); d += 7) {
        var k = G.fromDayNum(d), load = Math.round((weeks[k] || 0) * 10) / 10;
        var over = load > cap * (1 + G.TOL_REL) + 0.05; wk.push({ week: k, load: load, over: over, ends: res.filter(function (p) { return G.mondayOf(p.deadline) === k; }).map(function (p) { return p.r.id; }) });
      }
      wk.forEach(function (x) { if (x.over) overloaded.push(x.week); });
    }
    // overlap groups: consecutive overloaded weeks and which calls are active in them
    var groups = [], cur = null;
    wk.forEach(function (x) {
      if (x.over) {
        var ids = res.filter(function (p) { var s = p.late ? today : p.latest; return G.mondayOf(p.deadline) >= x.week && G.mondayOf(s) <= x.week; }).map(function (p) { return p.r.id; });
        if (cur && G.daysBetween(cur.to, x.week) === 7) { cur.to = x.week; cur.peak = Math.max(cur.peak, x.load); ids.forEach(function (i) { if (cur.ids.indexOf(i) < 0) cur.ids.push(i); }); }
        else { cur = { from: x.week, to: x.week, peak: x.load, ids: ids }; groups.push(cur); }
      }
    });
    return { cap: cap, items: res, weeks: wk, groups: groups, today: today };
  };

  /* ---------- explainable score ---------- */
  // Returns { total, parts:[{key, pts, args}] }. Only profile and data enter the score; there is no hidden component.
  G.score = function (r, profile, ctx) {
    var W = Object.assign({}, G.DEFAULT_WEIGHTS, profile.vahy || {}), parts = [], today = ctx.today;
    function add(key, pts, args) { if (pts) parts.push({ key: key, pts: pts, args: args || {} }); else parts.push({ key: key, pts: 0, args: args || {} }); }
    if (G.isClosed(r)) { add('uzavreno', W.uzavreno); }
    var pro = G.list(r, 'pro'), roles = profile.role || [];
    if (roles.length) {
      if (!pro.length) add('role_any', 0);
      else { var hit = pro.filter(function (x) { return roles.indexOf(x) >= 0; }); if (hit.length) add('role_match', W.role_match, { v: hit }); else add('role_miss', W.role_miss, { v: pro }); }
    }
    var ob = G.list(r, 'obory'), mine = profile.obory || [];
    if (mine.length) {
      if (ob.indexOf('vse') >= 0 || !ob.length) add('obor_vse', W.obor_vse);
      else { var oh = ob.filter(function (x) { return mine.indexOf(x) >= 0; }); if (oh.length) add('obor_match', W.obor_match, { v: oh }); else add('obor_miss', W.obor_miss, { v: ob }); }
    }
    var pa = G.list(r, 'partner'), have = profile.partneri || [];
    if (!pa.length) add('partner_none', W.partner_none);
    else {
      var missing = pa.filter(function (x) { return have.indexOf(x) < 0; });
      if (!missing.length) add('partner_have', W.partner_have, { v: pa }); else add('partner_miss', W.partner_miss, { v: missing });
    }
    var dl = G.nextDeadline(r, today), days = G.workDays(r, profile);
    if (dl && days) {
      var avail = G.daysBetween(today, dl) * G.capacity(profile) / 7;
      if (days <= avail + G.shortTol(days)) add('kapacita_ok', W.kapacita_ok, { need: days, have: Math.floor(avail) });
      else add('kapacita_short', W.kapacita_short, { need: days, have: Math.floor(avail) });
    }
    var sr = typeof r.uspesnost === 'number' ? r.uspesnost : null;
    if (sr !== null && sr >= 0.2) add('uspesnost_good', W.uspesnost_good, { v: Math.round(sr * 100) });
    if (r.est) add('odhad', W.odhad);
    var total = parts.reduce(function (a, p) { return a + p.pts; }, 0);
    return { total: total, parts: parts };
  };

  /* ---------- what changed since the last visit ---------- */
  G.fingerprint = function (r) { return [r.start, r.end, r.label, r.stav_vyzvy, r.stav_text, (r.more || []).join(',')].join('|'); };
  G.snapshotOf = function (data) { var m = {}; (data.rows || []).concat(data.programy || []).forEach(function (r) { m[r.id] = G.fingerprint(r); }); return { verze: data.verze, snimek: data.snimek, items: m }; };
  G.diffSnapshots = function (old, cur) {
    var add = [], chg = [], rem = [];
    Object.keys(cur.items).forEach(function (id) { if (!(id in old.items)) add.push(id); else if (old.items[id] !== cur.items[id]) chg.push(id); });
    Object.keys(old.items).forEach(function (id) { if (!(id in cur.items)) rem.push(id); });
    return { added: add, changed: chg, removed: rem };
  };

  /* ---------- calendar export ---------- */
  G.ics = function (items, today, lang) {
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Granty prehled//EN', 'CALSCALE:GREGORIAN'];
    function f(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
    items.forEach(function (r) {
      var dl = G.nextDeadline(r, today); if (!dl) return;
      var d = dl.replace(/-/g, ''), nx = G.addDays(dl, 1).replace(/-/g, '');
      L.push('BEGIN:VEVENT', 'UID:' + r.id + '-' + d + '@granty-prehled', 'DTSTAMP:' + today.replace(/-/g, '') + 'T000000Z', 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + nx,
        'SUMMARY:' + f((lang === 'en' ? 'Deadline: ' : 'Uzávěrka: ') + r.name + (r.est ? (lang === 'en' ? ' (estimate)' : ' (odhad)') : '')),
        'DESCRIPTION:' + f((r.stav_text || '') + (r.zdroj ? '\n' + r.zdroj : '')), 'END:VEVENT');
    });
    L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n';
  };

  /* ---------- profile validation ---------- */
  // Returns { profile, errors:[{path, code, args}], warnings:[...] }. Errors make the import fail; warnings are dropped values.
  G.validateProfile = function (obj, data, opts) {
    var errors = [], warnings = [], dictAll = (data.slovnik && data.slovnik.cs) || {};
    function err(path, code, args) { errors.push({ path: path, code: code, args: args || {} }); }
    function warn(path, code, args) { warnings.push({ path: path, code: code, args: args || {} }); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { err('', 'not_object'); return { profile: null, errors: errors, warnings: warnings }; }
    var p = G.defaultProfile();
    if (obj.verze === undefined) warn('verze', 'no_version'); else if (typeof obj.verze !== 'number') err('verze', 'type_number');
    else if (obj.verze > G.PROFILE_VERSION) err('verze', 'newer_version', { max: G.PROFILE_VERSION });
    var known = Object.keys(p).concat(['_poznamka']);
    Object.keys(obj).forEach(function (k) { if (known.indexOf(k) < 0) warn(k, 'unknown_key'); });
    if (obj.jazyk !== undefined && obj.jazyk !== null) { if (obj.jazyk === 'cs' || obj.jazyk === 'en') p.jazyk = obj.jazyk; else err('jazyk', 'enum', { allowed: ['cs', 'en'] }); }
    var extra = {}; ['typ', 'pro', 'obory', 'partner'].forEach(function (k) { extra[k] = (obj.stitky && obj.stitky[k]) || {}; });
    if (obj.stitky !== undefined) {
      if (typeof obj.stitky !== 'object' || obj.stitky === null || Array.isArray(obj.stitky)) err('stitky', 'type_object');
      else { Object.keys(obj.stitky).forEach(function (k) { if (['typ', 'pro', 'obory', 'partner'].indexOf(k) < 0) warn('stitky.' + k, 'unknown_key'); else if (typeof obj.stitky[k] !== 'object' || obj.stitky[k] === null || Array.isArray(obj.stitky[k])) err('stitky.' + k, 'type_object'); }); if (!errors.length) p.stitky = obj.stitky; }
    }
    function allowed(cat) { return Object.keys(dictAll[cat] || {}).concat(Object.keys(extra[cat] && typeof extra[cat] === 'object' ? extra[cat] : {})); }
    function enumList(key, cat, target) {
      if (obj[key] === undefined) return;
      if (!Array.isArray(obj[key])) { err(key, 'type_array'); return; }
      var ok = allowed(cat);
      obj[key].forEach(function (v, i) { if (typeof v !== 'string') err(key + '[' + i + ']', 'type_string'); else if (ok.indexOf(v) < 0) err(key + '[' + i + ']', 'enum', { allowed: ok, got: v }); else target.push(v); });
    }
    enumList('role', 'pro', p.role); enumList('obory', 'obory', p.obory); enumList('partneri', 'partner', p.partneri);
    var ids = {}; G.allItems(data, { vlastni_vyzvy: Array.isArray(obj.vlastni_vyzvy) ? obj.vlastni_vyzvy.filter(function (x) { return x && typeof x.id === 'string'; }) : [] }).forEach(function (r) { ids[r.id] = 1; });
    function idList(key, target) {
      if (obj[key] === undefined) return;
      if (!Array.isArray(obj[key])) { err(key, 'type_array'); return; }
      obj[key].forEach(function (v, i) { if (typeof v !== 'string') err(key + '[' + i + ']', 'type_string'); else if (!ids[v]) warn(key + '[' + i + ']', 'unknown_id', { id: v }); else target.push(v); });
    }
    idList('skryte', p.skryte); idList('sledovane', p.sledovane);
    if (obj.kapacita !== undefined) {
      var k = obj.kapacita;
      if (!k || typeof k !== 'object' || Array.isArray(k)) err('kapacita', 'type_object');
      else {
        if (k.osoby !== undefined) { if (typeof k.osoby === 'number' && k.osoby >= 1 && k.osoby <= 50 && Number.isFinite(k.osoby)) p.kapacita.osoby = k.osoby; else err('kapacita.osoby', 'range', { min: 1, max: 50 }); }
        if (k.dni_tydne !== undefined) { if (typeof k.dni_tydne === 'number' && k.dni_tydne > 0 && k.dni_tydne <= 5) p.kapacita.dni_tydne = k.dni_tydne; else err('kapacita.dni_tydne', 'range', { min: 0.5, max: 5 }); }
      }
    }
    if (obj.razeni !== undefined) { if (G.RAZENI.indexOf(obj.razeni) >= 0) p.razeni = obj.razeni; else err('razeni', 'enum', { allowed: G.RAZENI }); }
    if (obj.hodnoceni !== undefined) {
      if (!obj.hodnoceni || typeof obj.hodnoceni !== 'object' || Array.isArray(obj.hodnoceni)) err('hodnoceni', 'type_object');
      else Object.keys(obj.hodnoceni).forEach(function (id) {
        var h = obj.hodnoceni[id]; if (!ids[id]) { warn('hodnoceni.' + id, 'unknown_id', { id: id }); return; }
        if (!h || typeof h !== 'object') { err('hodnoceni.' + id, 'type_object'); return; }
        var o = {};
        if (h.verdikt !== undefined && h.verdikt !== null && h.verdikt !== '') { if (G.VERDIKTY.indexOf(h.verdikt) >= 0) o.verdikt = h.verdikt; else err('hodnoceni.' + id + '.verdikt', 'enum', { allowed: G.VERDIKTY }); }
        if (h.poznamka !== undefined) { if (typeof h.poznamka === 'string') o.poznamka = h.poznamka.slice(0, 2000); else err('hodnoceni.' + id + '.poznamka', 'type_string'); }
        p.hodnoceni[id] = o;
      });
    }
    if (obj.pracnost !== undefined) {
      if (!obj.pracnost || typeof obj.pracnost !== 'object' || Array.isArray(obj.pracnost)) err('pracnost', 'type_object');
      else Object.keys(obj.pracnost).forEach(function (id) { var v = obj.pracnost[id]; if (!ids[id]) warn('pracnost.' + id, 'unknown_id', { id: id }); else if (typeof v === 'number' && v > 0 && v <= 1000) p.pracnost[id] = v; else err('pracnost.' + id, 'range', { min: 0.5, max: 1000 }); });
    }
    if (obj.stav !== undefined) {
      if (!obj.stav || typeof obj.stav !== 'object' || Array.isArray(obj.stav)) err('stav', 'type_object');
      else Object.keys(obj.stav).forEach(function (id) {
        var s = obj.stav[id]; if (!ids[id]) { warn('stav.' + id, 'unknown_id', { id: id }); return; }
        if (!s || typeof s !== 'object') { err('stav.' + id, 'type_object'); return; }
        if (G.STAVY.indexOf(s.stav) < 0) { err('stav.' + id + '.stav', 'enum', { allowed: G.STAVY }); return; }
        var o = { stav: s.stav };
        if (s.zmena !== undefined) { if (typeof s.zmena === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.zmena)) o.zmena = s.zmena; else err('stav.' + id + '.zmena', 'date'); }
        if (s.poznamka !== undefined) { if (typeof s.poznamka === 'string') o.poznamka = s.poznamka.slice(0, 2000); else err('stav.' + id + '.poznamka', 'type_string'); }
        p.stav[id] = o;
      });
    }
    if (obj.vahy !== undefined) {
      if (!obj.vahy || typeof obj.vahy !== 'object' || Array.isArray(obj.vahy)) err('vahy', 'type_object');
      else Object.keys(obj.vahy).forEach(function (k) { if (!(k in G.DEFAULT_WEIGHTS)) warn('vahy.' + k, 'unknown_key'); else if (typeof obj.vahy[k] !== 'number' || !Number.isFinite(obj.vahy[k]) || Math.abs(obj.vahy[k]) > 1000) err('vahy.' + k, 'range', { min: -1000, max: 1000 }); else p.vahy[k] = obj.vahy[k]; });
    }
    if (obj.vlastni_vyzvy !== undefined) {
      if (!Array.isArray(obj.vlastni_vyzvy)) err('vlastni_vyzvy', 'type_array');
      else obj.vlastni_vyzvy.forEach(function (r, i) {
        var base = 'vlastni_vyzvy[' + i + ']';
        if (!r || typeof r !== 'object') { err(base, 'type_object'); return; }
        var o = G.normalizeCustom(r, data, function (path, code, args) { err(base + '.' + path, code, args); });
        if (o) p.vlastni_vyzvy.push(o);
      });
    }
    if (obj.soupisy !== undefined) {
      if (!Array.isArray(obj.soupisy)) err('soupisy', 'type_array');
      else obj.soupisy.forEach(function (l, i) {
        var base = 'soupisy[' + i + ']';
        if (!l || typeof l !== 'object') { err(base, 'type_object'); return; }
        if (typeof l.name !== 'string' || !l.name.trim()) { err(base + '.name', 'required'); return; }
        var q = l.q || {}, o = { id: typeof l.id === 'string' && l.id ? l.id : 's' + (i + 1), name: l.name.slice(0, 120), popis: typeof l.popis === 'string' ? l.popis.slice(0, 500) : '', q: { typ: [], pro: [], obor: [], bp: q.bp ? 1 : 0, hd: q.hd ? 1 : 0 }, ids: [], vyrazene: [] };
        [['typ', 'typ'], ['pro', 'pro'], ['obor', 'obory']].forEach(function (pair) {
          (Array.isArray(q[pair[0]]) ? q[pair[0]] : []).forEach(function (v, j) { if (typeof v !== 'string') err(base + '.q.' + pair[0] + '[' + j + ']', 'type_string'); else if (allowed(pair[1]).indexOf(v) < 0) err(base + '.q.' + pair[0] + '[' + j + ']', 'enum', { allowed: allowed(pair[1]), got: v }); else o.q[pair[0]].push(v); });
        });
        ['ids', 'vyrazene'].forEach(function (key) { (Array.isArray(l[key]) ? l[key] : []).forEach(function (v, j) { if (typeof v !== 'string') err(base + '.' + key + '[' + j + ']', 'type_string'); else if (!ids[v]) warn(base + '.' + key + '[' + j + ']', 'unknown_id', { id: v }); else o[key].push(v); }); });
        p.soupisy.push(o);
      });
    }
    return { profile: errors.length ? null : p, errors: errors, warnings: warnings };
  };
  G.defaultProfile = function () {
    return { verze: G.PROFILE_VERSION, jazyk: null, role: [], obory: [], partneri: [], kapacita: { osoby: 1, dni_tydne: 2 }, razeni: 'termin', stitky: {}, skryte: [], sledovane: [], hodnoceni: {}, pracnost: {}, stav: {}, vlastni_vyzvy: [], soupisy: [], vahy: {} };
  };
  // normalizes one user-added call; `err(path, code, args)` is called for each problem, returns the clean object or null
  G.normalizeCustom = function (r, data, err) {
    var o = { id: '', name: '', group: 'mekke' }, bad = false, dictAll = (data.slovnik && data.slovnik.cs) || {};
    function e(p, c, a) { bad = true; err(p, c, a); }
    if (typeof r.name !== 'string' || !r.name.trim()) e('name', 'required'); else o.name = r.name.trim().slice(0, 160);
    o.id = typeof r.id === 'string' && /^[a-z0-9][a-z0-9-]{0,60}$/.test(r.id) ? r.id : 'vlastni-' + G.slug(o.name);
    if (r.group === 'veda' || r.group === 'mekke') o.group = r.group;
    ['start', 'end'].forEach(function (k) { if (r[k] !== undefined && r[k] !== null && r[k] !== '') { if (typeof r[k] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r[k]) && !isNaN(G.dayNum(r[k]))) o[k] = r[k]; else e(k, 'date'); } });
    if (o.end && !o.start) o.start = o.end;
    if (o.start && o.end && o.start > o.end) e('end', 'date_order');
    if (r.est) o.est = true;
    if (typeof r.label === 'string' && r.label) o.label = r.label.slice(0, 80);
    if (typeof r.zdroj === 'string' && r.zdroj) { if (/^https?:\/\//i.test(r.zdroj)) o.zdroj = r.zdroj.slice(0, 500); else e('zdroj', 'url'); }
    ['castka_eur', 'prace_dni'].forEach(function (k) { if (r[k] !== undefined && r[k] !== null && r[k] !== '') { if (typeof r[k] === 'number' && r[k] > 0 && Number.isFinite(r[k])) o[k] = r[k]; else e(k, 'range', { min: 0 }); } });
    if (r.uspesnost !== undefined && r.uspesnost !== null && r.uspesnost !== '') { if (typeof r.uspesnost === 'number' && r.uspesnost >= 0 && r.uspesnost <= 1) o.uspesnost = r.uspesnost; else e('uspesnost', 'range', { min: 0, max: 1 }); }
    if (typeof r.stav_text === 'string') o.stav_text = r.stav_text.slice(0, 400);
    o.stav_vyzvy = typeof r.stav_vyzvy === 'string' ? r.stav_vyzvy : (o.end ? 'pevny_termin' : 'bez_terminu');
    [['typ', 'typ'], ['pro', 'pro'], ['obory', 'obory'], ['partner', 'partner']].forEach(function (pair) {
      if (r[pair[0]] === undefined) { o[pair[0]] = []; return; }
      if (!Array.isArray(r[pair[0]])) { e(pair[0], 'type_array'); return; }
      o[pair[0]] = r[pair[0]].filter(function (v) { return typeof v === 'string'; });
    });
    o.overeno = null;
    return bad ? null : o;
  };

  /* ---------- AI prompt for profile setup (the app copies it to the clipboard) ---------- */
  G.profilePrompt = function (data, lang) {
    var d = data.slovnik.cs, en = data.slovnik.en || {}, L = function (cat) { return Object.keys(d[cat]).map(function (k) { return '  - ' + k + ': ' + d[cat][k] + (en[cat] && en[cat][k] ? ' / ' + en[cat][k] : ''); }).join('\n'); };
    var ex = JSON.stringify({ verze: 1, jazyk: lang === 'en' ? 'en' : 'cs', role: ['doktorand'], obory: ['dpz', 'les'], partneri: [], kapacita: { osoby: 2, dni_tydne: 2 }, razeni: 'termin' }, null, 2);
    if (lang === 'en') return 'You help me set up a grant-overview app. Ask me up to eight short questions, one at a time, to learn: my role, my research fields, which partners I already have (company, consortium, foreign partner), how many people write proposals and how many days a week they can spend, what I want to find (stays, research grants, teaching, software, ...), and the amounts that make sense. Then answer ONLY with a JSON file named profile.json and no other text.\n\nAllowed values:\n"role" (my role):\n' + L('pro') + '\n"obory" (fields):\n' + L('obory') + '\n"partneri" (partners I already have):\n' + L('partner') + '\n"razeni": termin | eurden | uspesnost | nazev | skore\n"kapacita": {"osoby": 1-50, "dni_tydne": 0.5-5}\n"jazyk": cs | en\n\nExample of the exact shape (use only keys you are sure about, leave the rest out):\n' + ex + '\n\nDo not invent ids of calls. If I ask for things the profile cannot express, tell me after the JSON in one sentence.';
    return 'Pomoz mi nastavit aplikaci s přehledem grantových výzev. Zeptej se mě nejvýš osmi krátkých otázek, vždy jedné, abys zjistil(a): moji roli, obory, které partnery už mám (podnik, konsorcium, zahraničního partnera), kolik lidí píše žádosti a kolik dní týdně na to mají, co chci hledat (pobyty, výzkumné granty, výuku, software, …) a jaké částky mají smysl. Pak odpověz POUZE souborem JSON pojmenovaným profile.json a žádným dalším textem.\n\nPovolené hodnoty:\n"role" (moje role):\n' + L('pro') + '\n"obory":\n' + L('obory') + '\n"partneri" (partneři, které už mám):\n' + L('partner') + '\n"razeni": termin | eurden | uspesnost | nazev | skore\n"kapacita": {"osoby": 1-50, "dni_tydne": 0.5-5}\n"jazyk": cs | en\n\nPříklad přesného tvaru (použij jen klíče, kterými si jsi jistý(á), ostatní vynech):\n' + ex + '\n\nNevymýšlej id výzev. Když chci něco, co profil neumí, napiš to po JSONu jednou větou.';
  };

  /* ---------- optional: replace or patch the data in the browser (Settings, "Update the data") ---------- */
  var STAV = ['otevreno', 'pevny_termin', 'ohlaseno', 'harmonogram', 'nevyhlaseno', 'prubezne', 'bez_terminu', 'uzavreno', 'ukonceno', 'neovereno'];
  var JISTOTA = ['overeno', 'harmonogram', 'odhad', 'neovereno'];
  var CATS = ['typ', 'pro', 'obory', 'partner'];
  function isDateStr(x) { return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x + 'T00:00:00Z')) && new Date(x + 'T00:00:00Z').toISOString().slice(0, 10) === x; }
  function isHttp(x) { return typeof x === 'string' && /^https?:\/\//i.test(x); }
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  // Same rules as kit/validate.py, plus: links must be http(s). Returns { errors: [text], warnings: [text] }.
  G.validateData = function (d) {
    var errors = [], warnings = [];
    function err(m) { if (errors.length < 60) errors.push(m); }
    if (!isObj(d)) return { errors: ['The file must contain one JSON object.'], warnings: [] };
    ['verze', 'snimek', 'slovnik', 'rows', 'programy'].forEach(function (k) { if (d[k] === undefined) err('missing top-level key ' + k); });
    if (typeof d.verze !== 'string' || !d.verze) err('verze must be a text such as "1.1.0"');
    if (!isDateStr(d.snimek)) err('snimek is not a date (YYYY-MM-DD)');
    if (d.kurz_czk_eur !== undefined && !(typeof d.kurz_czk_eur === 'number' && d.kurz_czk_eur > 0)) err('kurz_czk_eur must be a positive number');
    var sl = isObj(d.slovnik) ? d.slovnik : {};
    ['cs', 'en'].forEach(function (l) { if (!isObj(sl[l])) err('slovnik.' + l + ' missing'); });
    if (!Array.isArray(d.rows) || !Array.isArray(d.programy)) { err('rows and programy must be lists'); return { errors: errors, warnings: warnings }; }
    CATS.forEach(function (c) {
      var a = Object.keys((sl.cs || {})[c] || {}), b = Object.keys((sl.en || {})[c] || {});
      var diff = a.filter(function (k) { return b.indexOf(k) < 0; }).concat(b.filter(function (k) { return a.indexOf(k) < 0; }));
      if (diff.length) err('slovnik ' + c + ': cs and en keys differ: ' + diff.join(', '));
    });
    var ids = {};
    [['rows', d.rows], ['programy', d.programy]].forEach(function (pair) {
      var sec = pair[0];
      pair[1].forEach(function (r, i) {
        if (!isObj(r)) { err(sec + '[' + i + '] is not an object'); return; }
        var w = sec + '[' + i + '] ' + (r.id || '?');
        ['id', 'name', 'stav_vyzvy', 'stav_text'].forEach(function (k) { if (typeof r[k] !== 'string' || !r[k]) err(w + ': missing or empty ' + k); });
        if (r.id !== undefined) { if (ids[r.id]) err(w + ': duplicate id'); ids[r.id] = 1; if (typeof r.id === 'string' && !/^[a-z0-9][a-z0-9-]*$/.test(r.id)) err(w + ': id must be lower case letters, digits, hyphens'); }
        if (STAV.indexOf(r.stav_vyzvy) < 0) err(w + ': bad stav_vyzvy ' + r.stav_vyzvy);
        if (r.jistota !== undefined && r.jistota !== null && JISTOTA.indexOf(r.jistota) < 0) err(w + ': bad jistota');
        ['start', 'end', 'overeno'].forEach(function (k) { if (r[k] !== undefined && r[k] !== null && r[k] !== '' && !isDateStr(r[k])) err(w + ': ' + k + ' is not a date'); });
        if (r.more !== undefined && !Array.isArray(r.more)) err(w + ': more must be a list of dates');
        (Array.isArray(r.more) ? r.more : []).forEach(function (x) { if (!isDateStr(x)) err(w + ': bad date in more'); });
        if (sec === 'rows') {
          if (!r.end) err(w + ': rows need an end date (programmes without a date belong to programy)');
          if (r.start && r.end && r.start > r.end) err(w + ': start after end');
        }
        if (r.zdroj !== undefined && r.zdroj !== null && r.zdroj !== '' && !isHttp(r.zdroj)) err(w + ': zdroj is not an http(s) link');
        if (!r.zdroj) warnings.push(w + ': no source link');
        if (r.uspesnost !== undefined && r.uspesnost !== null) {
          if (typeof r.uspesnost !== 'number' || r.uspesnost < 0 || r.uspesnost > 1) err(w + ': uspesnost must be 0..1');
          if (!r.uspesnost_zdroj) err(w + ': uspesnost needs uspesnost_zdroj');
        }
        ['castka_eur', 'prace_dni'].forEach(function (k) { if (r[k] !== undefined && r[k] !== null && !(typeof r[k] === 'number' && r[k] > 0)) err(w + ': ' + k + ' must be a positive number'); });
        CATS.forEach(function (c) {
          if (r[c] !== undefined && !Array.isArray(r[c])) { err(w + ': ' + c + ' must be a list'); return; }
          (r[c] || []).forEach(function (v) { if (!((sl.cs || {})[c] || {})[v]) err(w + ': label ' + c + '=' + v + ' is not in slovnik'); });
        });
        if (!r.overeno && r.jistota === 'overeno') err(w + ': jistota overeno needs a date overeno');
      });
    });
    if (d.archiv !== undefined && !Array.isArray(d.archiv)) err('archiv must be a list');
    (Array.isArray(d.archiv) ? d.archiv : []).forEach(function (a) {
      ['id', 'name', 'skoncila', 'jak', 'zdroj'].forEach(function (k) { if (!isObj(a) || !a[k]) err('archiv ' + (isObj(a) && a.id || '?') + ': missing ' + k); });
      if (isObj(a) && a.zdroj && !isHttp(a.zdroj)) err('archiv ' + a.id + ': zdroj is not an http(s) link');
      if (isObj(a) && a.skoncila && !isDateStr(a.skoncila)) err('archiv ' + a.id + ': skoncila is not a date');
    });
    return { errors: errors, warnings: warnings };
  };
  // A patch has no "slovnik". It holds only new or changed entries: { snimek, verze?, rows?, programy?, archiv?, odstranit?: [ids] }.
  G.isPatch = function (obj) { return isObj(obj) && obj.slovnik === undefined; };
  // Returns the merged data (a copy) or { error: text }.
  G.mergePatch = function (base, patch) {
    if (!isObj(patch)) return { error: 'The file must contain one JSON object.' };
    var known = ['snimek', 'verze', 'rows', 'programy', 'archiv', 'odstranit'];
    var bad = Object.keys(patch).filter(function (k) { return known.indexOf(k) < 0; });
    if (bad.length) return { error: 'Unknown key in the patch: ' + bad.join(', ') + '. Allowed: ' + known.join(', ') + '.' };
    ['rows', 'programy', 'archiv', 'odstranit'].forEach(function (k) { if (patch[k] !== undefined && !Array.isArray(patch[k])) bad.push(k); });
    if (bad.length) return { error: bad.join(', ') + ' must be a list.' };
    var d = JSON.parse(JSON.stringify(base));
    var drop = {};
    (patch.odstranit || []).forEach(function (id) { drop[id] = 1; });
    (patch.rows || []).concat(patch.programy || [], patch.archiv || []).forEach(function (r) { if (isObj(r) && r.id) drop[r.id] = 1; });
    d.rows = d.rows.filter(function (r) { return !drop[r.id]; }).concat(patch.rows || []);
    d.programy = d.programy.filter(function (r) { return !drop[r.id]; }).concat(patch.programy || []);
    var ar = {}; (patch.archiv || []).forEach(function (a) { if (isObj(a) && a.id) ar[a.id] = 1; });
    d.archiv = (d.archiv || []).filter(function (a) { return !ar[a.id]; }).concat(patch.archiv || []);
    d.rows.sort(function (a, b) { return String(a.end || '').localeCompare(String(b.end || '')); });
    d.snimek = patch.snimek; if (patch.verze !== undefined) d.verze = patch.verze;
    return { data: d };
  };
  // The text the app copies for a chat AI with web search. The AI answers with a patch (see G.mergePatch).
  G.dataPrompt = function (data, lang) {
    var L = function (cat) { return Object.keys(data.slovnik.cs[cat]).join(', '); };
    var shape = '{"snimek":"<today, YYYY-MM-DD>","rows":[ ...complete entries with a deadline ],"programy":[ ...complete entries without a deadline ],"archiv":[{"id":"...","name":"...","skoncila":"YYYY-MM-DD","jak":"one sentence","zdroj":"https://..."}],"odstranit":["ids to remove"]}';
    var rules = 'stav_vyzvy: ' + STAV.join(' | ') + '\njistota: ' + JISTOTA.join(' | ') + '\ntyp: ' + L('typ') + '\npro: ' + L('pro') + '\nobory: ' + L('obory') + '\npartner: ' + L('partner');
    if (lang === 'en') return 'I attach my current grant data file calls.json (paste it below if you cannot attach files). Using web search, check at the providers\' own pages every call that has a deadline within the next three months, every announced or estimated call, and look for new calls that fit the Czech research environment. Never invent or guess a date, an amount or a success rate; when you cannot verify something, leave that entry out. Answer ONLY with one JSON object of this shape and no other text:\n' + shape + '\nInclude only entries that are new or changed, and copy the structure of the existing entries exactly (id, name, stav_vyzvy, stav_text as one sentence, jistota, overeno = today, zdroj, and the other fields they have). Allowed values:\n' + rules + '\nAfter the JSON, list in a few words the entries you could not verify.';
    return 'Přikládám svůj aktuální soubor s daty výzev calls.json (když nejde přiložit, vložím ho níže). Pomocí vyhledávání na webu ověř na stránkách poskytovatelů každou výzvu s termínem v příštích třech měsících, každou ohlášenou nebo odhadovanou výzvu a najdi nové výzvy, které se hodí pro české výzkumné prostředí. Nikdy nevymýšlej ani neodhaduj datum, částku ani úspěšnost; co neověříš, vynech. Odpověz POUZE jedním objektem JSON tohoto tvaru a žádným dalším textem:\n' + shape + '\nUveď jen nové nebo změněné položky a přesně zachovej strukturu stávajících (id, name, stav_vyzvy, stav_text jako jedna věta, jistota, overeno = dnešek, zdroj a další pole, která mají). Povolené hodnoty:\n' + rules + '\nZa JSON jedním řádkem vypiš položky, které se ti nepodařilo ověřit.';
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = G; else root.GRANTY = G;
})(typeof window !== 'undefined' ? window : globalThis);
