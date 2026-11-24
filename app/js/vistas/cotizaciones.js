// Listado de cotizaciones con acciones de PDF, envío (HU08) y modificación (HU07).
import { sb, datos } from '../sb.js';
import { encabezado, ir } from '../app.js';
import { $, esc, ic, iconos, dinero, fecha, fechaHora, hace, vacio, esqueleto, toast, toastError, conCarga } from '../ui.js';
import { verPDF, descargarPDF, numeroCotizacion } from '../pdf-cotizacion.js';
import { enviarCotizacion } from '../correos.js';

export async function render(raiz) {
  let todas = [];
  let verReemplazadas = false;
  let q = '';

  encabezado('Cotizaciones', 'Numeración consecutiva única, con versiones cuando el cliente pide cambios',
    `<a class="btn primario" href="#/cotizar">${ic('file-plus-2')}<span class="txt">Nueva cotización</span></a>`);

  raiz.innerHTML = `
    <div class="herramientas">
      <div class="buscador">${ic('search')}<input id="buscar" placeholder="Buscar por cliente, número o apartamento"></div>
      <span class="espacio"></span>
      <label class="check"><input type="checkbox" id="reemp"> Mostrar versiones reemplazadas</label>
    </div>
    <section class="card"><div class="tabla-envoltura" id="tabla">${esqueleto(5)}</div></section>`;

  function pintar() {
    const t = q.toLowerCase();
    const lista = todas.filter((c) => (verReemplazadas || c.estado === 'vigente') &&
      (!t || c.cliente?.nombre.toLowerCase().includes(t) || numeroCotizacion(c).includes(t) || c.snapshot.apartamento.numero.includes(t)));
    $('#tabla', raiz).innerHTML = lista.length ? `
      <table class="tabla">
        <thead><tr><th>No.</th><th>Cliente</th><th>Apto.</th><th class="der">Precio</th><th>Plan</th><th>Fecha</th><th>Envío</th><th></th></tr></thead>
        <tbody>${lista.map((c) => `
          <tr style="${c.estado === 'reemplazada' ? 'opacity:.6' : ''}">
            <td><b class="mono">${numeroCotizacion(c)}</b>${c.estado === 'reemplazada' ? '<br><span class="pill t-gris" style="height:20px;font-size:11px">Reemplazada</span>' : ''}</td>
            <td><a href="#/clientes/${c.cliente_id}"><b>${esc(c.cliente?.nombre ?? '—')}</b></a><br><small class="muted">${esc(c.asesor?.nombre ?? '')}</small></td>
            <td>${esc(c.snapshot.apartamento.numero)}<br><small class="muted">${esc(c.snapshot.apartamento.tipo.split('·')[0])}</small></td>
            <td class="der num"><b>${dinero(c.precio)}</b></td>
            <td><small>${c.financia ? `Financia ${Number(c.pct_financiar)} %` : "Sin financiación"} · ${c.meses} cuotas${Number(c.descuento) ? " · con descuento" : ""}</small></td>
            <td class="muted">${esc(fecha(c.fecha + 'T12:00:00'))}</td>
            <td>${c.enviada_en ? `<span class="pill t-info sin-punto" title="${esc(fechaHora(c.enviada_en))}">${ic('mail-check')} ${esc(hace(c.enviada_en))}</span>` : '<span class="muted">Sin enviar</span>'}</td>
            <td class="der" style="white-space:nowrap">
              <button class="btn sm icono fantasma" data-ver="${c.id}" title="Ver PDF">${ic('eye')}</button>
              <button class="btn sm icono fantasma" data-desc="${c.id}" title="Descargar PDF">${ic('download')}</button>
              ${c.estado === 'vigente' ? `
                <button class="btn sm icono fantasma" data-env="${c.id}" title="Enviar al correo del cliente">${ic('send')}</button>
                <a class="btn sm icono fantasma" href="#/cotizar?desde=${c.id}" title="Modificar: crea una nueva versión">${ic('pencil-line')}</a>` : ''}
            </td>
          </tr>`).join('')}</tbody>
      </table>` : vacio('file-text', todas.length ? 'Sin resultados' : 'Aún no hay cotizaciones',
        todas.length ? 'Prueba con otra búsqueda.' : 'Genera la primera desde la ficha de un cliente o el inventario.',
        todas.length ? '' : `<a class="btn primario" href="#/cotizar">${ic('file-plus-2')} Nueva cotización</a>`);
    iconos();
  }

  async function cargar() {
    todas = datos(await sb.from('cotizaciones')
      .select('*, cliente:clientes(nombre,correo), asesor:perfiles(nombre)')
      .order('numero', { ascending: false }).order('version', { ascending: false }));
    pintar();
  }

  $('#buscar', raiz).addEventListener('input', (e) => { q = e.target.value; pintar(); });
  $('#reemp', raiz).addEventListener('change', (e) => { verReemplazadas = e.target.checked; pintar(); });
  raiz.addEventListener('click', async (e) => {
    const de = (k) => todas.find((c) => c.id === e.target.closest(`[${k}]`)?.getAttribute(k));
    if (de('data-ver')) verPDF(de('data-ver'));
    if (de('data-desc')) descargarPDF(de('data-desc'));
    const cot = de('data-env');
    if (cot) {
      await conCarga(e.target.closest('[data-env]'), async () => {
        try { const r = await enviarCotizacion(cot); toast(`Cotización enviada a ${r.destino}.`); await cargar(); }
        catch (err) { toastError(err); }
      });
    }
  });

  await cargar();
}
