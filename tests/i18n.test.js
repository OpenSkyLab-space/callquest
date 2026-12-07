// Every text key exists in both languages and every key used in ui.js is defined. Usage: node tests/i18n.test.js
const fs = require('fs'), path = require('path'); global.window = {}; require('../app/i18n.js'); const T = window.GRANTY_I18N;
const ui = fs.readFileSync(path.join(__dirname, '../app/ui.js'), 'utf8'); let bad = 0;
const csK = Object.keys(T.cs), enK = Object.keys(T.en);
csK.filter(k => !(k in T.en)).forEach(k => { console.log('missing in en:', k); bad++; }); enK.filter(k => !(k in T.cs)).forEach(k => { console.log('missing in cs:', k); bad++; });
const used = new Set(); let m; const rx = /\bt\('([a-z_0-9A-Z]+)'/g; while ((m = rx.exec(ui))) used.add(m[1]);
[...used].filter(k => !(k in T.cs) && !/_$/.test(k) && !/^(a|details|textarea|obor|pro|typ|partneri)$/.test(k)).forEach(k => { console.log('used but undefined:', k); bad++; });
// prefixes built at run time
const pre = { sv_: ['otevreno', 'pevny_termin', 'ohlaseno', 'harmonogram', 'nevyhlaseno', 'prubezne', 'bez_terminu', 'uzavreno', 'ukonceno', 'neovereno', 'x'], stav_: ['napad', 'psani', 'podano', 'prijato', 'zamitnuto', 'nepodano'], sort_: ['termin', 'eurden', 'uspesnost', 'nazev', 'skore'], err_: ['bad_json', 'not_object', 'type_number', 'type_string', 'type_array', 'type_object', 'newer_version', 'enum', 'range', 'date', 'date_order', 'required', 'url'], why_: ['uzavreno', 'role_any', 'role_match', 'role_miss', 'obor_vse', 'obor_match', 'obor_miss', 'partner_none', 'partner_have', 'partner_miss', 'kapacita_ok', 'kapacita_short', 'uspesnost_good', 'odhad'], lg_: ['typ', 'role', 'obory', 'partneri', 'myrole', 'myobory'] };
Object.keys(pre).forEach(p => pre[p].forEach(s => { if (!(p + s in T.cs)) { console.log('undefined:', p + s); bad++; } }));
const W = ['role_match', 'role_miss', 'obor_vse', 'obor_match', 'obor_miss', 'partner_none', 'partner_have', 'partner_miss', 'kapacita_ok', 'kapacita_short', 'uspesnost_good', 'odhad', 'uzavreno'];
W.forEach(k => { if (!(('why_' + k + '_lab') in T.cs)) { console.log('undefined: why_' + k + '_lab'); bad++; } });
console.log(bad ? bad + ' PROBLEMS' : 'i18n OK (' + csK.length + ' keys)'); process.exit(bad ? 1 : 0);
