// HU04 (datos del comprador), HU05 (generar), HU06 (plan de pagos), HU07 (nueva versión).
import { sb, sesion, datos } from '../sb.js';
import { encabezado, ir } from '../app.js';
import {
  $, $$, esc, ic, iconos, dinero, numero, opciones, FORMAS_PAGO, TIPOS_ID, vacio, esqueleto,
  modal, toast, toastError, conCarga, mensajeError, pillEtapa,
} from '../ui.js';
import { formComprador, guardarComprador, compradorCompleto } from '../componentes.js';
import { calcularPlan, mesesHastaEntrega } from '../plan-pagos.js';
import { verPDF, descargarPDF, numeroCotizacion } from '../pdf-cotizacion.js';
import { enviarCotizacion } from '../correos.js';

export async function render(raiz, params) {
  raiz.innerHTML = esqueleto(4, 120);
  const P = sesion.proyecto;
  const reglas = {
    pct_min: Number(P.pct_min), pct_max: Number(P.pct_max),
    separacion_minima: Number(P.separacion_minima), max_meses: mesesHastaEntrega(P.fecha_entrega),
  };

  let [clientes, aptos] = await Promise.all([
    sb.from('clientes').select('*').order('nombre'),
    sb.from('apartamentos').select('*').eq('estado', 'disponible').order('precio'),
  ]).then((rs) => rs.map(datos));

  // Estado del formulario
  let base = null;                                   // cotización que se modifica (HU07)
  let cliente = clientes.find((c) => c.id === params.cliente) ?? null;
  let apto = aptos.find((a) => a.id === params.apto) ?? null;
  let editandoComprador = false;
  const plan = { separacion: Math.max(reglas.separacion_minima, 10_000_000), pct: Number(P.pct_cuota_inicial), meses: reglas.max_meses, forma: 'credito_hipotecario' };
  const fa = { hab: '', parq: false };
  let aptoNoDisponible = null;

  if (params.desde) {
    base = datos(await sb.from('cotizaciones').select('*').eq('id', params.desde).single());
    if (base.estado !== 'vigente') { toast('Solo se puede modificar la versión vigente.', 'error'); return ir(`clientes/${base.cliente_id}`); }
    cliente = clientes.find((c) => c.id === base.cliente_id);
    apto = aptos.find((a) => a.id === base.apartamento_id) ?? null;
    if (!apto) aptoNoDisponible = base.snapshot.apartamento.numero;
    Object.assign(plan, { separacion: Number(base.separacion), pct: Number(base.pct_cuota_inicial), meses: Math.min(base.meses, reglas.max_meses), forma: base.forma_pago_saldo });
  }
  if (params.apto && !apto) aptoNoDisponible = '(seleccionado)';
  if (!raiz.isConnected) return;                 // el usuario ya navegó a otra vista

  encabezado(
    base ? `Modificar cotización ${numeroCotizacion(base)}` : 'Nueva cotización',
    base ? `Se creará la versión ${base.version + 1}; la actual se conserva como reemplazada.` : `${esc(P.nombre)} · el plan de pagos se calcula en vivo`,
    `<a class="btn fantasma" href="${base ? `#/clientes/${base.cliente_id}` : '#/cotizaciones'}">${ic('x')}<span class="txt">Cancelar</span></a>`);

  raiz.innerHTML = `
    <div class="cotizador">
      <div class="pila">
        <section class="card card-cuerpo paso" id="paso1"></section>
        <section class="card card-cuerpo paso" id="paso2"></section>
        <section class="card card-cuerpo paso" id="paso3"></section>
      </div>
      <aside class="card resumen" id="resumen"></aside>
    </div>`;

  // ------------------------------------------------------------ Paso 1: cliente
  function pintarPaso1() {
    const listo = cliente && compradorCompleto(cliente) && !editandoComprador;
    $('#paso1', raiz).className = `card card-cuerpo paso ${listo ? 'listo' : ''}`;
    $('#paso1', raiz).innerHTML = `
      <div class="paso-num">${listo ? ic('check') : '1'}</div>
      <div class="paso-cuerpo pila" style="gap:14px">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <h2 style="flex:1">Cliente y datos del comprador</h2>
          ${base ? '' : `<select id="sel-cliente" style="max-width:320px"><option value="">Selecciona el cliente…</option>
            ${clientes.map((c) => `<option value="${c.id}" ${cliente?.id === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>`}
        </div>
        ${!cliente ? `<p class="muted">Elige el cliente que está en la reunión. Si es nuevo, regístralo primero en <a href="#/clientes">Clientes</a>.</p>`
        : listo ? `
          <div class="fila c3">
            <div class="dato"><small>Comprador</small><b>${esc(cliente.nombre)}</b></div>
            <div class="dato"><small>Identificación</small><b>${esc(cliente.tipo_identificacion)} ${esc(cliente.identificacion)}</b></div>
            <div class="dato"><small>Correo</small><b class="${cliente.correo ? '' : 'falta'}">${esc(cliente.correo ?? 'Sin correo (no se podrá enviar)')}</b></div>
          </div>
          <div style="display:flex;gap:10px;align-items:center">${pillEtapa(cliente.etapa)}<span class="muted" style="flex:1">${esc(cliente.dir_residencia)}</span>
            <button class="btn sm" id="editar-comprador">${ic('pencil')} Editar datos</button></div>`
        : `
          <div class="alerta info">${ic('info')}<div>Completa los datos del comprador. Lo que ya está registrado aparece precargado y se guardará en su perfil.</div></div>
          ${formComprador(cliente, 'f-comp')}
          <div style="display:flex;justify-content:flex-end;gap:10px">
            ${editandoComprador ? '<button class="btn" id="cancelar-comprador">Cancelar</button>' : ''}
            <button class="btn primario" id="guardar-comprador">${ic('save')} Guardar datos del comprador</button></div>`}
      </div>`;
    iconos();
  }

  // ------------------------------------------------------------ Paso 2: apartamento
  function pintarPaso2() {
    const lista = aptos.filter((a) => (!fa.hab || a.habitaciones === Number(fa.hab)) && (!fa.parq || a.parqueadero));
    $('#paso2', raiz).className = `card card-cuerpo paso ${apto ? 'listo' : ''}`;
    $('#paso2', raiz).innerHTML = `
      <div class="paso-num">${apto ? ic('check') : '2'}</div>
      <div class="paso-cuerpo pila" style="gap:14px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h2 style="flex:1">Apartamento</h2>
          <select id="fa-hab" style="width:auto"><option value="">Todas</option><option value="2" ${fa.hab === '2' ? 'selected' : ''}>2 hab.</option><option value="3" ${fa.hab === '3' ? 'selected' : ''}>3 hab.</option></select>
          <label class="check"><input type="checkbox" id="fa-parq" ${fa.parq ? 'checked' : ''}> Con parqueadero</label>
        </div>
        ${aptoNoDisponible ? `<div class="alerta warn">${ic('triangle-alert')}<div>El apartamento ${esc(aptoNoDisponible)} ya no está disponible. Elige otra unidad.</div></div>` : ''}
        ${lista.length ? `<div class="selector-apto">${lista.map((a) => `
          <button type="button" class="opcion-apto ${apto?.id === a.id ? 'activo' : ''}" data-apto="${a.id}">
            <b>${esc(a.numero)}</b> <small>${esc(a.tipo)}</small>
            <small>${numero(a.area_m2)} m² · ${a.habitaciones} hab.${a.parqueadero ? ' · parq.' : ''}${a.cuarto_util ? ' · útil' : ''}</small>
            <div class="p num">${dinero(a.precio)}</div></button>`).join('')}</div>`
        : vacio('building', 'No hay apartamentos disponibles con esos filtros')}
      </div>`;
    iconos();
  }

  // ------------------------------------------------------------ Paso 3: plan de pagos
  function pintarPaso3() {
    $('#paso3', raiz).innerHTML = `
      <div class="paso-num">3</div>
      <div class="paso-cuerpo pila" style="gap:14px">
        <h2>Plan de pagos</h2>
        <form id="f-plan" class="fila" novalidate>
          <div class="fila c2">
            <div class="campo"><label>Separación</label>
              <div class="input-prefijo"><span>$</span><input name="separacion" type="number" min="0" step="500000" value="${plan.separacion}"></div>
              <span class="ayuda">Mínimo ${dinero(reglas.separacion_minima)}</span></div>
            <div class="campo"><label>Cuota inicial: <b id="pct-txt">${numero(plan.pct)} %</b></label>
              <div style="display:flex;gap:10px;align-items:center;height:42px">
                <input name="pct_rango" type="range" min="${reglas.pct_min}" max="${reglas.pct_max}" step="1" value="${plan.pct}" style="height:auto;border:0;box-shadow:none;padding:0">
                <input name="pct" type="number" min="${reglas.pct_min}" max="${reglas.pct_max}" step="0.5" value="${plan.pct}" style="width:84px"></div>
              <span class="ayuda">Entre ${reglas.pct_min} % y ${reglas.pct_max} %</span></div>
          </div>
          <div class="fila c2">
            <div class="campo"><label>Número de cuotas mensuales</label>
              <input name="meses" type="number" min="1" max="${reglas.max_meses}" value="${plan.meses}">
              <span class="ayuda">Máximo ${reglas.max_meses} (hasta la entrega del proyecto)</span></div>
            <div class="campo"><label>Forma de pago del saldo</label>
              <select name="forma">${opciones(FORMAS_PAGO, plan.forma)}</select></div>
          </div>
        </form>
      </div>`;
    const form = $('#f-plan', raiz);
    form.addEventListener('input', (e) => {                    // HU06-CA2: recálculo inmediato
      if (e.target.name === 'pct_rango') form.pct.value = e.target.value;
      if (e.target.name === 'pct') form.pct_rango.value = e.target.value;
      Object.assign(plan, { separacion: form.separacion.value, pct: form.pct.value, meses: form.meses.value, forma: form.forma.value });
      $('#pct-txt', raiz).textContent = `${numero(plan.pct)} %`;
      pintarResumen();
    });
  }

  // ------------------------------------------------------------ Resumen
  function pintarResumen() {
    const form = $('#f-plan', raiz);
    const r = apto ? calcularPlan({ precio: apto.precio, ...plan, reglas }) : null;
    // HU06-CA3: marcar en rojo los valores ilógicos
    if (form) for (const k of ['separacion', 'pct', 'meses']) {
      form[k].classList.toggle('invalido', !!r?.errores[k]);
    }
    const errores = r ? Object.values(r.errores) : [];
    const listoCliente = cliente && compradorCompleto(cliente) && !editandoComprador;
    const puede = listoCliente && r?.valido && r.cuadra;
    const w = (v) => r ? `${Math.max(0, (v / r.precio) * 100)}%` : '0';
    $('#resumen', raiz).innerHTML = `
      <div class="cab-res">
        <small>${apto ? `Apartamento ${esc(apto.numero)} · ${esc(apto.tipo)}` : 'Selecciona un apartamento'}</small>
        <div class="total num">${r ? dinero(r.precio) : '$ —'}</div>
        <small>${cliente ? esc(cliente.nombre) : 'Sin cliente'}</small>
      </div>
      ${r ? `
        <div class="barra-plan">
          <i style="width:${w(r.separacion)};background:#2c1f6e"></i>
          <i style="width:${w(r.aFinanciar)};background:var(--brand-2)"></i>
          <i style="width:${w(r.saldo)};background:#d8d4ca"></i>
        </div>
        <div class="desglose">
          <div class="linea"><span>Separación</span><b>${dinero(r.separacion)}</b></div>
          <div class="linea"><span>${r.meses > 1 ? `${r.meses - 1} cuotas de` : 'Cuota única'}</span><b>${dinero(r.cuotaMensual)}</b></div>
          ${r.meses > 1 ? `<div class="linea"><span>Última cuota (ajuste)</span><b>${dinero(r.ultimaCuota)}</b></div>` : ''}
          <div class="linea"><span><b>Cuota inicial (${numero(r.pct)} %)</b></span><b>${dinero(r.cuotaInicial)}</b></div>
          <div class="linea"><span>Saldo · ${esc(FORMAS_PAGO[plan.forma])}</span><b>${dinero(r.saldo)}</b></div>
          <div class="linea total"><span><b>Total</b></span><b>${dinero(r.total)}</b></div>
        </div>
        <div class="cuadre ${r.cuadra ? 'ok' : 'bad'}">${ic(r.cuadra ? 'circle-check' : 'circle-x')} ${r.cuadra ? 'La suma es exactamente el precio del apartamento' : 'La suma no cuadra con el precio'}</div>
        ${errores.length ? `<div style="padding:12px 20px 0"><div class="alerta bad">${ic('circle-alert')}<div>${errores.map(esc).join('<br>')}</div></div></div>` : ''}`
      : `<div class="card-cuerpo muted">Elige el cliente y el apartamento para ver el plan de pagos.</div>`}
      <div style="padding:18px 20px 20px;display:flex;flex-direction:column;gap:8px">
        <button class="btn primario" id="generar" ${puede ? '' : 'disabled'} style="height:46px">${ic('file-check-2')} ${base ? `Generar versión ${base.version + 1}` : 'Generar cotización'}</button>
        ${!listoCliente && cliente ? '<small class="muted" style="text-align:center">Guarda los datos del comprador para continuar.</small>' : ''}
        <small class="muted" style="text-align:center">Generar la cotización no separa el apartamento.</small>
      </div>`;
    iconos();
  }

  const pintarTodo = () => { pintarPaso1(); pintarPaso2(); pintarPaso3(); pintarResumen(); };

  // ------------------------------------------------------------ Eventos
  raiz.addEventListener('change', (e) => {
    if (e.target.id === 'sel-cliente') {
      cliente = clientes.find((c) => c.id === e.target.value) ?? null;
      editandoComprador = false;
      pintarPaso1(); pintarResumen();
    }
    if (e.target.id === 'fa-hab') { fa.hab = e.target.value; pintarPaso2(); }
    if (e.target.id === 'fa-parq') { fa.parq = e.target.checked; pintarPaso2(); }
  });

  raiz.addEventListener('click', async (e) => {
    const op = e.target.closest('[data-apto]');
    if (op) {                                                  // HU07-CA3: cambiar apto recalcula todo
      apto = aptos.find((a) => a.id === op.dataset.apto);
      aptoNoDisponible = null;
      pintarPaso2(); pintarResumen();
      return;
    }
    if (e.target.closest('#editar-comprador')) { editandoComprador = true; pintarPaso1(); pintarResumen(); return; }
    if (e.target.closest('#cancelar-comprador')) { editandoComprador = false; pintarPaso1(); pintarResumen(); return; }
    const gc = e.target.closest('#guardar-comprador');
    if (gc) {
      await conCarga(gc, async () => {
        const c = await guardarComprador($('#f-comp', raiz), cliente.id);
        if (!c) return;
        cliente = c;
        clientes = clientes.map((x) => (x.id === c.id ? c : x));
        editandoComprador = false;
        pintarPaso1(); pintarResumen();
      });
      return;
    }
    const gen = e.target.closest('#generar');
    if (gen) await conCarga(gen, generar);
  });

  async function generar() {
    const { data, error } = await sb.rpc('generar_cotizacion', {
      p_cliente: cliente.id, p_apartamento: apto.id,
      p_separacion: Math.round(Number(plan.separacion)), p_pct: Number(plan.pct), p_meses: Math.trunc(Number(plan.meses)),
      p_forma_pago: plan.forma, p_reemplaza: base?.id ?? null,
    });
    if (error) {
      if (/APTO_NO_DISPONIBLE/.test(error.message)) {         // HU05-CA3
        aptoNoDisponible = apto.numero;
        apto = null;
        aptos = datos(await sb.from('apartamentos').select('*').eq('estado', 'disponible').order('precio'));
        pintarPaso2(); pintarResumen();
      }
      return toast(mensajeError(error), 'error');
    }
    exito(data);
  }

  function exito(cot) {
    const m = modal({
      titulo: `Cotización ${numeroCotizacion(cot)} generada`,
      subtitulo: `${esc(cliente.nombre)} · Apartamento ${esc(apto.numero)} · ${dinero(cot.precio)}`,
      cuerpo: `
        <div class="alerta ok">${ic('circle-check')}<div>Se asignó el consecutivo <b>${String(cot.numero).padStart(4, '0')}</b>${cot.version > 1 ? ` (versión ${cot.version})` : ''} con fecha de hoy. El cliente quedó en etapa <b>Cotizado</b> y el apartamento sigue <b>disponible</b>.</div></div>
        ${cliente.correo ? '' : `<div class="alerta warn">${ic('mail-warning')}<div>El cliente no tiene correo: regístralo en su ficha para poder enviarle la cotización.</div></div>`}`,
      pie: `
        <button class="btn" id="m-ver">${ic('eye')} Ver PDF</button>
        <button class="btn" id="m-desc">${ic('download')} Descargar</button>
        <button class="btn primario" id="m-env" ${cliente.correo ? '' : 'disabled'}>${ic('send')} Enviar al cliente</button>`,
      alCerrar: () => ir(`clientes/${cliente.id}`),
    });
    $('#m-ver', m.el).addEventListener('click', () => verPDF(cot));
    $('#m-desc', m.el).addEventListener('click', () => descargarPDF(cot));
    const env = $('#m-env', m.el);
    env.addEventListener('click', () => conCarga(env, async () => {
      try {
        const r = await enviarCotizacion(cot);                   // HU08-CA1
        toast(`Cotización enviada a ${r.destino}.`);
        m.cerrar();
      } catch (e) { toastError(e); }
    }));
  }

  pintarTodo();
}
