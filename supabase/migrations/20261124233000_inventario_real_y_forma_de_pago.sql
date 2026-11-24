-- =====================================================================
--  MIGRACIÓN 2 — Inventario real de Ágata Living y nuevo formato de pago
--  Fuente: brochure "250922 AGATA_LIVING FINAL BROCHURE.pdf" y fichas de
--  los apartamentos tipo A y C (carpeta recursos/).
--
--  · Tipologías reales (8) y 25 apartamentos en los pisos 2 a 10.
--  · Precio = valor base del tipo + prima de altura por piso (RN025).
--  · Descuento con tope configurable para asesores (RN026).
--  · Financiación bancaria hasta 70 % del valor neto (RN027).
--  ⚠️ Borra las cotizaciones y el inventario anteriores (eran ilustrativos).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Parámetros comerciales del proyecto
-- ---------------------------------------------------------------------
alter table public.proyectos
  add column pct_max_financiacion numeric(5,2) not null default 70
    check (pct_max_financiacion between 0 and 100),
  add column pct_financiacion_defecto numeric(5,2) not null default 70,
  add column pct_max_descuento numeric(5,2) not null default 3
    check (pct_max_descuento between 0 and 30),
  add column correo_ventas text;

alter table public.proyectos
  drop column pct_cuota_inicial,
  drop column pct_min,
  drop column pct_max;

update public.proyectos set
  direccion     = 'Carrera 79 # 45D-20, sector Velódromo',
  ciudad        = 'Medellín',
  constructora  = 'Inversiones Más Concreto S.A.S. · JPM Constructores',
  telefono      = '+57 333 240 6482',
  correo_ventas = 'ventasmasconcreto@gmail.com',
  sala_ventas   = 'Sala de ventas Ágata Living — Carrera 79 # 45D-20, sector Velódromo, Medellín'
where nombre = 'Ágata Living';

-- ---------------------------------------------------------------------
-- 2. Tipologías de apartamento
-- ---------------------------------------------------------------------
create table public.tipos_apartamento (
  codigo          text primary key,
  letra           text not null check (letra in ('A','B','C')),
  nombre          text not null,
  piso_desde      int  not null,
  piso_hasta      int  not null,
  area_m2         numeric(6,2) not null,
  habitaciones    int  not null,
  banos           int  not null,
  incluye         text,
  precio_base     numeric(14,0) not null check (precio_base > 0),   -- valor en piso_desde
  prima_por_piso  numeric(14,0) not null default 0,                  -- RN025
  precio_estimado boolean not null default false,                    -- true = no viene de una ficha oficial
  ficha_ruta      text,                                              -- PDF en el bucket "brochures"
  check (piso_hasta >= piso_desde)
);

insert into public.tipos_apartamento
  (codigo, letra, nombre, piso_desde, piso_hasta, area_m2, habitaciones, banos, incluye, precio_base, prima_por_piso, precio_estimado, ficha_ruta)
values
  ('A2',   'A', 'Tipo A · Terraza',        2,  2, 131.94, 2, 2, 'Cocina tipo isla, zona de estudio, balcón, terraza y zona de ropas', 1265000000,       0, true,  null),
  ('B2',   'B', 'Tipo B',                  2,  2,  54.20, 1, 1, 'Cocina, vestier, sala de estar y zona de ropas',                      540000000,        0, true,  null),
  ('C2',   'C', 'Tipo C · Terraza',        2,  2, 150.17, 3, 3, 'Cocina tipo isla, vestier, balcón, terraza y zona de ropas',         1440000000,       0, true,  null),
  ('A38',  'A', 'Tipo A',                  3,  8,  85.52, 2, 2, 'Cocina tipo isla, balcón, zona de estudio y zona de ropas',           835000000,  2000000, false, 'fichas/apto-tipo-a.pdf'),
  ('B38',  'B', 'Tipo B',                  3,  8,  54.20, 1, 1, 'Cocina, vestier, sala de estar y zona de ropas',                      545000000,  1500000, true,  null),
  ('C38',  'C', 'Tipo C',                  3,  8, 104.85, 3, 3, 'Cocina tipo isla, vestier, balcón y zona de ropas',                  1030000000,  3000000, true,  null),
  ('A910', 'A', 'Tipo A · Jacuzzi',        9, 10, 126.90, 3, 4, 'Jacuzzi, cocina tipo isla, vestier, balcón, zona de estudio y cuarto útil', 1320000000, 5000000, true, null),
  ('C910', 'C', 'Tipo C · Luxury Collection', 9, 10, 118.96, 3, 3, 'Jacuzzi privado, balcón, cocina tipo isla, vestier y zona de estudio', 1230000000, 5000000, false, 'fichas/apto-tipo-c.pdf');

-- ---------------------------------------------------------------------
-- 3. Inventario real (reemplaza el ilustrativo)
-- ---------------------------------------------------------------------
delete from public.cotizaciones;
delete from public.cambios_estado_apartamento;
update public.clientes set etapa = 'en_seguimiento' where etapa = 'separo';
delete from public.apartamentos;

alter table public.apartamentos
  add column tipo_codigo  text references public.tipos_apartamento(codigo),
  add column prima_altura numeric(14,0) not null default 0 check (prima_altura >= 0);

comment on column public.apartamentos.precio is 'Valor base de la tipología (sin prima de altura ni descuento)';

insert into public.apartamentos
  (proyecto_id, tipo_codigo, numero, piso, tipo, area_m2, habitaciones, banos, parqueadero, cuarto_util, precio, prima_altura, estado)
select p.id, t.codigo, n.numero, piso, t.nombre, t.area_m2, t.habitaciones, t.banos,
       true, true,                                    -- 25 parqueaderos con cuarto útil (uno por apartamento)
       t.precio_base, (piso - t.piso_desde) * t.prima_por_piso,
       case when n.numero in ('202','302','401') then 'vendido'
            when n.numero in ('503','901')       then 'separado'
            else 'disponible' end
from public.proyectos p
cross join public.tipos_apartamento t
cross join lateral generate_series(t.piso_desde, t.piso_hasta) as piso
cross join lateral (select (piso * 100 + case t.letra when 'A' then 1 when 'B' then 2 else 3 end)::text as numero) n
where p.nombre = 'Ágata Living';

-- ---------------------------------------------------------------------
-- 4. Cotizaciones: precio y forma de pago
-- ---------------------------------------------------------------------
alter table public.cotizaciones
  add column valor_base    numeric(14,0) not null default 0,
  add column prima_altura  numeric(14,0) not null default 0,
  add column descuento     numeric(14,0) not null default 0 check (descuento >= 0),
  add column financia      boolean not null default true,
  add column pct_financiar numeric(5,2) not null default 0 check (pct_financiar between 0 and 100),
  add constraint valor_neto_cuadra check (valor_base + prima_altura - descuento = precio),
  add constraint financiacion_coherente check (financia or (pct_financiar = 0 and saldo = 0));

comment on column public.cotizaciones.precio is 'Valor neto = valor base + prima de altura − descuento';
comment on column public.cotizaciones.saldo  is 'Monto financiado por el banco (0 si no financia)';

drop function public.generar_cotizacion(uuid, uuid, numeric, numeric, int, text, uuid);

create or replace function public.generar_cotizacion(
  p_cliente       uuid,
  p_apartamento   uuid,
  p_separacion    numeric,
  p_financia      boolean,
  p_pct_financiar numeric,
  p_meses         int,
  p_forma_pago    text,
  p_descuento     numeric default 0,
  p_reemplaza     uuid default null
) returns public.cotizaciones
language plpgsql security definer set search_path = public as $$
declare
  v_apto  public.apartamentos;
  v_tipo  public.tipos_apartamento;
  v_cli   public.clientes;
  v_proy  public.proyectos;
  v_ant   public.cotizaciones;
  v_res   public.cotizaciones;
  v_sep   numeric := round(coalesce(p_separacion, 0));
  v_desc  numeric := round(coalesce(p_descuento, 0));
  v_pct   numeric := case when p_financia then coalesce(p_pct_financiar, 0) else 0 end;
  v_forma text    := case when p_financia then p_forma_pago else 'recursos_propios' end;
  v_tope  numeric;
  v_neto  numeric;
  v_banco numeric;
  v_ci    numeric;
  v_fin   numeric;
  v_cm    numeric;
  v_ult   numeric;
  v_num   int;
  v_ver   int := 1;
  v_maxm  int;
  fmt     constant text := 'FM999,999,999,999';
begin
  if not public.usuario_activo() then
    raise exception 'NO_AUTORIZADO: Tu cuenta no está activa.' using errcode = '42501';
  end if;

  select * into v_apto from public.apartamentos where id = p_apartamento for update;
  if not found then raise exception 'NO_ENCONTRADO: El apartamento no existe.'; end if;
  if v_apto.estado <> 'disponible' then                                   -- RN014
    raise exception 'APTO_NO_DISPONIBLE: El apartamento % acaba de quedar %. Elige otra unidad.',
      v_apto.numero, v_apto.estado;
  end if;
  select * into v_tipo from public.tipos_apartamento where codigo = v_apto.tipo_codigo;

  select * into v_cli from public.clientes where id = p_cliente;
  if not found then raise exception 'NO_ENCONTRADO: El cliente no existe.'; end if;
  if v_cli.tipo_identificacion is null or coalesce(trim(v_cli.identificacion), '') = ''
     or coalesce(trim(v_cli.dir_residencia), '') = '' then                -- RN020
    raise exception 'DATOS_INCOMPLETOS: Completa la identificación y la dirección de residencia del comprador.';
  end if;

  select * into v_proy from public.proyectos where id = v_apto.proyecto_id;
  v_maxm := public.meses_hasta_entrega(v_proy.id);

  -- RN026: descuento
  v_tope := round(v_apto.precio * v_proy.pct_max_descuento / 100);
  if v_desc < 0 then
    raise exception 'PLAN_INVALIDO: El descuento no puede ser negativo.';
  end if;
  if v_desc > v_tope and not public.es_director() then
    raise exception 'DESCUENTO_INVALIDO: El descuento máximo autorizado es de $% (% %% del valor). Para más, pídelo a la Dirección comercial.',
      replace(to_char(v_tope, fmt), ',', '.'), rtrim(rtrim(v_proy.pct_max_descuento::text, '0'), '.');
  end if;
  if v_desc >= v_apto.precio then
    raise exception 'PLAN_INVALIDO: El descuento no puede ser igual o mayor al valor del apartamento.';
  end if;

  -- RN025: valor neto
  v_neto := v_apto.precio + v_apto.prima_altura - v_desc;

  -- RN027: financiación
  if p_financia then
    if v_pct <= 0 or v_pct > v_proy.pct_max_financiacion then
      raise exception 'PLAN_INVALIDO: Se puede financiar entre 1 %% y % %% del valor neto.', rtrim(rtrim(v_proy.pct_max_financiacion::text, '0'), '.');
    end if;
    if v_forma not in ('credito_hipotecario','leasing_habitacional','subsidio_y_credito') then
      raise exception 'PLAN_INVALIDO: Indica con qué se financia el saldo (crédito, leasing o subsidio).';
    end if;
  end if;
  v_banco := round(v_neto * v_pct / 100);
  v_ci    := v_neto - v_banco;

  -- RN021: separación y plazo
  if p_meses < 1 or p_meses > v_maxm then
    raise exception 'PLAN_INVALIDO: El plazo debe estar entre 1 y % meses.', v_maxm;
  end if;
  if v_sep < v_proy.separacion_minima then
    raise exception 'PLAN_INVALIDO: La separación mínima es de $%.', replace(to_char(v_proy.separacion_minima, fmt), ',', '.');
  end if;
  if v_sep >= v_ci then
    raise exception 'PLAN_INVALIDO: La separación debe ser menor que la cuota inicial.';
  end if;

  -- RN010: cuotas mensuales con ajuste en la última
  v_fin := v_ci - v_sep;
  v_cm  := floor(v_fin / p_meses);
  v_ult := v_fin - v_cm * (p_meses - 1);

  if p_reemplaza is not null then                                         -- RN015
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
    v_num := nextval('public.cotizacion_consecutivo');                    -- RN009
  end if;

  insert into public.cotizaciones (
    numero, version, reemplaza_a, cliente_id, apartamento_id, proyecto_id, asesor_id,
    valor_base, prima_altura, descuento, precio,
    financia, pct_financiar, pct_cuota_inicial, cuota_inicial, separacion,
    meses, cuota_mensual, ultima_cuota, saldo, forma_pago_saldo, snapshot)
  values (
    v_num, v_ver, p_reemplaza, p_cliente, p_apartamento, v_proy.id, auth.uid(),
    v_apto.precio, v_apto.prima_altura, v_desc, v_neto,
    p_financia, v_pct, 100 - v_pct, v_ci, v_sep,
    p_meses, v_cm, v_ult, v_banco, v_forma,
    jsonb_build_object(
      'proyecto',    to_jsonb(v_proy),
      'apartamento', to_jsonb(v_apto) - 'cliente_id' - 'actualizado_por',
      'tipo',        to_jsonb(v_tipo),
      'cliente',     to_jsonb(v_cli)  - 'asesor_id',
      'asesor',      (select jsonb_build_object('nombre', nombre, 'correo', correo)
                        from public.perfiles where id = auth.uid())))
  returning * into v_res;

  update public.clientes set etapa = 'cotizado'                           -- RN013: el apartamento NO cambia
   where id = p_cliente and etapa in ('nuevo','reunion_agendada','no_continua');

  return v_res;
end $$;

revoke execute on function public.generar_cotizacion(uuid, uuid, numeric, boolean, numeric, int, text, numeric, uuid) from public, anon;
grant  execute on function public.generar_cotizacion(uuid, uuid, numeric, boolean, numeric, int, text, numeric, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 5. Seguridad de la tabla nueva
-- ---------------------------------------------------------------------
alter table public.tipos_apartamento enable row level security;
create policy tipos_ver     on public.tipos_apartamento for select to authenticated using (public.usuario_activo());
create policy tipos_editar  on public.tipos_apartamento for update to authenticated using (public.es_director()) with check (public.es_director());
grant select, update on public.tipos_apartamento to authenticated;
grant all on public.tipos_apartamento to service_role;
