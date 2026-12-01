// HU09 — Agendar reunión: agenda semanal con las franjas libres y ocupadas del asesor.
import { sb, sesion, datos } from '../sb.js';
import { encabezado, ir } from '../app.js';
import { $, esc, ic, iconos, fecha, hora, partesBogota, enBogota } from '../ui.js';
import { modalAgendar } from '../componentes.js';

const HORAS = [8, 9, 10, 11, 12, 13, 14, 15, 16];

export async function render(raiz) {
  const hoy = partesBogota(new Date());
  const offset = (hoy.dow + 6) % 7;                       // 0 = lunes
  let lunes = { y: hoy.y, m: hoy.m, d: hoy.d - offset };
  if (hoy.dow === 6 || hoy.dow === 0) lunes.d += 7;        // fin de semana → próxima semana
  const asesorId = sesion.perfil.id;
  let reuniones = [];


  if (!raiz.isConnected) return;                 // el usuario ya navegó a otra vista

  encabezado('Agenda', 'Lunes a viernes · 8:00 a.m. – 5:00 p.m. · reuniones de 1 hora',
    `<button class="btn primario" id="nueva">${ic('calendar-plus')}<span class="txt">Agendar</span></button>`);

  raiz.innerHTML = `
    <div class="herramientas">
      <button class="btn icono" id="ant" aria-label="Semana anterior">${ic('chevron-left')}</button>
      <button class="btn" id="hoy">Hoy</button>
      <button class="btn icono" id="sig" aria-label="Semana siguiente">${ic('chevron-right')}</button>
      <h2 id="rango" style="margin-left:6px"></h2>
      <span class="espacio"></span>
      <div class="leyenda"><span><i style="background:var(--brand-soft);border-left:3px solid var(--brand)"></i>Virtual</span>
        <span><i style="background:#fdf0dc;border-left:3px solid #d98a1c"></i>Presencial</span></div>
    </div>
    <div id="cal"></div>`;

  const dia = (i) => enBogota(lunes.y, lunes.m, lunes.d + i, 12);

  async function cargar() {
    const desde = enBogota(lunes.y, lunes.m, lunes.d), hasta = enBogota(lunes.y, lunes.m, lunes.d + 5);
    reuniones = datos(await sb.from('reuniones')
      .select('*, cliente:clientes(id,nombre,correo,telefono)')
      .eq('asesor_id', asesorId).eq('estado', 'agendada')
      .gte('inicio', desde.toISOString()).lt('inicio', hasta.toISOString()));
    pintar();
  }

  function pintar() {
    $('#rango', raiz).textContent = `${fecha(dia(0), { day: 'numeric', month: 'short' })} – ${fecha(dia(4), { day: 'numeric', month: 'short', year: 'numeric' })}`;
    const ahora = new Date();
    let html = '<div></div>';
    for (let i = 0; i < 5; i++) {
      const p = partesBogota(dia(i));
      const esHoy = p.y === hoy.y && p.m === hoy.m && p.d === hoy.d;
      html += `<div class="cab-dia ${esHoy ? 'hoy' : ''}"><small>${esc(fecha(dia(i), { weekday: 'short' }))}</small><b>${p.d}</b></div>`;
    }
    for (const h of HORAS) {
      html += `<div class="hora">${h > 12 ? h - 12 : h} ${h < 12 ? 'a.m.' : 'p.m.'}</div>`;
      for (let i = 0; i < 5; i++) {
        const ini = enBogota(lunes.y, lunes.m, lunes.d + i, h);
        const r = reuniones.find((x) => new Date(x.inicio) < new Date(ini.getTime() + 3600e3) && new Date(x.fin) > ini);
        const pasada = ini <= ahora;
        if (r && new Date(r.inicio).getTime() === ini.getTime()) {
          html += `<div class="franja"><div class="cita ${r.modalidad}" data-r="${r.id}">
            <b>${esc(r.cliente.nombre)}</b><small>${ic(r.modalidad === 'virtual' ? 'video' : 'map-pin')} ${esc(hora(r.inicio))} · ${r.modalidad === 'virtual' ? 'Meet' : 'Oficina'}</small></div></div>`;
        } else if (r) {
          html += `<div class="franja"></div>`;
        } else {
          html += `<div class="franja ${pasada ? 'pasada' : 'libre'}" ${pasada ? '' : `data-ini="${ini.toISOString()}"`}></div>`;
        }
      }
    }
    $('#cal', raiz).innerHTML = `<div class="agenda">${html}</div>`;
    iconos();
  }

  const mover = (dias) => { lunes = { ...lunes, d: lunes.d + dias }; cargar(); };
  $('#ant', raiz).addEventListener('click', () => mover(-7));
  $('#sig', raiz).addEventListener('click', () => mover(7));
  $('#hoy', raiz).addEventListener('click', () => { lunes = { y: hoy.y, m: hoy.m, d: hoy.d - offset + (hoy.dow === 6 || hoy.dow === 0 ? 7 : 0) }; cargar(); });
  document.getElementById('nueva').addEventListener('click', () => modalAgendar({ asesorId }, cargar));
  raiz.addEventListener('click', (e) => {
    const libre = e.target.closest('[data-ini]');
    if (libre) return modalAgendar({ inicio: new Date(libre.dataset.ini), asesorId }, cargar);
    const cita = e.target.closest('[data-r]');
    if (cita) ir(`clientes/${reuniones.find((x) => x.id === cita.dataset.r).cliente.id}`);
  });

  await cargar();
  const canal = sb.channel('agenda').on('postgres_changes', { event: '*', schema: 'public', table: 'reuniones' }, () => cargar()).subscribe();
  return () => sb.removeChannel(canal);
}
