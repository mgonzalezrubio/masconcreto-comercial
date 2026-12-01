// HU16 — Compartir brochure vigente.
// (La carga de nuevas versiones, HU17, es del sprint 2: ver el tag git "app-completa".)
import { sb, sesion, datos } from '../sb.js';
import { encabezado } from '../app.js';
import { $, esc, ic, iconos, fecha, copiar, toast, esqueleto } from '../ui.js';
import { enlaceBrochure } from '../componentes.js';

export async function render(raiz) {
  encabezado('Brochure', 'Una sola versión vigente, con un enlace que siempre la muestra');
  raiz.innerHTML = esqueleto(1, 260);
  const url = await enlaceBrochure();
  const vig = datos(await sb.from('brochures').select('*')
    .eq('proyecto_id', sesion.proyecto.id).eq('vigente', true).maybeSingle());
  if (!raiz.isConnected) return;
  const wa = encodeURIComponent(`Hola, te comparto el brochure de ${sesion.proyecto.nombre}: ${url}`);

  raiz.innerHTML = `
    <section class="card brochure-hero">
      <div class="brochure-portada" style="background-image:linear-gradient(180deg, rgba(20,28,69,.25), rgba(20,28,69,.85)), url('img/fachada-agata.jpg')">
        <small style="font-weight:700;letter-spacing:.1em;opacity:.8">BROCHURE VIGENTE</small>
        <b>${esc(sesion.proyecto.nombre)}</b>
        <span style="opacity:.85">${vig ? `Versión ${vig.version} · ${esc(fecha(vig.subido_en))}` : 'Sin brochure cargado'}</span>
      </div>
      <div class="card-cuerpo pila" style="gap:16px;padding:26px">
        <div><h2>${esc(vig?.titulo ?? 'Aún no hay brochure')}</h2>
          <p class="muted" style="margin-top:4px">Comparte este enlace por WhatsApp. Es público (no pide iniciar sesión) y siempre abre la versión vigente del brochure.</p></div>
        <div class="enlace-caja"><code>${esc(url)}</code>
          <button class="btn primario sm" id="copiar">${ic('copy')} Compartir brochure</button></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${ic('external-link')} Abrir como cliente</a>
          <a class="btn exito" href="https://wa.me/?text=${wa}" target="_blank" rel="noopener">${ic('message-circle')} Enviar por WhatsApp</a>
        </div>
        <div class="alerta info">${ic('info')}<div>Incluye ubicación, tipos de apartamento y zonas comunes (RN003).</div></div>
      </div>
    </section>`;
  iconos();
  $('#copiar', raiz).addEventListener('click', async () => { await copiar(url); toast('Enlace copiado'); });   // HU16-CA1
}
