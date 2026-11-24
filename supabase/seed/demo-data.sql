-- =====================================================================
--  DATOS DE DEMOSTRACIÓN (opcional)
--  Ejecutar DESPUÉS de la migración inicial y DESPUÉS de crear el usuario director.
--  npx supabase db query --file supabase/seed/demo-data.sql --remote=TU-PROJECT-REF --yes
--  Crea clientes en distintas etapas, reuniones la próxima semana y
--  cotizaciones, todo a nombre del director (primer usuario).
-- =====================================================================
do $$
declare
  v_dir  uuid := (select id from public.perfiles where rol = 'director' and activo order by creado_en limit 1);
  v_proy uuid := (select id from public.proyectos order by creado_en limit 1);
  v_lun  timestamptz := (date_trunc('week', now() at time zone 'America/Bogota') + interval '7 days' + time '09:00')
                        at time zone 'America/Bogota';
  c record;
  v_apto uuid;
  v_cot  public.cotizaciones;
  v_i    int := 0;
begin
  if v_dir is null then
    raise exception 'Primero crea el usuario director en Authentication → Users.';
  end if;

  -- Actuar como el director para que las funciones registren al usuario
  perform set_config('request.jwt.claim.sub', v_dir::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_dir, 'role', 'authenticated')::text, true);

  insert into public.clientes (proyecto_id, nombre, telefono, correo, tipo_identificacion, identificacion, dir_residencia, dir_oficina, asesor_id)
  values
    (v_proy, 'Laura Gómez Restrepo',   '3104567890', 'laura.gomez@ejemplo.co',   'CC', '1037654321', 'Calle 34 # 76-20, Laureles', 'Cra 43A # 1-50, El Poblado', v_dir),
    (v_proy, 'Andrés Felipe Ríos',     '3157778899', 'andres.rios@ejemplo.co',   'CC', '71234987',   'Cra 70 # 45-12, Estadio', null, v_dir),
    (v_proy, 'Valentina Ospina',       '3201112233', 'valentina.o@ejemplo.co',   null, null, null, null, v_dir),
    (v_proy, 'Carlos Mario Zapata',    '3005556677', 'cmzapata@ejemplo.co',      'CC', '98765432',   'Calle 10 # 32-15, Envigado', null, v_dir),
    (v_proy, 'Daniela Herrera',        '3018889900', null,                       null, null, null, null, v_dir),
    (v_proy, 'Juan Pablo Arango',      '3123334455', 'jparango@ejemplo.co',      null, null, null, null, v_dir),
    (v_proy, 'Mariana Cardona',        '3176665544', 'mariana.c@ejemplo.co',     'CE', 'E-482913',   'Circular 1 # 70-05, Laureles', null, v_dir),
    (v_proy, 'Santiago Velásquez',     '3009990011', 'svelasquez@ejemplo.co',    null, null, null, null, v_dir);

  update public.clientes set etapa = 'no_continua', motivo_no_continua = 'ubicacion' where telefono = '3123334455';

  -- Reuniones la próxima semana
  insert into public.reuniones (cliente_id, asesor_id, inicio, fin, modalidad, enlace_meet, direccion)
  select id, v_dir, v_lun, v_lun + interval '1 hour', 'virtual', 'https://meet.google.com/agt-demo-001', null
    from public.clientes where telefono = '3201112233';
  insert into public.reuniones (cliente_id, asesor_id, inicio, fin, modalidad, enlace_meet, direccion)
  select id, v_dir, v_lun + interval '1 day 5 hours', v_lun + interval '1 day 6 hours', 'presencial', null,
         (select sala_ventas from public.proyectos where id = v_proy)
    from public.clientes where telefono = '3009990011';

  -- Cotizaciones para clientes con datos completos
  for c in select * from public.clientes where identificacion is not null order by nombre loop
    select id into v_apto from public.apartamentos
     where estado = 'disponible' order by numero offset (v_i * 4) limit 1;
    v_i := v_i + 1;
    v_cot := public.generar_cotizacion(c.id, v_apto, 10000000, true, 70, 12, 'credito_hipotecario', 0, null);
    update public.cotizaciones set enviada_en = now() - interval '4 days' where id = v_cot.id;
  end loop;

  update public.clientes set etapa = 'en_seguimiento' where telefono = '3005556677';
end $$;
