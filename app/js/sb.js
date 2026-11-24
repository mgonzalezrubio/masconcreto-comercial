import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, URL_PUBLICA } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/** Estado global de la sesión. */
export const sesion = {
  usuario: null,
  perfil: null,
  proyecto: null,
  get esDirector() { return this.perfil?.rol === 'director'; },
};

/** Base pública de la app (para enlaces que se comparten por WhatsApp). */
export function basePublica() {
  if (URL_PUBLICA) return URL_PUBLICA.replace(/\/$/, '') + '/';
  return location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
}

/** URL pública de una ficha o archivo guardado en el bucket "brochures". */
export const urlArchivo = (ruta) => (ruta ? sb.storage.from('brochures').getPublicUrl(ruta).data.publicUrl : null);

/** Valor total de un apartamento antes de descuento (valor base + prima de altura). */
export const valorApto = (a) => Number(a.precio) + Number(a.prima_altura || 0);

/** Lanza el error de Supabase si existe; si no, devuelve los datos. */
export function datos({ data, error }) {
  if (error) throw error;
  return data;
}

/** Invoca una Edge Function y normaliza los errores. */
export async function funcion(nombre, cuerpo) {
  const { data, error } = await sb.functions.invoke(nombre, { body: cuerpo });
  if (error) {
    let msg = error.message;
    try {
      const det = await error.context?.json?.();
      if (det?.error) msg = det.error;
    } catch { /* sin cuerpo */ }
    if (/Failed to send a request|FunctionsFetchError/i.test(msg)) {
      msg = `La función "${nombre}" no está desplegada o no responde.`;
    }
    throw new Error(msg);
  }
  if (data && data.ok === false) throw new Error(data.error || 'La operación no se completó.');
  return data;
}
