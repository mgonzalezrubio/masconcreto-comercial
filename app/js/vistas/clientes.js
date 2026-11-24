// HU01 (registro) y HU12-CA1 (etapas reflejadas en el listado).
import { sb, sesion, datos } from '../sb.js';
import { encabezado, ir } from '../app.js';
import { $, esc, ic, iconos, iniciales, telefonoBonito, hace, pillEtapa, ETAPAS, vacio, esqueleto } from '../ui.js';
import { modalNuevoCliente } from '../componentes.js';

export async function render(raiz, params) {
  let filtro = params.etapa && ETAPAS[params.etapa] ? params.etapa : 'todos';
  let busqueda = '';
  let clientes = [];

  encabezado('Clientes', 'Clientes potenciales del proyecto',
    `<button class="btn primario" id="nuevo">${ic('user-plus')}<span class="txt">Registrar cliente</span></button>`);
  document.getElementById('nuevo').addEventListener('click', () => modalNuevoCliente((c) => ir(`clientes/${c.id}`)));

  raiz.innerHTML = `
    <div class="herramientas">
      <div class="buscador">${ic('search')}<input id="buscar" placeholder="Buscar por nombre, teléfono o correo" autocomplete="off"></div>
      <div class="chips" id="chips"></div>
    </div>
    <section class="card"><div class="tabla-envoltura" id="tabla">${esqueleto(6)}</div></section>`;

  const pintar = () => {
    const q = busqueda.toLowerCase();
    const conteo = (k) => clientes.filter((c) => k === 'todos' || c.etapa === k).length;
    $('#chips', raiz).innerHTML = ['todos', ...Object.keys(ETAPAS)].map((k) => `
      <button class="chip ${filtro === k ? 'activo' : ''}" data-f="${k}">${k === 'todos' ? 'Todos' : ETAPAS[k].txt}<span class="n">${conteo(k)}</span></button>`).join('');
    const lista = clientes.filter((c) => (filtro === 'todos' || c.etapa === filtro) &&
      (!q || c.nombre.toLowerCase().includes(q) || c.telefono.includes(q.replace(/\D/g, '') || '~') || (c.correo ?? '').includes(q)));
    $('#tabla', raiz).innerHTML = lista.length ? `
      <table class="tabla">
        <thead><tr><th>Cliente</th><th>Etapa</th><th>Correo</th>${sesion.esDirector ? '<th>Asesor</th>' : ''}<th>Registrado</th><th></th></tr></thead>
        <tbody>${lista.map((c) => `
          <tr class="click" data-id="${c.id}">
            <td><div class="persona"><div class="avatar sm">${esc(iniciales(c.nombre))}</div><div><b>${esc(c.nombre)}</b><small>${esc(telefonoBonito(c.telefono))}</small></div></div></td>
            <td>${pillEtapa(c.etapa)}</td>
            <td>${c.correo ? esc(c.correo) : '<span class="muted">—</span>'}</td>
            ${sesion.esDirector ? `<td>${esc(c.asesor?.nombre ?? '—')}</td>` : ''}
            <td class="muted">${esc(hace(c.creado_en))}</td>
            <td class="der">${ic('chevron-right')}</td>
          </tr>`).join('')}</tbody>
      </table>` : clientes.length
      ? vacio('search-x', 'Sin resultados', 'Prueba con otro nombre o cambia el filtro de etapa.')
      : vacio('users', 'Aún no hay clientes', 'Registra el primer cliente que escriba por WhatsApp.',
        `<button class="btn primario" onclick="document.getElementById('nuevo').click()">${ic('user-plus')} Registrar cliente</button>`);
    iconos();
  };

  async function cargar() {
    clientes = datos(await sb.from('clientes')
      .select('id,nombre,telefono,correo,etapa,creado_en,asesor:perfiles!clientes_asesor_id_fkey(nombre)')
      .order('actualizado_en', { ascending: false }));
    pintar();
  }

  $('#buscar', raiz).addEventListener('input', (e) => { busqueda = e.target.value; pintar(); });
  $('#chips', raiz).addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (b) { filtro = b.dataset.f; pintar(); }
  });
  $('#tabla', raiz).addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-id]');
    if (tr) ir(`clientes/${tr.dataset.id}`);
  });

  await cargar();

  // HU12-CA1: los cambios de etapa se reflejan de inmediato en el listado
  const canal = sb.channel('clientes-lista')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'clientes' }, () => cargar())
    .subscribe();
  return () => sb.removeChannel(canal);
}
