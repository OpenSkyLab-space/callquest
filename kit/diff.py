#!/usr/bin/env python3
"""Compare two data snapshots. Usage: python3 kit/diff.py old.json new.json"""
import json, sys
def load(p):
    d = json.load(open(p, encoding='utf-8')); return {r['id']: r for r in d.get('rows', []) + d.get('programy', [])}
if len(sys.argv) != 3: sys.exit('usage: diff.py old.json new.json')
a, b = load(sys.argv[1]), load(sys.argv[2])
F = ('start', 'end', 'label', 'stav_vyzvy', 'stav_text', 'more', 'castka_eur', 'uspesnost')
for i in sorted(set(b) - set(a)): print('NEW      ', i, '-', b[i]['name'])
for i in sorted(set(a) - set(b)): print('REMOVED  ', i, '-', a[i]['name'])
for i in sorted(set(a) & set(b)):
    ch = [(k, a[i].get(k), b[i].get(k)) for k in F if a[i].get(k) != b[i].get(k)]
    if ch:
        print('CHANGED  ', i, '-', b[i]['name'])
        for k, x, y in ch: print('           %s: %r -> %r' % (k, x, y))
