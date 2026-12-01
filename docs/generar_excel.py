"""Genera 'PB Mejorado v2' a partir del Excel original y de docs/02-historias-y-criterios.md.

- Hoja "Product Backlog": agrega Prioridad, Puntos y Sprint; actualiza el enunciado de HU12.
- Hoja "sprint backlog": reescribe los criterios de aceptación (12 HU del sprint 1, con los
  criterios nuevos ➕ y los ajustes ✏️ resaltados) y deja los bloques vacíos del sprint 2.
El archivo original no se modifica.
"""
import re
from copy import copy
from pathlib import Path

import openpyxl
from openpyxl.styles import PatternFill, Alignment

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'PB Mejorado- Equipo 1.6 - Inversiones Mas Concreto SAS.xlsx'
DESTINO = RAIZ / 'PB Mejorado v2 - Equipo 1.6 - Inversiones Mas Concreto SAS.xlsx'
MD = (RAIZ / 'docs' / '02-historias-y-criterios.md').read_text(encoding='utf-8')

CAMBIO = PatternFill('solid', fgColor='FFFFF2CC')   # amarillo: texto ajustado
NUEVO = PatternFill('solid', fgColor='FFE2F0D9')    # verde: criterio nuevo


def limpiar(t):
    t = t.replace('✏️', '').replace('➕', '').replace('*', '')
    return re.sub(r'\s+([,.;:])', r'\1', re.sub(r'\s+', ' ', t)).strip()


# ---------------------------------------------------------------- Leer el markdown
backlog = {}
for fila in re.findall(r'^\| (HU\d\d) \| ([^|]+)\| ([^|]+)\| ([^|]+)\| (\w+) \| (\d+) \| (\d) \|$', MD, re.M):
    backlog[fila[0]] = dict(prioridad=fila[4], puntos=int(fila[5]), sprint=int(fila[6]))

historias = {}
for bloque in re.split(r'^## ', MD, flags=re.M)[1:]:
    m = re.match(r'(HU\d\d) — (.+)', bloque)
    if not m:
        continue
    cas = []
    for linea in bloque.splitlines():
        c = re.match(r'^\| (➕)?(\d) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|$', linea)
        if c:
            celdas = [c.group(i) for i in range(3, 7)]
            cas.append(dict(n=int(c.group(2)), nuevo=bool(c.group(1)),
                            cambiado=['✏️' in x for x in celdas], textos=[limpiar(x) for x in celdas]))
    enunciado = re.search(r'\*\*Como\*\* (.+?) \*\*quiero\*\* (.+?) \*\*para\*\* (.+?)\.?\n', bloque)
    historias[m.group(1)] = dict(nombre=m.group(2).strip(), cas=cas, enunciado=enunciado)

wb = openpyxl.load_workbook(ORIGEN)

# ---------------------------------------------------------------- Product Backlog
pb = wb['Product Backlog']
plantilla_cab, plantilla_cel = pb['F9'], pb['F10']
for col, titulo, ancho in [('G', 'Prioridad', 12), ('H', 'Puntos de historia', 12), ('I', 'Sprint', 10)]:
    c = pb[f'{col}9']
    c.value = titulo
    for attr in ('font', 'fill', 'border', 'alignment'):
        setattr(c, attr, copy(getattr(plantilla_cab, attr)))
    pb.column_dimensions[col].width = ancho
for fila in range(10, 67, 3):
    hu = pb[f'B{fila}'].value
    if hu not in backlog:
        continue
    for col, valor in [('G', backlog[hu]['prioridad']), ('H', backlog[hu]['puntos']), ('I', backlog[hu]['sprint'])]:
        for f in range(fila, fila + 3):
            c = pb[f'{col}{f}']
            for attr in ('font', 'fill', 'border'):
                setattr(c, attr, copy(getattr(plantilla_cel, attr)))
        pb.merge_cells(f'{col}{fila}:{col}{fila + 2}')
        c = pb[f'{col}{fila}']
        c.value = valor
        c.alignment = Alignment(horizontal='center', vertical='center')
    h = historias.get(hu)
    if h and h['enunciado'] and '✏️' in h['enunciado'].group(0):      # enunciado ajustado en v2
        pb[f'C{fila}'].value = h['nombre']
        pb[f'E{fila}'].value = 'Quiero ' + limpiar(h['enunciado'].group(2))
        pb[f'F{fila}'].value = 'Para ' + limpiar(h['enunciado'].group(3))
        for col in 'CEF':
            pb[f'{col}{fila}'].fill = CAMBIO

# HU que no existían en la plantilla original (p. ej. HU20): se agregan al final con el mismo formato
presentes = {pb[f'B{f}'].value for f in range(10, pb.max_row + 1)}
fila = 67
while pb[f'B{fila}'].value:
    fila += 3
for hu in sorted(h for h in backlog if h not in presentes and h in historias):
    h = historias[hu]
    valores = {'B': hu, 'C': h['nombre'], 'D': 'Como ' + limpiar(h['enunciado'].group(1)),
               'E': 'Quiero ' + limpiar(h['enunciado'].group(2)), 'F': 'Para ' + limpiar(h['enunciado'].group(3)),
               'G': backlog[hu]['prioridad'], 'H': backlog[hu]['puntos'], 'I': backlog[hu]['sprint']}
    for col, v in valores.items():
        for f in range(fila, fila + 3):
            ref = pb[f'{col}{64 + f - fila}']
            c = pb[f'{col}{f}']
            for attr in ('font', 'fill', 'border', 'alignment'):
                setattr(c, attr, copy(getattr(ref, attr)))
        pb.merge_cells(f'{col}{fila}:{col}{fila + 2}')
        pb[f'{col}{fila}'].value = v
        pb[f'{col}{fila}'].fill = NUEVO
    fila += 3

# ---------------------------------------------------------------- Criterios de aceptación
sb = wb['sprint backlog']
estilo = {col: {a: copy(getattr(sb[f'{col}3'], a)) for a in ('font', 'fill', 'border', 'alignment')} for col in 'CDEFGH'}
for rango in [r for r in sb.merged_cells.ranges if r.min_col == 3]:
    sb.unmerge_cells(str(rango))
for fila in sb.iter_rows(min_row=3, max_row=sb.max_row + 10, min_col=3, max_col=8):
    for c in fila:
        c.value = None

orden = sorted(backlog, key=lambda h: (backlog[h]['sprint'], h))
fila = 3
for hu in orden:
    cas = historias.get(hu, {}).get('cas') or [dict(n=i, nuevo=False, cambiado=[False] * 4, textos=[''] * 4) for i in (1, 2, 3)]
    inicio = fila
    for ca in cas:
        for col in 'CDEFGH':
            for a, v in estilo[col].items():
                setattr(sb[f'{col}{fila}'], a, copy(v))
        sb[f'D{fila}'].value = ca['n']
        for col, texto, cambiado in zip('EFGH', ca['textos'], ca['cambiado']):
            celda = sb[f'{col}{fila}']
            celda.value = texto or None
            if ca['nuevo']:
                celda.fill = NUEVO
            elif cambiado:
                celda.fill = CAMBIO
        if ca['nuevo']:
            sb[f'D{fila}'].fill = NUEVO
        fila += 1
    sb[f'C{inicio}'].value = hu
    sb.merge_cells(f'C{inicio}:C{fila - 1}')

# Leyenda
sb['J2'].value = 'Leyenda'
sb['J2'].font = copy(sb['C2'].font)
sb['J3'].value = 'Texto ajustado en v2'; sb['J3'].fill = CAMBIO
sb['J4'].value = 'Criterio nuevo en v2'; sb['J4'].fill = NUEVO
sb['J5'].value = 'HU10, HU11, HU13, HU14, HU15, HU17 y HU19: sprint 2'
sb.column_dimensions['J'].width = 30

wb.save(DESTINO)
print('Guardado:', DESTINO.name)
print('Sprint 1:', [h for h in orden if backlog[h]['sprint'] == 1])
print('Criterios escritos:', sum(len(historias[h]['cas']) for h in historias))
