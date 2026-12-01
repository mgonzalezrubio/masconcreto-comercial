# Más Concreto Comercial

Aplicación web para el proceso comercial de **Inversiones Más Concreto S.A.S.**, proyecto **Ágata Living**. Proyecto académico del equipo 1.6.

- **Frontend:** HTML, CSS y JavaScript vanilla (módulos ES), sin frameworks ni compilación.
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, Storage y Edge Functions).
- **Correo:** Resend, plan gratis.

> **Todo el equipo usa el mismo proyecto de Supabase.** La base de datos ya está montada y con datos. Para correr la app **no necesitas instalar ni configurar Supabase**: solo el archivo `.env` con dos valores.

---

## 1. Primeros pasos (para cada integrante)

### Lo que necesitas instalar

| Programa | Para qué | Descarga |
|---|---|---|
| **Git** | Bajar y subir el código | <https://git-scm.com/download/win> |
| **Node.js** (LTS) | Generar la configuración y usar el CLI de Supabase | <https://nodejs.org> |
| **Python 3** | Servir la app localmente (también sirve `npx serve`) | <https://www.python.org/downloads/> |
| VS Code (recomendado) | Editar el código | <https://code.visualstudio.com> |

### Paso a paso

**1. Acepta la invitación al repositorio.** Te llega por correo desde GitHub ("…invited you to collaborate"). También aparece en <https://github.com/notifications>.

**2. Clona el repositorio.** En una terminal (cmd o PowerShell), dentro de la carpeta donde quieras guardarlo:

```powershell
git clone https://github.com/mgonzalezrubio/masconcreto-comercial.git
```

```powershell
cd masconcreto-comercial
```

La primera vez, Git abre el navegador para que inicies sesión en GitHub.

**3. Crea tu `.env`:**

```powershell
copy .env.example .env
```

Abre `.env` con el Bloc de notas o VS Code y llena `SUPABASE_URL` y `SUPABASE_ANON_KEY`. **Pide los valores por privado a quien administra el proyecto**; nunca van en el repositorio ni en el chat del grupo.

**4. Genera la configuración de la app.** Esto crea `app/js/config.js` a partir de tu `.env`:

```powershell
node scripts/configurar.mjs
```

**5. Levanta la app:**

```powershell
python scripts/servidor.py
```

Abre <http://localhost:5500>. Este servidor le pide al navegador no guardar caché, así que siempre ves la última versión. Para detenerlo, presiona `Ctrl+C`.

**6. Pide tu cuenta.** La Dirección comercial (rol director) crea tu usuario en la sección **Usuarios** de la app y te pasa una contraseña temporal.

> ⚠️ **No abras `index.html` con doble clic.** Con `file://` la página queda en blanco. Siempre usa el servidor del paso 5.

---

## 2. Organización del proyecto

```
├── README.md                    ← este documento
├── .env.example                 ← plantilla de variables (sí se sube)
├── .env                         ← tus valores reales (NO se sube)
├── .gitignore
├── scripts/
│   └── configurar.mjs           ← .env → app/js/config.js
├── recursos/                    ← material oficial de la constructora
│   ├── brochure-agata-living.pdf      brochure (versión vigente en la app)
│   └── fichas/apto-tipo-a.pdf, apto-tipo-c.pdf   fichas por tipología
│
├── docs/                        ← ANÁLISIS Y DISEÑO
│   ├── 01-reglas-de-negocio.md       RN001–RN024
│   ├── 02-historias-y-criterios.md   backlog + criterios (fuente del Excel)
│   ├── 03-modelo-verbal-solucion.md  modelo verbal de la solución
│   ├── 04-modelo-dominio-solucion.md modelo de dominio
│   ├── generar_excel.py              md → "PB Mejorado v2.xlsx"
│   └── diagrama/                     BPMN de la solución + visor + generador
│
├── supabase/                    ← BACKEND
│   ├── migrations/
│   │   ├── 20261124203000_esquema_inicial.sql           tablas, reglas, RLS
│   │   └── 20261124233000_inventario_real_y_forma_de_pago.sql   25 aptos reales, prima de altura, descuento, financiación
│   ├── seed/
│   │   └── demo-data.sql        datos de demostración (opcional)
│   └── functions/
│       ├── .env.example         plantilla de secretos (Resend)
│       ├── _shared/comun.ts
│       ├── enviar-correo/       correo de la cotización con Resend (HU08)
│       └── gestionar-usuarios/  cuentas de usuario (HU18)
│
├── app/                         ← FRONTEND (lo que se sirve)
│   ├── index.html
│   ├── brochure.html            enlace público → brochure vigente (HU16)
│   ├── brochure/agata-living.html
│   ├── img/                     logo de la empresa, ícono y fotos de Ágata Living (del brochure)
│   ├── css/app.css
│   └── js/
│       ├── config.js            GENERADO desde .env (no se sube)
│       ├── app.js               arranque, login, menú y enrutador (#/ruta)
│       ├── sb.js                cliente de Supabase y sesión
│       ├── ui.js                formatos, modales, avisos, catálogos
│       ├── componentes.js       modales compartidos
│       ├── plan-pagos.js        cálculo del plan de pagos (HU06)
│       ├── pdf-cotizacion.js    PDF de la cotización (HU05)
│       ├── correos.js           correo de la cotización (HU08)
│       └── vistas/              una pantalla por archivo
│           ├── clientes.js  cliente.js  agenda.js  inventario.js
│           └── cotizar.js  brochure.js  usuarios.js
│
└── (raíz) Word, Excel y .bpm originales del curso
```

---

## 3. Cómo funciona

```
 Navegador (app/)                         Supabase                         Resend
 vistas/*.js ──consultas─────────────►  PostgreSQL + RLS
             ──rpc generar_cotizacion─► función SQL (valida y numera)
             ◄─cambios en vivo─────────  Realtime (inventario, agenda)
             ──invoke─────────────────► Edge Function enviar-correo ─────►  correo + PDF
             ──invoke─────────────────► Edge Function gestionar-usuarios ─► Auth (admin)
```

- **Las reglas de negocio están en la base de datos**, así que se cumplen aunque alguien se salte la interfaz:
  - restricción `reunion_sin_cruces`: dos reuniones del mismo asesor no pueden cruzarse;
  - restricción `plan_cuadra`: el plan de pagos suma exactamente el precio;
  - función `generar_cotizacion()`: asigna el consecutivo y la versión, valida la disponibilidad y no cambia el inventario;
  - triggers: registran la bitácora de etapas y el historial del inventario.
- **Seguridad por rol (RLS):**
  - solo los usuarios activos ven datos;
  - solo el director modifica el inventario;
  - el público solo ve el proyecto y el brochure vigente.
- **Enrutador:** `app.js` lee el `#/ruta` de la URL y carga el archivo de `vistas/` que corresponde. Cada vista exporta `render(contenedor, parámetros)`.
- **Correo en modo de pruebas:** con Resend gratis, todos los correos llegan a `CORREO_PRUEBAS`, y el asunto indica el destinatario real.

---

## 4. Variables de entorno

| Archivo | Variables | ¿Se sube? |
|---|---|---|
| `.env.example` | Plantilla con nombres y explicación | ✅ sí |
| `.env` | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `URL_PUBLICA`, `SUPABASE_PROJECT_REF` | ❌ no |
| `supabase/functions/.env.example` | Plantilla de secretos de las funciones | ✅ sí |
| `supabase/functions/.env` | `RESEND_API_KEY`, `CORREO_PRUEBAS`, `CORREO_REMITENTE` | ❌ no |
| `app/js/config.js` | Se genera desde `.env` | ❌ no |

**Reglas de oro:**
- Nunca subas la `service_role` key, la API key de Resend ni tokens personales.
- La `anon key` es pública por diseño, pero igual va en `.env` para poder cambiar de proyecto sin tocar el código.

---

## 5. Base de datos y migraciones

El esquema completo está en `supabase/migrations/`. Cada archivo es un cambio, se aplica **una sola vez** y en orden de fecha. Las dos migraciones **ya están aplicadas** en el proyecto compartido:

| Migración | Qué hace |
|---|---|
| `20261124203000_esquema_inicial.sql` | Tablas, reglas de negocio, seguridad por rol (RLS) y proyecto |
| `20261124233000_inventario_real_y_forma_de_pago.sql` | Inventario real del brochure (8 tipologías, 25 apartamentos, pisos 2–10), prima de altura, descuento con tope y financiación hasta 70 % |

### Hacer un cambio en la base de datos

Solo lo hace quien tenga acceso al proyecto en Supabase. Para pedirlo: Supabase → Organization → Team → Invite.

1. Inicia sesión en el CLI. Abre el navegador; con un token de acceso también sirve `--token`:

   ```powershell
   npx supabase login
   ```

2. Crea una migración nueva. Esto genera un archivo vacío con fecha en `supabase/migrations/`:

   ```powershell
   npx supabase migration new agregar_campo_x
   ```

3. Escribe el SQL en ese archivo. **No edites migraciones que ya estén aplicadas.**

4. Revisa qué falta por aplicar:

   ```powershell
   npx supabase migration list --remote=sdkvejdrnufntofhonxy
   ```

5. Aplica las migraciones nuevas. El comando pide la contraseña de la base de datos:

   ```powershell
   npx supabase db push --linked
   ```

   Si prefieres no usar la contraseña, puedes ejecutar el archivo nuevo así y luego marcarlo como aplicado:

   ```powershell
   npx supabase db query --file supabase/migrations/ARCHIVO.sql --remote=sdkvejdrnufntofhonxy --yes
   ```

   ```powershell
   npx supabase migration repair FECHA --status applied --remote=sdkvejdrnufntofhonxy --yes
   ```

6. Haz commit del archivo de migración, para que el equipo tenga el mismo esquema.

### Montar un proyecto de Supabase desde cero

Por ejemplo, para tener uno propio de pruebas:

1. Crea el proyecto en <https://supabase.com> y copia la URL y la anon key en tu `.env`.
2. Aplica las migraciones **en orden**: pega cada archivo de `supabase/migrations/` en el SQL Editor y dale Run, o usa `npx supabase db push`.
3. En Authentication → Users → Add user, crea el primer usuario con *Auto Confirm*. Queda como director.
4. Sube los PDFs de `recursos/` al bucket público `brochures` (Storage), con las mismas rutas que usa la base de datos:

   ```powershell
   npx supabase storage cp recursos/fichas/apto-tipo-a.pdf ss:///brochures/fichas/apto-tipo-a.pdf --content-type application/pdf --remote=TU-REF --experimental --yes
   ```

   ```powershell
   npx supabase storage cp recursos/fichas/apto-tipo-c.pdf ss:///brochures/fichas/apto-tipo-c.pdf --content-type application/pdf --remote=TU-REF --experimental --yes
   ```

   Para el brochure, usa *Brochure → Cargar nueva versión* en la app (como director).

5. Opcional: carga los datos de demostración desde `supabase/seed/demo-data.sql`.
6. Copia `supabase/functions/.env.example` como `supabase/functions/.env`, llénalo y súbelo:

   ```powershell
   npx supabase secrets set --env-file supabase/functions/.env --remote=TU-REF --yes
   ```

7. Despliega las funciones:

   ```powershell
   npx supabase functions deploy enviar-correo --remote=TU-REF --use-api --yes
   ```

   ```powershell
   npx supabase functions deploy gestionar-usuarios --remote=TU-REF --use-api --yes
   ```

8. Desactiva *Allow new users to sign up* (Authentication → Sign In / Providers).

---

## 6. Cómo trabajar en equipo con Git

```powershell
git pull
```

Hazlo **siempre antes de empezar**, para traer lo último del equipo.

```powershell
git checkout -b mi-cambio
```

Crea una rama para lo que vas a hacer, por ejemplo `hu14-avisos`.

Edita, prueba en <http://localhost:5500> y luego sube tu trabajo:

```powershell
git add .
```

```powershell
git commit -m "HU14: avisos de seguimiento"
```

```powershell
git push -u origin mi-cambio
```

Después, en GitHub, abre un **Pull Request** hacia `main` para que alguien del equipo lo revise antes de unirlo.

**Convenciones:**
- Mensajes de commit con la HU, por ejemplo `HU09: …`.
- Una rama por historia.
- No subas `.env` ni `config.js`; el `.gitignore` ya los excluye.

---

## 7. Documentación del análisis

| Documento | Contenido |
|---|---|
| [docs/01-reglas-de-negocio.md](docs/01-reglas-de-negocio.md) | Reglas RN001–RN028 (prima de altura, descuento y financiación: RN025–RN027) |
| [docs/02-historias-y-criterios.md](docs/02-historias-y-criterios.md) | Backlog, criterios del sprint 1, resolución del choque HU05/HU03 |
| [docs/03-modelo-verbal-solucion.md](docs/03-modelo-verbal-solucion.md) | Modelo verbal de la solución |
| [docs/04-modelo-dominio-solucion.md](docs/04-modelo-dominio-solucion.md) | Modelo de dominio |
| [docs/diagrama/](docs/diagrama/) | Diagrama BPMN; `visor.html` lo muestra y exporta como SVG |
| `PB Mejorado v2 - … .xlsx` | Backlog en la plantilla del curso; amarillo = ajustado, verde = nuevo |

**Regenerar los entregables:**

- El Excel: edita el `.md` de historias y luego ejecuta (requiere `pip install openpyxl`):

  ```powershell
  python docs/generar_excel.py
  ```

- El diagrama:

  ```powershell
  python docs/diagrama/generar_bpmn.py
  ```

### Trazabilidad HU → aplicación (sprint 1)

| HU | Dónde se ve | Garantía en la base de datos |
|---|---|---|
| HU01 | Clientes → *Registrar cliente*; ficha → *Contacto* | Teléfono único; nombre y teléfono obligatorios |
| HU02 | Inventario (asesor: solo disponibles, filtros por tipo, habitaciones, área y valor; botón *Ficha* en tipos A y C) | — |
| HU03 | Inventario (director): fachada → clic en la unidad | RLS: solo el director; el cliente pasa a *Separó* |
| HU04 | Cotizador, paso 1; ficha → *Datos del comprador* | `generar_cotizacion` exige identificación y residencia |
| HU05 | Cotizador → *Generar*; PDF | Consecutivo; valida disponibilidad; no toca el inventario |
| HU06 | Cotizador, paso 3: formato *Precio y forma de pago* (valor, prima de altura, descuento, valor neto, ¿va a financiar?, % a financiar, cuota inicial) | `plan_cuadra`, `valor_neto_cuadra` y validaciones RN021, RN025–RN027 |
| HU07 | Ficha o Cotizaciones → *Modificar* | Versión + 1 con el mismo número |
| HU08 | *Enviar al cliente* (PDF adjunto) | Registro en `correos` y `enviada_en` |
| HU09 | Agenda semanal / *Agendar* | `reunion_sin_cruces` y horario hábil |
| HU12 | Ficha → *Cambiar etapa*; actividad | Motivo obligatorio; bitácora `etapas_cliente` |
| HU16 | Brochure → *Compartir*; `brochure.html` | Solo la versión vigente es pública |
| HU18 | Usuarios (solo director): crear, editar, desactivar y reactivar | Edge Function con verificación de rol + RLS |
| HU20 | Pantalla de ingreso y botón *Cerrar sesión* | Supabase Auth; las cuentas inactivas no acceden (RLS) |

### Alcance del sprint 1

La app quedó recortada a las **13 HU del sprint 1** (las 12 del backlog más HU20, inicio de sesión) para que todo lo que se ve tenga su historia y sus criterios, y todo lo que dicen los criterios exista en la app. El detalle está en `HU y criterios - Sprint 1.xlsx`.

Las funciones que ya estaban programadas y pasan al sprint 2 quedaron guardadas en el tag de git `app-completa`:
- confirmación y recordatorio de reuniones por correo (HU10);
- cancelar reunión (HU11);
- panel de inicio con avisos de seguimiento y embudo (HU14 y HU15);
- listado de cotizaciones;
- carga de nuevas versiones del brochure (HU17);
- parámetros de venta;
- restablecer contraseña;
- buscador de clientes, agenda de otros asesores, detalle y notas de la reunión, historial de estados y vista de lista del director, y enlace de WhatsApp en el teléfono del cliente.

Para ver ese código:

```powershell
git show app-completa:app/js/vistas/inicio.js
```

Para recuperar un archivo completo en el sprint 2:

```powershell
git checkout app-completa -- app/js/vistas/inicio.js
```

La base de datos no se recortó: las tablas y reglas de esas funciones siguen ahí.

---

## 8. Problemas frecuentes

| Síntoma | Solución |
|---|---|
| Página en blanco o error con `config.js` | Falta ejecutar `node scripts/configurar.mjs`, o se abrió con `file://` |
| "Correo o contraseña incorrectos" | Pide a la Dirección comercial que te cree la cuenta o te genere una contraseña nueva |
| "Tu cuenta está desactivada" | La Dirección comercial la desactivó en Usuarios |
| "La función … no está desplegada" | Despliega la Edge Function (sección 5) |
| El correo no llega | Llega a la bandeja de `CORREO_PRUEBAS` (Resend gratis) |
| No se ven los cambios de CSS o JS | Recarga forzada con `Ctrl+F5` |
| `git push` rechazado | Primero `git pull` y luego vuelve a hacer push |
