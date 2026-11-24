import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2.45.4';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export const adminClient = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

export type Perfil = { id: string; nombre: string; correo: string; rol: 'asesor' | 'director'; activo: boolean };

/** Valida el token del usuario que llama y devuelve su perfil activo. */
export async function usuarioQueLlama(req: Request, admin: SupabaseClient): Promise<{ user: User; perfil: Perfil } | Response> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'No autenticado.' }, 401);
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json({ error: 'Sesión no válida. Vuelve a iniciar sesión.' }, 401);
  const { data: perfil } = await admin.from('perfiles').select('*').eq('id', data.user.id).single();
  if (!perfil?.activo) return json({ error: 'Tu cuenta no está activa.' }, 403);
  return { user: data.user, perfil: perfil as Perfil };
}
