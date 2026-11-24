// Utilidades de interfaz: escape, formatos, modales, toasts y catálogos.

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const iconos = () => window.lucide?.createIcons({ attrs: { 'aria-hidden': 'true' } });
export const ic = (nombre) => `<i data-lucide="${nombre}"></i>`;

// ---------------------------------------------------------------- Formatos
const fmtDinero = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const fmtNum = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
export const dinero = (n) => fmtDinero.format(Math.round(Number(n) || 0)).replace(/\s/g, ' ');
export const numero = (n) => fmtNum.format(Number(n) || 0);
export const millones = (n) => `$${fmtNum.format(Math.round((Number(n) || 0) / 1e5) / 10)} M`;

const ZONA = 'America/Bogota';
export const fecha = (d, opc = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  d ? new Intl.DateTimeFormat('es-CO', { timeZone: ZONA, ...opc }).format(new Date(d)) : '—';
export const fechaHora = (d) => fecha(d, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const hora = (d) => fecha(d, { hour: 'numeric', minute: '2-digit' });
export const diaSemana = (d) => fecha(d, { weekday: 'long', day: 'numeric', month: 'long' });

export function hace(d) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
  if (Math.abs(s) < 60) return 'justo ahora';
  if (Math.abs(s) < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (Math.abs(s) < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
}

/** Partes de una fecha en hora de Colombia (UTC−5, sin horario de verano). */
export function partesBogota(d) {
  const x = new Date(new Date(d).getTime() - 5 * 3600e3);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), h: x.getUTCHours(), min: x.getUTCMinutes(), dow: x.getUTCDay() };
}
/** Crea un Date a partir de año/mes/día/hora expresados en hora de Colombia. */
export const enBogota = (y, m, d, h = 0, min = 0) => new Date(Date.UTC(y, m, d, h + 5, min));

export const iniciales = (nombre = '') =>
  nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
export const soloDigitos = (s = '') => String(s).replace(/\D/g, '');
export const telefonoBonito = (t = '') => {
  const d = soloDigitos(t);
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d;
};
export const correoValido = (c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(c ?? '').trim());

// ---------------------------------------------------------------- Catálogos
export const ETAPAS = {
  nuevo:            { txt: 'Nuevo',            tono: 't-info',  ic: 'sparkles' },
  reunion_agendada: { txt: 'Reunión agendada', tono: 't-brand', ic: 'calendar-check' },
  cotizado:         { txt: 'Cotizado',         tono: 't-warn',  ic: 'file-text' },
  en_seguimiento:   { txt: 'En seguimiento',   tono: 't-teal',  ic: 'phone-forwarded' },
  separo:           { txt: 'Separó',           tono: 't-ok',    ic: 'key-round' },
  no_continua:      { txt: 'No continúa',      tono: 't-gris',  ic: 'circle-slash' },
};
export const ORDEN_ETAPAS = ['nuevo', 'reunion_agendada', 'cotizado', 'en_seguimiento', 'separo'];

export const MOTIVOS = {
  precio: 'Precio',
  ubicacion: 'Ubicación',
  financiacion: 'Financiación / forma de pago',
  tiempo_entrega: 'Tiempo de entrega',
  otro_proyecto: 'Eligió otro proyecto',
  no_respondio: 'No respondió',
  otro: 'Otro',
};

export const FORMAS_PAGO = {
  credito_hipotecario: 'Crédito hipotecario',
  leasing_habitacional: 'Leasing habitacional',
  recursos_propios: 'Recursos propios',
  subsidio_y_credito: 'Subsidio + crédito',
};

export const TIPOS_ID = { CC: 'Cédula de ciudadanía', CE: 'Cédula de extranjería', NIT: 'NIT', PA: 'Pasaporte' };

export const ESTADOS_APTO = {
  disponible: { txt: 'Disponible', tono: 't-ok' },
  separado:   { txt: 'Separado',   tono: 't-warn' },
  vendido:    { txt: 'Vendido',    tono: 't-gris' },
};

export const pillEtapa = (e) => `<span class="pill ${ETAPAS[e]?.tono ?? ''}">${esc(ETAPAS[e]?.txt ?? e)}</span>`;
export const pillApto = (e) => `<span class="pill ${ESTADOS_APTO[e]?.tono ?? ''}">${esc(ESTADOS_APTO[e]?.txt ?? e)}</span>`;
export const opciones = (obj, sel) =>
  Object.entries(obj).map(([v, t]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');

// ---------------------------------------------------------------- Errores
const ERRORES_CONOCIDOS = [
  [/clientes_telefono_key/, 'Ya existe un cliente con ese teléfono.'],
  [/reunion_sin_cruces|23P01/, 'Ya tienes una reunión que se cruza con ese horario.'],
  [/motivo_requerido/, 'Debes indicar el motivo por el que el cliente no continúa.'],
  [/detalle_otro/, 'Describe el motivo cuando eliges "Otro".'],
  [/clientes_correo_check/, 'El correo electrónico no tiene un formato válido.'],
  [/clientes_telefono_check/, 'El teléfono debe tener entre 7 y 15 dígitos.'],
  [/row-level security|permission denied|42501/, 'No tienes permiso para hacer esta acción.'],
  [/Invalid login credentials/, 'Correo o contraseña incorrectos.'],
  [/User is banned/, 'Tu cuenta está desactivada. Contacta a la Dirección comercial.'],
  [/Failed to fetch|NetworkError/, 'No hay conexión con el servidor. Revisa tu internet.'],
];
export function mensajeError(e) {
  const txt = [e?.message, e?.details, e?.code].filter(Boolean).join(' ');
  for (const [re, msg] of ERRORES_CONOCIDOS) if (re.test(txt)) return msg;
  const m = /^[A-Z_]+:\s*(.+)$/s.exec(e?.message ?? '');
  return m ? m[1] : (e?.message || 'Ocurrió un error inesperado.');
}

// ---------------------------------------------------------------- Toasts
export function toast(msg, tipo = 'ok') {
  const caja = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${tipo}`;
  el.innerHTML = `${ic(tipo === 'ok' ? 'circle-check' : tipo === 'error' ? 'circle-alert' : 'info')}<div>${esc(msg)}</div>`;
  caja.appendChild(el);
  iconos();
  setTimeout(() => { el.classList.add('saliendo'); setTimeout(() => el.remove(), 250); }, tipo === 'error' ? 6000 : 3500);
}
export const toastError = (e) => toast(mensajeError(e), 'error');

// ---------------------------------------------------------------- Modales
export function modal({ titulo, subtitulo = '', cuerpo = '', pie = '', ancho = false, alCerrar }) {
  const capa = document.createElement('div');
  capa.className = 'capa';
  capa.innerHTML = `
    <div class="modal ${ancho ? 'ancho' : ''}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="modal-cab">
        <div style="flex:1"><h2>${esc(titulo)}</h2>${subtitulo ? `<p>${subtitulo}</p>` : ''}</div>
        <button class="btn fantasma icono sm" data-cerrar aria-label="Cerrar">${ic('x')}</button>
      </div>
      <div class="modal-cuerpo">${cuerpo}</div>
      ${pie ? `<div class="modal-pie">${pie}</div>` : ''}
    </div>`;
  const cerrar = () => {
    capa.remove();
    document.removeEventListener('keydown', esc_);
    alCerrar?.();
  };
  const esc_ = (ev) => { if (ev.key === 'Escape') cerrar(); };
  capa.addEventListener('mousedown', (ev) => { if (ev.target === capa) cerrar(); });
  capa.addEventListener('click', (ev) => { if (ev.target.closest('[data-cerrar]')) cerrar(); });
  document.addEventListener('keydown', esc_);
  document.body.appendChild(capa);
  iconos();
  setTimeout(() => capa.querySelector('input:not([type=hidden]):not([readonly]), select, textarea')?.focus(), 30);
  return { el: capa, cerrar };
}

export function confirmar(mensaje, { titulo = '¿Confirmas?', ok = 'Confirmar', peligro = false } = {}) {
  return new Promise((res) => {
    let r = false;
    const m = modal({
      titulo,
      cuerpo: `<p>${mensaje}</p>`,
      pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn ${peligro ? 'peligro' : 'primario'}" data-ok>${esc(ok)}</button>`,
      alCerrar: () => res(r),
    });
    m.el.querySelector('[data-ok]').addEventListener('click', () => { r = true; m.cerrar(); });
  });
}

/** Ejecuta una acción mostrando el botón en estado de carga. */
export async function conCarga(boton, accion) {
  if (!boton) return accion();
  boton.classList.add('cargando');
  boton.disabled = true;
  try { return await accion(); } finally { boton.classList.remove('cargando'); boton.disabled = false; }
}

/** Marca campos inválidos y devuelve true si todos son válidos. */
export function validar(form, reglas) {
  let ok = true;
  $$('.error-msg', form).forEach((e) => e.remove());
  $$('.invalido', form).forEach((e) => e.classList.remove('invalido'));
  for (const [nombre, prueba, msg] of reglas) {
    const campo = form.elements[nombre];
    if (!campo) continue;
    if (!prueba(campo.value.trim())) {
      ok = false;
      campo.classList.add('invalido');
      const err = document.createElement('span');
      err.className = 'error-msg';
      err.textContent = msg;
      campo.closest('.campo')?.appendChild(err);
    }
  }
  if (!ok) $('.invalido', form)?.focus();
  return ok;
}

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const t = document.createElement('textarea');
    t.value = texto; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
  }
}

export const vacio = (icono, titulo, texto = '', accion = '') => `
  <div class="vacio"><div class="ic">${ic(icono)}</div><b>${esc(titulo)}</b><p>${texto}</p>${accion ? `<div style="margin-top:14px">${accion}</div>` : ''}</div>`;

export const esqueleto = (n = 4, alto = 54) =>
  Array.from({ length: n }, () => `<div class="esqueleto" style="height:${alto}px;margin-bottom:10px"></div>`).join('');

export const edificioSVG = (clase = 'edificio') => `
<svg class="${clase}" viewBox="0 0 220 180" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="20" y="60" width="70" height="120" rx="4" fill="currentColor" opacity=".55"/>
  <rect x="100" y="20" width="90" height="160" rx="4" fill="currentColor" opacity=".9"/>
  ${Array.from({ length: 7 }, (_, f) => Array.from({ length: 4 }, (_, c) =>
    `<rect x="${110 + c * 19}" y="${32 + f * 20}" width="12" height="11" rx="2" fill="#fff" opacity="${(f + c) % 3 ? '.55' : '.9'}"/>`).join('')).join('')}
  ${Array.from({ length: 5 }, (_, f) => Array.from({ length: 3 }, (_, c) =>
    `<rect x="${30 + c * 19}" y="${72 + f * 20}" width="11" height="10" rx="2" fill="#fff" opacity=".45"/>`).join('')).join('')}
</svg>`;
