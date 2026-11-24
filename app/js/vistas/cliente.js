// Ficha del cliente: HU04, HU08-CA3, HU12-CA3, HU13 (vista unificada), HU16.
import { sb, sesion, datos } from '../sb.js';
import { encabezado, ir } from '../app.js';
import {
  $, esc, ic, iconos, iniciales, telefonoBonito, fecha, fechaHora, hora, diaSemana, dinero, hace,
  pillEtapa, ETAPAS, ORDEN_ETAPAS, MOTIVOS, vacio, esqueleto, toast, toastError, conCarga, TIPOS_ID,
} from '../ui.js';
import { modalContacto, modalComprador, modalEtapa, modalAgendar, compartirBrochure, compradorCompleto } from '../componentes.js';
import { verPDF, descargarPDF, numeroCotizacion } from '../pdf-cotizacion.js';
import { enviarCotizacion } from '../correos.js';

export async function render(raiz, { id }) {
  raiz.innerHTML = esqueleto(1, 160) + esqueleto(3, 120);
  let c, reuniones, cotizaciones, etapas, correos;

  async function cargar() {
    [c, reuniones, cotizaciones, etapas, correos] = await Promise.all([
      sb.from('clientes').select('*, asesor:perfiles!clientes_asesor_id_fkey(nombre)').eq('id', id).maybeSingle(),
      sb.from('reuniones').select('*').eq('cliente_id', id).order('inicio', { ascending: false }),
      sb.from('cotizaciones').select('*').eq('cliente_id', id).order('numero', { ascending: false }).order('version', { ascending: false }),
      sb.from('etapas_cliente').select('*, usuario:perfiles(nombre)').eq('cliente_id', id).order('fecha', { ascending: false }),
      sb.from('correos').select('*, usuario:perfiles(nombre)').eq('cliente_id', id).order('creado_en', { ascending: false }),
    ]).then((rs) => rs.map(datos));
    if (!c) { raiz.innerHTML = vacio('user-x', 'Cliente no encontrado', '', '<a class="btn" href="#/clientes">Volver a clientes</a>'); iconos(); return; }
    pintar();
  }

  function pintar() {
    if (!raiz.isConnected) return;               // el usuario ya navegó a otra vista
    encabezado(c.nombre, `<a href="#/clientes">${ic('arrow-left')} Clientes</a>`);
    const idxActual = ORDEN_ETAPAS.indexOf(c.etapa);
    const vigentes = cotizaciones.filter((q) => q.estado === 'vigente');
    const wa = c.telefono.length === 10 ? '57' + c.telefono : c.telefono;

    raiz.innerHTML = `
    <div class="pila">
      <section class="card">
        <div class="ficha-cab">
          <div class="avatar">${esc(iniciales(c.nombre))}</div>
          <div class="datos">
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h1>${esc(c.nombre)}</h1>${pillEtapa(c.etapa)}</div>
            <div class="meta">
              <span>${ic('phone')} <a href="https://wa.me/${wa}" target="_blank" rel="noopener">${esc(telefonoBonito(c.telefono))}</a></span>
              <span>${ic('mail')} ${c.correo ? esc(c.correo) : '<i class="muted">sin correo</i>'}</span>
              <span>${ic('user-round')} ${esc(c.asesor?.nombre ?? '—')}</span>
              <span>${ic('clock')} Registrado ${esc(hace(c.creado_en))}</span>
            </div>
          </div>
          <div class="ficha-acciones">
            <button class="btn sm" data-a="contacto">${ic('pencil')} Contacto</button>
            <button class="btn sm" data-a="etapa">${ic('git-commit-horizontal')} Cambiar etapa</button>
            <button class="btn sm" data-a="brochure">${ic('link')} Brochure</button>
            <button class="btn sm" data-a="agendar">${ic('calendar-plus')} Agendar</button>
            <a class="btn sm primario" href="#/cotizar?cliente=${c.id}">${ic('file-plus-2')} Cotizar</a>
          </div>
        </div>
        ${c.etapa === 'no_continua'
          ? `<div style="padding:0 22px 20px"><div class="alerta warn">${ic('circle-slash')}<div><b>No continúa</b> · Motivo: ${esc(MOTIVOS[c.motivo_no_continua] ?? '—')}${c.detalle_motivo ? ` — ${esc(c.detalle_motivo)}` : ''}</div></div></div>`
          : `<div class="etapas-progreso">${ORDEN_ETAPAS.map((k, i) => `
              <div class="${i < idxActual ? 'hecho' : i === idxActual ? 'actual' : ''}"><i></i><small>${ETAPAS[k].txt}</small></div>`).join('')}</div>`}
      </section>

      <div class="grid dos">
        <div class="pila">
          <section class="card">
            <div class="card-cab"><h2>Cotizaciones</h2><span class="muted">${vigentes.length} vigente(s)</span></div>
            <div class="card-cuerpo">${cotizaciones.length ? `
              <div class="tabla-envoltura"><table class="tabla">
                <thead><tr><th>No.</th><th>Apto.</th><th>Precio</th><th>Estado</th><th>Envío</th><th></th></tr></thead>
                <tbody>${cotizaciones.map((q) => `
                  <tr>
                    <td><b class="mono">${numeroCotizacion(q)}</b><br><small class="muted">${esc(fecha(q.fecha + 'T12:00:00'))}</small></td>
                    <td>${esc(q.snapshot.apartamento.numero)}</td>
                    <td class="num">${dinero(q.precio)}</td>
                    <td>${q.estado === 'vigente' ? '<span class="pill t-ok">Vigente</span>' : '<span class="pill t-gris">Reemplazada</span>'}</td>
                    <td>${q.enviada_en ? `<span class="pill t-info sin-punto" title="${esc(fechaHora(q.enviada_en))}">${ic('mail-check')} ${esc(hace(q.enviada_en))}</span>` : '<span class="muted">Sin enviar</span>'}</td>
                    <td class="der" style="white-space:nowrap">
                      <button class="btn sm icono fantasma" data-pdf="${q.id}" title="Ver PDF">${ic('eye')}</button>
                      <button class="btn sm icono fantasma" data-desc="${q.id}" title="Descargar">${ic('download')}</button>
                      ${q.estado === 'vigente' ? `
                        <button class="btn sm icono fantasma" data-env="${q.id}" title="Enviar al cliente">${ic('send')}</button>
                        <a class="btn sm icono fantasma" href="#/cotizar?desde=${q.id}" title="Modificar (nueva versión)">${ic('pencil-line')}</a>` : ''}
                    </td>
                  </tr>`).join('')}</tbody></table></div>`
              : vacio('file-text', 'Sin cotizaciones', 'Cuando el cliente elija un apartamento, genera su cotización.',
                  `<a class="btn primario sm" href="#/cotizar?cliente=${c.id}">${ic('file-plus-2')} Cotizar</a>`)}</div>
          </section>

          <section class="card">
            <div class="card-cab"><h2>Reuniones</h2></div>
            <div class="card-cuerpo">${reuniones.length ? `<div class="lista">${reuniones.map((r) => `
              <div class="item">
                <div class="fecha-caja"><small>${esc(fecha(r.inicio, { month: 'short' }).replace('.', ''))}</small><b>${esc(fecha(r.inicio, { day: 'numeric' }))}</b></div>
                <div class="cuerpo"><b>${esc(diaSemana(r.inicio))} · ${esc(hora(r.inicio))}</b>
                  <small>${r.modalidad === 'virtual' ? `${ic('video')} <a href="${esc(r.enlace_meet)}" target="_blank" rel="noopener">Google Meet</a>` : `${ic('map-pin')} ${esc(r.direccion)}`}</small></div>
                <span class="pill ${r.estado === 'agendada' ? 't-brand' : r.estado === 'cancelada' ? 't-bad' : 't-ok'}">${esc(r.estado[0].toUpperCase() + r.estado.slice(1))}</span>
              </div>`).join('')}</div>`
              : vacio('calendar', 'Sin reuniones', 'Agenda la reunión cuando el cliente decida continuar.')}</div>
          </section>
        </div>

        <div class="pila">
          <section class="card">
            <div class="card-cab"><h2>Datos del comprador</h2>
              <button class="btn sm" data-a="comprador">${ic(compradorCompleto(c) ? 'pencil' : 'clipboard-pen')} ${compradorCompleto(c) ? 'Editar' : 'Completar'}</button></div>
            <div class="card-cuerpo fila c2">
              ${dato('Identificación', c.tipo_identificacion ? `${TIPOS_ID[c.tipo_identificacion]} ${c.identificacion ?? ''}` : null)}
              ${dato('Correo', c.correo)}
              ${dato('Dirección de residencia', c.dir_residencia)}
              ${dato('Dirección de oficina', c.dir_oficina, true)}
            </div>
          </section>

          <section class="card">
            <div class="card-cab"><h2>Actividad</h2></div>
            <div class="card-cuerpo"><div class="timeline">${actividad()}</div></div>
          </section>
        </div>
      </div>
    </div>`;
    iconos();
  }

  const dato = (etq, v, opcional = false) =>
    `<div class="dato"><small>${etq}</small>${v ? `<b>${esc(v)}</b>` : `<b class="${opcional ? 'muted' : 'falta'}">${opcional ? '—' : 'Por completar'}</b>`}</div>`;

  // HU12-CA3 y HU08-CA3: bitácora de etapas y constancia de envíos
  function actividad() {
    const ev = [
      ...etapas.map((e) => ({
        f: e.fecha, ic: 'git-commit-horizontal',
        t: e.etapa_anterior ? `${ETAPAS[e.etapa_anterior]?.txt} → <b>${ETAPAS[e.etapa_nueva]?.txt}</b>` : `Registrado como <b>${ETAPAS[e.etapa_nueva]?.txt}</b>`,
        d: [e.motivo ? `Motivo: ${MOTIVOS[e.motivo.split(':')[0]] ?? e.motivo}${e.motivo.includes(':') ? ' — ' + e.motivo.split(':').slice(1).join(':').trim() : ''}` : '', e.usuario?.nombre].filter(Boolean).join(' · '),
      })),
      ...correos.map((m) => ({
        f: m.creado_en, ic: m.estado === 'enviado' ? 'mail-check' : 'mail-x',
        t: `${m.estado === 'enviado' ? 'Correo enviado' : 'Falló el envío'}: <b>${esc({ cotizacion: 'cotización', confirmacion: 'confirmación de reunión', recordatorio: 'recordatorio de reunión', seguimiento: 'seguimiento' }[m.tipo] ?? m.tipo)}</b>`,
        d: [m.para, m.usuario?.nombre, m.error].filter(Boolean).join(' · '),
      })),
    ].sort((a, b) => new Date(b.f) - new Date(a.f));
    return ev.length ? ev.map((e) => `
      <div class="tl-item"><div>${e.t}</div><small>${esc(fechaHora(e.f))}${e.d ? ' · ' + esc(e.d) : ''}</small></div>`).join('')
      : '<p class="muted">Sin actividad.</p>';
  }

  raiz.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-a]')?.dataset.a;
    if (a === 'contacto') modalContacto(c, cargar);
    if (a === 'etapa') modalEtapa(c, cargar);
    if (a === 'comprador') modalComprador(c, cargar);
    if (a === 'agendar') modalAgendar({ cliente: c }, cargar);
    if (a === 'brochure') compartirBrochure(c);
    const q = (k) => cotizaciones.find((x) => x.id === ev.target.closest(`[${k}]`)?.getAttribute(k));
    if (q('data-pdf')) verPDF(q('data-pdf'));
    if (q('data-desc')) descargarPDF(q('data-desc'));
    if (q('data-env')) {
      const boton = ev.target.closest('[data-env]');
      await conCarga(boton, async () => {
        try {
          const r = await enviarCotizacion(q('data-env'));
          toast(`Cotización enviada a ${r.destino}.`);
        } catch (e) { toastError(e); }
        await cargar();
      });
    }
  });

  await cargar();
}
