// HU18 — Gestión de cuentas. Solo la Dirección comercial puede usarla.
// Acciones: crear | editar | activar | desactivar | restablecer
import { adminClient, cors, json, usuarioQueLlama } from '../_shared/comun.ts';

const CORREO_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ROLES = ['asesor', 'director'];

function contrasenaTemporal(): string {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const s = Array.from(bytes, (b) => abc[b % abc.length]).join('');
  return `Agata-${s.slice(0, 5)}-${s.slice(5)}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const admin = adminClient();
  const quien = await usuarioQueLlama(req, admin);
  if (quien instanceof Response) return quien;
  if (quien.perfil.rol !== 'director') return json({ error: 'Solo la Dirección comercial gestiona cuentas.' }, 403);

  const { accion, id, nombre, correo, rol } = await req.json().catch(() => ({}));

  switch (accion) {
    case 'crear': {
      if (!nombre?.trim() || !CORREO_VALIDO.test(correo ?? '')) return json({ error: 'Nombre y correo válidos son obligatorios.' }, 400);
      if (!ROLES.includes(rol)) return json({ error: 'Rol no válido.' }, 400);
      const password = contrasenaTemporal();
      const { data, error } = await admin.auth.admin.createUser({
        email: correo.trim().toLowerCase(),
        password,
        email_confirm: true,
        app_metadata: { rol, nombre: nombre.trim() },
        user_metadata: { nombre: nombre.trim() },
      });
      if (error) {
        const msg = /already|registered|exists/i.test(error.message) ? 'Ya existe una cuenta con ese correo.' : error.message;
        return json({ error: msg }, 400);
      }
      // Auth guarda app_metadata después de insertar el usuario, así que el trigger
      // de perfiles no alcanza a ver el rol: se fija aquí explícitamente.
      const { error: errPerfil } = await admin.from('perfiles')
        .update({ nombre: nombre.trim(), rol, activo: true }).eq('id', data.user.id);
      if (errPerfil) return json({ error: `Cuenta creada, pero no se pudo activar el perfil: ${errPerfil.message}` }, 500);
      return json({ ok: true, id: data.user.id, password });
    }

    case 'editar': {
      if (!id || !nombre?.trim() || !ROLES.includes(rol)) return json({ error: 'Datos incompletos.' }, 400);
      if (id === quien.user.id && rol !== 'director') return json({ error: 'No puedes quitarte el rol de director.' }, 400);
      const { error } = await admin.from('perfiles').update({ nombre: nombre.trim(), rol }).eq('id', id);
      if (error) return json({ error: error.message }, 400);
      await admin.auth.admin.updateUserById(id, { app_metadata: { rol, nombre: nombre.trim() } });
      return json({ ok: true });
    }

    case 'desactivar':
    case 'activar': {
      if (!id) return json({ error: 'Falta el usuario.' }, 400);
      if (id === quien.user.id) return json({ error: 'No puedes desactivar tu propia cuenta.' }, 400);
      const activo = accion === 'activar';
      // RN022: se bloquea el acceso, pero no se borra ningún dato.
      const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: activo ? 'none' : '876000h' });
      if (error) return json({ error: error.message }, 400);
      await admin.from('perfiles').update({ activo }).eq('id', id);
      return json({ ok: true, activo });
    }

    case 'restablecer': {
      if (!id) return json({ error: 'Falta el usuario.' }, 400);
      const password = contrasenaTemporal();
      const { error } = await admin.auth.admin.updateUserById(id, { password });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true, password });
    }

    default:
      return json({ error: 'Acción no reconocida.' }, 400);
  }
});
