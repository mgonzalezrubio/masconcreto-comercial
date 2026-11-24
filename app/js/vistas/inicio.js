import { sb, sesion, datos, valorApto } from '../sb.js';
import { encabezado, ir } from '../app.js';
import { esc, ic, iconos, dinero, fecha, hora, partesBogota, enBogota, vacio, esqueleto, edificioSVG, ETAPAS, ORDEN_ETAPAS, pillEtapa, toast, hace } from '../ui.js';
import { modalNuevoCliente, modalAgendar, compartirBrochure } from '../componentes.js';
import { revisarRecordatorios } from '../correos.js';
import { numeroCotizacion } from '../pdf-cotizacion.js';

export async function render(raiz) {
  const ahora = new Date();
  const h = partesBogota(ahora).h;
  const saludo = h < 12 ? 'Buenos días' : h < 18 ? 'Buenas tardes' : 'Buenas noches';
  encabezado('Inicio', esc(fecha(ahora, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));

  raiz.innerHTML = `
    <div class="pila">
      <section class="saludo">
        <h1>${saludo}, ${esc(sesion.perfil.nombre.split(' ')[0])}</h1>
        <p>Así va la venta de <b>${esc(sesion.proyecto?.nombre ?? '')}</b> hoy.</p>
        <div class="acciones">
          <button class="btn blanco" data-acc="cliente">${ic('user-plus')} Registrar cliente</button>
          <button class="btn" data-acc="agendar">${ic('calendar-plus')} Agendar reunión</button>
          <a class="btn" href="#/cotizar">${ic('file-plus-2')} Nueva cotización</a>
          <button class="btn" data-acc="brochure">${ic('link')} Copiar brochure</button>
        </div>
        ${edificioSVG()}
      </section>
      <div class="grid kpis" id="kpis">${esqueleto(1, 110).repeat(4)}</div>
      <div class="grid dos">
        <div class="pila">
          <section class="card"><div class="card-cab"><h2>Próximas reuniones</h2><a class="btn sm fantasma" href="#/agenda">Ver agenda ${ic('arrow-right')}</a></div>
            <div class="card-cuerpo" id="reuniones">${esqueleto(3)}</div></section>
          <section class="card"><div class="card-cab"><h2>Seguimientos pendientes</h2><span class="pill t-warn sin-punto" id="n-seg">…</span></div>
            <div class="card-cuerpo" id="seguimientos">${esqueleto(2)}</div></section>
        </div>
        <section class="card"><div class="card-cab"><h2>Embudo comercial</h2></div>
          <div class="card-cuerpo" id="embudo">${esqueleto(5, 36)}</div></section>
      </div>
    </div>`;

  raiz.addEventListener('click', (ev) => {
    const acc = ev.target.closest('[data-acc]')?.dataset.acc;
    if (acc === 'cliente') modalNuevoCliente((c) => ir(`clientes/${c.id}`));
    if (acc === 'agendar') modalAgendar({}, () => cargar());
    if (acc === 'brochure') compartirBrochure();
  });

  async function cargar() {
    const { y, m, d } = partesBogota(ahora);
    const dow = (partesBogota(ahora).dow + 6) % 7;
    const lunes = enBogota(y, m, d - dow), sabado = enBogota(y, m, d - dow + 5);
    const [clientes, reunionesSemana, proximas, cotizaciones, aptos] = await Promise.all([
      sb.from('clientes').select('id,etapa,creado_en'),
      sb.from('reuniones').select('id', { count: 'exact', head: true }).eq('estado', 'agendada')
        .gte('inicio', lunes.toISOString()).lt('inicio', sabado.toISOString()),
      sb.from('reuniones').select('id,inicio,fin,modalidad,cliente:clientes(id,nombre),asesor:perfiles!reuniones_asesor_id_fkey(nombre)')
        .eq('estado', 'agendada').gte('fin', ahora.toISOString()).order('inicio').limit(5),
      sb.from('cotizaciones').select('id,numero,version,precio,enviada_en,respondida_en,creado_en,estado,cliente:clientes(id,nombre,etapa)').eq('estado', 'vigente'),
      sb.from('apartamentos').select('estado,precio,prima_altura'),
    ]).then((rs) => rs.map((r) => (r.count != null && r.data == null ? r.count : datos(r))));

    const activos = clientes.filter((c) => c.etapa !== 'no_continua').length;
    const nuevosMes = clientes.filter((c) => new Date(c.creado_en) > new Date(ahora.getFullYear(), ahora.getMonth(), 1)).length;
    const disp = aptos.filter((a) => a.estado === 'disponible');
    const enviadas = cotizaciones.filter((c) => c.enviada_en).length;
    const kpi = (icono, tono, etq, valor, sub) => `
      <div class="card kpi"><div class="etq"><span class="ic ${tono}">${ic(icono)}</span>${etq}</div>
      <div class="valor">${valor}</div><div class="sub">${sub}</div></div>`;
    raiz.querySelector('#kpis').innerHTML =
      kpi('users', 't-info', 'Clientes activos', activos, `${nuevosMes} registrados este mes`) +
      kpi('calendar-days', 't-brand', 'Reuniones esta semana', reunionesSemana, 'agendadas de lunes a viernes') +
      kpi('file-text', 't-warn', 'Cotizaciones vigentes', cotizaciones.length, `${enviadas} enviadas al cliente`) +
      kpi('building-2', 't-ok', 'Aptos. disponibles', `${disp.length}<span class="muted" style="font-size:16px"> / ${aptos.length}</span>`,
        `${dinero(disp.reduce((s, a) => s + valorApto(a), 0) / 1e6).replace(/\s?COP/, '')} M en inventario`);

    raiz.querySelector('#reuniones').innerHTML = proximas.length ? `<div class="lista">${proximas.map((r) => {
      const p = partesBogota(r.inicio);
      return `<a class="item" href="#/clientes/${r.cliente.id}" style="color:inherit;text-decoration:none">
        <div class="fecha-caja"><small>${esc(fecha(r.inicio, { month: 'short' }).replace('.', ''))}</small><b>${p.d}</b></div>
        <div class="cuerpo"><b>${esc(r.cliente.nombre)}</b><small>${esc(fecha(r.inicio, { weekday: 'long' }))} · ${esc(hora(r.inicio))}${sesion.esDirector ? ` · ${esc(r.asesor?.nombre ?? '')}` : ''}</small></div>
        <span class="pill ${r.modalidad === 'virtual' ? 't-brand' : 't-warn'} sin-punto">${ic(r.modalidad === 'virtual' ? 'video' : 'map-pin')} ${r.modalidad === 'virtual' ? 'Virtual' : 'Presencial'}</span>
      </a>`;
    }).join('')}</div>` : vacio('calendar', 'Sin reuniones próximas', 'Agenda una reunión con un cliente interesado.');

    // Avisos de seguimiento: se calculan al abrir la app (RN019 / HU14)
    const dias = sesion.proyecto?.dias_seguimiento ?? 3;
    const pendientes = cotizaciones.filter((c) => c.enviada_en && !c.respondida_en
      && ['cotizado', 'en_seguimiento'].includes(c.cliente?.etapa)
      && (ahora - new Date(c.enviada_en)) / 864e5 >= dias);
    raiz.querySelector('#n-seg').textContent = pendientes.length;
    raiz.querySelector('#seguimientos').innerHTML = pendientes.length ? `<div class="lista">${pendientes.map((c) => `
      <a class="item" href="#/clientes/${c.cliente.id}" style="color:inherit;text-decoration:none">
        <span class="kpi" style="padding:0"><span class="ic t-warn" style="width:38px;height:38px;border-radius:12px;display:grid;place-items:center">${ic('bell-ring')}</span></span>
        <div class="cuerpo"><b>${esc(c.cliente.nombre)}</b><small>Cotización ${numeroCotizacion(c)} enviada ${esc(hace(c.enviada_en))} sin respuesta</small></div>
        ${ic('chevron-right')}
      </a>`).join('')}</div>` : vacio('bell', 'Todo al día', `No hay cotizaciones con más de ${dias} días sin respuesta.`);

    const conteo = Object.fromEntries(Object.keys(ETAPAS).map((k) => [k, clientes.filter((c) => c.etapa === k).length]));
    const max = Math.max(1, ...Object.values(conteo));
    raiz.querySelector('#embudo').innerHTML = [...ORDEN_ETAPAS, 'no_continua'].map((k) => `
      <a href="#/clientes?etapa=${k}" style="display:block;color:inherit;text-decoration:none;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px">${pillEtapa(k)}<b class="num">${conteo[k]}</b></div>
        <div style="height:9px;border-radius:99px;background:var(--line);overflow:hidden">
          <div style="height:100%;width:${(conteo[k] / max) * 100}%;border-radius:99px;background:${k === 'no_continua' ? '#b9b5c4' : 'linear-gradient(90deg,var(--brand),var(--brand-2))'}"></div></div>
      </a>`).join('') + `<p class="muted" style="font-size:12.5px">${clientes.length} clientes registrados en total.</p>`;
    iconos();
  }

  await cargar();
  revisarRecordatorios().then((n) => n && toast(`Se enviaron ${n} recordatorio(s) de reuniones de mañana.`, 'info')).catch(() => {});
}
