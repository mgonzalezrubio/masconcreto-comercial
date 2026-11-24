// Arranque, inicio de sesión, estructura y enrutador de la aplicación.
import { sb, sesion, datos } from './sb.js';
import { $, esc, ic, iconos, iniciales, toast, mensajeError, conCarga, edificioSVG } from './ui.js';

const raiz = document.getElementById('raiz');

const LOGO = `<div class="marca-logo"><svg viewBox="0 0 24 24" fill="none"><path d="M5 20V9l7-4 7 4v11h-4.5v-5h-5v5z" fill="#fff"/></svg></div>`;

// Rutas → módulo de vista. `director: true` = solo Dirección comercial (HU18-CA3).
const RUTAS = [
  { ruta: 'inicio',       txt: 'Inicio',        icono: 'layout-dashboard', vista: () => import('./vistas/inicio.js') },
  { ruta: 'clientes',     txt: 'Clientes',      icono: 'users',            vista: () => import('./vistas/clientes.js') },
  { ruta: 'agenda',       txt: 'Agenda',        icono: 'calendar-days',    vista: () => import('./vistas/agenda.js') },
  { ruta: 'inventario',   txt: 'Inventario',    icono: 'building-2',       vista: () => import('./vistas/inventario.js') },
  { ruta: 'cotizaciones', txt: 'Cotizaciones',  icono: 'file-text',        vista: () => import('./vistas/cotizaciones.js') },
  { ruta: 'brochure',     txt: 'Brochure',      icono: 'book-open',        vista: () => import('./vistas/brochure.js') },
  { ruta: 'usuarios',     txt: 'Usuarios',      icono: 'shield-check',     vista: () => import('./vistas/usuarios.js'), director: true },
];
const OCULTAS = {
  cliente: () => import('./vistas/cliente.js'),
  cotizar: () => import('./vistas/cotizar.js'),
};

let limpiarVista = null;

// ------------------------------------------------------------------ Arranque
async function arrancar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return pantallaLogin();
  try {
    await cargarSesion(session.user);
    pantallaApp();
  } catch (e) {
    await sb.auth.signOut();
    pantallaLogin(mensajeError(e));
  }
}

async function cargarSesion(usuario) {
  const perfil = datos(await sb.from('perfiles').select('*').eq('id', usuario.id).maybeSingle());
  if (!perfil) throw new Error('Tu usuario no tiene perfil. ¿Se aplicó la migración de supabase/migrations?');
  if (!perfil.activo) throw new Error('Tu cuenta está desactivada. Contacta a la Dirección comercial.');
  const proyecto = datos(await sb.from('proyectos').select('*').order('creado_en').limit(1).maybeSingle());
  Object.assign(sesion, { usuario, perfil, proyecto });
}

sb.auth.onAuthStateChange((evento) => {
  if (evento === 'SIGNED_OUT') { Object.assign(sesion, { usuario: null, perfil: null }); pantallaLogin(); }
});

// ------------------------------------------------------------------ Login
function pantallaLogin(error = '') {
  limpiarVista?.(); limpiarVista = null;
  raiz.innerHTML = `
  <div class="login">
    <section class="login-arte">
      <div class="marca">${LOGO}<div><b>Más Concreto</b><small>Gestión comercial</small></div></div>
      <div style="position:relative;z-index:1">
        <h1>Del primer mensaje a la separación, sin perder un cliente.</h1>
        <p>Registra clientes, agenda reuniones sin cruces, consulta el inventario en vivo y genera cotizaciones con plan de pagos en segundos.</p>
      </div>
      <div class="puntos">
        <div>${ic('shield-check')} Inventario único</div>
        <div>${ic('calculator')} Plan de pagos exacto</div>
        <div>${ic('mail')} Cotización al correo</div>
      </div>
      ${edificioSVG('edificios')}
    </section>
    <section class="login-form">
      <form id="form-login" novalidate>
        <div>
          <h2>Bienvenido</h2>
          <p class="muted" style="margin-top:4px">Ingresa con la cuenta que te asignó la Dirección comercial.</p>
        </div>
        ${error ? `<div class="alerta bad">${ic('circle-alert')}<div>${esc(error)}</div></div>` : ''}
        <div class="campo"><label for="correo">Correo electrónico</label>
          <input id="correo" name="correo" type="email" autocomplete="username" placeholder="nombre@masconcreto.co" required></div>
        <div class="campo"><label for="clave">Contraseña</label>
          <input id="clave" name="clave" type="password" autocomplete="current-password" placeholder="••••••••" required></div>
        <button class="btn primario" type="submit">${ic('log-in')} Ingresar</button>
        <p class="muted" style="font-size:12.5px;text-align:center">Ágata Living · Inversiones Más Concreto S.A.S.</p>
      </form>
    </section>
  </div>`;
  iconos();
  const form = $('#form-login');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const boton = form.querySelector('button[type=submit]');
    await conCarga(boton, async () => {
      const { data, error } = await sb.auth.signInWithPassword({
        email: form.correo.value.trim(), password: form.clave.value,
      });
      if (error) return pantallaLogin(mensajeError(error));
      try {
        await cargarSesion(data.user);
        pantallaApp();
        toast(`Hola, ${sesion.perfil.nombre.split(' ')[0]} 👋`);
      } catch (e) {
        await sb.auth.signOut();
        pantallaLogin(mensajeError(e));
      }
    });
  });
}

// ------------------------------------------------------------------ Estructura
function pantallaApp() {
  const p = sesion.perfil;
  const navItems = RUTAS.filter((r) => !r.director || sesion.esDirector);
  raiz.innerHTML = `
  <div class="app" id="app">
    <aside class="lateral">
      <div class="marca">${LOGO}<div><b>Más Concreto</b><small>Gestión comercial</small></div></div>
      <div class="proyecto-chip"><span class="punto"></span><div><b>${esc(sesion.proyecto?.nombre ?? 'Sin proyecto')}</b><small>En venta · ${esc(sesion.proyecto?.ciudad ?? '')}</small></div></div>
      <nav class="nav">
        <div class="nav-titulo">Comercial</div>
        ${navItems.filter((r) => !r.director).map((r) => `<a href="#/${r.ruta}" data-ruta="${r.ruta}">${ic(r.icono)}<span>${r.txt}</span></a>`).join('')}
        ${sesion.esDirector ? `<div class="nav-titulo">Dirección</div>
          ${navItems.filter((r) => r.director).map((r) => `<a href="#/${r.ruta}" data-ruta="${r.ruta}">${ic(r.icono)}<span>${r.txt}</span></a>`).join('')}` : ''}
      </nav>
      <div class="usuario">
        <div class="avatar">${esc(iniciales(p.nombre))}</div>
        <div class="info"><b>${esc(p.nombre)}</b><small>${p.rol === 'director' ? 'Director comercial' : 'Asesor comercial'}</small></div>
        <button class="btn fantasma icono sm" id="salir" title="Cerrar sesión" aria-label="Cerrar sesión">${ic('log-out')}</button>
      </div>
    </aside>
    <main class="principal">
      <header class="barra" id="barra">
        <button class="btn fantasma icono menu-movil" id="menu" aria-label="Menú">${ic('menu')}</button>
        <div class="titulos"><h1 id="titulo"></h1><small id="subtitulo"></small></div>
        <div class="acciones" id="acciones"></div>
      </header>
      <div class="contenido" id="vista"></div>
    </main>
  </div>`;
  iconos();
  $('#salir').addEventListener('click', () => sb.auth.signOut());
  $('#menu').addEventListener('click', () => $('#app').classList.toggle('menu-abierto'));
  $('#app').addEventListener('click', (ev) => {
    if (ev.target.id === 'app' || ev.target.closest('.nav a')) $('#app').classList.remove('menu-abierto');
  });
  window.addEventListener('scroll', () => $('#barra')?.classList.toggle('con-borde', scrollY > 4), { passive: true });
  enrutar();
}

/** API que reciben las vistas para pintar la barra superior. */
export function encabezado(titulo, subtitulo = '', acciones = '') {
  $('#titulo').textContent = titulo;
  $('#subtitulo').innerHTML = subtitulo;
  $('#acciones').innerHTML = acciones;
  document.title = `${titulo} · Más Concreto`;
  iconos();
}

export function ir(ruta) { location.hash = '#/' + ruta; }

function leerHash() {
  const [camino, consulta = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const partes = camino.split('/').filter(Boolean);
  return { partes, params: Object.fromEntries(new URLSearchParams(consulta)) };
}

async function enrutar() {
  if (!sesion.perfil || !$('#vista')) return;
  const { partes, params } = leerHash();
  let base = partes[0] || 'inicio';
  let cargar;
  if (base === 'clientes' && partes[1]) { cargar = OCULTAS.cliente; params.id = partes[1]; }
  else if (base === 'cotizar') cargar = OCULTAS.cotizar;
  else {
    const r = RUTAS.find((x) => x.ruta === base);
    if (!r) return ir('inicio');
    if (r.director && !sesion.esDirector) {            // HU18-CA3
      toast('Esa sección es solo para la Dirección comercial.', 'error');
      return ir('inicio');
    }
    cargar = r.vista;
  }
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('activo', a.dataset.ruta === base || (base === 'cotizar' && a.dataset.ruta === 'cotizaciones')));
  limpiarVista?.(); limpiarVista = null;
  // Contenedor nuevo en cada navegación: así no se acumulan listeners entre vistas.
  const viejo = $('#vista');
  const contenedor = viejo.cloneNode(false);
  viejo.replaceWith(contenedor);
  encabezado('', '');
  try {
    const modulo = await cargar();
    limpiarVista = (await modulo.render(contenedor, params)) || null;
    iconos();
    scrollTo({ top: 0 });
  } catch (e) {
    console.error(e);
    contenedor.innerHTML = `<div class="alerta bad">${ic('circle-alert')}<div>${esc(mensajeError(e))}</div></div>`;
    iconos();
  }
}

window.addEventListener('hashchange', enrutar);
arrancar();
