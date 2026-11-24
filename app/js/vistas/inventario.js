// HU02 (consultar disponibles, filtros) y HU03 (actualizar estado, solo director).
import { sb, sesion, datos } from '../sb.js';
import { encabezado } from '../app.js';
import {
  $, $$, esc, ic, iconos, dinero, numero, millones, fechaHora, pillApto, ESTADOS_APTO, vacio, esqueleto,
  modal, toast, toastError, conCarga, confirmar,
} from '../ui.js';

export async function render(raiz) {
  const director = sesion.esDirector;
  let aptos = [];
  let modo = director ? 'fachada' : 'lista';
  const f = { hab: '', parq: false, util: false, areaMin: '', precioMax: '', estado: director ? 'todos' : 'disponible', orden: 'precio' };

  encabezado('Inventario', director
    ? 'Estado de todas las unidades. Solo la Dirección comercial puede cambiarlo.'
    : 'Apartamentos disponibles para ofrecer, actualizados en tiempo real.',
    director ? `<div class="seg" id="modo"><button class="activo" data-m="fachada">${ic('building-2')} Fachada</button><button data-m="lista">${ic('layout-grid')} Lista</button></div>` : '');

  raiz.innerHTML = `
    <div class="herramientas" id="filtros">
      ${director ? `<select id="f-estado" style="width:auto"><option value="todos">Todos los estados</option>${Object.entries(ESTADOS_APTO).map(([k, v]) => `<option value="${k}">${v.txt}</option>`).join('')}</select>` : ''}
      <select id="f-hab" style="width:auto"><option value="">Habitaciones</option><option value="2">2 habitaciones</option><option value="3">3 habitaciones</option></select>
      <div class="input-prefijo" style="width:150px"><span>m²</span><input id="f-area" type="number" min="0" placeholder="Área mín."></div>
      <div class="input-prefijo" style="width:190px"><span>$</span><input id="f-precio" type="number" min="0" step="10" placeholder="Precio máx. (millones)"></div>
      <label class="check"><input type="checkbox" id="f-parq"> Parqueadero</label>
      <label class="check"><input type="checkbox" id="f-util"> Cuarto útil</label>
      <span class="espacio"></span>
      <select id="f-orden" style="width:auto"><option value="precio">Menor precio</option><option value="-precio">Mayor precio</option><option value="area">Menor área</option><option value="-area">Mayor área</option><option value="numero">Número</option></select>
    </div>
    <div id="resumen" class="muted" style="margin:-4px 0 14px;font-weight:600"></div>
    <div id="cuerpo">${esqueleto(3, 160)}</div>`;

  const filtrados = () => {
    let l = aptos.filter((a) =>
      (f.estado === 'todos' || a.estado === f.estado) &&                       // HU02-CA2: el asesor solo ve disponibles
      (!f.hab || a.habitaciones === Number(f.hab)) &&
      (!f.parq || a.parqueadero) && (!f.util || a.cuarto_util) &&
      (!f.areaMin || Number(a.area_m2) >= Number(f.areaMin)) &&
      (!f.precioMax || Number(a.precio) <= Number(f.precioMax) * 1e6));
    const [signo, campo] = f.orden.startsWith('-') ? [-1, f.orden.slice(1)] : [1, f.orden];
    const val = (a) => campo === 'area' ? Number(a.area_m2) : campo === 'numero' ? Number(a.numero) : Number(a.precio);
    return l.sort((a, b) => signo * (val(a) - val(b)));
  };

  const rasgo = (icono, txt, si = true) => `<span class="rasgo ${si ? '' : 'no'}">${ic(icono)}${txt}</span>`;

  function tarjeta(a) {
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
        <div class="pie">
          <div><small class="muted">Precio</small><div class="precio num">${dinero(a.precio)}</div></div>
          ${director
            ? `<button class="btn sm" data-editar="${a.id}">${ic('pencil')} Estado</button>`
            : `<a class="btn sm primario" href="#/cotizar?apto=${a.id}">${ic('file-plus-2')} Cotizar</a>`}
        </div>
      </article>`;
  }

  function fachada() {
    const pisos = [...new Set(aptos.map((a) => a.piso))].sort((a, b) => b - a);
    const visibles = new Set(filtrados().map((a) => a.id));
    const cuenta = (e) => aptos.filter((a) => a.estado === e).length;
    const valorDisp = aptos.filter((a) => a.estado === 'disponible').reduce((s, a) => s + Number(a.precio), 0);
    return `
    <div class="fachada-envoltura">
      <div class="fachada">
        <div class="techo"></div>
        ${pisos.map((p) => `
          <div class="piso-fila"><span class="etq-piso">P${p}</span>
            ${aptos.filter((a) => a.piso === p).sort((a, b) => a.numero.localeCompare(b.numero)).map((a) => `
              <button class="unidad ${a.estado}" data-editar="${a.id}" title="${esc(a.tipo)} · ${dinero(a.precio)}"
                style="${visibles.has(a.id) ? '' : 'opacity:.25'}">${esc(a.numero)}<small>${numero(a.area_m2)} m²</small></button>`).join('')}
          </div>`).join('')}
        <div class="base">${esc(sesion.proyecto?.nombre?.toUpperCase() ?? '')}</div>
      </div>
      <div class="pila">
        <section class="card card-cuerpo">
          <h3 style="margin-bottom:12px">Resumen</h3>
          ${Object.entries(ESTADOS_APTO).map(([k, v]) => `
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
    let q = sb.from('apartamentos').select('*, cliente:clientes!apartamentos_cliente_id_fkey(id,nombre)').order('piso').order('numero');
    if (!director) q = q.eq('estado', 'disponible');
    aptos = datos(await q);
    pintar();
  }

  // Filtros en vivo (HU02-CA3)
  const enlazar = (sel, clave, tipo = 'value') => $(sel, raiz)?.addEventListener('input', (e) => { f[clave] = e.target[tipo]; pintar(); });
  enlazar('#f-estado', 'estado'); enlazar('#f-hab', 'hab'); enlazar('#f-area', 'areaMin'); enlazar('#f-precio', 'precioMax');
  enlazar('#f-parq', 'parq', 'checked'); enlazar('#f-util', 'util', 'checked'); enlazar('#f-orden', 'orden');
  $('#modo')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    modo = b.dataset.m;
    $$('#modo button').forEach((x) => x.classList.toggle('activo', x === b));
    pintar();
  });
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
      subtitulo: `${esc(a.tipo)} · Piso ${a.piso} · ${numero(a.area_m2)} m² · ${dinero(a.precio)}`,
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
