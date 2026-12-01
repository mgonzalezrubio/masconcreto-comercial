# Product backlog y criterios de aceptación (v2)

**Equipo 1.6 — Inversiones Más Concreto SAS**
Sprint 1 (entrega **3 de diciembre de 2026**): 13 historias con criterios (las 12 originales más HU20, inicio de sesión). Sprint 2: las 7 restantes.

## Product backlog priorizado

| ID | Nombre | Rol | Problema | Prioridad | Puntos | Sprint |
|---|---|---|---|---|---|---|
| HU01 | Registrar cliente potencial | Asesor comercial | C04, C10 | Alta | 3 | 1 |
| HU02 | Consultar apartamentos disponibles | Asesor comercial | C07 | Alta | 3 | 1 |
| HU03 | Actualizar estado de un apartamento | Director comercial | C07, C08 | Alta | 3 | 1 |
| HU04 | Completar datos del comprador | Asesor comercial | C10 | Alta | 2 | 1 |
| HU05 | Generar cotización | Asesor comercial | C09, C10 | Alta | 8 | 1 |
| HU06 | Calcular precio y plan de pagos | Asesor comercial | C09 | Alta | 8 | 1 |
| HU07 | Modificar cotización | Asesor comercial | C11 | Media | 5 | 1 |
| HU08 | Enviar cotización | Asesor comercial | C12, RN011 | Alta | 3 | 1 |
| HU09 | Agendar reunión | Asesor comercial | C05 | Alta | 5 | 1 |
| HU12 | Registrar etapa del cliente | Asesor comercial | C04 | Alta | 3 | 1 |
| HU16 | Compartir brochure vigente | Asesor comercial | C03 | Media | 2 | 1 |
| HU18 | Gestionar cuentas de asesores | Director comercial | Acceso a datos | Alta | 5 | 1 |
| HU20 | Iniciar y cerrar sesión | Usuario (asesor o director) | Acceso a datos | Alta | 2 | 1 |
| HU10 | Recibir confirmación y recordatorio | Cliente potencial | C06 | Media | 3 | 2 |
| HU11 | Reprogramar o cancelar reunión | Asesor comercial | C05 | Media | 3 | 2 |
| HU13 | Consultar historial del cliente | Asesor comercial | C12 | Media | 3 | 2 |
| HU14 | Recibir aviso de seguimiento | Asesor comercial | C12 | Media | 3 | 2 |
| HU15 | Consultar reporte comercial | Director comercial | C04, C12 | Media | 5 | 2 |
| HU17 | Actualizar brochure del proyecto | Director comercial | C03 | Baja | 2 | 2 |
| HU19 | Elegir horario de la reunión | Cliente potencial | C01, C02 | Baja | 5 | 2 |

Sprint 1 suma 52 puntos y Sprint 2 suma 24.

> **Nota sobre los cambios.** El texto de los criterios es el que ya trabajó el equipo. Solo se cambió lo marcado con ✏️. Los criterios marcados con ➕ son nuevos y cubren reglas que las HU no definían.

---

## HU01 — Registrar cliente potencial
**Como** asesor comercial **quiero** registrar el nombre y el teléfono de cada cliente potencial que escribe por WhatsApp, y su correo cuando lo entregue, **para** no perder ningún contacto y no volver a pedir sus datos al elaborar la cotización.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Registrar un potencial cliente | Necesito tener los datos básicos (nombre y teléfono) de los potenciales clientes | Ingreso nombre y teléfono, sin añadir el correo, y selecciono guardar | El sistema almacena los datos ✏️ con el cliente en etapa *Nuevo* y asignado a mí, y muestra que el cliente fue registrado exitosamente. |
| 2 | Actualizar / añadir datos en el registro | Necesito añadir el correo electrónico al registro del cliente | Ingreso el correo electrónico y selecciono guardar | El sistema almacena los datos y muestra que el registro se actualizó de forma exitosa. |
| 3 | Campos obligatorios | Necesito tener los datos básicos de los potenciales clientes | Intento guardar dejando vacío el nombre, el teléfono o ambos | El sistema impide el guardado, resalta los campos faltantes y muestra un mensaje indicando que el nombre y el teléfono son obligatorios. |
| ➕4 | Teléfono duplicado (RN024) | Ya existe un cliente registrado con un teléfono | Intento registrar otro cliente con ese mismo teléfono | El sistema impide el registro, avisa que el teléfono ya pertenece a un cliente y ofrece abrir su ficha. |

## HU02 — Consultar apartamentos disponibles
**Como** asesor comercial **quiero** consultar durante la reunión los apartamentos disponibles con su número, área, parqueadero, cuarto útil y precio **para** ofrecerle al cliente solo unidades que realmente se pueden vender.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Consultar los apartamentos disponibles | Debo mostrarle los apartamentos disponibles al cliente | Consulto el listado de unidades disponibles | El sistema muestra únicamente los apartamentos disponibles con número, tipo, piso, área, parqueadero, cuarto útil y ✏️ valor actualizado (incluida la prima de altura), con acceso a la ficha de su tipología cuando exista; si no existe, el valor aparece marcado como estimado (RN028). |
| 2 | Exclusión de no disponibles | Existen apartamentos en estado *Vendido* o *Separado* | Consulto el inventario para ofrecerle al cliente | El sistema excluye automáticamente esas unidades del listado, evitando que se ofrezcan por error. |
| 3 | Filtrado durante la reunión | Estoy viendo el listado de disponibles durante una reunión | Aplico filtros según las preferencias del cliente ✏️ (tipo de apartamento, habitaciones, área mínima y valor máximo) | El sistema actualiza el listado en tiempo real mostrando solo los disponibles que cumplen las condiciones, con todos sus detalles visibles. |

## HU03 — Actualizar estado de un apartamento
**Como** director comercial **quiero** cambiar el estado de un apartamento a disponible, separado o vendido **para** que todos los asesores consulten el mismo inventario actualizado.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Actualización del estado | ✏️ Un cliente pagó la separación o la compra de un apartamento | Cambio su estado a *Separado* o *Vendido*, ✏️ indico el cliente, y guardo | El sistema actualiza el inventario, muestra un mensaje de confirmación y refleja el nuevo estado de inmediato para todos los asesores. ✏️ El cliente queda en etapa *Separó*. |
| 2 | Liberación a *Disponible* | La negociación no se concretó con un cliente que había separado un apartamento | Cambio el estado de la unidad a *Disponible* y confirmo | El sistema vuelve a mostrar el apartamento como disponible para los asesores ✏️ y el cliente que lo había separado pasa a *En seguimiento*. |
| 3 | Restricción de permisos por rol | Un asesor comercial (sin permisos de director) entra al inventario | Intenta modificar el estado u otro dato de un apartamento (precio, área, parqueadero, cuarto útil) | El sistema oculta la opción de edición y rechaza el cambio; solo el director comercial puede hacerlo. |

## HU04 — Completar datos del comprador
**Como** asesor comercial **quiero** completar la identificación y las direcciones de residencia y de oficina del cliente cuando decide cotizar **para** que la cotización salga con todos los datos del comprador sin escribirlos dos veces.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Campos obligatorios (RN020) | Estoy en el formulario de datos del comprador | Intento guardar sin la identificación (tipo y número) o sin la dirección de residencia | El sistema muestra un mensaje indicando que esos campos son requeridos y no guarda. |
| 2 | Precarga de información base | El cliente ya fue registrado con nombre, teléfono y correo | Abro el formulario para completar los datos faltantes | Los datos iniciales aparecen precargados en pantalla. |
| 3 | Actualización del perfil | Diligencié correctamente los datos adicionales | Guardo el formulario | El sistema actualiza el perfil del cliente para que no se le vuelvan a pedir en futuras cotizaciones. |

## HU05 — Generar cotización
**Como** asesor comercial **quiero** generar la cotización del apartamento que eligió el cliente con los datos del proyecto, del apartamento y del comprador ya diligenciados, con su número consecutivo y la fecha, **para** entregarla al final de la reunión sin armarla a mano ni cometer errores de digitación.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Consecutivo único ✏️ | Completé la selección de apartamento y el plan de pagos | Hago clic en *Generar cotización* | El sistema crea la cotización con la fecha actual y el siguiente número consecutivo, que no se repite. ✏️ **El apartamento sigue en estado *Disponible*: cotizar no lo separa (RN013).** El cliente pasa a la etapa *Cotizado*. |
| 2 | Consolidación en un PDF | La cotización se generó | ✏️ La visualizo o la descargo | Veo en un PDF los datos del proyecto, del cliente, del apartamento elegido, ✏️ el bloque *Precio y forma de pago* con el mismo formato de la constructora y el plan de pagos completo con su cronograma. |
| 3 | Validación final de disponibilidad (RN014) | Voy a generar la cotización | El sistema detecta que el apartamento acaba de ser marcado *Separado* o *Vendido* por la Dirección comercial | La generación se detiene y me avisa que la unidad ya no está disponible para que elija otra. |

> **Cómo se resolvió el choque entre HU05-CA1 y HU03.** Antes, HU05-CA1 decía que al generar la cotización "se actualiza el inventario". Eso contradecía HU03, donde solo el director comercial cambia el estado, y además bloqueaba unidades por simples cotizaciones. Ahora la cotización no toca el inventario (RN013). El apartamento cambia de estado únicamente cuando el cliente paga la separación y el director lo registra (HU03-CA1). Si eso ocurre mientras otro asesor está cotizando la misma unidad, HU05-CA3 detiene esa cotización.

## HU06 — Calcular precio y plan de pagos
**Como** asesor comercial **quiero** que la cotización calcule el valor neto ✏️ (valor + prima de altura − descuento), la cuota inicial según si el cliente va a financiar y el % a financiar, la separación, las cuotas mensuales y el monto financiado **para** presentarle al cliente cifras correctas sin hacer cuentas a mano.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Total exacto (RN010, RN025) | ✏️ Elegí un apartamento y definí descuento, % a financiar, separación y número de meses | El sistema procesa los datos | ✏️ El valor neto es valor + prima de altura del piso − descuento, y la separación + las cuotas mensuales + el monto financiado suman exactamente el valor neto (el redondeo se ajusta en la última cuota). |
| 2 | Recálculo dinámico | ✏️ Cambio el descuento, el % a financiar, la separación, el número de meses o si va a financiar | Hago el cambio | El sistema recalcula de inmediato el valor neto, la cuota inicial y las cuotas, sin recargar la página. |
| 3 | Valores ilógicos (RN021, RN026, RN027) | Estoy digitando los montos | ✏️ Ingreso un descuento mayor al tope autorizado, un % a financiar mayor a 70 %, una separación menor al mínimo o mayor o igual a la cuota inicial, o un plazo fuera del rango | El sistema bloquea el cálculo, resalta el error en rojo e impide generar la cotización. |
| ➕4 | Cliente que no financia (RN027) | El cliente pagará con recursos propios | Marco *¿Va a financiar?* en NO | La cuota inicial pasa a ser el 100 % del valor neto, el monto financiado queda en $0 y se ocultan el % a financiar y la entidad. |

## HU07 — Modificar cotización
**Como** asesor comercial **quiero** cambiar el apartamento o la forma de pago de una cotización y obtener una nueva versión **para** no rehacerla completa cuando el cliente pide cambios.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Control de versiones (RN015) | Edito una cotización cambiando el apartamento o los plazos | Guardo los cambios | El sistema conserva la cotización original intacta ✏️ (marcada *Reemplazada*) y crea una nueva versión con el mismo número y versión + 1. |
| 2 | Recuperación de datos | Hago clic en *Modificar* sobre una cotización vigente | Se abre el formulario | Todos los datos de la cotización anterior aparecen cargados y listos para ajustar. |
| 3 | Actualización del cálculo | Cambio el apartamento por uno de otro precio o cambio el plan de pagos | Avanzo al plan de pagos | El sistema recalcula todos los montos con el nuevo precio antes de permitir generar la versión. |

## HU08 — Enviar cotización
**Como** asesor comercial **quiero** enviar la cotización al correo del cliente apenas la genere **para** que la reciba igual si la reunión fue virtual o presencial y quede constancia del envío.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Envío exitoso | Generé una cotización válida | Hago clic en *Enviar al cliente* | El sistema envía un correo con el PDF adjunto al correo registrado y muestra un mensaje confirmando el envío. |
| 2 | Validación de correo | El cliente no tiene correo registrado | Intento enviar la cotización | El sistema impide el envío y pide registrar un correo válido para continuar. |
| 3 | Trazabilidad | La cotización se envió | El asesor o el director revisan la ficha del cliente | Aparece el registro del envío con fecha y hora exactas. |

## HU09 — Agendar reunión
**Como** asesor comercial **quiero** agendar la reunión con el cliente eligiendo fecha, hora y modalidad (virtual o presencial) entre mis horarios libres **para** evitar cruces de horario en mi agenda.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Agendar reunión virtual | Debo agendar una reunión con un cliente | Elijo una franja libre, selecciono *Virtual*, ingreso el enlace de Google Meet y confirmo | El sistema crea la reunión en mi agenda vinculada al cliente, bloquea esa franja y muestra el resumen de la cita. ✏️ La reunión aparece en la ficha del cliente y él pasa a *Reunión agendada*. |
| 2 | Agendar reunión presencial | Debo agendar una reunión con un cliente | Elijo una franja libre, selecciono *Presencial* y confirmo | El sistema registra la cita con la dirección de la sala de ventas, marca la franja como ocupada y confirma el agendamiento. |
| 3 | Prevención de cruces | Ya tengo una reunión en una fecha y hora | Intento agendar otra reunión en una franja que se cruza | El sistema muestra la franja como ocupada, impide guardar y alerta que ya existe un compromiso en ese horario. |
| ➕4 | Franja o datos no válidos (RN005, RN018) | Voy a agendar una reunión | Elijo una fecha pasada, un horario fuera de lunes a viernes de 8:00 a 5:00, o un cliente sin correo | El sistema impide agendar e indica el motivo. |

## HU12 — Registrar etapa del cliente
**Como** asesor comercial **quiero** marcar la etapa de cada cliente (nuevo, no continúa, reunión agendada, cotizado ✏️, en seguimiento, separó) y el motivo cuando decide no continuar **para** saber a quién hacerle seguimiento y por qué se pierden clientes.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Actualización de etapa | Estoy en la ficha del cliente | Selecciono una nueva etapa y guardo | El sistema actualiza la etapa y la refleja de inmediato en el listado de clientes. |
| 2 | Motivo obligatorio (RN017) | Cambio la etapa a *No continúa* | Selecciono esa opción | El sistema pide un motivo de la lista e impide guardar si está vacío. |
| 3 | Registro cronológico | Un cliente cambió de etapa | Consulto su ficha | El sistema muestra la bitácora con cada etapa, la fecha del cambio y quién la hizo. |
| ➕4 | Consultar clientes por etapa | Estoy en el listado de clientes | Elijo una etapa en los filtros | El sistema muestra solo los clientes de esa etapa e indica cuántos hay en cada una. |

## HU16 — Compartir brochure vigente
**Como** asesor comercial **quiero** obtener el enlace del brochure vigente del proyecto para compartirlo por WhatsApp **para** que todos los clientes reciban la misma información actualizada.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Copiar enlace | Estoy en la vista del brochure o en la ficha de un cliente | Hago clic en *Compartir brochure* | El sistema copia el enlace al portapapeles y muestra *Enlace copiado* ✏️, y ofrece abrir WhatsApp con un mensaje listo para enviar. |
| 2 | Acceso público | Un cliente recibe el enlace por WhatsApp | Lo abre | El brochure se muestra en su navegador o celular sin pedir inicio de sesión. |
| 3 | Siempre la versión vigente (RN023) | La Dirección comercial cargó una nueva versión | Un cliente abre un enlace compartido antes | El sistema muestra la versión vigente más reciente. |

## HU18 — Gestionar cuentas de asesores
**Como** director comercial **quiero** crear, editar y desactivar las cuentas de los asesores comerciales **para** controlar quién accede a la información de los clientes.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Creación de accesos | Estoy en el módulo de usuarios | Diligencio nombre, correo y rol de un nuevo asesor y guardo | El sistema crea la cuenta, genera una contraseña temporal y el nuevo usuario puede iniciar sesión. |
| 2 | Desactivación sin pérdida de datos (RN022) | Necesito bloquear a un asesor | Cambio su cuenta a *Inactiva* | El usuario pierde de inmediato el acceso, pero sus clientes, reuniones y cotizaciones se conservan ✏️; la cuenta se puede volver a *Activar*. |
| 3 | Ocultamiento por rol | Un asesor comercial inicia sesión | Ve el menú principal | La opción *Usuarios* no aparece y, si intenta entrar por la dirección, el sistema se lo impide. |
| ➕4 | Edición de cuenta | Necesito corregir el nombre o el rol de un usuario | Edito la cuenta y guardo | El sistema actualiza los datos; no permite que el director se quite a sí mismo el rol de director. |

## HU20 — Iniciar y cerrar sesión
**Como** usuario de la aplicación (asesor o director comercial) **quiero** ingresar con mi correo y contraseña y cerrar sesión al terminar **para** acceder solo a las funciones de mi rol y proteger la información de los clientes.

| # | Criterio | Dado que | Cuando | Entonces |
|---|---|---|---|---|
| 1 | Ingreso exitoso | Tengo una cuenta activa | Ingreso mi correo y mi contraseña correctos | El sistema me da acceso, muestra mi nombre y mi rol y abre el listado de clientes con el menú que corresponde a mi rol. |
| 2 | Credenciales incorrectas | Estoy en la pantalla de ingreso | Ingreso un correo o una contraseña incorrectos | El sistema muestra *Correo o contraseña incorrectos* y no da acceso. |
| 3 | Cuenta desactivada (RN022) | La Dirección comercial desactivó mi cuenta | Intento ingresar | El sistema rechaza el ingreso e indica que la cuenta está desactivada. |
| 4 | Cerrar sesión | Tengo la sesión abierta | Presiono *Cerrar sesión* | El sistema vuelve a la pantalla de ingreso y no muestra información hasta ingresar de nuevo. |
