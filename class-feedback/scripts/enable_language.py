#!/usr/bin/env python3
"""Run against an existing class-feedback directory. Adds script tags only."""
from pathlib import Path
import sys
root=Path(sys.argv[1] if len(sys.argv)>1 else '.')
public=root/'public'
tag='<script src="/echo-language.js"></script>'
changes=[]
for name,anchor in [('index.html','<script src="/app.js"'),('admin.html','<script type="module" src="/admin.js"'),('receipt.html','<script src="/receipt.js"')]:
 p=public/name
 if not p.is_file(): raise SystemExit(f'Missing {p}; no changes made.')
 s=p.read_text()
 if tag in s: continue
 if s.count(anchor)!=1: raise SystemExit(f'Unexpected script markup in {p}; no changes made. Add the script tag manually.')
 changes.append((p,s.replace(anchor,tag+anchor,1)))
for p,s in changes:p.write_text(s);print('Updated',p)
print('Done. Existing JavaScript and form values are unchanged.')
