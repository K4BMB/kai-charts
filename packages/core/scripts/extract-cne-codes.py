"""Extracts the CNE municipality codes from public government PDFs.

Source: Ministerio del Poder Popular para las Comunas, "Consulta Popular Nacional 2026 — Centros
de votación / Proyectos — Circuitos comunales" (one PDF per state, list from the site's media
API: https://www.comunas.gob.ve/wp-json/wp/v2/media?search=1CPN2026). Every row carries the
electoral-registry names (`EDO. MIRANDA`, `MP. BARUTA`, `PQ. …`) and the CNE commune code
`COM_EEMMPPNNN`, whose first four digits are the CNE municipality code (state + municipality).

Usage (dev only; writes scripts/data/cne-municipalities.tsv for build-cne-codes.mjs):
  uv run --with pypdf python scripts/extract-cne-codes.py <dir with the downloaded PDFs>
"""
import collections
import pathlib
import re
import sys

from pypdf import PdfReader

pdf_dir = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).parent / 'data' / 'cne-municipalities.tsv'
row = re.compile(
    r"((?:EDO|DTTO)\.\s?[A-ZÑ .]+?)\s+MP\.\s?(.+?)\s+(?:PQ|C\.?\s?M)\.\s?.+?\s+COM_(\d{9})", re.S
)
states = collections.defaultdict(collections.Counter)
municipalities = collections.defaultdict(collections.Counter)
for pdf in sorted(pdf_dir.glob('*1CPN2026.pdf')):
    text = re.sub(r'[ \t]+', ' ', '\n'.join(p.extract_text() or '' for p in PdfReader(pdf).pages))
    for match in row.finditer(text):
        state, municipality, code = match.groups()
        municipality = ' '.join(municipality.split())
        if '\n' in match.group(2) or len(municipality) > 40:
            continue  # a cell wrapped across lines: the other rows of that code carry the name
        states[code[:2]][' '.join(state.split())] += 1
        municipalities[code[:4]][municipality] += 1

lines = ['code\tstate\tmunicipality\trows']
for code, names in sorted(municipalities.items()):
    name, rows = names.most_common(1)[0]  # majority: a few rows list a neighbouring commune
    lines.append(f'{code}\t{states[code[:2]].most_common(1)[0][0]}\t{name}\t{rows}')
out.parent.mkdir(exist_ok=True)
out.write_text('\n'.join(lines) + '\n', encoding='utf-8', newline='\n')
print(f'{len(municipalities)} municipality codes in {len(states)} states -> {out}')
