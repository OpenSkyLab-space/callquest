#!/usr/bin/env python3
"""Build data/calls.js (what index.html loads) from data/calls.json. Run kit/validate.py first.
Usage: python3 kit/build.py"""
import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, 'data', 'calls.json')
if subprocess.call([sys.executable, os.path.join(ROOT, 'kit', 'validate.py'), src]) != 0:
    sys.exit('Validation failed, nothing was built.')
d = json.load(open(src, encoding='utf-8'))
with open(os.path.join(ROOT, 'data', 'calls.js'), 'w', encoding='utf-8') as f:
    f.write('window.GRANTY_DATA = ' + json.dumps(d, ensure_ascii=False, indent=1) + ';\n')
print('data/calls.js written. Reload index.html; your profile stays.')
