// HU16 — Compartir brochure vigente. HU17 (sprint 2) — cargar nueva versión.
import { sb, sesion, datos, basePublica } from '../sb.js';
import { encabezado } from '../app.js';
import { $, esc, ic, iconos, fecha, fechaHora, copiar, toast, toastError, conCarga, modal, edificioSVG, esqueleto } from '../ui.js';
import { enlaceBrochure } from '../componentes.js';

export async function render(raiz) {
  encabezado('Brochure', 'Una sola versión vigente, con un enlace que siempre la muestra',
    sesion.esDirector ? `<button class="btn primario" id="cargar">${ic('upload')}<span class="txt">Cargar nueva versión</span></button>` : '');
  raiz.innerHTML = esqueleto(1, 260);
  const url = await enlaceBrochure();

  async function cargar() {
    const versiones = datos(await sb.from('brochures').select('*, autor:perfiles(nombre)')
      .eq('proyecto_id', sesion.proyecto.id).order('version', { ascending: false }));
    const vig = versiones.find((v) => v.vigente);
    const wa = encodeURIComponent(`Hola, te comparto el brochure de ${sesion.proyecto.nombre}: ${url}`);
    const abs = (u) => (/^https?:/.test(u) ? u : basePublica() + u);
    raiz.innerHTML = `
      <div class="pila">
        <section class="card brochure-hero">
          <div class="brochure-portada">
            <small style="font-weight:700;letter-spacing:.1em;opacity:.8">BROCHURE VIGENTE</small>
            <b>${esc(sesion.proyecto.nombre)}</b>
            <span style="opacity:.85">${vig ? `Versión ${vig.version} · ${esc(fecha(vig.subido_en))}` : 'Sin brochure cargado'}</span>
            ${edificioSVG('')}
          </div>
          <div class="card-cuerpo pila" style="gap:16px;padding:26px">
            <div><h2>${esc(vig?.titulo ?? 'Aún no hay brochure')}</h2>
              <p class="muted" style="margin-top:4px">Comparte este enlace por WhatsApp. Es público (no pide iniciar sesión) y, aunque la Dirección comercial cargue una versión nueva, siempre abre la vigente.</p></div>
            <div class="enlace-caja"><code>${esc(url)}</code>
              <button class="btn primario sm" id="copiar">${ic('copy')} Compartir brochure</button></div>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${ic('external-link')} Abrir como cliente</a>
              <a class="btn exito" href="https://wa.me/?text=${wa}" target="_blank" rel="noopener">${ic('message-circle')} Enviar por WhatsApp</a>
            </div>
            <div class="alerta info">${ic('info')}<div>Incluye ubicación, tipos de apartamento y zonas comunes (RN003).</div></div>
          </div>
        </section>
        ${sesion.esDirector ? `
        <section class="card"><div class="card-cab"><h2>Historial de versiones</h2></div>
          <div class="tabla-envoltura"><table class="tabla" style="margin-top:12px">
            <thead><tr><th>Versión</th><th>Título</th><th>Cargado</th><th>Por</th><th>Estado</th><th></th></tr></thead>
            <tbody>${versiones.map((v) => `<tr>
              <td><b>v${v.version}</b></td><td>${esc(v.titulo)}</td><td class="muted">${esc(fechaHora(v.subido_en))}</td>
              <td>${esc(v.autor?.nombre ?? 'Carga inicial')}</td>
              <td>${v.vigente ? '<span class="pill t-ok">Vigente</span>' : '<span class="pill t-gris">Anterior</span>'}</td>
              <td class="der"><a class="btn sm fantasma" href="${esc(abs(v.url))}" target="_blank" rel="noopener">${ic('eye')} Ver</a></td></tr>`).join('')}</tbody>
          </table></div></section>` : ''}
      </div>`;
    iconos();
    $('#copiar', raiz).addEventListener('click', async () => { await copiar(url); toast('Enlace copiado'); });   // HU16-CA1
  }

  // HU17: subir un PDF al bucket público y registrarlo como vigente
  document.getElementById('cargar')?.addEventListener('click', () => {
    const m = modal({
      titulo: 'Cargar nueva versión del brochure',
      subtitulo: 'Reemplaza la versión vigente para todos los enlaces ya compartidos.',
      cuerpo: `<form id="f-br" class="fila">
        <div class="campo"><label>Título</label><input name="titulo" value="Brochure ${esc(sesion.proyecto.nombre)} ${new Date().getFullYear()}"></div>
        <div class="campo"><label>Archivo PDF</label><input name="archivo" type="file" accept="application/pdf" style="padding-top:9px"></div>
      </form>`,
      pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn primario" id="subir">${ic('upload')} Publicar versión</button>`,
    });
    const btn = $('#subir', m.el);
    btn.addEventListener('click', () => conCarga(btn, async () => {
      const f = $('#f-br', m.el);
      const archivo = f.archivo.files[0];
      if (!archivo) return toast('Selecciona el archivo PDF.', 'error');
      const ruta = `${sesion.proyecto.id}/${Date.now()}-${archivo.name.replace(/[^\w.-]/g, '_')}`;
      const up = await sb.storage.from('brochures').upload(ruta, archivo, { contentType: 'application/pdf' });
      if (up.error) return toastError(up.error);
      const publica = sb.storage.from('brochures').getPublicUrl(ruta).data.publicUrl;
      const { error } = await sb.from('brochures').insert({ proyecto_id: sesion.proyecto.id, titulo: f.titulo.value.trim() || archivo.name, url: publica, vigente: true, version: 0 });
      if (error) return toastError(error);
      m.cerrar();
      toast('Nueva versión publicada. El enlace compartido ya muestra esta versión.');
      cargar();
    }));
  });

  await cargar();
}
