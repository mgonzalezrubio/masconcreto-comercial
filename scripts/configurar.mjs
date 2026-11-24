// Genera app/js/config.js a partir del archivo .env de la raíz.
// Uso:  node scripts/configurar.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const rutaEnv = join(raiz, '.env');

if (!existsSync(rutaEnv)) {
  console.error('✘ No existe el archivo .env. Cópialo desde .env.example y llena los valores.');
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(rutaEnv, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
    }),
);

const faltan = ['SUPABASE_URL', 'SUPABASE_ANON_KEY'].filter((k) => !env[k] || /TU-PROYECTO|pega-aqui/.test(env[k]));
if (faltan.length) {
  console.error(`✘ Completa en .env: ${faltan.join(', ')}`);
  process.exit(1);
}
if (/service_role/.test(Buffer.from(env.SUPABASE_ANON_KEY.split('.')[1] ?? '', 'base64').toString())) {
  console.error('✘ SUPABASE_ANON_KEY contiene una service_role key. Usa la llave "anon".');
  process.exit(1);
}

const contenido = `// ⚠️ Archivo GENERADO por scripts/configurar.mjs a partir de .env — no lo edites ni lo subas.
// La "anon key" es pública por diseño: la seguridad la dan las políticas RLS.
export const SUPABASE_URL = ${JSON.stringify(env.SUPABASE_URL)};
export const SUPABASE_ANON_KEY = ${JSON.stringify(env.SUPABASE_ANON_KEY)};
export const URL_PUBLICA = ${JSON.stringify(env.URL_PUBLICA ?? '')};
`;
writeFileSync(join(raiz, 'app', 'js', 'config.js'), contenido);
console.log('✔ app/js/config.js generado. Ahora ejecuta: python -m http.server 5500 --directory app');
