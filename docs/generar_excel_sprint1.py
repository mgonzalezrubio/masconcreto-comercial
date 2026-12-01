"""Genera 'HU y criterios - Sprint 1.xlsx' a partir de docs/02-historias-y-criterios.md.

Uso:  python docs/generar_excel_sprint1.py      (requiere: pip install openpyxl)
"""
import re
from collections import Counter
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

RAIZ = Path(__file__).resolve().parent.parent
MD = (RAIZ / 'docs' / '02-historias-y-criterios.md').read_text(encoding='utf-8')
DESTINO = RAIZ / 'HU y criterios - Sprint 1.xlsx'


def limpiar(t):
    t = t.replace('✏️', '').replace('➕', '').replace('*', '')
    return re.sub(r'\s+([,.;:])', r'\1', re.sub(r'\s+', ' ', t)).strip()


# ---------------------------------------------------------------- leer el markdown
backlog = {}
for f in re.findall(r'^\| (HU\d\d) \| ([^|]+)\| ([^|]+)\| ([^|]+)\| (\w+) \| (\d+) \| (\d) \|$', MD, re.M):
    backlog[f[0]] = dict(nombre=f[1].strip(), rol=f[2].strip(), problema=f[3].strip(),
                         prioridad=f[4], puntos=int(f[5]), sprint=int(f[6]))

historias = {}
for bloque in re.split(r'^## ', MD, flags=re.M)[1:]:
    m = re.match(r'(HU\d\d) — (.+)', bloque)
    if not m:
        continue
    e = re.search(r'\*\*Como\*\* (.+?) \*\*quiero\*\* (.+?) \*\*para\*\* (.+?)\.?\n', bloque)
    cas = []
    for linea in bloque.splitlines():
        c = re.match(r'^\| (➕)?(\d) \| (.+?) \| (.+?) \| (.+?) \| (.+?) \|$', linea)
        if c:
            titulo = limpiar(c.group(3))
            reglas = ', '.join(re.findall(r'RN\d{3}', c.group(3) + c.group(6)))
            cas.append((int(c.group(2)), re.sub(r'\s*\(RN[^)]*\)', '', titulo), limpiar(c.group(4)),
                        limpiar(c.group(5)), limpiar(c.group(6)), reglas, bool(c.group(1))))
    historias[m.group(1)] = dict(nombre=m.group(2).strip(), como=limpiar(e.group(1)), quiero=limpiar(e.group(2)),
                                 para=limpiar(e.group(3)), cas=cas)

sprint1 = [h for h in backlog if backlog[h]['sprint'] == 1]
sprint2 = [h for h in backlog if backlog[h]['sprint'] == 2]

PANTALLA = {
    'HU01': 'Clientes → Registrar cliente · Ficha → Contacto',
    'HU02': 'Inventario (asesor)',
    'HU03': 'Inventario (director) → fachada → clic en la unidad',
    'HU04': 'Cotizador, paso 1 · Ficha → Datos del comprador',
    'HU05': 'Cotizador → Generar cotización · Ver PDF',
    'HU06': 'Cotizador, paso 3: Precio y forma de pago',
    'HU07': 'Ficha del cliente → Modificar cotización',
    'HU08': 'Cotizador / Ficha → Enviar al cliente',
    'HU09': 'Agenda · Ficha → Agendar',
    'HU12': 'Ficha → Cambiar etapa · Actividad',
    'HU16': 'Brochure · Ficha → Brochure',
    'HU18': 'Usuarios (solo director)',
    'HU20': 'Pantalla de ingreso · botón Cerrar sesión',
}

DEMO = [
    ('0', 'Iniciar sesión: primero con una contraseña incorrecta y luego con la correcta', 'HU20', 'CA2, CA1'),
    ('1', 'Registrar un cliente nuevo y luego intentar registrarlo otra vez con el mismo teléfono', 'HU01', 'CA1, CA4'),
    ('2', 'Desde su ficha, compartir el brochure vigente (se copia el enlace)', 'HU16', 'CA1'),
    ('3', 'Agendar la reunión: mostrar una franja ocupada tachada y agendar una virtual; en Clientes, filtrar por la etapa Reunión agendada', 'HU09 · HU12', 'HU09-CA1, CA3 · HU12-CA4'),
    ('4', 'Inventario: filtrar los disponibles según lo que busca el cliente', 'HU02', 'CA1, CA3'),
    ('5', 'Cotizar: completar datos del comprador (precargados) y el formato Precio y forma de pago; mostrar un valor ilógico en rojo', 'HU04 · HU06', 'HU04-CA2, CA3 · HU06-CA1, CA2, CA3'),
    ('6', 'Generar la cotización, abrir el PDF y enviarla al correo', 'HU05 · HU08', 'HU05-CA1, CA2 · HU08-CA1'),
    ('7', 'Modificar la cotización: se crea la versión 2 y la 1 queda reemplazada', 'HU07', 'CA1, CA2'),
    ('8', 'Como director, separar ese apartamento e intentar cotizarlo de nuevo: el sistema lo impide', 'HU03 · HU05', 'HU03-CA1 · HU05-CA3'),
    ('9', '(Si sobra tiempo) Usuarios: crear una cuenta de asesor y cerrar sesión', 'HU18 · HU20', 'HU18-CA1 · HU20-CA4'),
]

FUERA = [
    ('HU10', 'Recibir confirmación y recordatorio de la reunión', 'Programada y recortada', 'Confirmación al agendar, reenvío y recordatorio del día anterior'),
    ('HU11', 'Reprogramar o cancelar reunión', 'Programada a medias y recortada', 'Cancelar existía; reprogramar no'),
    ('HU13', 'Consultar historial del cliente', 'Parcialmente visible', 'La ficha del cliente se usa como pantalla de HU04, HU08 y HU12; el historial completo se especifica en el sprint 2'),
    ('HU14', 'Recibir aviso de seguimiento', 'Programada a medias y recortada', 'Aviso en el panel de inicio; faltaba registrar el resultado'),
    ('HU15', 'Consultar reporte comercial', 'Programada a medias y recortada', 'Embudo por etapa; faltaban motivos de pérdida y conversión'),
    ('HU17', 'Actualizar brochure del proyecto', 'Programada y recortada', 'Carga de nuevas versiones en PDF con historial'),
    ('HU19', 'Elegir horario de la reunión (cliente)', 'No programada', 'Página pública de agendamiento'),
    ('Nueva', 'Panel de inicio', 'Programada y recortada', 'Indicadores, próximas reuniones y accesos rápidos'),
    ('Nueva', 'Listado de cotizaciones', 'Programada y recortada', 'Las cotizaciones se consultan desde la ficha de cada cliente'),
    ('Nueva', 'Parámetros de venta', 'Programada y recortada', 'Los valores quedan fijos en el proyecto (RN021, RN026, RN027)'),
    ('Nueva', 'Restablecer contraseña de un usuario', 'Programada y recortada', 'Se especifica junto con HU18 en el sprint 2'),
    ('Nueva', 'Buscador de clientes', 'Programada y recortada', 'En el sprint 1 los clientes se ubican con el filtro por etapa (HU12-CA4)'),
    ('Nueva', 'Agenda de otros asesores y detalle de la reunión', 'Programada y recortada', 'Cada usuario ve su propia agenda; al hacer clic en una cita se abre la ficha del cliente'),
    ('Nueva', 'Notas de la reunión', 'Programada y recortada', 'Campo opcional al agendar'),
    ('Nueva', 'Historial de estados del apartamento, vista de lista y filtros del director', 'Programada y recortada', 'El director trabaja sobre la fachada del edificio (HU03)'),
    ('Nueva', 'Enlace a WhatsApp desde el teléfono del cliente', 'Programada y recortada', 'El brochure sí se comparte por WhatsApp (HU16)'),
]

# ---------------------------------------------------------------- estilos
VIOLETA = '5A3ECF'
cab_fill, cab_font = PatternFill('solid', fgColor=VIOLETA), Font(bold=True, color='FFFFFF')
fino = Side(style='thin', color='D8D4CA')
borde = Border(left=fino, right=fino, top=fino, bottom=fino)
wrap = Alignment(wrap_text=True, vertical='top')
NUEVO = PatternFill('solid', fgColor='E2F0D9')


def tabla(ws, fila0, cab, filas, anchos, filtro=True):
    for j, (t, w) in enumerate(zip(cab, anchos), 1):
        c = ws.cell(fila0, j, t)
        c.fill, c.font, c.border = cab_fill, cab_font, borde
        c.alignment = Alignment(wrap_text=True, vertical='center', horizontal='center')
        ws.column_dimensions[get_column_letter(j)].width = w
    for i, f in enumerate(filas, fila0 + 1):
        for j, v in enumerate(f, 1):
            c = ws.cell(i, j, v)
            c.alignment, c.border = wrap, borde
    if filtro:
        ws.freeze_panes = ws.cell(fila0 + 1, 1)
        ws.auto_filter.ref = f'A{fila0}:{get_column_letter(len(cab))}{fila0 + len(filas)}'


total_ca = sum(len(historias[h]['cas']) for h in sprint1)
total_pts = sum(backlog[h]['puntos'] for h in sprint1)
wb = Workbook()

# ---------------------------------------------------------------- Resumen
ws = wb.active
ws.title = 'Resumen'
ws['A1'] = 'Sprint 1 — Historias de usuario y criterios de aceptación'
ws['A1'].font = Font(bold=True, size=16, color=VIOLETA)
ws['A2'] = 'Inversiones Más Concreto S.A.S. · Ágata Living · Equipo 1.6 · Entrega: 3 de diciembre de 2026'
ws['A2'].font = Font(italic=True, color='787484')
r = 4
for etq, v in [('Historias de usuario', len(sprint1)), ('Criterios de aceptación', total_ca),
               ('Puntos de historia', total_pts), ('Historias pendientes para el sprint 2', len(sprint2))]:
    ws.cell(r, 1, etq).font = Font(bold=True)
    c = ws.cell(r, 2, v)
    c.font, c.alignment = Font(bold=True, size=14, color=VIOLETA), Alignment(horizontal='left')
    r += 1
r += 1
ws.cell(r, 1, 'Por rol').font = Font(bold=True, size=13)
roles = Counter(backlog[h]['rol'] for h in sprint1)
tabla(ws, r + 1, ['Rol', 'Historias', 'Criterios'],
      [(rol, n, sum(len(historias[h]['cas']) for h in sprint1 if backlog[h]['rol'] == rol)) for rol, n in roles.most_common()],
      [44, 12, 12], filtro=False)
r += len(roles) + 3
ws.cell(r, 1, 'Por prioridad').font = Font(bold=True, size=13)
prios = Counter(backlog[h]['prioridad'] for h in sprint1)
tabla(ws, r + 1, ['Prioridad', 'Historias', 'Puntos'],
      [(p, n, sum(backlog[h]['puntos'] for h in sprint1 if backlog[h]['prioridad'] == p)) for p, n in prios.most_common()],
      [44, 12, 12], filtro=False)
r += len(prios) + 3
ws.cell(r, 1, 'Cómo leer este archivo').font = Font(bold=True, size=13)
for k, t in enumerate([
    'Historias: las HU del sprint 1 con su enunciado, el problema que resuelven, prioridad, puntos y la pantalla donde se ven en la app.',
    'Criterios: cada criterio en formato Dado / Cuando / Entonces, con las reglas de negocio que lo sustentan. En verde, los criterios agregados en v2.',
    'Recorrido demo: secuencia sugerida para mostrar en vivo las 13 HU en unos 3,5 minutos (el último paso es opcional).',
    'Fuera del sprint 1: lo que se deja para el sprint 2, incluidas funciones que estaban programadas y se recortaron de la app.',
    'Fuente única: docs/02-historias-y-criterios.md. Para regenerar: python docs/generar_excel_sprint1.py',
], r + 1):
    c = ws.cell(k, 1, f'• {t}')
    c.alignment = wrap
    ws.merge_cells(start_row=k, start_column=1, end_row=k, end_column=3)
    ws.row_dimensions[k].height = 30

# ---------------------------------------------------------------- Historias
ws = wb.create_sheet('Historias')
filas = []
for h in sprint1:
    H, B = historias[h], backlog[h]
    filas.append((h, H['nombre'], f"Como {H['como']}", f"Quiero {H['quiero']}", f"Para {H['para']}",
                  B['problema'], B['prioridad'], B['puntos'], len(H['cas']), PANTALLA.get(h, '')))
tabla(ws, 1, ['ID', 'Nombre', 'Rol', 'Característica / funcionalidad', 'Razón / resultado', 'Problema que soluciona',
              'Prioridad', 'Puntos', '# CA', 'Dónde se ve en la app'], filas, [7, 28, 22, 50, 40, 14, 10, 8, 7, 34])
n = len(filas) + 2
ws.cell(n, 7, 'TOTAL').font = Font(bold=True)
ws.cell(n, 8, total_pts).font = Font(bold=True)
ws.cell(n, 9, total_ca).font = Font(bold=True)

# ---------------------------------------------------------------- Criterios
ws = wb.create_sheet('Criterios')
filas, nuevos = [], []
for h in sprint1:
    for (num, tit, dado, cuando, entonces, reglas, nuevo) in historias[h]['cas']:
        filas.append((h, historias[h]['nombre'], f'{h}-CA{num}', tit, dado, cuando, entonces, reglas or '—'))
        nuevos.append(nuevo)
tabla(ws, 1, ['ID HU', 'Historia', 'ID criterio', 'Criterio', 'Dado que / contexto', 'Cuando / evento',
              'Entonces / resultado esperado', 'Reglas de negocio'], filas, [7, 26, 12, 26, 38, 40, 56, 16])
for i, nuevo in enumerate(nuevos, 2):
    if nuevo:
        for j in range(3, 5):
            ws.cell(i, j).fill = NUEVO
prev = None
for i in range(2, len(filas) + 2):
    if ws.cell(i, 1).value != prev:
        prev = ws.cell(i, 1).value
        for j in range(1, 9):
            ws.cell(i, j).border = Border(left=fino, right=fino, bottom=fino, top=Side(style='medium', color=VIOLETA))

# ---------------------------------------------------------------- Recorrido demo
ws = wb.create_sheet('Recorrido demo')
tabla(ws, 1, ['Paso', 'Qué se hace en la app', 'HU', 'Criterios que se evidencian'], DEMO, [7, 70, 16, 40], filtro=False)
cubiertas = {x for d in DEMO for x in re.findall(r'HU\d\d', d[2])}
ws.cell(len(DEMO) + 3, 2, f'HU del sprint 1 que se ven en la demo: {len(cubiertas & set(sprint1))} de {len(sprint1)} '
                         f'(falta solo {", ".join(sorted(set(sprint1) - cubiertas)) or "ninguna"}).').font = Font(italic=True)

# ---------------------------------------------------------------- Fuera del sprint 1
ws = wb.create_sheet('Fuera del sprint 1')
tabla(ws, 1, ['HU', 'Nombre', 'Situación', 'Detalle'], FUERA, [8, 40, 28, 70])
ws.cell(len(FUERA) + 3, 1, 'Lo recortado sigue disponible en el tag de git "app-completa" y se retoma en el sprint 2.').font = Font(italic=True)

wb.save(DESTINO)
print(f'{len(sprint1)} HU, {total_ca} criterios, {total_pts} puntos -> {DESTINO.name}')
print('demo cubre:', sorted(cubiertas & set(sprint1)))
