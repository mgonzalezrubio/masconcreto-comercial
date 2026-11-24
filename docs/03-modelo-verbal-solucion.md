# Modelo verbal de la solución (v2)

## Características generales de la solución

Inversiones Más Concreto SAS es una empresa de 30 empleados. Su proceso comercial funciona, pero depende de herramientas sueltas: el chat de WhatsApp, una hoja de cálculo para el inventario y una cotización hecha a mano. La solución no cambia la forma de vender: el cliente sigue escribiendo por WhatsApp y reuniéndose con el asesor de forma virtual o presencial.

Lo que se agrega es **Más Concreto Comercial**, una aplicación web que apoya las tareas donde se concentran los problemas:

- el registro de clientes potenciales y su etapa;
- la agenda de reuniones;
- la consulta del inventario de apartamentos;
- la elaboración, el envío y las versiones de la cotización;
- el seguimiento posterior.

La Dirección comercial usa la misma aplicación para mantener el inventario y el brochure, administrar las cuentas y consultar los indicadores de venta.

## Nuevos actores y reasignación de funciones

- **Dirección comercial** (nuevo carril). Es la única que cambia el estado de los apartamentos: registra la separación o la venta cuando el cliente paga, o libera una unidad cuando la negociación se cae. También carga el brochure vigente, consulta el reporte comercial y crea, edita y desactiva las cuentas de los asesores.
- **El sistema** hace automáticamente varias tareas:
  - asigna el consecutivo y calcula el plan de pagos;
  - valida que el apartamento siga disponible;
  - genera el PDF de la cotización;
  - envía por correo la confirmación, el recordatorio y la cotización;
  - avisa al asesor cuando una cotización lleva 3 días sin respuesta.
- **El cliente** recibe por correo la confirmación, el recordatorio y la cotización. Además, puede elegir por sí mismo la fecha y hora de su reunión desde un enlace.

## Causas de los problemas que se alivian

| Problema | Cómo lo alivia la solución |
|---|---|
| **C01, C02.** La atención depende del horario de 8:00 a 5:00 y de que el asesor responda. | El cliente puede elegir su reunión desde un enlace, en cualquier momento, entre los horarios libres del asesor. |
| **C03.** El brochure puede estar desactualizado. | Hay una sola versión vigente, cargada por la Dirección comercial. El asesor comparte un enlace que siempre abre la versión más reciente. |
| **C04.** No queda registro de los clientes ni de quiénes no continúan. | Cada cliente se registra desde el primer contacto con su etapa. Cuando no continúa, el motivo es obligatorio y todos los cambios quedan en una bitácora. |
| **C05, C06.** La agenda manual genera cruces e inasistencias. | La agenda impide cruces en la base de datos. El cliente recibe confirmación al agendar y recordatorio un día antes, con el enlace de Meet o la dirección. |
| **C07, C08.** La hoja de cálculo se desactualiza y la editan varios. | Hay un único inventario en línea que solo la Dirección comercial modifica. Los asesores lo ven actualizado en tiempo real y solo pueden cotizar unidades disponibles. |
| **C09, C10, C11.** La cotización a mano tiene errores, datos repetidos y se rehace completa. | La aplicación arma la cotización con los datos ya registrados, asigna número y fecha, calcula el plan de pagos y genera el PDF. Los cambios crean una nueva versión. |
| **C12.** No hay seguimiento después de la cotización. | El envío queda registrado. Si a los 3 días no hay respuesta, se avisa al asesor, y la Dirección ve cuántos clientes hay en cada etapa y por qué se pierden. |

## Descripción de las nuevas tareas apoyadas por el sistema

**Primer contacto.** Un cliente potencial que quiere conocer el proyecto escribe al asesor por WhatsApp. El asesor recibe la consulta y lo registra en la aplicación con su nombre y teléfono. El sistema verifica que ese teléfono no exista y deja al cliente en la etapa *Nuevo*. Luego el asesor copia desde la aplicación el enlace del brochure vigente y se lo envía por el chat. El cliente revisa el brochure y decide si continuar:

- **Si no continúa,** el asesor registra la etapa *No continúa* con el motivo y el proceso termina.
- **Si continúa,** el asesor le pide su correo electrónico y lo registra.

**Agendamiento.** Si el cliente prefiere elegir el horario por su cuenta, el asesor le envía el enlace de agendamiento y el cliente escoge fecha, hora y modalidad entre las franjas libres. Si no, el asesor agenda la reunión en una franja libre de su agenda. En ambos casos el sistema:

- impide cruces y horarios por fuera de lunes a viernes de 8:00 a 5:00;
- deja al cliente en *Reunión agendada*;
- envía el correo de confirmación.

Un día antes, el sistema envía el recordatorio con el enlace de Google Meet o la dirección de la sala de ventas.

**Reunión.** Llegada la fecha, el cliente se une por Google Meet o asiste a la oficina. El asesor comparte los renders y resuelve las dudas. Después consulta en la aplicación los apartamentos disponibles (tipos A, B y C, pisos 2 al 10), filtrando según lo que busca el cliente; si la tipología tiene ficha oficial, se la muestra o comparte. El cliente selecciona uno.

**Cotización.** El asesor completa los datos del comprador que faltan (identificación y direcciones), que quedan guardados para el futuro, y diligencia el formato **Precio y forma de pago**:

- el sistema toma el **valor** de la tipología y le suma la **prima de altura** del piso;
- el asesor puede aplicar un **descuento** hasta el tope autorizado (3 % por defecto); los descuentos mayores solo los aplica la Dirección comercial;
- con eso se obtiene el **valor neto**;
- el asesor indica si el cliente **va a financiar** y qué **% a financiar** (máximo 70 %) y con qué entidad; si no financia, la cuota inicial es el 100 % del valor neto;
- define la separación y el número de cuotas mensuales para completar la cuota inicial.

El sistema calcula todo en tiempo real y, al generar:

1. verifica que el apartamento siga disponible; si no lo está, el asesor vuelve a consultar los disponibles;
2. asigna el número consecutivo y la fecha;
3. produce el PDF y deja al cliente en *Cotizado*.

**Generar la cotización no separa el apartamento.** El asesor envía la cotización al correo del cliente desde la aplicación y el envío queda registrado. Si el cliente pide cambios, el asesor modifica el apartamento o la forma de pago y el sistema genera una nueva versión con el mismo número. La versión anterior se conserva como *Reemplazada*. Si no pide cambios, el asesor finaliza la reunión.

**Seguimiento.** Si pasados 3 días la cotización sigue sin respuesta, el sistema avisa al asesor al abrir la aplicación. El asesor contacta al cliente, registra el resultado y lo deja *En seguimiento*. Luego:

- **Si el cliente decide separar,** paga la separación y la Dirección comercial cambia el estado del apartamento a *Separado*, indicando el cliente. El sistema mueve al cliente a la etapa *Separó* y la unidad desaparece del listado de disponibles para todos los asesores.
- **Si no separa,** el asesor registra *No continúa* con el motivo.

**Tareas propias de la Dirección comercial.**

- Cuando se vende un apartamento o se cae una separación, actualiza su estado.
- Cuando cambia la información del proyecto, carga la nueva versión del brochure, que reemplaza a la vigente.
- Cuando necesita evaluar la estrategia de ventas, consulta el reporte comercial: clientes por etapa, conversión y motivos de pérdida.
- Cuando ingresa o se retira un asesor, crea o desactiva su cuenta. Desactivar no borra la información.

## Puesta en marcha

Para empezar a funcionar, la aplicación debe alimentarse con:

- los datos del proyecto Ágata Living (Carrera 79 # 45D-20, sector Velódromo; constructora; fecha de entrega);
- las tipologías y el inventario real: 25 apartamentos en los pisos 2 al 10, con valor base, prima de altura por piso y estado;
- el brochure oficial y las fichas de los apartamentos tipo A y C;
- la cuenta del director comercial, que luego crea las de los asesores;
- los parámetros de venta: tope de descuento del asesor, máximo a financiar, separación mínima y plazo de seguimiento.
