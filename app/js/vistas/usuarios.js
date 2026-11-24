// HU18 — Gestionar cuentas de asesores (solo Dirección comercial).
import { sb, sesion, datos, funcion } from '../sb.js';
import { encabezado, ir } from '../app.js';
import { $, esc, ic, iconos, iniciales, fecha, modal, toast, toastError, conCarga, confirmar, validar, correoValido, copiar, esqueleto } from '../ui.js';

export async function render(raiz) {
  if (!sesion.esDirector) return ir('inicio');                 // HU18-CA3 (defensa adicional)
  encabezado('Usuarios', 'Cuentas con acceso a la información de los clientes',
    `<button class="btn primario" id="nuevo">${ic('user-plus')}<span class="txt">Nuevo usuario</span></button>`);
  raiz.innerHTML = `<section class="card"><div class="tabla-envoltura" id="tabla">${esqueleto(4)}</div></section>
    <p class="muted" style="margin-top:14px;font-size:13px">${ic('info')} Desactivar una cuenta bloquea el acceso de inmediato, pero conserva sus clientes, reuniones y cotizaciones.</p>`;
  let usuarios = [];
  let conteos = {};

  async function cargar() {
    const [u, c] = await Promise.all([
      sb.from('perfiles').select('*').order('activo', { ascending: false }).order('nombre'),
      sb.from('clientes').select('asesor_id'),
    ]).then((rs) => rs.map(datos));
    usuarios = u;
    conteos = c.reduce((o, x) => ({ ...o, [x.asesor_id]: (o[x.asesor_id] ?? 0) + 1 }), {});
    $('#tabla', raiz).innerHTML = `
      <table class="tabla">
        <thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Clientes</th><th>Creado</th><th></th></tr></thead>
        <tbody>${usuarios.map((p) => `
          <tr style="${p.activo ? '' : 'opacity:.6'}">
            <td><div class="persona"><div class="avatar sm">${esc(iniciales(p.nombre))}</div><div><b>${esc(p.nombre)}${p.id === sesion.perfil.id ? ' <span class="muted">(tú)</span>' : ''}</b><small>${esc(p.correo)}</small></div></div></td>
            <td><span class="pill ${p.rol === 'director' ? 't-brand' : 't-info'} sin-punto">${p.rol === 'director' ? 'Director comercial' : 'Asesor comercial'}</span></td>
            <td>${p.activo ? '<span class="pill t-ok">Activa</span>' : '<span class="pill t-bad">Inactiva</span>'}</td>
            <td class="num">${conteos[p.id] ?? 0}</td>
            <td class="muted">${esc(fecha(p.creado_en))}</td>
            <td class="der" style="white-space:nowrap">
              <button class="btn sm fantasma icono" data-editar="${p.id}" title="Editar">${ic('pencil')}</button>
              <button class="btn sm fantasma icono" data-clave="${p.id}" title="Nueva contraseña temporal">${ic('key-round')}</button>
              ${p.id === sesion.perfil.id ? '' : p.activo
                ? `<button class="btn sm peligro" data-estado="${p.id}" data-accion="desactivar">${ic('user-x')} Desactivar</button>`
                : `<button class="btn sm" data-estado="${p.id}" data-accion="activar">${ic('user-check')} Activar</button>`}
            </td>
          </tr>`).join('')}</tbody>
      </table>`;
    iconos();
  }

  function mostrarClave(nombre, correo, password) {
    const m = modal({
      titulo: 'Credenciales temporales',
      subtitulo: `Compártelas con ${esc(nombre)} por un canal seguro. Solo se muestran esta vez.`,
      cuerpo: `
        <div class="dato"><small>Correo</small><b>${esc(correo)}</b></div>
        <div class="enlace-caja"><code>${esc(password)}</code><button class="btn sm" id="cp">${ic('copy')} Copiar</button></div>`,
      pie: '<button class="btn primario" data-cerrar>Listo</button>',
    });
    $('#cp', m.el).addEventListener('click', async () => { await copiar(password); toast('Contraseña copiada'); });
  }

  function formUsuario(p = null) {
    const m = modal({
      titulo: p ? 'Editar usuario' : 'Nuevo usuario',
      subtitulo: p ? esc(p.correo) : 'Se crea con una contraseña temporal y puede iniciar sesión de inmediato.',
      cuerpo: `<form id="f-u" class="fila" novalidate>
        <div class="campo"><label>Nombre completo <span class="req">*</span></label><input name="nombre" value="${esc(p?.nombre ?? '')}"></div>
        ${p ? '' : `<div class="campo"><label>Correo electrónico <span class="req">*</span></label><input name="correo" type="email" placeholder="asesor@masconcreto.co"></div>`}
        <div class="campo"><label>Rol</label><select name="rol">
          <option value="asesor" ${p?.rol === 'asesor' ? 'selected' : ''}>Asesor comercial</option>
          <option value="director" ${p?.rol === 'director' ? 'selected' : ''}>Director comercial</option></select></div>
      </form>`,
      pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" id="g">${ic('save')} ${p ? 'Guardar' : 'Crear cuenta'}</button>`,
    });
    const btn = $('#g', m.el);
    btn.addEventListener('click', () => conCarga(btn, async () => {
      const f = $('#f-u', m.el);
      if (!validar(f, [
        ['nombre', (v) => v.length >= 3, 'El nombre es obligatorio.'],
        ['correo', (v) => correoValido(v), 'Escribe un correo válido.'],
      ])) return;
      try {
        if (p) {
          await funcion('gestionar-usuarios', { accion: 'editar', id: p.id, nombre: f.nombre.value, rol: f.rol.value });
          toast('Usuario actualizado.');
          m.cerrar();
        } else {
          const r = await funcion('gestionar-usuarios', { accion: 'crear', nombre: f.nombre.value, correo: f.correo.value, rol: f.rol.value });
          m.cerrar();
          mostrarClave(f.nombre.value, f.correo.value, r.password);       // HU18-CA1
        }
        cargar();
      } catch (e) { toastError(e); }
    }));
  }

  document.getElementById('nuevo').addEventListener('click', () => formUsuario());
  raiz.addEventListener('click', async (e) => {
    const u = (k) => usuarios.find((x) => x.id === e.target.closest(`[${k}]`)?.getAttribute(k));
    if (u('data-editar')) return formUsuario(u('data-editar'));
    const pc = u('data-clave');
    if (pc) {
      if (!(await confirmar(`Se generará una nueva contraseña temporal para ${esc(pc.nombre)}.`, { ok: 'Generar' }))) return;
      try { const r = await funcion('gestionar-usuarios', { accion: 'restablecer', id: pc.id }); mostrarClave(pc.nombre, pc.correo, r.password); }
      catch (err) { toastError(err); }
      return;
    }
    const b = e.target.closest('[data-estado]');
    if (b) {
      const p = usuarios.find((x) => x.id === b.dataset.estado);
      const desactivar = b.dataset.accion === 'desactivar';
      if (desactivar && !(await confirmar(
        `${esc(p.nombre)} perderá el acceso de inmediato. Sus ${conteos[p.id] ?? 0} cliente(s), reuniones y cotizaciones se conservan.`,
        { titulo: '¿Desactivar la cuenta?', ok: 'Desactivar', peligro: true }))) return;
      await conCarga(b, async () => {
        try {
          await funcion('gestionar-usuarios', { accion: b.dataset.accion, id: p.id });   // HU18-CA2
          toast(desactivar ? 'Cuenta desactivada.' : 'Cuenta activada.');
          cargar();
        } catch (err) { toastError(err); }
      });
    }
  });

  await cargar();
}
