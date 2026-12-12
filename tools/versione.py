#!/usr/bin/env python3
# Da lanciare prima di ogni pubblicazione: alza il numero di versione e scrive l'elenco dei file
# che i dispositivi devono riscaricare quando trovano una versione nuova.
#   python3 tools/versione.py
import json, os, datetime, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
files = ['index.html', 'style.css', 'manifest.webmanifest']  # app.js e style.css vengono anche caricati con ?v=n dalla pagina
for d in ['js', 'vendor']:
    for p in sorted((root / d).rglob('*')):
        if p.is_file() and p.suffix in ('.js', '.mjs'):
            files.append(p.relative_to(root).as_posix())
for p in sorted((root / 'fonts').glob('*.woff2')):
    files.append(p.relative_to(root).as_posix())
vj = root / 'version.json'
old = json.loads(vj.read_text()) if vj.exists() else {'n': 0}
n = int(old.get('n', 0)) + 1
oggi = datetime.date.today().strftime('%d/%m/%Y')
(root / 'version.json').write_text(json.dumps({'n': n, 'data': oggi, 'files': files}, ensure_ascii=False, indent=1) + '\n')
(root / 'js' / 'version.js').write_text(
    '// Scritto da tools/versione.py: non toccare a mano.\n'
    f"export const VERSIONE = {{ n: {n}, data: '{oggi}' }};\n")
import re
ix = root / 'index.html'
t = ix.read_text()
t = re.sub(r'(href="style\.css)(\?v=\d+)?"', rf'\1?v={n}"', t)
t = re.sub(r'(src="js/app\.js)(\?v=\d+)?"', rf'\1?v={n}"', t)
ix.write_text(t)
print(f'Versione {n} del {oggi}, {len(files)} file')
