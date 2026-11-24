-- =====================================================================
--  MÁS CONCRETO COMERCIAL — Migración inicial (Supabase)
--  Se aplica con:  npx supabase db push
--  o pegándola en: Supabase → SQL Editor → New query → Run (proyecto nuevo)
--  Incluye: tablas, reglas de negocio, seguridad por rol (RLS) y
--  datos base del proyecto Ágata Living.
--  Los cambios posteriores van en migraciones NUEVAS (npx supabase migration new <nombre>);
--  no edites este archivo después de aplicado.
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- 1. PERFILES (usuarios de la aplicación)                      RN022
-- ---------------------------------------------------------------------
create table public.perfiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nombre     text not null,
  correo     text not null,
  rol        text not null default 'asesor' check (rol in ('asesor','director')),
  activo     boolean not null default false,
  creado_en  timestamptz not null default now()
);

create or replace function public.usuario_activo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo);
$$;

create or replace function public.es_director() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo and rol = 'director');
$$;

-- Cada usuario de Auth obtiene un perfil. El PRIMER usuario creado queda
-- como director activo. Los demás solo quedan activos si los creó la
-- Dirección comercial (app_metadata.rol, que el público no puede fijar).
create or replace function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_rol    text := new.raw_app_meta_data->>'rol';
  v_nombre text := coalesce(new.raw_app_meta_data->>'nombre',
                            new.raw_user_meta_data->>'nombre',
                            split_part(new.email, '@', 1));
begin
  if not exists (select 1 from public.perfiles where rol = 'director' and activo) then
    insert into public.perfiles (id, nombre, correo, rol, activo)
    values (new.id, v_nombre, new.email, 'director', true);
  else
    insert into public.perfiles (id, nombre, correo, rol, activo)
    values (new.id, v_nombre, new.email, coalesce(v_rol, 'asesor'), v_rol is not null);
  end if;
  return new;
end $$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- ---------------------------------------------------------------------
-- 2. PROYECTOS                                                  RN021
-- ---------------------------------------------------------------------
create table public.proyectos (
  id                 uuid primary key default gen_random_uuid(),
  nombre             text not null,
  direccion          text not null,
  ciudad             text not null default 'Medellín',
  constructora       text not null,
  nit_constructora   text,
  telefono           text,
  sala_ventas        text not null,
  fecha_entrega      date not null,
  pct_cuota_inicial  numeric(5,2) not null default 30,
  pct_min            numeric(5,2) not null default 20,
  pct_max            numeric(5,2) not null default 50,
  separacion_minima  numeric(14,0) not null default 5000000,
  dias_seguimiento   int not null default 3,
  creado_en          timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. CLIENTES Y BITÁCORA DE ETAPAS                RN016, RN017, RN024
-- ---------------------------------------------------------------------
create table public.clientes (
  id                  uuid primary key default gen_random_uuid(),
  proyecto_id         uuid references public.proyectos(id),
  nombre              text not null check (length(trim(nombre)) >= 2),
  telefono            text not null unique check (telefono ~ '^[0-9]{7,15}$'),
  correo              text check (correo is null or correo ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  tipo_identificacion text check (tipo_identificacion in ('CC','CE','NIT','PA')),
  identificacion      text,
  dir_residencia      text,
  dir_oficina         text,
  etapa               text not null default 'nuevo'
                      check (etapa in ('nuevo','no_continua','reunion_agendada','cotizado','en_seguimiento','separo')),
  motivo_no_continua  text check (motivo_no_continua in
                      ('precio','ubicacion','financiacion','tiempo_entrega','otro_proyecto','no_respondio','otro')),
  detalle_motivo      text,
  asesor_id           uuid references public.perfiles(id) default auth.uid(),
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now(),
  constraint motivo_requerido check (etapa <> 'no_continua' or motivo_no_continua is not null),
  constraint detalle_otro check (motivo_no_continua is distinct from 'otro' or length(trim(coalesce(detalle_motivo,''))) > 0)
);

create table public.etapas_cliente (
  id             bigint generated always as identity primary key,
  cliente_id     uuid not null references public.clientes(id) on delete cascade,
  etapa_anterior text,
  etapa_nueva    text not null,
  motivo         text,
  usuario_id     uuid references public.perfiles(id),
  fecha          timestamptz not null default now()
);

create or replace function public.antes_de_guardar_cliente() returns trigger
language plpgsql as $$
begin
  new.actualizado_en := now();
  if new.etapa <> 'no_continua' then
    new.motivo_no_continua := null;
    new.detalle_motivo := null;
  end if;
  return new;
end $$;

create trigger cliente_antes_guardar
  before insert or update on public.clientes
  for each row execute function public.antes_de_guardar_cliente();

create or replace function public.registrar_etapa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.etapa is distinct from old.etapa then
    insert into public.etapas_cliente (cliente_id, etapa_anterior, etapa_nueva, motivo, usuario_id)
    values (new.id,
            case when tg_op = 'INSERT' then null else old.etapa end,
            new.etapa,
            case when new.etapa = 'no_continua'
                 then new.motivo_no_continua || coalesce(': ' || new.detalle_motivo, '') end,
            auth.uid());
  end if;
  return new;
end $$;

create trigger cliente_registra_etapa
  after insert or update of etapa on public.clientes
  for each row execute function public.registrar_etapa();

-- ---------------------------------------------------------------------
-- 4. APARTAMENTOS (inventario único)               RN007, RN012, RN013
-- ---------------------------------------------------------------------
create table public.apartamentos (
  id              uuid primary key default gen_random_uuid(),
  proyecto_id     uuid not null references public.proyectos(id),
  numero          text not null,
  piso            int not null,
  tipo            text not null,
  area_m2         numeric(6,2) not null check (area_m2 > 0),
  habitaciones    int not null,
  banos           int not null,
  parqueadero     boolean not null default false,
  cuarto_util     boolean not null default false,
  precio          numeric(14,0) not null check (precio > 0),
  estado          text not null default 'disponible' check (estado in ('disponible','separado','vendido')),
  cliente_id      uuid references public.clientes(id) on delete set null,
  actualizado_por uuid references public.perfiles(id),
  actualizado_en  timestamptz not null default now(),
  unique (proyecto_id, numero)
);

create table public.cambios_estado_apartamento (
  id              bigint generated always as identity primary key,
  apartamento_id  uuid not null references public.apartamentos(id) on delete cascade,
  estado_anterior text,
  estado_nuevo    text not null,
  cliente_id      uuid references public.clientes(id) on delete set null,
  usuario_id      uuid references public.perfiles(id),
  fecha           timestamptz not null default now()
);

create or replace function public.antes_de_cambiar_apartamento() returns trigger
language plpgsql as $$
begin
  new.actualizado_en := now();
  new.actualizado_por := coalesce(auth.uid(), new.actualizado_por);
  if new.estado = 'disponible' then
    new.cliente_id := null;
  end if;
  return new;
end $$;

create trigger apartamento_antes_cambiar
  before update on public.apartamentos
  for each row execute function public.antes_de_cambiar_apartamento();

-- Al separar/vender con cliente → el cliente pasa a "separo" (HU03-CA1).
-- Al liberar una unidad separada → su cliente vuelve a "en_seguimiento".
create or replace function public.despues_de_cambiar_apartamento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.estado is distinct from old.estado then
    insert into public.cambios_estado_apartamento (apartamento_id, estado_anterior, estado_nuevo, cliente_id, usuario_id)
    values (new.id, old.estado, new.estado, coalesce(new.cliente_id, old.cliente_id), auth.uid());

    if new.estado in ('separado','vendido') and new.cliente_id is not null then
      update public.clientes set etapa = 'separo' where id = new.cliente_id and etapa <> 'separo';
    elsif new.estado = 'disponible' and old.cliente_id is not null then
      update public.clientes set etapa = 'en_seguimiento' where id = old.cliente_id and etapa = 'separo';
    end if;
  end if;
  return new;
end $$;

create trigger apartamento_despues_cambiar
  after update on public.apartamentos
  for each row execute function public.despues_de_cambiar_apartamento();

-- ---------------------------------------------------------------------
-- 5. REUNIONES (agenda sin cruces)                 RN005, RN006, RN018
-- ---------------------------------------------------------------------
create table public.reuniones (
  id                       uuid primary key default gen_random_uuid(),
  cliente_id               uuid not null references public.clientes(id) on delete cascade,
  asesor_id                uuid not null references public.perfiles(id) default auth.uid(),
  inicio                   timestamptz not null,
  fin                      timestamptz not null,
  modalidad                text not null check (modalidad in ('virtual','presencial')),
  enlace_meet              text,
  direccion                text,
  estado                   text not null default 'agendada' check (estado in ('agendada','realizada','cancelada')),
  origen                   text not null default 'asesor' check (origen in ('asesor','cliente')),
  notas                    text,
  confirmacion_enviada_en  timestamptz,
  recordatorio_enviado_en  timestamptz,
  creado_por               uuid references public.perfiles(id) default auth.uid(),
  creado_en                timestamptz not null default now(),
  constraint fin_despues_de_inicio check (fin > inicio),
  constraint virtual_con_enlace check (modalidad <> 'virtual' or length(trim(coalesce(enlace_meet,''))) > 0),
  constraint presencial_con_direccion check (modalidad <> 'presencial' or length(trim(coalesce(direccion,''))) > 0),
  -- HU09-CA3: dos reuniones agendadas del mismo asesor no pueden cruzarse
  constraint reunion_sin_cruces exclude using gist
    (asesor_id with =, tstzrange(inicio, fin) with &&) where (estado = 'agendada')
);

create or replace function public.validar_reunion() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_ini timestamp := new.inicio at time zone 'America/Bogota';
  v_fin timestamp := new.fin    at time zone 'America/Bogota';
begin
  if new.estado = 'agendada' and (tg_op = 'INSERT' or new.inicio is distinct from old.inicio or new.fin is distinct from old.fin) then
    if new.inicio <= now() then
      raise exception 'FRANJA_INVALIDA: No se puede agendar en una fecha u hora que ya pasó.';
    end if;
    if extract(isodow from v_ini) > 5 then
      raise exception 'FRANJA_INVALIDA: Las reuniones se agendan de lunes a viernes.';
    end if;
    if v_ini::time < time '08:00' or v_fin::time > time '17:00' or v_fin::date <> v_ini::date then
      raise exception 'FRANJA_INVALIDA: El horario de reuniones es de 8:00 a.m. a 5:00 p.m.';
    end if;
  end if;
  if tg_op = 'INSERT' and (select correo from public.clientes where id = new.cliente_id) is null then
    raise exception 'SIN_CORREO: Registra el correo del cliente antes de agendar la reunión.';
  end if;
  return new;
end $$;

create trigger reunion_validar
  before insert or update on public.reuniones
  for each row execute function public.validar_reunion();

create or replace function public.despues_de_agendar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.clientes set etapa = 'reunion_agendada'
   where id = new.cliente_id and etapa in ('nuevo','no_continua');
  return new;
end $$;

create trigger reunion_actualiza_etapa
  after insert on public.reuniones
  for each row execute function public.despues_de_agendar();

-- ---------------------------------------------------------------------
-- 6. COTIZACIONES (consecutivo, plan de pagos y versiones)
--                                     RN008, RN009, RN010, RN013–RN015
-- ---------------------------------------------------------------------
create sequence public.cotizacion_consecutivo start 1;

create table public.cotizaciones (
  id                 uuid primary key default gen_random_uuid(),
  numero             int not null,
  version            int not null default 1,
  reemplaza_a        uuid references public.cotizaciones(id),
  cliente_id         uuid not null references public.clientes(id) on delete cascade,
  apartamento_id     uuid not null references public.apartamentos(id),
  proyecto_id        uuid not null references public.proyectos(id),
  asesor_id          uuid references public.perfiles(id),
  fecha              date not null default (now() at time zone 'America/Bogota')::date,
  precio             numeric(14,0) not null,
  separacion         numeric(14,0) not null,
  pct_cuota_inicial  numeric(5,2) not null,
  cuota_inicial      numeric(14,0) not null,
  meses              int not null check (meses >= 1),
  cuota_mensual      numeric(14,0) not null,
  ultima_cuota       numeric(14,0) not null,
  saldo              numeric(14,0) not null check (saldo >= 0),
  forma_pago_saldo   text not null check (forma_pago_saldo in
                     ('credito_hipotecario','leasing_habitacional','recursos_propios','subsidio_y_credito')),
  estado             text not null default 'vigente' check (estado in ('vigente','reemplazada')),
  enviada_en         timestamptz,
  respondida_en      timestamptz,
  snapshot           jsonb not null,
  creado_en          timestamptz not null default now(),
  unique (numero, version),
  -- HU06-CA1: el plan de pagos suma exactamente el precio
  constraint plan_cuadra check (separacion + cuota_mensual * (meses - 1) + ultima_cuota + saldo = precio)
);

create or replace function public.meses_hasta_entrega(p_proyecto uuid) returns int
language sql stable set search_path = public as $$
  select greatest(1, (extract(year  from age(fecha_entrega, current_date)) * 12
                    + extract(month from age(fecha_entrega, current_date)))::int)
    from public.proyectos where id = p_proyecto;
$$;

-- Genera una cotización nueva o una nueva versión (p_reemplaza).
-- Valida disponibilidad en el instante de generar (RN014) y NO cambia
-- el estado del apartamento (RN013).
create or replace function public.generar_cotizacion(
  p_cliente     uuid,
  p_apartamento uuid,
  p_separacion  numeric,
  p_pct         numeric,
  p_meses       int,
  p_forma_pago  text,
  p_reemplaza   uuid default null
) returns public.cotizaciones
language plpgsql security definer set search_path = public as $$
declare
  v_apto  public.apartamentos;
  v_cli   public.clientes;
  v_proy  public.proyectos;
  v_ant   public.cotizaciones;
  v_res   public.cotizaciones;
  v_sep   numeric := round(p_separacion);
  v_ci    numeric;
  v_fin   numeric;
  v_cm    numeric;
  v_ult   numeric;
  v_num   int;
  v_ver   int := 1;
  v_maxm  int;
begin
  if not public.usuario_activo() then
    raise exception 'NO_AUTORIZADO: Tu cuenta no está activa.' using errcode = '42501';
  end if;

  select * into v_apto from public.apartamentos where id = p_apartamento for update;
  if not found then raise exception 'NO_ENCONTRADO: El apartamento no existe.'; end if;
  if v_apto.estado <> 'disponible' then
    raise exception 'APTO_NO_DISPONIBLE: El apartamento % acaba de quedar %. Elige otra unidad.',
      v_apto.numero, v_apto.estado;
  end if;

  select * into v_cli from public.clientes where id = p_cliente;
  if not found then raise exception 'NO_ENCONTRADO: El cliente no existe.'; end if;
  if v_cli.tipo_identificacion is null or coalesce(trim(v_cli.identificacion), '') = ''
     or coalesce(trim(v_cli.dir_residencia), '') = '' then
    raise exception 'DATOS_INCOMPLETOS: Completa la identificación y la dirección de residencia del comprador.';
  end if;

  select * into v_proy from public.proyectos where id = v_apto.proyecto_id;
  v_maxm := public.meses_hasta_entrega(v_proy.id);

  if p_pct < v_proy.pct_min or p_pct > v_proy.pct_max then
    raise exception 'PLAN_INVALIDO: La cuota inicial debe estar entre % %% y % %%.', v_proy.pct_min, v_proy.pct_max;
  end if;
  if p_meses < 1 or p_meses > v_maxm then
    raise exception 'PLAN_INVALIDO: El plazo debe estar entre 1 y % meses.', v_maxm;
  end if;

  v_ci := round(v_apto.precio * p_pct / 100);
  if v_sep < v_proy.separacion_minima then
    raise exception 'PLAN_INVALIDO: La separación mínima es de $%.',
      replace(to_char(v_proy.separacion_minima, 'FM999,999,999'), ',', '.');
  end if;
  if v_sep >= v_ci then
    raise exception 'PLAN_INVALIDO: La separación debe ser menor que la cuota inicial.';
  end if;

  v_fin := v_ci - v_sep;
  v_cm  := floor(v_fin / p_meses);
  v_ult := v_fin - v_cm * (p_meses - 1);

  if p_reemplaza is not null then
    select * into v_ant from public.cotizaciones where id = p_reemplaza for update;
    if not found or v_ant.estado <> 'vigente' then
      raise exception 'VERSION_INVALIDA: Solo se puede modificar la versión vigente de una cotización.';
    end if;
    if v_ant.cliente_id <> p_cliente then
      raise exception 'VERSION_INVALIDA: La nueva versión debe ser para el mismo cliente.';
    end if;
    v_num := v_ant.numero;
    select max(version) + 1 into v_ver from public.cotizaciones where numero = v_num;
    update public.cotizaciones set estado = 'reemplazada' where id = p_reemplaza;
  else
    v_num := nextval('public.cotizacion_consecutivo');
  end if;

  insert into public.cotizaciones (
    numero, version, reemplaza_a, cliente_id, apartamento_id, proyecto_id, asesor_id,
    precio, separacion, pct_cuota_inicial, cuota_inicial, meses, cuota_mensual, ultima_cuota, saldo,
    forma_pago_saldo, snapshot)
  values (
    v_num, v_ver, p_reemplaza, p_cliente, p_apartamento, v_proy.id, auth.uid(),
    v_apto.precio, v_sep, p_pct, v_ci, p_meses, v_cm, v_ult, v_apto.precio - v_ci,
    p_forma_pago,
    jsonb_build_object(
      'proyecto',    to_jsonb(v_proy),
      'apartamento', to_jsonb(v_apto) - 'cliente_id' - 'actualizado_por',
      'cliente',     to_jsonb(v_cli)  - 'asesor_id',
      'asesor',      (select jsonb_build_object('nombre', nombre, 'correo', correo)
                        from public.perfiles where id = auth.uid())))
  returning * into v_res;

  update public.clientes set etapa = 'cotizado'
   where id = p_cliente and etapa in ('nuevo','reunion_agendada','no_continua');

  return v_res;
end $$;

-- ---------------------------------------------------------------------
-- 7. CORREOS ENVIADOS (constancia — HU08-CA3) y SEGUIMIENTOS
-- ---------------------------------------------------------------------
create table public.correos (
  id             uuid primary key default gen_random_uuid(),
  cliente_id     uuid references public.clientes(id) on delete cascade,
  tipo           text not null check (tipo in ('cotizacion','confirmacion','recordatorio','seguimiento','otro')),
  referencia_id  uuid,
  para           text not null,
  asunto         text not null,
  estado         text not null check (estado in ('enviado','error')),
  proveedor_id   text,
  error          text,
  enviado_por    uuid references public.perfiles(id),
  creado_en      timestamptz not null default now()
);

create table public.seguimientos (
  id             uuid primary key default gen_random_uuid(),
  cliente_id     uuid not null references public.clientes(id) on delete cascade,
  cotizacion_id  uuid references public.cotizaciones(id) on delete set null,
  resultado      text not null,
  nota           text,
  usuario_id     uuid references public.perfiles(id) default auth.uid(),
  fecha          timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 8. BROCHURE VIGENTE                                    RN003, RN023
-- ---------------------------------------------------------------------
create table public.brochures (
  id           uuid primary key default gen_random_uuid(),
  proyecto_id  uuid not null references public.proyectos(id),
  version      int not null,
  titulo       text not null,
  url          text not null,
  vigente      boolean not null default true,
  subido_por   uuid references public.perfiles(id) default auth.uid(),
  subido_en    timestamptz not null default now(),
  unique (proyecto_id, version)
);
create unique index brochure_un_vigente on public.brochures (proyecto_id) where vigente;

create or replace function public.antes_de_cargar_brochure() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select coalesce(max(version), 0) + 1 into new.version from public.brochures where proyecto_id = new.proyecto_id;
  if new.vigente then
    update public.brochures set vigente = false where proyecto_id = new.proyecto_id and vigente;
  end if;
  return new;
end $$;

create trigger brochure_antes_cargar
  before insert on public.brochures
  for each row execute function public.antes_de_cargar_brochure();

-- ---------------------------------------------------------------------
-- 9. SEGURIDAD POR ROL (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.perfiles                   enable row level security;
alter table public.proyectos                  enable row level security;
alter table public.clientes                   enable row level security;
alter table public.etapas_cliente             enable row level security;
alter table public.apartamentos               enable row level security;
alter table public.cambios_estado_apartamento enable row level security;
alter table public.reuniones                  enable row level security;
alter table public.cotizaciones               enable row level security;
alter table public.correos                    enable row level security;
alter table public.seguimientos               enable row level security;
alter table public.brochures                  enable row level security;

-- Perfiles: cada quien ve el suyo; los activos ven al equipo; solo el director edita.
create policy perfiles_ver       on public.perfiles for select to authenticated using (id = auth.uid() or public.usuario_activo());
create policy perfiles_director  on public.perfiles for update to authenticated using (public.es_director()) with check (public.es_director());

-- Proyecto: lectura pública (lo usan las páginas públicas); solo el director edita.
create policy proyectos_ver      on public.proyectos for select to anon, authenticated using (true);
create policy proyectos_editar   on public.proyectos for update to authenticated using (public.es_director());

-- Clientes y su información: todo el equipo activo.
create policy clientes_ver       on public.clientes for select to authenticated using (public.usuario_activo());
create policy clientes_crear     on public.clientes for insert to authenticated with check (public.usuario_activo());
create policy clientes_editar    on public.clientes for update to authenticated using (public.usuario_activo()) with check (public.usuario_activo());
create policy etapas_ver         on public.etapas_cliente for select to authenticated using (public.usuario_activo());

-- Inventario: todos leen; SOLO el director modifica (HU03-CA3).
create policy aptos_ver          on public.apartamentos for select to authenticated using (public.usuario_activo());
create policy aptos_director_upd on public.apartamentos for update to authenticated using (public.es_director()) with check (public.es_director());
create policy aptos_director_ins on public.apartamentos for insert to authenticated with check (public.es_director());
create policy cambios_apto_ver   on public.cambios_estado_apartamento for select to authenticated using (public.usuario_activo());

-- Agenda
create policy reuniones_ver      on public.reuniones for select to authenticated using (public.usuario_activo());
create policy reuniones_crear    on public.reuniones for insert to authenticated with check (public.usuario_activo());
create policy reuniones_editar   on public.reuniones for update to authenticated using (public.usuario_activo()) with check (public.usuario_activo());

-- Cotizaciones: lectura del equipo; se crean SOLO con generar_cotizacion().
create policy cotizaciones_ver   on public.cotizaciones for select to authenticated using (public.usuario_activo());

-- Correos y seguimientos
create policy correos_ver        on public.correos for select to authenticated using (public.usuario_activo());
create policy seguim_ver         on public.seguimientos for select to authenticated using (public.usuario_activo());
create policy seguim_crear       on public.seguimientos for insert to authenticated with check (public.usuario_activo());

-- Brochure: el vigente es público (HU16-CA2); el director carga versiones.
create policy brochure_publico   on public.brochures for select to anon using (vigente);
create policy brochure_equipo    on public.brochures for select to authenticated using (vigente or public.usuario_activo());
create policy brochure_cargar    on public.brochures for insert to authenticated with check (public.es_director());

-- Permisos de la API de datos (RLS sigue filtrando fila por fila)
grant usage on schema public to anon, authenticated;
grant select, insert, update on all tables in schema public to authenticated;
grant select on public.proyectos, public.brochures to anon;
grant usage, select on all sequences in schema public to authenticated;
-- Las Edge Functions usan service_role; los proyectos nuevos ya no lo conceden por defecto.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
revoke execute on function public.generar_cotizacion(uuid, uuid, numeric, numeric, int, text, uuid) from public, anon;
grant  execute on function public.generar_cotizacion(uuid, uuid, numeric, numeric, int, text, uuid) to authenticated;

-- Cambios en vivo para inventario, clientes y agenda (HU03-CA1)
alter publication supabase_realtime add table public.apartamentos, public.clientes, public.reuniones;

-- Bucket público para versiones del brochure (HU17)
insert into storage.buckets (id, name, public) values ('brochures', 'brochures', true)
  on conflict (id) do nothing;
create policy brochures_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'brochures' and public.es_director());

-- =====================================================================
-- 10. DATOS BASE — Proyecto Ágata Living (datos ilustrativos)
-- =====================================================================
insert into public.proyectos (nombre, direccion, ciudad, constructora, nit_constructora, telefono, sala_ventas, fecha_entrega)
values ('Ágata Living', 'Carrera 81 # 47D-25, La Floresta', 'Medellín',
        'Inversiones Más Concreto S.A.S.', '901.234.567-8', '+57 300 000 0000',
        'Sala de ventas Ágata Living — Carrera 81 # 47D-25, La Floresta, Medellín',
        date '2028-06-30');

-- 8 pisos (2 a 9) × 4 tipos de apartamento = 32 unidades
insert into public.apartamentos (proyecto_id, numero, piso, tipo, area_m2, habitaciones, banos, parqueadero, cuarto_util, precio, estado)
select p.id,
       (piso * 100 + u)::text,
       piso,
       t.tipo, t.area, t.hab, t.banos,
       t.parq or (u = 3 and piso % 2 = 0),
       t.util,
       round((t.area * (5200000 + piso * 55000)
              + case when t.parq or (u = 3 and piso % 2 = 0) then 28000000 else 0 end
              + case when t.util then 9000000 else 0 end) / 100000) * 100000,
       case
         when piso <= 3 and u in (1, 2)          then 'vendido'
         when (piso * 7 + u * 3) % 9 = 0         then 'vendido'
         when (piso * 5 + u) % 7 = 0             then 'separado'
         else 'disponible'
       end
from public.proyectos p
cross join generate_series(2, 9) as piso
cross join (values
  (1, 'Tipo A · Esquinero', 92.40, 3, 2, true,  true),
  (2, 'Tipo B · Familiar',  74.80, 3, 2, true,  false),
  (3, 'Tipo C · Balcón',    61.50, 2, 2, false, false),
  (4, 'Tipo D · Estudio',   52.30, 2, 1, false, false)
) as t(u, tipo, area, hab, banos, parq, util)
where p.nombre = 'Ágata Living';

insert into public.brochures (proyecto_id, titulo, url, vigente)
select id, 'Brochure Ágata Living 2026', 'brochure/agata-living.html', true
from public.proyectos where nombre = 'Ágata Living';
