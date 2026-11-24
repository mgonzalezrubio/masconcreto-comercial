// Modales y piezas reutilizadas por varias vistas.
import { sb, sesion, datos, basePublica } from './sb.js';
import {
  $, $$, esc, ic, iconos, modal, toast, toastError, conCarga, validar, opciones, copiar,
  soloDigitos, correoValido, ETAPAS, MOTIVOS, partesBogota, enBogota, hora, diaSemana, fecha, TIPOS_ID,
} from './ui.js';
import { enviarConfirmacion } from './correos.js';

// ===================================================================== HU01
/** Registrar cliente potencial (HU01-CA1, CA3, CA4). */
export function modalNuevoCliente(alCrear) {
  const m = modal({
    titulo: 'Registrar cliente potencial',
    subtitulo: 'Con nombre y teléfono basta. El correo puedes agregarlo después.',
    cuerpo: `
      <form id="f-cliente" class="fila" novalidate>
        <div class="campo"><label>Nombre completo <span class="req">*</span></label>
          <input name="nombre" placeholder="Ej. Laura Gómez Restrepo" autocomplete="off"></div>
        <div class="fila c2">
          <div class="campo"><label>Teléfono / WhatsApp <span class="req">*</span></label>
            <input name="telefono" inputmode="tel" placeholder="300 123 4567" autocomplete="off"></div>
          <div class="campo"><label>Correo electrónico</label>
            <input name="correo" type="email" placeholder="opcional" autocomplete="off"></div>
        </div>
        <div id="dup"></div>
      </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button>
          <button class="btn primario" id="guardar-cliente">${ic('user-plus')} Guardar cliente</button>`,
  });
  const form = $('#f-cliente', m.el);
  const guardar = $('#guardar-cliente', m.el);
  form.addEventListener('submit', (e) => { e.preventDefault(); guardar.click(); });
  guardar.addEventListener('click', () => conCarga(guardar, async () => {
    $('#dup', m.el).innerHTML = '';
    const ok = validar(form, [
      ['nombre', (v) => v.length >= 2, 'El nombre es obligatorio.'],
      ['telefono', (v) => soloDigitos(v).length >= 7 && soloDigitos(v).length <= 15, 'El teléfono es obligatorio (7 a 15 dígitos).'],
      ['correo', (v) => !v || correoValido(v), 'El correo no tiene un formato válido.'],
    ]);
    if (!ok) { toast('El nombre y el teléfono son obligatorios.', 'error'); return; }
    const tel = soloDigitos(form.telefono.value);
    const { data, error } = await sb.from('clientes').insert({
      nombre: form.nombre.value.trim(), telefono: tel,
      correo: form.correo.value.trim().toLowerCase() || null, proyecto_id: sesion.proyecto?.id,
    }).select().single();
    if (error) {
      if (/clientes_telefono_key/.test(error.message)) {                       // HU01-CA4
        const existente = datos(await sb.from('clientes').select('id,nombre').eq('telefono', tel).maybeSingle());
        form.telefono.classList.add('invalido');
        $('#dup', m.el).innerHTML = `<div class="alerta warn">${ic('triangle-alert')}<div>
          Este teléfono ya pertenece a <b>${esc(existente?.nombre ?? 'otro cliente')}</b>.
          ${existente ? `<a href="#/clientes/${existente.id}" data-cerrar>Abrir su ficha →</a>` : ''}</div></div>`;
        iconos();
        return;
      }
      return toastError(error);
    }
    m.cerrar();
    toast(`${data.nombre} quedó registrado en etapa Nuevo.`);
    alCrear?.(data);
  }));
}

/** Editar nombre, teléfono y correo (HU01-CA2). */
export function modalContacto(cliente, alGuardar) {
  const m = modal({
    titulo: 'Datos de contacto',
    cuerpo: `
      <form id="f-contacto" class="fila" novalidate>
        <div class="campo"><label>Nombre completo <span class="req">*</span></label>
          <input name="nombre" value="${esc(cliente.nombre)}"></div>
        <div class="fila c2">
          <div class="campo"><label>Teléfono <span class="req">*</span></label>
            <input name="telefono" inputmode="tel" value="${esc(cliente.telefono)}"></div>
          <div class="campo"><label>Correo electrónico</label>
            <input name="correo" type="email" value="${esc(cliente.correo ?? '')}" placeholder="nombre@correo.com"></div>
        </div>
      </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" id="g">${ic('save')} Guardar</button>`,
  });
  const form = $('#f-contacto', m.el);
  const btn = $('#g', m.el);
  btn.addEventListener('click', () => conCarga(btn, async () => {
    if (!validar(form, [
      ['nombre', (v) => v.length >= 2, 'El nombre es obligatorio.'],
      ['telefono', (v) => soloDigitos(v).length >= 7, 'El teléfono es obligatorio.'],
      ['correo', (v) => !v || correoValido(v), 'Correo no válido.'],
    ])) return;
    const { data, error } = await sb.from('clientes').update({
      nombre: form.nombre.value.trim(), telefono: soloDigitos(form.telefono.value),
      correo: form.correo.value.trim().toLowerCase() || null,
    }).eq('id', cliente.id).select().single();
    if (error) return toastError(error);
    m.cerrar();
    toast('El registro se actualizó de forma exitosa.');
    alGuardar?.(data);
  }));
}

// ===================================================================== HU04
export { TIPOS_ID };
export const compradorCompleto = (c) => !!(c?.tipo_identificacion && c?.identificacion?.trim() && c?.dir_residencia?.trim());

/** HTML del formulario de datos del comprador, con la información precargada (HU04-CA2). */
export function formComprador(c, id = 'f-comprador') {
  return `
  <form id="${id}" class="fila" novalidate>
    <div class="fila c3">
      <div class="campo"><label>Nombre</label><input name="nombre" value="${esc(c.nombre)}"></div>
      <div class="campo"><label>Teléfono</label><input name="telefono" value="${esc(c.telefono)}"></div>
      <div class="campo"><label>Correo electrónico</label><input name="correo" type="email" value="${esc(c.correo ?? '')}" placeholder="necesario para enviar la cotización"></div>
    </div>
    <div class="fila c3">
      <div class="campo"><label>Tipo de identificación <span class="req">*</span></label>
        <select name="tipo_identificacion"><option value="">Selecciona…</option>${opciones(TIPOS_ID, c.tipo_identificacion)}</select></div>
      <div class="campo"><label>Número de identificación <span class="req">*</span></label>
        <input name="identificacion" value="${esc(c.identificacion ?? '')}" placeholder="1037000000"></div>
      <div class="campo"><label>Dirección de residencia <span class="req">*</span></label>
        <input name="dir_residencia" value="${esc(c.dir_residencia ?? '')}" placeholder="Calle 10 # 20-30, Medellín"></div>
    </div>
    <div class="campo"><label>Dirección de oficina</label>
      <input name="dir_oficina" value="${esc(c.dir_oficina ?? '')}" placeholder="opcional"></div>
  </form>`;
}

/** Valida y guarda los datos del comprador (HU04-CA1 y CA3). Devuelve el cliente actualizado o null. */
export async function guardarComprador(form, clienteId) {
  if (!validar(form, [
    ['nombre', (v) => v.length >= 2, 'Obligatorio.'],
    ['telefono', (v) => soloDigitos(v).length >= 7, 'Obligatorio.'],
    ['correo', (v) => !v || correoValido(v), 'Correo no válido.'],
    ['tipo_identificacion', (v) => !!v, 'Campo requerido.'],
    ['identificacion', (v) => v.length >= 4, 'Campo requerido.'],
    ['dir_residencia', (v) => v.length >= 5, 'Campo requerido.'],
  ])) {
    toast('La identificación y la dirección de residencia son requeridas.', 'error');
    return null;
  }
  const v = (n) => form.elements[n].value.trim();
  const { data, error } = await sb.from('clientes').update({
    nombre: v('nombre'), telefono: soloDigitos(v('telefono')), correo: v('correo').toLowerCase() || null,
    tipo_identificacion: v('tipo_identificacion'), identificacion: v('identificacion'),
    dir_residencia: v('dir_residencia'), dir_oficina: v('dir_oficina') || null,
  }).eq('id', clienteId).select().single();
  if (error) { toastError(error); return null; }
  toast('Datos del comprador guardados en el perfil del cliente.');
  return data;
}

export function modalComprador(cliente, alGuardar) {
  const m = modal({
    titulo: 'Datos del comprador', ancho: true,
    subtitulo: 'Se guardan en el perfil del cliente y no se vuelven a pedir en futuras cotizaciones.',
    cuerpo: formComprador(cliente),
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" id="g">${ic('save')} Guardar datos</button>`,
  });
  const btn = $('#g', m.el);
  btn.addEventListener('click', () => conCarga(btn, async () => {
    const c = await guardarComprador($('#f-comprador', m.el), cliente.id);
    if (c) { m.cerrar(); alGuardar?.(c); }
  }));
}

// ===================================================================== HU12
export function modalEtapa(cliente, alGuardar) {
  const m = modal({
    titulo: 'Cambiar etapa del cliente',
    subtitulo: esc(cliente.nombre),
    cuerpo: `
      <form id="f-etapa" class="fila" novalidate>
        <div class="campo"><label>Nueva etapa</label>
          <div class="chips" id="etapas">
            ${Object.entries(ETAPAS).map(([k, e]) => `
              <button type="button" class="chip ${k === cliente.etapa ? 'activo' : ''}" data-etapa="${k}">${ic(e.ic)} ${e.txt}</button>`).join('')}
          </div>
          <input type="hidden" name="etapa" value="${cliente.etapa}">
        </div>
        <div id="motivo" class="fila" ${cliente.etapa === 'no_continua' ? '' : 'hidden'}>
          <div class="campo"><label>Motivo por el que no continúa <span class="req">*</span></label>
            <select name="motivo"><option value="">Selecciona un motivo…</option>${opciones(MOTIVOS, cliente.motivo_no_continua)}</select></div>
          <div class="campo"><label>Detalle</label>
            <textarea name="detalle" placeholder="Obligatorio si eliges “Otro”">${esc(cliente.detalle_motivo ?? '')}</textarea></div>
        </div>
      </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" id="g">${ic('check')} Guardar etapa</button>`,
  });
  const form = $('#f-etapa', m.el);
  $('#etapas', m.el).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-etapa]');
    if (!b) return;
    $$('[data-etapa]', m.el).forEach((x) => x.classList.toggle('activo', x === b));
    form.etapa.value = b.dataset.etapa;
    $('#motivo', m.el).hidden = b.dataset.etapa !== 'no_continua';   // HU12-CA2
  });
  const btn = $('#g', m.el);
  btn.addEventListener('click', () => conCarga(btn, async () => {
    const etapa = form.etapa.value;
    const cambios = { etapa };
    if (etapa === 'no_continua') {
      if (!validar(form, [
        ['motivo', (v) => !!v, 'El motivo es obligatorio para esta etapa.'],
        ['detalle', (v) => form.motivo.value !== 'otro' || v.length > 0, 'Describe el motivo.'],
      ])) return;
      cambios.motivo_no_continua = form.motivo.value;
      cambios.detalle_motivo = form.detalle.value.trim() || null;
    }
    const { data, error } = await sb.from('clientes').update(cambios).eq('id', cliente.id).select().single();
    if (error) return toastError(error);
    m.cerrar();
    toast(`Etapa actualizada: ${ETAPAS[etapa].txt}.`);
    alGuardar?.(data);
  }));
}

// ===================================================================== HU09
const HORAS = [8, 9, 10, 11, 12, 13, 14, 15, 16];

export function siguienteDiaHabil(desde = new Date()) {
  let { y, m, d } = partesBogota(desde);
  for (let i = 0; i < 10; i++) {
    const t = enBogota(y, m, d + i, 12);
    const dow = partesBogota(t).dow;
    if (dow >= 1 && dow <= 5 && (i > 0 || partesBogota(desde).h < 16)) return partesBogota(t);
  }
  return partesBogota(desde);
}

/**
 * Agendar reunión. opciones: { cliente?, inicio? (Date), asesorId? }
 */
export async function modalAgendar({ cliente = null, inicio = null, asesorId = null } = {}, alAgendar) {
  const asesor = asesorId || sesion.perfil.id;
  const clientes = cliente ? [cliente] :
    datos(await sb.from('clientes').select('id,nombre,telefono,correo,etapa').neq('etapa', 'separo').order('nombre'));
  const ini = inicio ? partesBogota(inicio) : siguienteDiaHabil();
  const fechaISO = `${ini.y}-${String(ini.m + 1).padStart(2, '0')}-${String(ini.d).padStart(2, '0')}`;
  const hoy = partesBogota(new Date());
  const minISO = `${hoy.y}-${String(hoy.m + 1).padStart(2, '0')}-${String(hoy.d).padStart(2, '0')}`;
  let horaSel = inicio ? ini.h : null;
  let modalidad = 'virtual';

  const m = modal({
    titulo: 'Agendar reunión', ancho: true,
    subtitulo: 'Elige una franja libre de lunes a viernes, 8:00 a.m. – 5:00 p.m. (1 hora).',
    cuerpo: `
      <form id="f-agenda" class="fila" novalidate>
        <div class="fila c2">
          <div class="campo"><label>Cliente <span class="req">*</span></label>
            <select name="cliente" ${cliente ? 'disabled' : ''}>
              ${cliente ? '' : '<option value="">Selecciona un cliente…</option>'}
              ${clientes.map((c) => `<option value="${c.id}" ${cliente?.id === c.id ? 'selected' : ''}>${esc(c.nombre)}${c.correo ? '' : ' — sin correo'}</option>`).join('')}
            </select></div>
          <div class="campo"><label>Fecha <span class="req">*</span></label>
            <input type="date" name="fecha" value="${fechaISO}" min="${minISO}"></div>
        </div>
        <div id="sin-correo"></div>
        <div class="campo"><label>Hora <span class="req">*</span> <span class="muted" id="dia-txt" style="font-weight:500"></span></label>
          <div class="franjas-elegir" id="franjas"></div></div>
        <div class="campo"><label>Modalidad</label>
          <div><div class="seg" id="modalidad">
            <button type="button" class="activo" data-m="virtual">${ic('video')} Virtual · Google Meet</button>
            <button type="button" data-m="presencial">${ic('map-pin')} Presencial</button>
          </div></div></div>
        <div class="campo" id="c-meet"><label>Enlace de Google Meet <span class="req">*</span></label>
          <div style="display:flex;gap:8px"><input name="enlace" placeholder="https://meet.google.com/abc-defg-hij">
          <a class="btn" href="https://meet.google.com/new" target="_blank" rel="noopener">${ic('external-link')} Crear</a></div>
          <span class="ayuda">Crea la reunión en Meet y pega aquí el enlace.</span></div>
        <div class="campo" id="c-dir" hidden><label>Dirección <span class="req">*</span></label>
          <input name="direccion" value="${esc(sesion.proyecto?.sala_ventas ?? '')}"></div>
        <div class="campo"><label>Notas</label><input name="notas" placeholder="opcional"></div>
        <label class="check"><input type="checkbox" name="confirmar" checked> Enviar confirmación por correo al cliente</label>
      </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" id="g">${ic('calendar-check')} Agendar</button>`,
  });
  const form = $('#f-agenda', m.el);

  const pintarSinCorreo = () => {
    const c = clientes.find((x) => x.id === form.cliente.value);
    $('#sin-correo', m.el).innerHTML = c && !c.correo ? `
      <div class="alerta warn">${ic('mail-warning')}<div style="flex:1">
        <b>${esc(c.nombre)}</b> no tiene correo. Es obligatorio para agendar y enviar la confirmación.
        <div style="display:flex;gap:8px;margin-top:8px"><input id="nuevo-correo" type="email" placeholder="correo@cliente.com" style="background:#fff">
        <button type="button" class="btn sm" id="guardar-correo" style="height:42px">Guardar correo</button></div></div></div>` : '';
    iconos();
  };

  async function pintarFranjas() {
    const [y, mo, d] = form.fecha.value.split('-').map(Number);
    const caja = $('#franjas', m.el);
    if (!y) { caja.innerHTML = ''; return; }
    const desde = enBogota(y, mo - 1, d, 0), hasta = enBogota(y, mo - 1, d + 1, 0);
    const dow = partesBogota(enBogota(y, mo - 1, d, 12)).dow;
    $('#dia-txt', m.el).textContent = `· ${diaSemana(enBogota(y, mo - 1, d, 12))}`;
    if (dow === 0 || dow === 6) {
      caja.innerHTML = `<div class="alerta info" style="grid-column:1/-1">${ic('info')}<div>Los fines de semana no se agendan reuniones.</div></div>`;
      horaSel = null; iconos(); return;
    }
    const ocupadas = datos(await sb.from('reuniones').select('inicio,fin')
      .eq('asesor_id', asesor).eq('estado', 'agendada').lt('inicio', hasta.toISOString()).gt('fin', desde.toISOString()));
    caja.innerHTML = HORAS.map((h) => {
      const ini_ = enBogota(y, mo - 1, d, h), fin_ = enBogota(y, mo - 1, d, h + 1);
      const ocupada = ocupadas.some((r) => new Date(r.inicio) < fin_ && new Date(r.fin) > ini_);
      const pasada = ini_ <= new Date();
      const txt = `${h > 12 ? h - 12 : h}:00 ${h < 12 ? 'a.m.' : 'p.m.'}`;
      return `<button type="button" data-h="${h}" ${ocupada || pasada ? 'disabled' : ''} class="${horaSel === h && !ocupada && !pasada ? 'activo' : ''}"
        title="${ocupada ? 'Ocupada' : pasada ? 'Ya pasó' : 'Libre'}">${txt}</button>`;
    }).join('');
    if (horaSel != null && !$(`[data-h="${horaSel}"].activo`, caja)) horaSel = null;
  }

  form.cliente.addEventListener('change', pintarSinCorreo);
  form.fecha.addEventListener('change', pintarFranjas);
  $('#franjas', m.el).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-h]');
    if (!b || b.disabled) return;
    horaSel = Number(b.dataset.h);
    $$('[data-h]', m.el).forEach((x) => x.classList.toggle('activo', x === b));
  });
  $('#modalidad', m.el).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-m]');
    if (!b) return;
    modalidad = b.dataset.m;
    $$('[data-m]', m.el).forEach((x) => x.classList.toggle('activo', x === b));
    $('#c-meet', m.el).hidden = modalidad !== 'virtual';
    $('#c-dir', m.el).hidden = modalidad !== 'presencial';
  });
  m.el.addEventListener('click', async (ev) => {
    if (ev.target.id !== 'guardar-correo') return;
    const correo = $('#nuevo-correo', m.el).value.trim().toLowerCase();
    if (!correoValido(correo)) return toast('Escribe un correo válido.', 'error');
    const { error } = await sb.from('clientes').update({ correo }).eq('id', form.cliente.value);
    if (error) return toastError(error);
    clientes.find((x) => x.id === form.cliente.value).correo = correo;
    toast('Correo registrado.');
    pintarSinCorreo();
  });

  const btn = $('#g', m.el);
  btn.addEventListener('click', () => conCarga(btn, async () => {
    const c = clientes.find((x) => x.id === form.cliente.value);
    if (!c) return toast('Selecciona el cliente.', 'error');
    if (!c.correo) return toast('Registra el correo del cliente antes de agendar.', 'error');   // HU09-CA4
    if (horaSel == null) return toast('Elige una hora libre.', 'error');
    if (modalidad === 'virtual' && !/^https?:\/\/\S+$/.test(form.enlace.value.trim())) {
      return validar(form, [['enlace', () => false, 'Pega el enlace de la reunión de Google Meet.']]);
    }
    if (modalidad === 'presencial' && form.direccion.value.trim().length < 5) {
      return validar(form, [['direccion', () => false, 'Indica la dirección de la reunión.']]);
    }
    const [y, mo, d] = form.fecha.value.split('-').map(Number);
    const { data, error } = await sb.from('reuniones').insert({
      cliente_id: c.id, asesor_id: asesor,
      inicio: enBogota(y, mo - 1, d, horaSel).toISOString(), fin: enBogota(y, mo - 1, d, horaSel + 1).toISOString(),
      modalidad, enlace_meet: modalidad === 'virtual' ? form.enlace.value.trim() : null,
      direccion: modalidad === 'presencial' ? form.direccion.value.trim() : null,
      notas: form.notas.value.trim() || null,
    }).select('*, cliente:clientes(id,nombre,correo)').single();
    if (error) { toastError(error); await pintarFranjas(); return; }              // HU09-CA3
    m.cerrar();
    toast(`Reunión agendada: ${diaSemana(data.inicio)}, ${hora(data.inicio)}.`);
    if (form.confirmar.checked) {
      enviarConfirmacion(data).then((r) => toast(`Confirmación enviada a ${r.destino}.`))
        .catch((e) => toast(`La reunión quedó agendada, pero no se envió la confirmación: ${e.message}`, 'error'));
    }
    alAgendar?.(data);
  }));

  pintarSinCorreo();
  await pintarFranjas();
  iconos();
}

// ===================================================================== HU16
export async function enlaceBrochure() {
  return `${basePublica()}brochure.html?p=${sesion.proyecto?.id ?? ''}`;
}

/** Copia el enlace del brochure vigente (HU16-CA1) y ofrece enviarlo por WhatsApp. */
export async function compartirBrochure(cliente = null) {
  const url = await enlaceBrochure();
  await copiar(url);
  toast('Enlace copiado');
  if (cliente?.telefono) {
    const tel = cliente.telefono.length === 10 ? '57' + cliente.telefono : cliente.telefono;
    const txt = encodeURIComponent(`Hola ${cliente.nombre.split(' ')[0]}, te comparto el brochure de ${sesion.proyecto?.nombre}: ${url}`);
    const m = modal({
      titulo: 'Brochure listo para compartir',
      cuerpo: `<div class="enlace-caja"><code>${esc(url)}</code></div>
        <p class="muted">El enlace ya está en tu portapapeles. Siempre abre la versión vigente del brochure.</p>`,
      pie: `<button class="btn" data-cerrar>Listo</button>
        <a class="btn exito" href="https://wa.me/${tel}?text=${txt}" target="_blank" rel="noopener" data-cerrar>${ic('message-circle')} Abrir WhatsApp</a>`,
    });
    return m;
  }
}

export { fecha };
