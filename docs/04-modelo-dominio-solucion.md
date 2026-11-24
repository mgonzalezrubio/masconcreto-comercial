# Modelo de dominio de la solución

Este modelo es la base de las tablas en Supabase (`supabase/migrations/`). A diferencia del modelo del proceso actual:

- desaparecen **Hoja de cálculo** y **Conversación**;
- **Disponibilidad** pasa a ser el atributo *estado* del apartamento;
- aparecen la bitácora de etapas, las versiones de cotización, el registro de correos y las cuentas con rol.

```mermaid
erDiagram
    PERFIL ||--o{ CLIENTE : "atiende"
    PERFIL ||--o{ REUNION : "tiene en su agenda"
    PERFIL ||--o{ COTIZACION : "elabora"
    PROYECTO ||--o{ APARTAMENTO : "tiene"
    TIPO_APARTAMENTO ||--o{ APARTAMENTO : "clasifica"
    PROYECTO ||--o{ BROCHURE : "publica"
    CLIENTE ||--o{ ETAPA_CLIENTE : "registra cambios"
    CLIENTE ||--o{ REUNION : "asiste a"
    CLIENTE ||--o{ COTIZACION : "recibe"
    CLIENTE ||--o{ CORREO : "recibe"
    CLIENTE ||--o{ SEGUIMIENTO : "tiene"
    APARTAMENTO ||--o{ COTIZACION : "es cotizado en"
    APARTAMENTO ||--o{ CAMBIO_ESTADO_APTO : "registra cambios"
    CLIENTE |o--o{ APARTAMENTO : "separa o compra"
    COTIZACION ||--o{ COTIZACION : "es reemplazada por (versión)"

    PERFIL {
        uuid id PK
        text nombre
        text correo
        text rol "asesor | director"
        bool activo
    }
    PROYECTO {
        uuid id PK
        text nombre
        text direccion
        text constructora
        date fecha_entrega
        numeric separacion_minima
        numeric pct_max_descuento
        numeric pct_max_financiacion
        int dias_seguimiento
    }
    TIPO_APARTAMENTO {
        text codigo PK "A2, A38, C910…"
        text letra "A | B | C"
        int piso_desde
        int piso_hasta
        numeric area_m2
        numeric precio_base
        numeric prima_por_piso
        bool precio_estimado
        text ficha_ruta
    }
    APARTAMENTO {
        uuid id PK
        text tipo_codigo FK
        numeric prima_altura
        text numero
        int piso
        text tipo
        numeric area_m2
        int habitaciones
        bool parqueadero
        bool cuarto_util
        numeric precio
        text estado "disponible | separado | vendido"
        uuid cliente_id FK
    }
    CLIENTE {
        uuid id PK
        text nombre
        text telefono "único"
        text correo
        text tipo_identificacion
        text identificacion
        text dir_residencia
        text dir_oficina
        text etapa
        text motivo_no_continua
        uuid asesor_id FK
    }
    ETAPA_CLIENTE {
        bigint id PK
        text etapa_anterior
        text etapa_nueva
        text motivo
        uuid usuario_id FK
        timestamptz fecha
    }
    REUNION {
        uuid id PK
        timestamptz inicio
        timestamptz fin
        text modalidad "virtual | presencial"
        text enlace_meet
        text direccion
        text estado "agendada | realizada | cancelada"
        text origen "asesor | cliente"
    }
    COTIZACION {
        uuid id PK
        int numero "consecutivo"
        int version
        date fecha
        numeric valor_base
        numeric prima_altura
        numeric descuento
        numeric precio "valor neto"
        bool financia
        numeric pct_financiar
        numeric separacion
        numeric pct_cuota_inicial
        numeric cuota_inicial
        int meses
        numeric cuota_mensual
        numeric ultima_cuota
        numeric saldo
        text forma_pago_saldo
        text estado "vigente | reemplazada"
        timestamptz enviada_en
        jsonb snapshot
    }
    CORREO {
        uuid id PK
        text tipo "cotizacion | confirmacion | recordatorio"
        text para
        text asunto
        text estado "enviado | error"
        timestamptz creado_en
    }
    BROCHURE {
        uuid id PK
        int version
        text url
        bool vigente
    }
    SEGUIMIENTO {
        uuid id PK
        text resultado
        text nota
        timestamptz fecha
    }
    CAMBIO_ESTADO_APTO {
        bigint id PK
        text estado_anterior
        text estado_nuevo
        timestamptz fecha
    }
```

## Correspondencia con el modelo del proceso actual

| Concepto actual | En la solución |
|---|---|
| Cliente (nombre, teléfono, correo, decisión) | `CLIENTE` con etapa y bitácora `ETAPA_CLIENTE`. La decisión se convierte en etapa. |
| Asesor | `PERFIL` con rol *asesor*; la Dirección comercial es `PERFIL` con rol *director*. |
| Conversación (chat) | Fuera del sistema: WhatsApp sigue siendo el canal. Solo se registra el cliente. |
| Información general / brochure | `BROCHURE` con versión vigente y enlace público. |
| Reunión | `REUNION` con franja, modalidad y origen (agendada por el asesor o por el cliente). |
| Hoja de cálculo + Disponibilidad | `APARTAMENTO.estado` dentro de un inventario único. |
| Cotización + Plan de pagos | `COTIZACION` con el plan de pagos calculado, versiones y foto (*snapshot*) de los datos usados. |
| Render | Se siguen compartiendo durante la reunión; no se gestionan en la aplicación. |
| — | Nuevos: `TIPO_APARTAMENTO` (tipologías, precio base, prima por piso y ficha), `CORREO` (constancia de envíos), `SEGUIMIENTO`, `CAMBIO_ESTADO_APTO`. |
