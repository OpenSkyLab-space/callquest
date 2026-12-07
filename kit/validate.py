#!/usr/bin/env python3
"""Validate data/calls.json. Usage: python3 kit/validate.py [path]. Exit code 1 when something is wrong."""
import json, re, sys, os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'data', 'calls.json')
STAV = {'otevreno', 'pevny_termin', 'ohlaseno', 'harmonogram', 'nevyhlaseno', 'prubezne', 'bez_terminu', 'uzavreno', 'ukonceno', 'neovereno'}
JISTOTA = {'overeno', 'harmonogram', 'odhad', 'neovereno'}
errors, warnings = [], []
def err(m): errors.append(m)
def warn(m): warnings.append(m)
def is_date(s):
    if not isinstance(s, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', s): return False
    try: date.fromisoformat(s); return True
    except ValueError: return False

d = json.load(open(path, encoding='utf-8'))
for k in ('verze', 'snimek', 'slovnik', 'rows', 'programy'):
    if k not in d: err('missing top-level key ' + k)
if not is_date(d.get('snimek')): err('snimek is not a date')
sl = d.get('slovnik', {})
for lang in ('cs', 'en'):
    if lang not in sl: err('slovnik.' + lang + ' missing')
cats = ('typ', 'pro', 'obory', 'partner')
for c in cats:
    a, b = set(sl.get('cs', {}).get(c, {})), set(sl.get('en', {}).get(c, {}))
    if a != b: err('slovnik %s: cs and en keys differ: %s' % (c, sorted(a ^ b)))
ids = set()
for sec in ('rows', 'programy'):
    for i, r in enumerate(d.get(sec, [])):
        w = '%s[%d] %s' % (sec, i, r.get('id', '?'))
        for k in ('id', 'name', 'stav_vyzvy', 'stav_text'):
            if not r.get(k): err(w + ': missing or empty ' + k)
        if r.get('id') in ids: err(w + ': duplicate id')
        ids.add(r.get('id'))
        if r.get('id') and not re.fullmatch(r'[a-z0-9][a-z0-9-]*', r['id']): err(w + ': id must be lower case letters, digits, hyphens')
        if r.get('stav_vyzvy') not in STAV: err(w + ': bad stav_vyzvy ' + str(r.get('stav_vyzvy')))
        if r.get('jistota') is not None and r['jistota'] not in JISTOTA: err(w + ': bad jistota')
        for k in ('start', 'end', 'overeno'):
            if r.get(k) not in (None, '') and not is_date(r[k]): err(w + ': ' + k + ' is not a date')
        for x in r.get('more') or []:
            if not is_date(x): err(w + ': bad date in more')
        if sec == 'rows':
            if not r.get('end'): err(w + ': rows need an end date (programmes without a date belong to programy)')
            if r.get('start') and r.get('end') and r['start'] > r['end']: err(w + ': start after end')
        if r.get('zdroj') and not re.match(r'https?://', r['zdroj']): err(w + ': zdroj is not a link')
        if not r.get('zdroj'): warn(w + ': no source link')
        if r.get('uspesnost') is not None:
            if not isinstance(r['uspesnost'], (int, float)) or not 0 <= r['uspesnost'] <= 1: err(w + ': uspesnost must be 0..1')
            if not r.get('uspesnost_zdroj'): err(w + ': uspesnost needs uspesnost_zdroj')
        for k in ('castka_eur', 'prace_dni'):
            if r.get(k) is not None and (not isinstance(r[k], (int, float)) or r[k] <= 0): err(w + ': ' + k + ' must be a positive number')
        for c in cats:
            for v in r.get(c) or []:
                if v not in sl.get('cs', {}).get(c, {}): err(w + ': label %s=%s is not in slovnik' % (c, v))
        if not r.get('overeno') and r.get('jistota') == 'overeno': err(w + ': jistota overeno needs a date overeno')
        if r.get('jistota') == 'odhad' and not r.get('est'): warn(w + ': jistota odhad but est is not true')
for a in d.get('archiv', []):
    for k in ('id', 'name', 'skoncila', 'jak', 'zdroj'):
        if not a.get(k): err('archiv %s: missing %s' % (a.get('id', '?'), k))
for w in warnings: print('warning:', w)
for e in errors: print('ERROR:', e)
print('%d rows, %d programmes, %d errors, %d warnings' % (len(d.get('rows', [])), len(d.get('programy', [])), len(errors), len(warnings)))
sys.exit(1 if errors else 0)
