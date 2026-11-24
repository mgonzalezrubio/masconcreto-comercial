// HU02 (consultar disponibles, filtros) y HU03 (actualizar estado, solo director).
import { sb, sesion, datos, urlArchivo, valorApto } from '../sb.js';
import { encabezado } from '../app.js';
import {
  $, $$, esc, ic, iconos, dinero, numero, millones, fechaHora, pillApto, ESTADOS_APTO, vacio, esqueleto,
  modal, toast, toastError, conCarga, confirmar, validar,
} from '../ui.js';

const SELECT = '*, cliente:clientes!apartamentos_cliente_id_fkey(id,nombre), tipo_info:tipos_apartamento(codigo,letra,piso_desde,prima_por_piso,precio_estimado,ficha_ruta,incluye)';

export async function render(raiz) {
  const director = sesion.esDirector;
  let aptos = [];
  let modo = director ? 'fachada' : 'lista';
  const f = { letra: '', hab: '', areaMin: '', precioMax: '', estado: director ? 'todos' : 'disponible', orden: 'precio' };

  encabezado('Inventario', director
    ? 'Estado de todas las unidades. Solo la Dirección comercial puede cambiarlo.'
    : 'Apartamentos disponibles para ofrecer, actualizados en tiempo real.',
    director ? `
      <button class="btn" id="parametros">${ic('sliders-horizontal')}<span class="txt">Parámetros de venta</span></button>
      <div class="seg" id="modo"><button class="activo" data-m="fachada">${ic('building-2')} Fachada</button><button data-m="lista">${ic('layout-grid')} Lista</button></div>` : '');

  raiz.innerHTML = `
    <div class="herramientas" id="filtros">
      ${director ? `<select id="f-estado" style="width:auto"><option value="todos">Todos los estados</option>${Object.entries(ESTADOS_APTO).map(([k, v]) => `<option value="${k}">${v.txt}</option>`).join('')}</select>` : ''}
      <select id="f-letra" style="width:auto"><option value="">Todos los tipos</option><option value="A">Tipo A</option><option value="B">Tipo B</option><option value="C">Tipo C</option></select>
      <select id="f-hab" style="width:auto"><option value="">Habitaciones</option><option value="1">1 habitación</option><option value="2">2 habitaciones</option><option value="3">3 habitaciones</option></select>
      <div class="input-prefijo" style="width:150px"><span>m²</span><input id="f-area" type="number" min="0" placeholder="Área mín."></div>
      <div class="input-prefijo" style="width:200px"><span>$</span><input id="f-precio" type="number" min="0" step="10" placeholder="Valor máx. (millones)"></div>
      <span class="espacio"></span>
      <select id="f-orden" style="width:auto"><option value="precio">Menor valor</option><option value="-precio">Mayor valor</option><option value="area">Menor área</option><option value="-area">Mayor área</option><option value="numero">Número</option></select>
    </div>
    <div id="resumen" class="muted" style="margin:-4px 0 14px;font-weight:600"></div>
    <div id="cuerpo">${esqueleto(3, 160)}</div>`;

  const filtrados = () => {
    const l = aptos.filter((a) =>
      (f.estado === 'todos' || a.estado === f.estado) &&                       // HU02-CA2: el asesor solo ve disponibles
      (!f.letra || a.tipo_info?.letra === f.letra) &&
      (!f.hab || a.habitaciones === Number(f.hab)) &&
      (!f.areaMin || Number(a.area_m2) >= Number(f.areaMin)) &&
      (!f.precioMax || valorApto(a) <= Number(f.precioMax) * 1e6));
    const [signo, campo] = f.orden.startsWith('-') ? [-1, f.orden.slice(1)] : [1, f.orden];
    const val = (a) => (campo === 'area' ? Number(a.area_m2) : campo === 'numero' ? Number(a.numero) : valorApto(a));
    return l.sort((a, b) => signo * (val(a) - val(b)));
  };

  const rasgo = (icono, txt, si = true) => `<span class="rasgo ${si ? '' : 'no'}">${ic(icono)}${txt}</span>`;

  function tarjeta(a) {
    const t = a.tipo_info ?? {};
    return `
      <article class="card apto" data-id="${a.id}">
        <div class="cab"><div><div class="numero">${esc(a.numero)}</div><div class="tipo">${esc(a.tipo)} · Piso ${a.piso}</div></div>${pillApto(a.estado)}</div>
        <div class="rasgos">
          ${rasgo('ruler', `${numero(a.area_m2)} m²`)}
          ${rasgo('bed-double', `${a.habitaciones} hab.`)}
          ${rasgo('bath', `${a.banos} baño${a.banos > 1 ? 's' : ''}`)}
          ${rasgo('car', 'Parqueadero', a.parqueadero)}
          ${rasgo('package', 'Cuarto útil', a.cuarto_util)}
        </div>
        ${t.incluye ? `<small class="muted">${esc(t.incluye)}</small>` : ''}
        <div class="pie">
          <div><small class="muted">Valor${t.precio_estimado ? ' estimado' : ''}</small>
            <div class="precio num">${dinero(valorApto(a))}</div>
            ${Number(a.prima_altura) ? `<small class="muted">incluye prima de altura ${dinero(a.prima_altura)}</small>` : ''}</div>
          <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">
            ${t.ficha_ruta ? `<a class="btn sm" href="${esc(urlArchivo(t.ficha_ruta))}" target="_blank" rel="noopener">${ic('file-image')} Ficha</a>` : ''}
            ${director
              ? `<button class="btn sm" data-editar="${a.id}">${ic('pencil')} Estado</button>`
              : `<a class="btn sm primario" href="#/cotizar?apto=${a.id}">${ic('file-plus-2')} Cotizar</a>`}
          </div>
        </div>
      </article>`;
  }

  function fachada() {
    const pisos = [...new Set(aptos.map((a) => a.piso))].sort((a, b) => b - a);
    const visibles = new Set(filtrados().map((a) => a.id));
    const cuenta = (e) => aptos.filter((a) => a.estado === e).length;
    const valorDisp = aptos.filter((a) => a.estado === 'disponible').reduce((s, a) => s + valorApto(a), 0);
    return `
    <div class="fachada-envoltura">
      <div class="fachada">
        <div class="techo"></div>
        ${pisos.map((p) => `
          <div class="piso-fila"><span class="etq-piso">P${p}</span>
            ${['A', 'B', 'C'].map((letra) => {
              const a = aptos.find((x) => x.piso === p && x.tipo_info?.letra === letra);
              return a ? `
                <button class="unidad ${a.estado}" data-editar="${a.id}" title="${esc(a.tipo)} · ${dinero(valorApto(a))}"
                  style="${visibles.has(a.id) ? '' : 'opacity:.25'}">${esc(a.numero)}<small>${letra} · ${numero(a.area_m2)} m²</small></button>`
                : '<div class="unidad vacia" aria-hidden="true"></div>';
            }).join('')}
          </div>`).join('')}
        <div class="piso-fila"><span class="etq-piso">P1</span><div class="unidad comun" style="grid-column:span 3">Lobby · Gimnasio · Club house · 2 locales</div></div>
        <div class="base">${esc(sesion.proyecto?.nombre?.toUpperCase() ?? '')} · 2 SÓTANOS · 25 PARQUEADEROS</div>
      </div>
      <div class="pila">
        <section class="card card-cuerpo">
          <h3 style="margin-bottom:12px">Resumen</h3>
          ${Object.keys(ESTADOS_APTO).map((k) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0">${pillApto(k)}<b class="num">${cuenta(k)}</b></div>`).join('')}
          <div style="border-top:1px solid var(--line);margin-top:8px;padding-top:12px">
            <small class="muted">Valor disponible</small><div style="font-size:20px;font-weight:800">${millones(valorDisp)}</div></div>
        </section>
        <section class="card card-cuerpo"><div class="leyenda" style="flex-direction:column;gap:8px">
          <span><i style="background:#d9f2e5;border:1px solid #a7dfc2"></i>Disponible</span>
          <span><i style="background:#fbe7c2;border:1px solid #f0c77b"></i>Separado</span>
          <span><i style="background:#d6d3de;border:1px solid #bdb8cb"></i>Vendido</span>
          <span class="muted" style="font-weight:500">Haz clic en una unidad para cambiar su estado.</span>
        </div></section>
      </div>
    </div>`;
  }

  function pintar() {
    const l = filtrados();
    const disp = aptos.filter((a) => a.estado === 'disponible').length;
    $('#resumen', raiz).textContent = director
      ? `${l.length} de ${aptos.length} unidades · ${disp} disponibles`
      : `${l.length} de ${disp} apartamentos disponibles`;
    $('#cuerpo', raiz).innerHTML = modo === 'fachada' ? fachada()
      : l.length ? `<div class="aptos">${l.map(tarjeta).join('')}</div>`
      : vacio('search-x', 'Ningún apartamento cumple los filtros', 'Ajusta las preferencias del cliente para ver más opciones.');
    iconos();
  }

  async function cargar() {
    // HU02-CA2: para el asesor la consulta trae SOLO las unidades disponibles
    let q = sb.from('apartamentos').select(SELECT).order('piso').order('numero');
    if (!director) q = q.eq('estado', 'disponible');
    aptos = datos(await q);
    pintar();
  }

  // Filtros en vivo (HU02-CA3)
  const enlazar = (sel, clave, tipo = 'value') => $(sel, raiz)?.addEventListener('input', (e) => { f[clave] = e.target[tipo]; pintar(); });
  enlazar('#f-estado', 'estado'); enlazar('#f-letra', 'letra'); enlazar('#f-hab', 'hab');
  enlazar('#f-area', 'areaMin'); enlazar('#f-precio', 'precioMax'); enlazar('#f-orden', 'orden');
  $('#modo')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    modo = b.dataset.m;
    $$('#modo button').forEach((x) => x.classList.toggle('activo', x === b));
    pintar();
  });
  $('#parametros')?.addEventListener('click', modalParametros);
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-editar]');
    if (b && director) modalEstado(aptos.find((a) => a.id === b.dataset.editar));
  });

  // HU03 — modal de cambio de estado
  async function modalEstado(a) {
    const [clientes, historial] = await Promise.all([
      sb.from('clientes').select('id,nombre,etapa').neq('etapa', 'no_continua').order('nombre'),
      sb.from('cambios_estado_apartamento').select('*, usuario:perfiles(nombre), cliente:clientes(nombre)').eq('apartamento_id', a.id).order('fecha', { ascending: false }).limit(6),
    ]).then((rs) => rs.map(datos));
    let estado = a.estado;
    const m = modal({
      titulo: `Apartamento ${a.numero}`,
      subtitulo: `${esc(a.tipo)} · Piso ${a.piso} · ${numero(a.area_m2)} m² · ${dinero(valorApto(a))}`,
      cuerpo: `
        <div class="campo"><label>Estado</label>
          <div><div class="seg" id="estados">${Object.entries(ESTADOS_APTO).map(([k, v]) =>
            `<button type="button" data-e="${k}" class="${k === estado ? 'activo' : ''}">${v.txt}</button>`).join('')}</div></div></div>
        <div class="campo" id="c-cliente" ${estado === 'disponible' ? 'hidden' : ''}>
          <label>Cliente que separó o compró <span class="req">*</span></label>
          <select id="cliente"><option value="">Selecciona el cliente…</option>
            ${clientes.map((c) => `<option value="${c.id}" ${a.cliente?.id === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>
          <span class="ayuda">El cliente pasará a la etapa “Separó”.</span></div>
        <div id="aviso"></div>
        ${historial.length ? `<div class="campo"><label>Historial</label><div class="timeline">${historial.map((h) => `
          <div class="tl-item"><div>${ESTADOS_APTO[h.estado_anterior]?.txt ?? '—'} → <b>${ESTADOS_APTO[h.estado_nuevo]?.txt}</b>${h.cliente ? ` · ${esc(h.cliente.nombre)}` : ''}</div>
          <small>${esc(fechaHora(h.fecha))}${h.usuario ? ' · ' + esc(h.usuario.nombre) : ''}</small></div>`).join('')}</div></div>` : ''}`,
      pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" id="g">${ic('save')} Guardar cambio</button>`,
    });
    $('#estados', m.el).addEventListener('click', (e) => {
      const b = e.target.closest('[data-e]');
      if (!b) return;
      estado = b.dataset.e;
      $$('[data-e]', m.el).forEach((x) => x.classList.toggle('activo', x === b));
      $('#c-cliente', m.el).hidden = estado === 'disponible';
      $('#aviso', m.el).innerHTML = estado === 'disponible' && a.estado === 'separado'
        ? `<div class="alerta info">${ic('info')}<div>El apartamento volverá a estar disponible para todos los asesores.</div></div>` : '';
      iconos();
    });
    const btn = $('#g', m.el);
    btn.addEventListener('click', () => conCarga(btn, async () => {
      if (estado === a.estado && ($('#cliente', m.el).value || null) === (a.cliente?.id ?? null)) return m.cerrar();
      const cliente_id = estado === 'disponible' ? null : $('#cliente', m.el).value || null;
      if (estado !== 'disponible' && !cliente_id) {
        $('#cliente', m.el).classList.add('invalido');
        return toast('Indica el cliente que separó o compró el apartamento.', 'error');
      }
      if (estado === 'disponible' && !(await confirmar(`¿Liberar el apartamento ${a.numero} y dejarlo disponible?`, { ok: 'Liberar' }))) return;
      const { data, error } = await sb.from('apartamentos').update({ estado, cliente_id }).eq('id', a.id).select();
      if (error) return toastError(error);
      if (!data?.length) return toast('No tienes permiso para cambiar el estado del inventario.', 'error');   // HU03-CA3
      m.cerrar();
      toast(`Apartamento ${a.numero}: ${ESTADOS_APTO[estado].txt}. Todos los asesores ya lo ven actualizado.`);
      cargar();
    }));
  }

  // Parámetros comerciales (RN019, RN021, RN026, RN027) — solo director
  function modalParametros() {
    const P = sesion.proyecto;
    const m = modal({
      titulo: 'Parámetros de venta',
      subtitulo: 'Aplican a todas las cotizaciones nuevas del proyecto.',
      cuerpo: `<form id="f-par" class="fila" novalidate>
        <div class="fila c2">
          <div class="campo"><label>Tope de descuento del asesor (%)</label><input name="pct_max_descuento" type="number" min="0" max="30" step="0.5" value="${Number(P.pct_max_descuento)}">
            <span class="ayuda">Sobre el valor del apartamento. La Dirección no tiene tope.</span></div>
          <div class="campo"><label>Máximo a financiar (%)</label><input name="pct_max_financiacion" type="number" min="0" max="100" step="1" value="${Number(P.pct_max_financiacion)}">
            <span class="ayuda">Cuota inicial mínima: ${100 - Number(P.pct_max_financiacion)} %.</span></div>
        </div>
        <div class="fila c3">
          <div class="campo"><label>% a financiar sugerido</label><input name="pct_financiacion_defecto" type="number" min="0" max="100" step="1" value="${Number(P.pct_financiacion_defecto)}"></div>
          <div class="campo"><label>Separación mínima ($)</label><input name="separacion_minima" type="number" min="0" step="500000" value="${Number(P.separacion_minima)}"></div>
          <div class="campo"><label>Días para seguimiento</label><input name="dias_seguimiento" type="number" min="1" max="30" value="${P.dias_seguimiento}"></div>
        </div>
      </form>`,
      pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" id="gp">${ic('save')} Guardar</button>`,
    });
    const btn = $('#gp', m.el);
    btn.addEventListener('click', () => conCarga(btn, async () => {
      const form = $('#f-par', m.el);
      const n = (k) => Number(form.elements[k].value);
      if (!validar(form, [
        ['pct_max_descuento', (v) => v !== '' && +v >= 0 && +v <= 30, 'Entre 0 y 30 %.'],
        ['pct_max_financiacion', (v) => v !== '' && +v >= 0 && +v <= 100, 'Entre 0 y 100 %.'],
        ['pct_financiacion_defecto', (v) => v !== '' && +v >= 0 && +v <= n('pct_max_financiacion'), 'No puede superar el máximo a financiar.'],
        ['separacion_minima', (v) => v !== '' && +v >= 0, 'Valor inválido.'],
        ['dias_seguimiento', (v) => +v >= 1 && +v <= 30, 'Entre 1 y 30 días.'],
      ])) return;
      const cambios = Object.fromEntries(['pct_max_descuento', 'pct_max_financiacion', 'pct_financiacion_defecto', 'separacion_minima', 'dias_seguimiento'].map((k) => [k, n(k)]));
      const { data, error } = await sb.from('proyectos').update(cambios).eq('id', P.id).select().single();
      if (error) return toastError(error);
      Object.assign(sesion.proyecto, data);
      m.cerrar();
      toast('Parámetros de venta actualizados.');
    }));
  }

  await cargar();

  // HU03-CA1: el inventario se actualiza en vivo para todos
  const canal = sb.channel('inventario')
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'apartamentos' }, (p) => {
      const viejo = aptos.find((x) => x.id === p.new.id);
      if (!director && viejo && p.new.estado !== 'disponible') toast(`El apartamento ${p.new.numero} acaba de quedar ${ESTADOS_APTO[p.new.estado].txt.toLowerCase()}.`, 'info');
      cargar();
    })
    .subscribe();
  return () => sb.removeChannel(canal);
}
