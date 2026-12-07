#!/usr/bin/env python3
"""Look for personal and internal traces in the package before a release. The output must be empty.
Usage: python3 tests/privacy_check.py [--names names.txt] [--release]
  --names FILE  one name or phrase per line (people of your team, colleagues, internal project names). Keep that file OUTSIDE the package.
  --release     also fail on placeholders (TODO-AUTHOR) that must be filled in before upload."""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
names = []
if '--names' in sys.argv:
    names = [l.strip() for l in open(sys.argv[sys.argv.index('--names') + 1], encoding='utf-8') if l.strip()]
release = '--release' in sys.argv
PATTERNS = [
    (r'[\w.+-]+@[\w-]+\.[\w.-]+', 'e-mail address'),
    (r'(?i)\b(intranet|interni|interní složk|slozka\b)', 'internal system or folder'),
    (r'(?i)(password|passwd|heslo|api[_-]?key|secret|bearer |token\b)', 'credential word'),
    (r'(?i)\b(n[aá][sš] t[yý]m|na[sš]eho t[yý]mu|na[sš]i kolegov|our team|my colleague|moji kolegov)', 'statement about a team'),
    (r'(?i)(openskylab|\bFŽP\b|\bČZU\b)', 'institution name'),
    (r'(?i)(/mnt/|/home/|C:\\\\Users|file:///)', 'local path'),
    (r'(?i)(claude\.ai/(code|artifact)|session_[0-9a-z]{10,}|cmsg_)', 'internal link or id'),
    (r'\b(docent|doc\. |Ing\. |Mgr\. |prof\. |RNDr\. |Ph\.D\. [A-Z])', 'academic title in front of a name'),
]
SKIP_DIRS = {'.git', 'node_modules'}
SKIP_FILES = {'privacy_check.py'}
# Author metadata is public on purpose. Only the institution-name and name checks are relaxed there.
AUTHOR_FILES = {'CITATION.cff', '.zenodo.json', 'LICENSE', 'LICENSE-DATA', 'README.html', 'README.md', 'START_HERE.html'}
hits = []
for dp, dn, fn in os.walk(ROOT):
    dn[:] = [d for d in dn if d not in SKIP_DIRS]
    for f in fn:
        if f in SKIP_FILES or f.endswith(('.png', '.jpg', '.zip', '.woff2', '.woff')): continue
        p = os.path.join(dp, f)
        try: text = open(p, encoding='utf-8').read()
        except UnicodeDecodeError: continue
        rel = os.path.relpath(p, ROOT)
        for i, line in enumerate(text.split('\n'), 1):
            if f == 'i18n.js' and line.strip().startswith('credit:'): continue  # the author credit shown in the app footer
            for rx, why in PATTERNS:
                if why == 'institution name' and f in AUTHOR_FILES: continue
                if re.search(rx, line): hits.append('%s:%d: %s: %s' % (rel, i, why, line.strip()[:120]))
            for n in ([] if f in AUTHOR_FILES else names):
                if n.lower() in line.lower(): hits.append('%s:%d: name "%s": %s' % (rel, i, n, line.strip()[:120]))
            if release and 'TODO-AUTHOR' in line: hits.append('%s:%d: placeholder to fill in: %s' % (rel, i, line.strip()[:100]))
for h in hits: print(h)
print('%d findings' % len(hits))
sys.exit(1 if hits else 0)
