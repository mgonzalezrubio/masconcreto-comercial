// HU04 (datos del comprador), HU05 (generar), HU06 (precio y forma de pago), HU07 (nueva versión).
import { sb, sesion, datos, urlArchivo, valorApto } from '../sb.js';
import { encabezado, ir } from '../app.js';
import {
  $, $$, esc, ic, iconos, dinero, numero, esqueleto, vacio,
  modal, toast, toastError, conCarga, mensajeError, pillEtapa,
} from '../ui.js';
import { formComprador, guardarComprador, compradorCompleto } from '../componentes.js';
import { calcularPlan, reglasDe } from '../plan-pagos.js';
import { verPDF, descargarPDF, numeroCotizacion } from '../pdf-cotizacion.js';
import { enviarCotizacion } from '../correos.js';

const ENTIDADES = {
  credito_hipotecario: 'Crédito hipotecario',
  leasing_habitacional: 'Leasing habitacional',
  subsidio_y_credito: 'Subsidio + crédito',
};
const SELECT_APTOS = '*, tipo_info:tipos_apartamento(codigo,piso_desde,prima_por_piso,precio_estimado,ficha_ruta,incluye)';

export async function render(raiz, params) {
  raiz.innerHTML = esqueleto(4, 120);
  const P = sesion.proyecto;
  const reglas = reglasDe(P, sesion.esDirector);

  let [clientes, aptos] = await Promise.all([
    sb.from('clientes').select('*').order('nombre'),
    sb.from('apartamentos').select(SELECT_APTOS).eq('estado', 'disponible').order('piso').order('numero'),
  ]).then((rs) => rs.map(datos));

  let base = null;                                   // cotización que se modifica (HU07)
  let cliente = clientes.find((c) => c.id === params.cliente) ?? null;
  let apto = aptos.find((a) => a.id === params.apto) ?? null;
  let editandoComprador = false;
  let aptoNoDisponible = null;
  const fa = { letra: '', hab: '' };
  const plan = {
    descuento: 0,
    financia: true,
    pctFinanciar: Number(P.pct_financiacion_defecto ?? reglas.pct_max_financiacion),
    forma: 'credito_hipotecario',
    separacion: Math.max(reglas.separacion_minima, 10_000_000),
    meses: reglas.max_meses,
  };

  if (params.desde) {
    base = datos(await sb.from('cotizaciones').select('*').eq('id', params.desde).single());
    if (base.estado !== 'vigente') { toast('Solo se puede modificar la versión vigente.', 'error'); return ir(`clientes/${base.cliente_id}`); }
    cliente = clientes.find((c) => c.id === base.cliente_id);
    apto = aptos.find((a) => a.id === base.apartamento_id) ?? null;
    if (!apto) aptoNoDisponible = base.snapshot.apartamento.numero;
    Object.assign(plan, {
      descuento: Number(base.descuento), financia: base.financia,
      pctFinanciar: base.financia ? Number(base.pct_financiar) : plan.pctFinanciar,
      forma: base.financia ? base.forma_pago_saldo : 'credito_hipotecario',
      separacion: Number(base.separacion), meses: Math.min(base.meses, reglas.max_meses),
    });
  }
  if (params.apto && !apto) aptoNoDisponible = '(seleccionado)';
  if (!raiz.isConnected) return;                 // el usuario ya navegó a otra vista

  encabezado(
    base ? `Modificar cotización ${numeroCotizacion(base)}` : 'Nueva cotización',
    base ? `Se creará la versión ${base.version + 1}; la actual se conserva como reemplazada.` : `${esc(P.nombre)} · el precio y la forma de pago se calculan en vivo`,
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

  const calcular = () => apto ? calcularPlan({
    valorBase: apto.precio, prima: apto.prima_altura, descuento: plan.descuento, financia: plan.financia,
    pctFinanciar: plan.pctFinanciar, separacion: plan.separacion, meses: plan.meses, reglas,
  }) : null;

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
    const lista = aptos.filter((a) => (!fa.letra || a.tipo_codigo?.startsWith(fa.letra)) && (!fa.hab || a.habitaciones === Number(fa.hab)));
    const ficha = apto?.tipo_info?.ficha_ruta;
    $('#paso2', raiz).className = `card card-cuerpo paso ${apto ? 'listo' : ''}`;
    $('#paso2', raiz).innerHTML = `
      <div class="paso-num">${apto ? ic('check') : '2'}</div>
      <div class="paso-cuerpo pila" style="gap:14px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h2 style="flex:1">Apartamento</h2>
          <select id="fa-letra" style="width:auto"><option value="">Todos los tipos</option>
            ${['A', 'B', 'C'].map((l) => `<option value="${l}" ${fa.letra === l ? 'selected' : ''}>Tipo ${l}</option>`).join('')}</select>
          <select id="fa-hab" style="width:auto"><option value="">Habitaciones</option>
            ${[1, 2, 3].map((h) => `<option value="${h}" ${fa.hab === String(h) ? 'selected' : ''}>${h} hab.</option>`).join('')}</select>
        </div>
        ${aptoNoDisponible ? `<div class="alerta warn">${ic('triangle-alert')}<div>El apartamento ${esc(aptoNoDisponible)} ya no está disponible. Elige otra unidad.</div></div>` : ''}
        ${lista.length ? `<div class="selector-apto">${lista.map((a) => `
          <button type="button" class="opcion-apto ${apto?.id === a.id ? 'activo' : ''}" data-apto="${a.id}">
            <b>${esc(a.numero)}</b> <small>${esc(a.tipo)} · piso ${a.piso}</small>
            <small>${numero(a.area_m2)} m² · ${a.habitaciones} hab. · ${a.banos} baños</small>
            <div class="p num">${dinero(valorApto(a))}${a.tipo_info?.precio_estimado ? ' <span class="muted" title="Precio estimado" style="font-weight:600">*</span>' : ''}</div></button>`).join('')}</div>`
        : vacio('building', 'No hay apartamentos disponibles con esos filtros')}
        ${apto ? `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <span class="muted" style="flex:1">${esc(apto.tipo_info?.incluye ?? '')}</span>
          ${ficha ? `<a class="btn sm" href="${esc(urlArchivo(ficha))}" target="_blank" rel="noopener">${ic('file-image')} Ficha del ${esc(apto.tipo.split('·')[0].trim())}</a>` : ''}</div>` : ''}
        ${aptos.some((a) => a.tipo_info?.precio_estimado) ? '<small class="muted">* Precio estimado por m²: la constructora aún no publica la ficha de esa tipología.</small>' : ''}
      </div>`;
    iconos();
  }

  // ------------------------------------------------------------ Paso 3: precio y forma de pago
  function pintarPaso3() {
    const t = apto?.tipo_info;
    $('#paso3', raiz).innerHTML = `
      <div class="paso-num">3</div>
      <div class="paso-cuerpo pila" style="gap:16px">
        <h2>Precio y forma de pago</h2>
        <form id="f-plan" class="pila" style="gap:16px" novalidate>
          <div class="formato-pago">
            <div class="fp-titulo">PRECIO Y FORMA DE PAGO</div>
            <div class="fp-grid">
              <div class="fp-col">
                <div class="fp-fila"><span>Valor</span><b class="num" id="fp-valor">—</b></div>
                <div class="fp-fila"><span>Prima de altura
                  <small>${t && Number(t.prima_por_piso) ? `Piso ${apto.piso} · ${dinero(t.prima_por_piso)} por piso sobre el ${t.piso_desde}` : 'Sin prima en esta tipología'}</small></span>
                  <b class="num" id="fp-prima">—</b></div>
                <div class="fp-fila"><span>Descuento <small id="fp-tope"></small></span>
                  <div class="input-prefijo" style="width:180px"><span>$</span><input name="descuento" type="number" min="0" step="500000" value="${plan.descuento}"></div></div>
                <div class="fp-fila total"><span>Valor neto</span><b class="num" id="fp-neto">—</b></div>
              </div>
              <div class="fp-col">
                <div class="fp-fila"><span>¿Va a financiar?</span>
                  <div class="seg" id="seg-financia">
                    <button type="button" data-f="si" class="${plan.financia ? 'activo' : ''}">SÍ</button>
                    <button type="button" data-f="no" class="${plan.financia ? '' : 'activo'}">NO</button></div></div>
                <div class="fp-fila" id="fila-pct" ${plan.financia ? '' : 'hidden'}><span>% a financiar <small>máximo ${reglas.pct_max_financiacion} %</small></span>
                  <div style="display:flex;gap:8px;align-items:center"><input name="pct" type="number" min="1" max="${reglas.pct_max_financiacion}" step="1" value="${plan.pctFinanciar}" style="width:84px">
                  <b class="num" id="fp-financiado" style="min-width:120px;text-align:right">—</b></div></div>
                <div class="fp-fila" id="fila-entidad" ${plan.financia ? '' : 'hidden'}><span>Financia con</span>
                  <select name="forma" style="width:200px">${Object.entries(ENTIDADES).map(([k, v]) => `<option value="${k}" ${plan.forma === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
                <div class="fp-fila total"><span>CUOTA INICIAL <small id="fp-pct-ci"></small></span><b class="num" id="fp-ci">—</b></div>
              </div>
            </div>
          </div>
          <div class="fila c2">
            <div class="campo"><label>Separación</label>
              <div class="input-prefijo"><span>$</span><input name="separacion" type="number" min="0" step="500000" value="${plan.separacion}"></div>
              <span class="ayuda">Mínimo ${dinero(reglas.separacion_minima)}. Hace parte de la cuota inicial.</span></div>
            <div class="campo"><label>Cuotas mensuales para completar la cuota inicial</label>
              <input name="meses" type="number" min="1" max="${reglas.max_meses}" value="${plan.meses}">
              <span class="ayuda">Máximo ${reglas.max_meses} (hasta la entrega del proyecto)</span></div>
          </div>
        </form>
      </div>`;
    const form = $('#f-plan', raiz);
    form.addEventListener('input', () => {                       // HU06-CA2: recálculo inmediato
      Object.assign(plan, {
        descuento: form.descuento.value, pctFinanciar: form.pct.value, forma: form.forma.value,
        separacion: form.separacion.value, meses: form.meses.value,
      });
      actualizarCalculo();
    });
    $('#seg-financia', raiz).addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]');
      if (!b) return;
      plan.financia = b.dataset.f === 'si';
      $$('#seg-financia button', raiz).forEach((x) => x.classList.toggle('activo', x === b));
      $('#fila-pct', raiz).hidden = !plan.financia;
      $('#fila-entidad', raiz).hidden = !plan.financia;
      actualizarCalculo();
    });
    actualizarCalculo();
  }

  // Actualiza las celdas calculadas sin volver a pintar los campos (no se pierde el foco)
  function actualizarCalculo() {
    const r = calcular();
    const set = (id, v) => { const el = $(id, raiz); if (el) el.textContent = v; };
    if (r) {
      set('#fp-valor', dinero(r.valorBase));
      set('#fp-prima', dinero(r.prima));
      set('#fp-neto', dinero(r.neto));
      set('#fp-financiado', dinero(r.financiado));
      set('#fp-ci', dinero(r.cuotaInicial));
      set('#fp-pct-ci', `${numero(r.pctCuotaInicial)} % del valor neto`);
      set('#fp-tope', sesion.esDirector ? 'sin tope (director)' : `hasta ${dinero(r.topeDescuento)}`);
    }
    const form = $('#f-plan', raiz);
    if (form) for (const [campo, err] of [['descuento', 'descuento'], ['pct', 'pct'], ['separacion', 'separacion'], ['meses', 'meses']]) {
      form[campo].classList.toggle('invalido', !!r?.errores[err]);   // HU06-CA3
    }
    pintarResumen(r);
  }

  // ------------------------------------------------------------ Resumen
  function pintarResumen(r = calcular()) {
    const errores = r ? Object.values(r.errores) : [];
    const listoCliente = cliente && compradorCompleto(cliente) && !editandoComprador;
    const puede = listoCliente && r?.valido && r.cuadra;
    const w = (v) => (r ? `${Math.max(0, (v / r.neto) * 100)}%` : '0');
    $('#resumen', raiz).innerHTML = `
      <div class="cab-res">
        <small>${apto ? `Apartamento ${esc(apto.numero)} · ${esc(apto.tipo)} · piso ${apto.piso}` : 'Selecciona un apartamento'}</small>
        <div class="total num">${r ? dinero(r.neto) : '$ —'}</div>
        <small>${cliente ? esc(cliente.nombre) : 'Sin cliente'} · valor neto</small>
      </div>
      ${r ? `
        <div class="barra-plan">
          <i style="width:${w(r.separacion)};background:#2c1f6e" title="Separación"></i>
          <i style="width:${w(r.aCuotas)};background:var(--brand-2)" title="Cuotas"></i>
          <i style="width:${w(r.financiado)};background:#d8d4ca" title="Financiado"></i>
        </div>
        <div class="desglose">
          <div class="linea"><span>Valor</span><b>${dinero(r.valorBase)}</b></div>
          <div class="linea"><span>+ Prima de altura</span><b>${dinero(r.prima)}</b></div>
          <div class="linea"><span>− Descuento</span><b>${dinero(r.descuento)}</b></div>
          <div class="linea"><span><b>Valor neto</b></span><b>${dinero(r.neto)}</b></div>
          <div class="linea"><span>Separación</span><b>${dinero(r.separacion)}</b></div>
          <div class="linea"><span>${r.meses > 1 ? `${r.meses - 1} cuotas de` : 'Cuota única'}</span><b>${dinero(r.cuotaMensual)}</b></div>
          ${r.meses > 1 ? `<div class="linea"><span>Última cuota (ajuste)</span><b>${dinero(r.ultimaCuota)}</b></div>` : ''}
          <div class="linea"><span><b>Cuota inicial (${numero(r.pctCuotaInicial)} %)</b></span><b>${dinero(r.cuotaInicial)}</b></div>
          <div class="linea"><span>${r.financia ? `Financiado ${numero(r.pctFinanciar)} % · ${esc(ENTIDADES[plan.forma] ?? '')}` : 'Sin financiación bancaria'}</span><b>${dinero(r.financiado)}</b></div>
          <div class="linea total"><span><b>Total</b></span><b>${dinero(r.total)}</b></div>
        </div>
        <div class="cuadre ${r.cuadra ? 'ok' : 'bad'}">${ic(r.cuadra ? 'circle-check' : 'circle-x')} ${r.cuadra ? 'La suma es exactamente el valor neto' : 'La suma no cuadra con el valor neto'}</div>
        ${errores.length ? `<div style="padding:12px 20px 0"><div class="alerta bad">${ic('circle-alert')}<div>${errores.map(esc).join('<br>')}</div></div></div>` : ''}`
      : `<div class="card-cuerpo muted">Elige el cliente y el apartamento para ver el precio y la forma de pago.</div>`}
      <div style="padding:18px 20px 20px;display:flex;flex-direction:column;gap:8px">
        <button class="btn primario" id="generar" ${puede ? '' : 'disabled'} style="height:46px">${ic('file-check-2')} ${base ? `Generar versión ${base.version + 1}` : 'Generar cotización'}</button>
        ${!listoCliente && cliente ? '<small class="muted" style="text-align:center">Guarda los datos del comprador para continuar.</small>' : ''}
        <small class="muted" style="text-align:center">Generar la cotización no separa el apartamento.</small>
      </div>`;
    iconos();
  }

  const pintarTodo = () => { pintarPaso1(); pintarPaso2(); pintarPaso3(); };

  // ------------------------------------------------------------ Eventos
  raiz.addEventListener('change', (e) => {
    if (e.target.id === 'sel-cliente') {
      cliente = clientes.find((c) => c.id === e.target.value) ?? null;
      editandoComprador = false;
      pintarPaso1(); pintarResumen();
    }
    if (e.target.id === 'fa-letra') { fa.letra = e.target.value; pintarPaso2(); }
    if (e.target.id === 'fa-hab') { fa.hab = e.target.value; pintarPaso2(); }
  });

  raiz.addEventListener('click', async (e) => {
    const op = e.target.closest('[data-apto]');
    if (op) {                                                    // HU07-CA3: cambiar apto recalcula todo
      apto = aptos.find((a) => a.id === op.dataset.apto);
      aptoNoDisponible = null;
      pintarPaso2(); pintarPaso3();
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
      p_separacion: Math.round(Number(plan.separacion)),
      p_financia: plan.financia, p_pct_financiar: plan.financia ? Number(plan.pctFinanciar) : 0,
      p_meses: Math.trunc(Number(plan.meses)), p_forma_pago: plan.financia ? plan.forma : 'recursos_propios',
      p_descuento: Math.round(Number(plan.descuento) || 0), p_reemplaza: base?.id ?? null,
    });
    if (error) {
      if (/APTO_NO_DISPONIBLE/.test(error.message)) {         // HU05-CA3
        aptoNoDisponible = apto.numero;
        apto = null;
        aptos = datos(await sb.from('apartamentos').select(SELECT_APTOS).eq('estado', 'disponible').order('piso').order('numero'));
        pintarPaso2(); pintarPaso3();
      }
      return toast(mensajeError(error), 'error');
    }
    exito(data);
  }

  function exito(cot) {
    const m = modal({
      titulo: `Cotización ${numeroCotizacion(cot)} generada`,
      subtitulo: `${esc(cliente.nombre)} · Apartamento ${esc(apto.numero)} · valor neto ${dinero(cot.precio)}`,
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
