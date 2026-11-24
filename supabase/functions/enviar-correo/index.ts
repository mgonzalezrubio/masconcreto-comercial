// Envía correos transaccionales con Resend y deja constancia en public.correos.
// Secretos: RESEND_API_KEY (obligatorio), CORREO_REMITENTE y CORREO_PRUEBAS (opcionales).
import { adminClient, cors, json, usuarioQueLlama } from '../_shared/comun.ts';

type Cuerpo = {
  tipo: 'cotizacion' | 'confirmacion' | 'recordatorio' | 'seguimiento' | 'otro';
  para: string;
  asunto: string;
  html: string;
  cliente_id?: string;
  referencia_id?: string;
  adjuntos?: { nombre: string; base64: string }[];
};

const CORREO_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const admin = adminClient();
  const quien = await usuarioQueLlama(req, admin);
  if (quien instanceof Response) return quien;

  let cuerpo: Cuerpo;
  try {
    cuerpo = await req.json();
  } catch {
    return json({ error: 'Cuerpo de la petición inválido.' }, 400);
  }
  const { tipo, para, asunto, html, cliente_id, referencia_id, adjuntos } = cuerpo;
  if (!para || !CORREO_VALIDO.test(para)) return json({ error: 'El correo del destinatario no es válido.' }, 400);
  if (!asunto || !html) return json({ error: 'Faltan el asunto o el contenido.' }, 400);

  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return json({ error: 'Falta configurar el secreto RESEND_API_KEY en Supabase.' }, 500);

  // Con el plan gratis sin dominio verificado, Resend solo entrega al correo dueño
  // de la cuenta. CORREO_PRUEBAS redirige todos los envíos a esa bandeja.
  const pruebas = Deno.env.get('CORREO_PRUEBAS')?.trim();
  const remitente = Deno.env.get('CORREO_REMITENTE')?.trim() || 'Más Concreto <onboarding@resend.dev>';
  const destino = pruebas || para;

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: remitente,
      to: [destino],
      reply_to: quien.perfil.correo,
      subject: pruebas && pruebas !== para ? `${asunto} · [para ${para}]` : asunto,
      html,
      attachments: (adjuntos ?? []).map((a) => ({ filename: a.nombre, content: a.base64 })),
    }),
  });
  const salida = await resp.json().catch(() => ({}));
  const ok = resp.ok;

  await admin.from('correos').insert({
    cliente_id: cliente_id ?? null,
    tipo: tipo ?? 'otro',
    referencia_id: referencia_id ?? null,
    para,
    asunto,
    estado: ok ? 'enviado' : 'error',
    proveedor_id: salida?.id ?? null,
    error: ok ? null : (salida?.message ?? `HTTP ${resp.status}`),
    enviado_por: quien.user.id,
  });

  if (ok && referencia_id) {
    const ahora = new Date().toISOString();
    if (tipo === 'cotizacion') await admin.from('cotizaciones').update({ enviada_en: ahora }).eq('id', referencia_id);
    if (tipo === 'confirmacion') await admin.from('reuniones').update({ confirmacion_enviada_en: ahora }).eq('id', referencia_id);
    if (tipo === 'recordatorio') await admin.from('reuniones').update({ recordatorio_enviado_en: ahora }).eq('id', referencia_id);
  }

  return ok
    ? json({ ok: true, id: salida.id, destino })
    : json({ ok: false, error: salida?.message ?? 'Resend rechazó el envío.' }, 502);
});
