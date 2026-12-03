#!/usr/bin/env python3
"""⛔ CSS class collisions in app.html — run by bump.sh before every push (see tools/CSS.md).
Fails when the working copy adds a GLOBAL rule (.x{…}, .x.y{…}, .x:hover{…}) for a class name that the last commit
already used anywhere (in CSS or in markup): the new global style would leak into the old component.
That is exactly how .tn (wardrobe) broke the plot tiles and .out broke the walking pet.
  tools/csscheck.py            check against HEAD
  tools/csscheck.py --list     classes that are both global and styled inside other blocks (for a cleanup)"""
import re, sys, os, subprocess
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def css_of(src):
    css = '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>', src, re.S))
    return re.sub(r'/\*.*?\*/', '', css, flags=re.S)
def rules(src):  # class -> {'g': [selectors where it is the subject without a class context], 's': [...]}
    out = {}
    for m in re.finditer(r'([^{}@]+)\{[^{}]*\}', css_of(src)):
        for s in m.group(1).split(','):
            s = s.strip()
            if not s or re.match(r'^(from|to|[\d.]+%)$', s): continue
            parts = [p for p in re.split(r'\s*[ >+~]\s*', s) if p]
            cls = re.findall(r'\.([\w-]+)', parts[-1])
            if not cls: continue
            ctx = [c for p in parts[:-1] for c in re.findall(r'\.([\w-]+)', p)]
            out.setdefault(cls[0], {'g': [], 's': []})['s' if ctx else 'g'].append(s)
    return out
def used(src):  # every class name the file mentions: CSS + class="…" + classList/querySelector strings
    names = set(re.findall(r'\.([a-zA-Z][\w-]*)', css_of(src)))
    for a in re.findall(r'class(?:Name)?\s*=\s*["\'`]([^"\'`]*)', src):
        names |= set(re.findall(r'[a-zA-Z][\w-]*', re.sub(r'\$\{[^}]*\}', ' ', a)))
    for a in re.findall(r'classList\.\w+\(\s*["\']([\w-]+)', src): names.add(a)
    return names
cur = open(os.path.join(root, 'app.html'), encoding='utf8').read()
R = rules(cur)
if '--list' in sys.argv:
    for c in sorted(R):
        if R[c]['g'] and R[c]['s']: print('.%s  global: %s | inside: %s' % (c, R[c]['g'][0], '; '.join(R[c]['s'][:4])))
    sys.exit(0)
try: old = subprocess.run(['git', 'show', 'HEAD:app.html'], cwd=root, capture_output=True, text=True, check=True).stdout
except Exception: print('csscheck: no HEAD, skipped'); sys.exit(0)
import collections
kf = [k for k, n in collections.Counter(re.findall(r'@keyframes\s+([\w-]+)', cur)).items() if n > 1]
kf_old = [k for k, n in collections.Counter(re.findall(r'@keyframes\s+([\w-]+)', old)).items() if n > 1]
kf = [k for k in kf if k not in kf_old]
if kf: print('⛔ CSS: @keyframes defined twice: ' + ', '.join(kf) + ' — the later one wins everywhere. Prefix it.'); sys.exit(1)
O, U = rules(old), used(old)
bad = [c for c in R if R[c]['g'] and not (O.get(c) or {}).get('g') and c in U]
if bad:
    print('⛔ CSS: a new global style for a class that already exists — it will leak into the old place.')
    for c in sorted(bad): print('   .%s  →  new: %s' % (c, R[c]['g'][0]))
    print('   Give the new component its own prefix (tools/CSS.md) or scope the rule: .myblock .%s{…}' % bad[0])
    sys.exit(1)
print('css ok')
