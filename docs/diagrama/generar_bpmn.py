"""Genera el diagrama BPMN 2.0 del proceso comercial TO-BE (v2) con su DI.

Uso:  python docs/diagrama/generar_bpmn.py
Salida: docs/diagrama/proceso-comercial-solucion-v2.bpmn  y  docs/diagrama/visor.html
"""
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

AQUI = Path(__file__).parent
COL = 158          # ancho de columna
X0 = 130           # inicio del contenido (después de las etiquetas de pool/carril)
POOL_X = 40

# Carriles: (id, nombre, alto, centros de fila relativos al borde superior)
CARRILES = [
    ('L_CLI', 'CLIENTE', 250, {1: 80, 2: 190}),
    ('L_ASE', 'ASESOR', 300, {1: 120, 2: 235}),
    ('L_DIR', 'DIRECCIÓN COMERCIAL', 260, {1: 95, 2: 95}),
]
y = 40
LANE_Y = {}
for lid, _, alto, _ in CARRILES:
    LANE_Y[lid] = y
    y += alto
POOL_ALTO = y - 40

TAM = {'task': (124, 80), 'event': (36, 36), 'gw': (50, 50)}
TIPO_TAREA = {'user': 'userTask', 'send': 'sendTask', 'recv': 'receiveTask', 'manual': 'manualTask', 'service': 'serviceTask'}

nodos = {}   # id -> dict
flujos = []  # (id, origen, destino, nombre)
datos = []   # (id_ref, nombre, carril, col, tarea, dirección 'out'|'in')
notas = []   # (tarea, texto)


def n(id_, tipo, nombre, carril, col, fila=1, sub=None):
    nodos[id_] = dict(id=id_, tipo=tipo, nombre=nombre, carril=carril, col=col, fila=fila, sub=sub)


def f(a, b, nombre=''):
    flujos.append((f'F{len(flujos) + 1}', a, b, nombre))


# ----------------------------------------------------------- Flujo principal
n('S1', 'start', 'Quiere conocer el proyecto inmobiliario', 'L_CLI', 0)
n('T1', 'send', 'Se comunica con el asesor por WhatsApp', 'L_CLI', 1)
n('T2', 'recv', 'Recibe la consulta del cliente', 'L_ASE', 2)
n('T3', 'user', 'Registra al cliente potencial (nombre y teléfono)', 'L_ASE', 3)
n('T4', 'send', 'Comparte el enlace del brochure vigente', 'L_ASE', 4)
n('T5', 'recv', 'Revisa el brochure', 'L_CLI', 5)
n('T6', 'manual', 'Decide si continuar con el proceso', 'L_CLI', 6)
n('G1', 'gw', '¿Continuar?', 'L_CLI', 7)
n('T7', 'send', 'Solicita el correo electrónico al cliente', 'L_ASE', 8)
n('T8', 'user', 'Registra la etapa No continúa y el motivo', 'L_ASE', 8, 2)
n('E1', 'end', 'Cliente registrado como no interesado', 'L_ASE', 9, 2)
n('T9', 'send', 'Envía su correo electrónico', 'L_CLI', 9)
n('T10', 'user', 'Registra el correo del cliente', 'L_ASE', 10)
n('G2', 'gw', '¿El cliente elige el horario por enlace?', 'L_ASE', 11)
n('T11', 'user', 'Agenda la reunión en una franja libre', 'L_ASE', 12)
n('T12', 'send', 'Envía el enlace de agendamiento', 'L_ASE', 12, 2)
n('T13', 'user', 'Elige fecha, hora y modalidad entre las franjas libres', 'L_CLI', 13, 2)
n('G3', 'gw', '', 'L_ASE', 14)
n('T14', 'service', 'Envía la confirmación de la reunión', 'L_ASE', 15)
n('T15', 'recv', 'Recibe la confirmación de la reunión', 'L_CLI', 16)
n('I1', 'timer', 'Un día antes de la reunión', 'L_ASE', 17)
n('T16', 'service', 'Envía el recordatorio de la reunión', 'L_ASE', 18)
n('T17', 'recv', 'Recibe el recordatorio', 'L_CLI', 19)
n('I2', 'timer', 'Llega la fecha y hora de la reunión', 'L_CLI', 20)
n('G4', 'gw', '¿La reunión es virtual?', 'L_CLI', 21)
n('T18', 'user', 'Se une a la reunión por Google Meet', 'L_CLI', 22)
n('T19', 'manual', 'Asiste a la sala de ventas', 'L_CLI', 22, 2)
n('G5', 'gw', '', 'L_CLI', 23)
n('T20', 'user', 'Comparte los renders del proyecto', 'L_ASE', 24)
n('T21', 'manual', 'Pregunta sus dudas sobre el proyecto', 'L_CLI', 25)
n('T22', 'manual', 'Resuelve las dudas del cliente', 'L_ASE', 26)
n('G6', 'gw', '', 'L_ASE', 27)
n('T23', 'user', 'Consulta los apartamentos disponibles', 'L_ASE', 28)
n('T24', 'manual', 'Selecciona el apartamento de su interés', 'L_CLI', 29)
n('T25', 'user', 'Completa los datos del comprador y la forma de pago', 'L_ASE', 30)
n('G7', 'gw', '', 'L_ASE', 31)
n('T26', 'service', 'Valida disponibilidad y genera la cotización con el plan de pagos', 'L_ASE', 32)
n('G8', 'gw', '¿El apartamento sigue disponible?', 'L_ASE', 33)
n('T27', 'send', 'Envía la cotización al correo del cliente', 'L_ASE', 34)
n('T28', 'recv', 'Recibe la cotización del apartamento', 'L_CLI', 35)
n('G9', 'gw', '¿Pide cambios a la cotización?', 'L_CLI', 36)
n('T29', 'user', 'Modifica el apartamento o la forma de pago (nueva versión)', 'L_ASE', 37, 2)
n('T30', 'manual', 'Finaliza la reunión', 'L_ASE', 37)
n('I3', 'timer', 'Pasan 3 días desde el envío', 'L_ASE', 38)
n('G10', 'gw', '¿La cotización sigue sin respuesta?', 'L_ASE', 39)
n('T31', 'service', 'Avisa al asesor que la cotización no tiene respuesta', 'L_ASE', 40)
n('T32', 'user', 'Hace seguimiento y registra el resultado', 'L_ASE', 41)
n('G11', 'gw', '', 'L_ASE', 42)
n('G12', 'gw', '¿Decide separar el apartamento?', 'L_CLI', 43)
n('T33', 'user', 'Registra la etapa No continúa y el motivo', 'L_ASE', 44, 2)
n('E2', 'end', 'Cliente no continúa', 'L_ASE', 45, 2)
n('T34', 'manual', 'Paga la separación', 'L_CLI', 44)
n('T35', 'user', 'Actualiza el apartamento a Separado e indica el cliente', 'L_DIR', 45)
n('E3', 'end', 'Apartamento separado y cliente en etapa Separó', 'L_DIR', 46)

for a, b, *nom in [
    ('S1', 'T1'), ('T1', 'T2'), ('T2', 'T3'), ('T3', 'T4'), ('T4', 'T5'), ('T5', 'T6'), ('T6', 'G1'),
    ('G1', 'T7', 'SÍ'), ('G1', 'T8', 'NO'), ('T8', 'E1'), ('T7', 'T9'), ('T9', 'T10'), ('T10', 'G2'),
    ('G2', 'T11', 'NO'), ('G2', 'T12', 'SÍ'), ('T12', 'T13'), ('T11', 'G3'), ('T13', 'G3'),
    ('G3', 'T14'), ('T14', 'T15'), ('T15', 'I1'), ('I1', 'T16'), ('T16', 'T17'), ('T17', 'I2'), ('I2', 'G4'),
    ('G4', 'T18', 'SÍ'), ('G4', 'T19', 'NO'), ('T18', 'G5'), ('T19', 'G5'), ('G5', 'T20'), ('T20', 'T21'),
    ('T21', 'T22'), ('T22', 'G6'), ('G6', 'T23'), ('T23', 'T24'), ('T24', 'T25'), ('T25', 'G7'), ('G7', 'T26'),
    ('T26', 'G8'), ('G8', 'T27', 'SÍ'), ('G8', 'G6', 'NO'), ('T27', 'T28'), ('T28', 'G9'),
    ('G9', 'T30', 'NO'), ('G9', 'T29', 'SÍ'), ('T29', 'G7'), ('T30', 'I3'), ('I3', 'G10'),
    ('G10', 'T31', 'SÍ'), ('G10', 'G11', 'NO'), ('T31', 'T32'), ('T32', 'G11'), ('G11', 'G12'),
    ('G12', 'T34', 'SÍ'), ('G12', 'T33', 'NO'), ('T33', 'E2'), ('T34', 'T35'), ('T35', 'E3'),
]:
    f(a, b, nom[0] if nom else '')

# ----------------------------------------------------------- Flujos de la Dirección comercial
for i, (inicio, tarea, fin, c) in enumerate([
    ('Cambia la información del proyecto', 'Carga la nueva versión del brochure', 'Brochure vigente actualizado', 2),
    ('Se vende un apartamento o se cae una separación', 'Actualiza el estado del apartamento', 'Inventario actualizado', 7),
    ('Necesita evaluar la estrategia de ventas', 'Consulta el reporte comercial', 'Reporte consultado', 12),
    ('Ingresa o se retira un asesor', 'Gestiona las cuentas de los asesores', 'Cuentas actualizadas', 17),
]):
    n(f'DS{i}', 'start', inicio, 'L_DIR', c)
    n(f'DT{i}', 'user', tarea, 'L_DIR', c + 1)
    n(f'DE{i}', 'end', fin, 'L_DIR', c + 2)
    f(f'DS{i}', f'DT{i}')
    f(f'DT{i}', f'DE{i}')

# ----------------------------------------------------------- Objetos de datos
for tarea, nombre, sentido in [
    ('T3', 'Clientes potenciales', 'out'), ('T4', 'Brochure vigente', 'in'), ('T14', 'Agenda de reuniones', 'in'),
    ('T23', 'Inventario de apartamentos', 'in'), ('T25', 'Clientes potenciales', 'out'), ('T26', 'Cotizaciones', 'out'),
    ('T32', 'Clientes potenciales', 'out'), ('T35', 'Inventario de apartamentos', 'out'),
    ('DT0', 'Brochure vigente', 'out'), ('DT1', 'Inventario de apartamentos', 'out'), ('DT2', 'Clientes y cotizaciones', 'in'),
]:
    datos.append((f'DOR{len(datos) + 1}', nombre, tarea, sentido))

# ----------------------------------------------------------- Trazabilidad con las HU
for tarea, texto in [
    ('T3', 'HU01'), ('T4', 'HU16'), ('T8', 'HU12'), ('T10', 'HU01'), ('T11', 'HU09'), ('T12', 'HU19'),
    ('T14', 'HU10'), ('T16', 'HU10'), ('T23', 'HU02'), ('T25', 'HU04 · HU06'), ('T26', 'HU05 · HU06'),
    ('T27', 'HU08'), ('T29', 'HU07'), ('T31', 'HU14'), ('T32', 'HU13 · HU14'), ('T33', 'HU12'), ('T35', 'HU03'),
    ('DT0', 'HU17'), ('DT1', 'HU03'), ('DT2', 'HU15'), ('DT3', 'HU18'),
]:
    notas.append((tarea, texto))


# ----------------------------------------------------------- Geometría
def caja(nodo):
    tipo = nodo['tipo']
    w, h = TAM['task'] if tipo in TIPO_TAREA else TAM['gw'] if tipo == 'gw' else TAM['event']
    lane = next(c for c in CARRILES if c[0] == nodo['carril'])
    cy = LANE_Y[nodo['carril']] + lane[3][nodo['fila']]
    cx = X0 + nodo['col'] * COL + 62
    return dict(x=cx - w / 2, y=cy - h / 2, w=w, h=h, cx=cx, cy=cy)


for nodo in nodos.values():
    nodo['b'] = caja(nodo)

ANCHO = X0 + 48 * COL - POOL_X


def ruta(a, b, nombre, salidas):
    A, B = nodos[a]['b'], nodos[b]['b']
    if nodos[b]['col'] > nodos[a]['col'] or (nodos[b]['col'] == nodos[a]['col'] and B['cx'] > A['cx']):
        es_gw = nodos[a]['tipo'] == 'gw'
        if es_gw and salidas.index(b) > 0 and abs(A['cy'] - B['cy']) < 1:
            yb = A['cy'] + 56                              # rodea las tareas por debajo
            return [(A['cx'], A['y'] + A['h']), (A['cx'], yb), (B['cx'], yb), (B['cx'], B['y'] + B['h'])]
        if abs(A['cy'] - B['cy']) < 1:
            return [(A['x'] + A['w'], A['cy']), (B['x'], B['cy'])]
        if es_gw and salidas.index(b) > 0:          # segunda salida de una compuerta: por arriba/abajo
            ys = A['y'] + A['h'] if B['cy'] > A['cy'] else A['y']
            return [(A['cx'], ys), (A['cx'], B['cy']), (B['x'], B['cy'])]
        if nodos[b]['tipo'] == 'gw' and nodos[b]['col'] - nodos[a]['col'] == 1:   # entrada a compuerta de unión
            ye = B['y'] + B['h'] if A['cy'] > B['cy'] else B['y']
            return [(A['x'] + A['w'], A['cy']), (B['cx'], A['cy']), (B['cx'], ye)]
        mx = (A['x'] + A['w'] + B['x']) / 2
        return [(A['x'] + A['w'], A['cy']), (mx, A['cy']), (mx, B['cy']), (B['x'], B['cy'])]
    if nodos[a]['fila'] == 2 and nodos[b]['fila'] == 1:   # retorno desde la fila inferior: por la izquierda
        return [(A['x'], A['cy']), (B['cx'], A['cy']), (B['cx'], B['y'] + B['h'])]
    # Retorno (ciclo): por debajo del carril
    lane_bottom = LANE_Y[nodos[a]['carril']] + next(c for c in CARRILES if c[0] == nodos[a]['carril'])[2]
    ly = lane_bottom - 14
    return [(A['cx'], A['y'] + A['h']), (A['cx'], ly), (B['cx'], ly), (B['cx'], B['y'] + B['h'])]


salidas = {}
for _, a, b, _ in flujos:
    salidas.setdefault(a, []).append(b)

# ----------------------------------------------------------- XML
x = []
w = x.append
w('<?xml version="1.0" encoding="UTF-8"?>')
w('<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" '
  'xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" '
  'xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Def_MasConcreto" targetNamespace="http://masconcreto.co/bpmn" '
  'exporter="Más Concreto Comercial" exporterVersion="2">')
w('  <bpmn:collaboration id="Colab">')
w('    <bpmn:participant id="Pool" name="PROCESO COMERCIAL MÁS CONCRETO S.A.S. — SOLUCIÓN v2" processRef="Proceso" />')
for tarea, _ in notas:
    pass
w('  </bpmn:collaboration>')
w('  <bpmn:process id="Proceso" isExecutable="false">')
w('    <bpmn:laneSet id="LS">')
for lid, nombre, _, _ in CARRILES:
    w(f'      <bpmn:lane id="{lid}" name={quoteattr(nombre)}>')
    for nodo in nodos.values():
        if nodo['carril'] == lid:
            w(f'        <bpmn:flowNodeRef>{nodo["id"]}</bpmn:flowNodeRef>')
    w('      </bpmn:lane>')
w('    </bpmn:laneSet>')

entrantes = {}
for fid, a, b, _ in flujos:
    entrantes.setdefault(b, []).append(fid)
sal_ids = {}
for fid, a, b, _ in flujos:
    sal_ids.setdefault(a, []).append(fid)

nombres_do = sorted({d[1] for d in datos})
for i, nom in enumerate(nombres_do):
    w(f'    <bpmn:dataObject id="DO{i}" name={quoteattr(nom)} />')

for nodo in nodos.values():
    t, nid = nodo['tipo'], nodo['id']
    attr = f'id="{nid}" name={quoteattr(nodo["nombre"])}'
    inner = [f'<bpmn:incoming>{i}</bpmn:incoming>' for i in entrantes.get(nid, [])]
    inner += [f'<bpmn:outgoing>{o}</bpmn:outgoing>' for o in sal_ids.get(nid, [])]
    if t in TIPO_TAREA:
        mis = [d for d in datos if d[2] == nid]
        if any(d[3] == 'in' for d in mis):
            inner.append(f'<bpmn:property id="P_{nid}" name="__targetRef_placeholder" />')
        for ref, _, _, sentido in mis:
            if sentido == 'in':
                inner.append(f'<bpmn:dataInputAssociation id="DA_{ref}"><bpmn:sourceRef>{ref}</bpmn:sourceRef><bpmn:targetRef>P_{nid}</bpmn:targetRef></bpmn:dataInputAssociation>')
        for ref, _, _, sentido in mis:
            if sentido == 'out':
                inner.append(f'<bpmn:dataOutputAssociation id="DA_{ref}"><bpmn:targetRef>{ref}</bpmn:targetRef></bpmn:dataOutputAssociation>')
        tag = TIPO_TAREA[t]
    elif t == 'gw':
        tag = 'exclusiveGateway'
    elif t == 'start':
        tag = 'startEvent'
    elif t == 'end':
        tag = 'endEvent'
    else:
        tag = 'intermediateCatchEvent'
        inner.append(f'<bpmn:timerEventDefinition id="TD_{nid}" />')
    w(f'    <bpmn:{tag} {attr}>' + ''.join(inner) + f'</bpmn:{tag}>')

for fid, a, b, nom in flujos:
    nm = f' name={quoteattr(nom)}' if nom else ''
    w(f'    <bpmn:sequenceFlow id="{fid}"{nm} sourceRef="{a}" targetRef="{b}" />')
for ref, nom, _, _ in datos:
    w(f'    <bpmn:dataObjectReference id="{ref}" name={quoteattr(nom)} dataObjectRef="DO{nombres_do.index(nom)}" />')
for i, (tarea, texto) in enumerate(notas):
    w(f'    <bpmn:textAnnotation id="TA{i}"><bpmn:text>{escape(texto)}</bpmn:text></bpmn:textAnnotation>')
    w(f'    <bpmn:association id="AS{i}" sourceRef="{tarea}" targetRef="TA{i}" />')
w('  </bpmn:process>')

# ----------------------------------------------------------- DI
w('  <bpmndi:BPMNDiagram id="Diag"><bpmndi:BPMNPlane id="Plano" bpmnElement="Colab">')
w(f'    <bpmndi:BPMNShape id="Pool_di" bpmnElement="Pool" isHorizontal="true"><dc:Bounds x="{POOL_X}" y="40" width="{ANCHO}" height="{POOL_ALTO}" /></bpmndi:BPMNShape>')
for lid, _, alto, _ in CARRILES:
    w(f'    <bpmndi:BPMNShape id="{lid}_di" bpmnElement="{lid}" isHorizontal="true"><dc:Bounds x="{POOL_X + 30}" y="{LANE_Y[lid]}" width="{ANCHO - 30}" height="{alto}" /></bpmndi:BPMNShape>')


def lbl(b, abajo=True):
    return f'<bpmndi:BPMNLabel><dc:Bounds x="{b["cx"] - 55}" y="{b["y"] + b["h"] + 4 if abajo else b["y"] - 34}" width="110" height="28" /></bpmndi:BPMNLabel>'


for nodo in nodos.values():
    b = nodo['b']
    extra = ' isMarkerVisible="true"' if nodo['tipo'] == 'gw' else ''
    etiqueta = '' if nodo['tipo'] in TIPO_TAREA else lbl(b, abajo=not (nodo['tipo'] == 'gw' and nodo['fila'] == 1 and nodo['carril'] != 'L_CLI'))
    if nodo['tipo'] == 'gw' and nodo['carril'] == 'L_ASE' and nodo['fila'] == 1:
        etiqueta = lbl(b, abajo=False)
    w(f'    <bpmndi:BPMNShape id="{nodo["id"]}_di" bpmnElement="{nodo["id"]}"{extra}><dc:Bounds x="{b["x"]}" y="{b["y"]}" width="{b["w"]}" height="{b["h"]}" />{etiqueta}</bpmndi:BPMNShape>')

for fid, a, b, nom in flujos:
    pts = ruta(a, b, nom, salidas[a])
    wp = ''.join(f'<di:waypoint x="{px:.0f}" y="{py:.0f}" />' for px, py in pts)
    lab = ''
    if nom:
        px, py = pts[0]
        qx, qy = pts[1]
        lab = f'<bpmndi:BPMNLabel><dc:Bounds x="{(px + qx) / 2 + 4:.0f}" y="{(py + qy) / 2 - 18:.0f}" width="22" height="14" /></bpmndi:BPMNLabel>'
    w(f'    <bpmndi:BPMNEdge id="{fid}_di" bpmnElement="{fid}">{wp}{lab}</bpmndi:BPMNEdge>')

for ref, _, tarea, sentido in datos:
    T = nodos[tarea]['b']
    lane_bottom = LANE_Y[nodos[tarea]['carril']] + next(c for c in CARRILES if c[0] == nodos[tarea]['carril'])[2]
    dx, dy = T['cx'] + 18, T['y'] + T['h'] + 34
    w(f'    <bpmndi:BPMNShape id="{ref}_di" bpmnElement="{ref}"><dc:Bounds x="{dx:.0f}" y="{dy:.0f}" width="36" height="50" />'
      f'<bpmndi:BPMNLabel><dc:Bounds x="{dx - 30:.0f}" y="{dy + 52:.0f}" width="96" height="27" /></bpmndi:BPMNLabel></bpmndi:BPMNShape>')
    a_pts = [(T['cx'] + 18, T['y'] + T['h']), (dx + 18, dy)]
    if sentido == 'in':
        a_pts = a_pts[::-1]
    wp = ''.join(f'<di:waypoint x="{px:.0f}" y="{py:.0f}" />' for px, py in a_pts)
    w(f'    <bpmndi:BPMNEdge id="DA_{ref}_di" bpmnElement="DA_{ref}">{wp}</bpmndi:BPMNEdge>')

for i, (tarea, texto) in enumerate(notas):
    T = nodos[tarea]['b']
    ax, ay = T['cx'] + 10, T['y'] - 34
    w(f'    <bpmndi:BPMNShape id="TA{i}_di" bpmnElement="TA{i}"><dc:Bounds x="{ax:.0f}" y="{ay:.0f}" width="104" height="24" /></bpmndi:BPMNShape>')
    w(f'    <bpmndi:BPMNEdge id="AS{i}_di" bpmnElement="AS{i}"><di:waypoint x="{T["cx"] + 4:.0f}" y="{T["y"]:.0f}" /><di:waypoint x="{ax:.0f}" y="{ay + 12:.0f}" /></bpmndi:BPMNEdge>')

w('  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>')
w('</bpmn:definitions>')

xml = '\n'.join(x)
(AQUI / 'proceso-comercial-solucion-v2.bpmn').write_text(xml, encoding='utf-8')

plantilla = (AQUI / 'visor.plantilla.html').read_text(encoding='utf-8')
(AQUI / 'visor.html').write_text(plantilla.replace('/*BPMN_XML*/', 'String.raw`' + xml.replace('`', "'") + '`'), encoding='utf-8')
print(f'{len(nodos)} nodos, {len(flujos)} flujos, {len(datos)} datos, {len(notas)} notas')
