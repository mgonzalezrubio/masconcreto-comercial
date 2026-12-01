// HU02 (consultar disponibles, filtros) y HU03 (actualizar estado, solo director).
import { sb, sesion, datos, urlArchivo, valorApto } from '../sb.js';
import { encabezado } from '../app.js';
import {
  $, $$, esc, ic, iconos, dinero, numero, millones, pillApto, ESTADOS_APTO, vacio, esqueleto,
  modal, toast, toastError, conCarga, confirmar,
} from '../ui.js';

const SELECT = '*, cliente:clientes!apartamentos_cliente_id_fkey(id,nombre), tipo_info:tipos_apartamento(codigo,letra,piso_desde,prima_por_piso,precio_estimado,ficha_ruta,incluye)';

export async function render(raiz) {
  const director = sesion.esDirector;
  let aptos = [];
  const modo = director ? 'fachada' : 'lista';     // director: fachada (HU03) · asesor: lista con filtros (HU02)
  const f = { letra: '', hab: '', areaMin: '', precioMax: '', estado: director ? 'todos' : 'disponible' };

  encabezado('Inventario', director
    ? 'Estado de todas las unidades. Solo la Dirección comercial puede cambiarlo.'
    : 'Apartamentos disponibles para ofrecer, actualizados en tiempo real.');

  raiz.innerHTML = `
    <div class="herramientas" id="filtros" ${director ? 'hidden' : ''}>
      <select id="f-letra" style="width:auto"><option value="">Todos los tipos</option><option value="A">Tipo A</option><option value="B">Tipo B</option><option value="C">Tipo C</option></select>
      <select id="f-hab" style="width:auto"><option value="">Habitaciones</option><option value="1">1 habitación</option><option value="2">2 habitaciones</option><option value="3">3 habitaciones</option></select>
      <div class="input-prefijo" style="width:150px"><span>m²</span><input id="f-area" type="number" min="0" placeholder="Área mín."></div>
      <div class="input-prefijo" style="width:200px"><span>$</span><input id="f-precio" type="number" min="0" step="10" placeholder="Valor máx. (millones)"></div>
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
    return l.sort((a, b) => valorApto(a) - valorApto(b));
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
                <button class="unidad ${a.estado}" data-editar="${a.id}" title="${esc(a.tipo)} · ${dinero(valorApto(a))}">${esc(a.numero)}<small>${letra} · ${numero(a.area_m2)} m²</small></button>`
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
      ? `${aptos.length} unidades · ${disp} disponibles`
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
  enlazar('#f-letra', 'letra'); enlazar('#f-hab', 'hab');
  enlazar('#f-area', 'areaMin'); enlazar('#f-precio', 'precioMax');
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-editar]');
    if (b && director) modalEstado(aptos.find((a) => a.id === b.dataset.editar));
  });

  // HU03 — modal de cambio de estado
  async function modalEstado(a) {
    const clientes = datos(await sb.from('clientes').select('id,nombre,etapa').neq('etapa', 'no_continua').order('nombre'));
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
        <div id="aviso"></div>`,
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
