import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const organizaciones = pgTable(
  "organizaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nombre: text("nombre").notNull(),
    estado: text("estado").notNull().default("activa"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    ckEstado: check(
      "organizaciones_estado_check",
      sql`${t.estado} IN ('activa', 'suspendida')`,
    ),
  }),
);

export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nombre: text("nombre").notNull(),
    correo: text("correo"),
    avatarUrl: text("avatar_url"),
    estado: text("estado").notNull().default("activo"),
    esSuperadmin: boolean("es_superadmin").notNull().default(false),
    ultimoAccesoEn: timestamp("ultimo_acceso_en"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    ckEstado: check(
      "usuarios_estado_check",
      sql`${t.estado} IN ('activo', 'suspendido')`,
    ),
  }),
);

export const membresiasOrganizacion = pgTable(
  "membresias_organizacion",
  {
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    rol: text("rol").notNull().default("usuario"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
  },
  (t) => ({
    pk: unique("membresias_pk").on(t.organizacionId, t.usuarioId),
    ckRol: check("membresias_rol_check", sql`${t.rol} IN ('admin', 'usuario')`),
  }),
);

export const tenantsQlik = pgTable(
  "tenants_qlik",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    tenantIdQlik: text("tenant_id_qlik").notNull(),
    host: text("host").notNull(),
    nombre: text("nombre"),
    estado: text("estado").notNull().default("activo"),
    esPrincipal: boolean("es_principal").notNull().default(false),
    modoEjecucion: text("modo_ejecucion").notNull().default("qlik_automate"),
    automatizacionBaseIdQlik: text("automatizacion_base_id_qlik"),
    automatizacionBaseNombre: text("automatizacion_base_nombre"),
    dataflowBaseIdQlik: text("dataflow_base_id_qlik"),
    dataflowBaseNombre: text("dataflow_base_nombre"),
    dataflowPlantillas: jsonb("dataflow_plantillas")
      .$type<Array<{ id: string; nombre: string }>>()
      .notNull()
      .default([]),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    uqTenantId: unique("tenants_tenant_id_unique").on(t.tenantIdQlik),
    uqHost: unique("tenants_host_unique").on(t.host),
    uqPrincipalPorOrganizacion: uniqueIndex(
      "uq_tenant_principal_por_organizacion",
    )
      .on(t.organizacionId)
      .where(sql`${t.esPrincipal} = true`),
    ckEstado: check(
      "tenants_estado_check",
      sql`${t.estado} IN ('activo', 'desconectado', 'suspendido')`,
    ),
    ckModoEjecucion: check(
      "tenants_modo_ejecucion_check",
      sql`${t.modoEjecucion} IN ('qlik_automate', 'talend_api')`,
    ),
  }),
);

export const configuracionesOauthQlik = pgTable(
  "configuraciones_oauth_qlik",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantQlikId: uuid("tenant_qlik_id")
      .notNull()
      .references(() => tenantsQlik.id, { onDelete: "cascade" }),
    clienteId: text("cliente_id").notNull(),
    clienteSecretoCifrado: text("cliente_secreto_cifrado").notNull(),
    secretoSufijo: text("secreto_sufijo").notNull(),
    scopes: text("scopes").array().notNull().default([]),
    estado: text("estado").notNull().default("pendiente"),
    verificadaEn: timestamp("verificada_en"),
    ultimoError: text("ultimo_error"),
    creadoPorUsuarioId: uuid("creado_por_usuario_id").references(
      () => usuarios.id,
      { onDelete: "set null" },
    ),
    actualizadoPorUsuarioId: uuid("actualizado_por_usuario_id").references(
      () => usuarios.id,
      { onDelete: "set null" },
    ),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    uqTenant: uniqueIndex("uq_configuracion_oauth_por_tenant").on(
      t.tenantQlikId,
    ),
    ckEstado: check(
      "configuraciones_oauth_estado_check",
      sql`${t.estado} IN ('pendiente', 'verificada', 'error', 'desactivada')`,
    ),
  }),
);

export const identidadesQlik = pgTable(
  "identidades_qlik",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    tenantQlikId: uuid("tenant_qlik_id")
      .notNull()
      .references(() => tenantsQlik.id, { onDelete: "cascade" }),
    usuarioIdQlik: text("usuario_id_qlik").notNull(),
    sujetoQlik: text("sujeto_qlik"),
    nombreQlik: text("nombre_qlik"),
    correoQlik: text("correo_qlik"),
    avatarQlik: text("avatar_qlik"),
    estadoQlik: text("estado_qlik"),
    sincronizadoEn: timestamp("sincronizado_en").notNull().defaultNow(),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    uqIdentidad: unique("identidades_unique").on(
      t.tenantQlikId,
      t.usuarioIdQlik,
    ),
  }),
);

export const credencialesQlik = pgTable(
  "credenciales_qlik",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    identidadQlikId: uuid("identidad_qlik_id")
      .notNull()
      .unique()
      .references(() => identidadesQlik.id, { onDelete: "cascade" }),
    tokenAccesoCifrado: text("token_acceso_cifrado").notNull(),
    tokenRefrescoCifrado: text("token_refresco_cifrado"),
    scopes: text("scopes").array().notNull().default([]),
    tokenExpiraEn: timestamp("token_expira_en").notNull(),
    estado: text("estado").notNull().default("activa"),
    version: integer("version").notNull().default(1),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    ckEstado: check(
      "credenciales_estado_check",
      sql`${t.estado} IN ('activa', 'expirada', 'revocada', 'requiere_reconexion')`,
    ),
  }),
);

export const sesionesUsuario = pgTable(
  "sesiones_usuario",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    identidadQlikId: uuid("identidad_qlik_id")
      .notNull()
      .references(() => identidadesQlik.id, { onDelete: "cascade" }),
    tenantQlikActivoId: uuid("tenant_qlik_activo_id")
      .notNull()
      .references(() => tenantsQlik.id, { onDelete: "cascade" }),
    tokenSesionHash: text("token_sesion_hash").notNull().unique(),
    ipCreacion: text("ip_creacion"),
    agenteUsuario: text("agente_usuario"),
    expiraEn: timestamp("expira_en").notNull(),
    revocadaEn: timestamp("revocada_en"),
    creadaEn: timestamp("creada_en").notNull().defaultNow(),
  },
  (t) => ({
    idxUsuario: index("idx_sesiones_usuario_usuario").on(t.usuarioId),
    idxExpira: index("idx_sesiones_usuario_expira").on(t.expiraEn),
  }),
);

export const automatizacionesPersonalesQlik = pgTable(
  "automatizaciones_personales_qlik",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    tenantQlikId: uuid("tenant_qlik_id")
      .notNull()
      .references(() => tenantsQlik.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    automatizacionIdQlik: text("automatizacion_id_qlik").notNull(),
    automatizacionNombreSnapshot: text(
      "automatizacion_nombre_snapshot",
    ).notNull(),
    estado: text("estado").notNull().default("activo"),
    mensajeError: text("mensaje_error"),
    contratoVersion: integer("contrato_version"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    uqUsuarioTenant: unique(
      "automatizaciones_personales_usuario_tenant_unique",
    ).on(t.usuarioId, t.tenantQlikId),
    idxTenant: index("idx_automatizaciones_personales_tenant").on(
      t.tenantQlikId,
    ),
    ckEstado: check(
      "automatizaciones_personales_estado_check",
      sql`${t.estado} IN ('activo', 'error', 'desactivado')`,
    ),
  }),
);

export const ejecucionesReportes = pgTable(
  "ejecuciones_reportes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id),
    tenantQlikId: uuid("tenant_qlik_id")
      .notNull()
      .references(() => tenantsQlik.id),
    ejecutadoPorUsuarioId: uuid("ejecutado_por_usuario_id").references(
      () => usuarios.id,
      { onDelete: "set null" },
    ),
    ejecutadoPorNombre: text("ejecutado_por_nombre"),
    ejecutadoPorCorreo: text("ejecutado_por_correo"),
    origenEjecucion: text("origen_ejecucion"),
    automatizacionPersonalId: uuid("automatizacion_personal_id").references(
      () => automatizacionesPersonalesQlik.id,
      { onDelete: "set null" },
    ),
    flujoIdQlik: text("flujo_id_qlik").notNull(),
    flujoNombreSnapshot: text("flujo_nombre_snapshot").notNull(),
    flujoEspacioIdQlik: text("flujo_espacio_id_qlik"),
    automatizacionIdQlik: text("automatizacion_id_qlik").notNull(),
    runIdQlik: text("run_id_qlik"),
    modoEjecucion: text("modo_ejecucion").notNull().default("qlik_automate"),
    ejecucionIdTalend: text("ejecucion_id_talend"),
    configuracionEjecutorId: text("configuracion_ejecutor_id"),
    hashDataflowSha256: text("hash_dataflow_sha256").notNull(),
    scriptDataflow: text("script_dataflow").notNull(),
    sqlBigQueryCompilado: text("sql_bigquery_compilado").notNull(),
    scriptExportacion: text("script_exportacion").notNull(),
    uriBaseGcs: text("uri_base_gcs").notNull(),
    estado: text("estado").notNull().default("preparando"),
    estadoDespacho: text("estado_despacho").notNull().default("pendiente"),
    estadoReconciliacion: text("estado_reconciliacion")
      .notNull()
      .default("pendiente"),
    claveIdempotencia: text("clave_idempotencia"),
    hashSolicitud: text("hash_solicitud"),
    intentosDespacho: integer("intentos_despacho").notNull().default(0),
    despachoIniciadoEn: timestamp("despacho_iniciado_en"),
    proximaReconciliacionEn: timestamp("proxima_reconciliacion_en"),
    ultimaReconciliacionEn: timestamp("ultima_reconciliacion_en"),
    reconciliacionError: text("reconciliacion_error"),
    intentosReconciliacion: integer("intentos_reconciliacion")
      .notNull()
      .default(0),
    erroresReconciliacionConsecutivos: integer(
      "errores_reconciliacion_consecutivos",
    )
      .notNull()
      .default(0),
    ultimaReconciliacionExitosaEn: timestamp(
      "ultima_reconciliacion_exitosa_en",
    ),
    ultimaEvidenciaRemotaEn: timestamp("ultima_evidencia_remota_en"),
    motivoBloqueo: text("motivo_bloqueo"),
    referenciaDiagnostico: text("referencia_diagnostico"),
    versionRegistro: integer("version_registro").notNull().default(1),
    workerReservadoEn: timestamp("worker_reservado_en"),
    workerLeaseHasta: timestamp("worker_lease_hasta"),
    contratoWorkerJson: jsonb("contrato_worker_json"),
    cancelacionDetalleJson: jsonb("cancelacion_detalle_json"),
    cancelacionSolicitadaEn: timestamp("cancelacion_solicitada_en"),
    canceladaPorUsuarioId: uuid("cancelada_por_usuario_id").references(
      () => usuarios.id,
      { onDelete: "set null" },
    ),
    motivoDetencion: text("motivo_detencion"),
    versionCompilador: integer("version_compilador").notNull().default(1),
    etapaError: text("etapa_error"),
    mensajeError: text("mensaje_error"),
    jobIdPrincipalBigQuery: text("job_id_principal_bigquery"),
    bigqueryProjectId: text("bigquery_project_id"),
    bigqueryLocation: text("bigquery_location"),
    qlikIniciadoEn: timestamp("qlik_iniciado_en"),
    bigqueryIniciadoEn: timestamp("bigquery_iniciado_en"),
    bigqueryFinalizadoEn: timestamp("bigquery_finalizado_en"),
    gcsFinalizadoEn: timestamp("gcs_finalizado_en"),
    filasExportadas: bigint("filas_exportadas", { mode: "bigint" }),
    fuenteFilasExportadas: text("fuente_filas_exportadas"),
    totalBytesProcessed: bigint("total_bytes_processed", { mode: "bigint" }),
    totalBytesBilled: bigint("total_bytes_billed", { mode: "bigint" }),
    totalSlotMs: bigint("total_slot_ms", { mode: "bigint" }),
    duracionBigQueryMs: bigint("duracion_bigquery_ms", { mode: "bigint" }),
    tarifaConsultaUsdPorTibAplicada: numeric(
      "tarifa_consulta_usd_por_tib_aplicada",
      { precision: 20, scale: 8 },
    ),
    costoBigqueryUsd: numeric("costo_bigquery_usd", {
      precision: 30,
      scale: 12,
    }),
    monedaCosto: text("moneda_costo"),
    versionFormulaCosto: integer("version_formula_costo"),
    metricasCalculadasEn: timestamp("metricas_calculadas_en"),
    iniciadoEn: timestamp("iniciado_en"),
    finalizadoEn: timestamp("finalizado_en"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    idxOrganizacionTenantFlujoFecha: index(
      "idx_ejecuciones_reportes_scope_fecha",
    ).on(t.organizacionId, t.tenantQlikId, t.flujoIdQlik, t.creadoEn),
    idxRunQlik: index("idx_ejecuciones_reportes_run_qlik").on(t.runIdQlik),
    idxEjecutorFecha: index("idx_ejecuciones_reportes_ejecutor_fecha").on(
      t.ejecutadoPorUsuarioId,
      t.creadoEn,
    ),
    ckEstado: check(
      "ejecuciones_reportes_estado_check",
      sql`${t.estado} IN ('preparando', 'iniciada', 'completada', 'error', 'detenida', 'cancelando')`,
    ),
    ckFuenteFilasExportadas: check(
      "ejecuciones_reportes_fuente_filas_check",
      sql`${t.fuenteFilasExportadas} IS NULL OR ${t.fuenteFilasExportadas} IN ('pipeline', 'procesamiento_resultado', 'legacy')`,
    ),
    ckMetricasNoNegativas: check(
      "ejecuciones_reportes_metricas_check",
      sql`${t.filasExportadas} IS NULL OR ${t.filasExportadas} >= 0`,
    ),
    ckMonedaCosto: check(
      "ejecuciones_reportes_moneda_costo_check",
      sql`${t.monedaCosto} IS NULL OR ${t.monedaCosto} = 'USD'`,
    ),
    ckVersionFormulaCosto: check(
      "ejecuciones_reportes_version_formula_costo_check",
      sql`${t.versionFormulaCosto} IS NULL OR ${t.versionFormulaCosto} >= 1`,
    ),
    ckEstadoDespacho: check(
      "ejecuciones_reportes_estado_despacho_check",
      sql`${t.estadoDespacho} IN ('pendiente', 'reservado', 'preparando_worker', 'enviando', 'confirmado', 'resultado_desconocido', 'rechazado')`,
    ),
    ckEstadoReconciliacion: check(
      "ejecuciones_reportes_estado_reconciliacion_check",
      sql`${t.estadoReconciliacion} IN ('pendiente', 'actualizado', 'reintentando', 'bloqueado_credenciales', 'requiere_revision')`,
    ),
    ckModoEjecucion: check(
      "ejecuciones_reportes_modo_ejecucion_check",
      sql`${t.modoEjecucion} IN ('qlik_automate', 'talend_api')`,
    ),
    idxDespachoPendiente: index(
      "idx_ejecuciones_reportes_despacho_pendiente",
    ).on(t.estadoDespacho, t.creadoEn),
    idxReconciliacionPendiente: index(
      "idx_ejecuciones_reportes_reconciliacion_pendiente",
    ).on(t.estadoReconciliacion, t.proximaReconciliacionEn),
  }),
);

export const resultadosEjecucionesReportes = pgTable(
  "resultados_ejecuciones_reportes",
  {
    ejecucionReporteId: uuid("ejecucion_reporte_id")
      .primaryKey()
      .references(() => ejecucionesReportes.id, { onDelete: "cascade" }),
    estado: text("estado").notNull().default("pendiente"),
    tamanoAlmacenadoBytes: bigint("tamano_almacenado_bytes", {
      mode: "bigint",
    }),
    objetosFuente: bigint("objetos_fuente", { mode: "bigint" }),
    partesDescarga: integer("partes_descarga"),
    maximoFilasPorArchivoAplicado: bigint("maximo_filas_por_archivo_aplicado", {
      mode: "bigint",
    }),
    disponibleEn: timestamp("disponible_en"),
    eliminadoEn: timestamp("eliminado_en"),
    eliminadoPorUsuarioId: uuid("eliminado_por_usuario_id").references(
      () => usuarios.id,
      { onDelete: "set null" },
    ),
    motivoEliminacion: text("motivo_eliminacion"),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    ckEstado: check(
      "resultados_ejecuciones_reportes_estado_check",
      sql`${t.estado} IN ('pendiente', 'disponible', 'sin_archivos', 'eliminado', 'error_parcial')`,
    ),
    ckMetricasNoNegativas: check(
      "resultados_ejecuciones_reportes_metricas_check",
      sql`${t.tamanoAlmacenadoBytes} IS NULL OR ${t.tamanoAlmacenadoBytes} >= 0`,
    ),
  }),
);

export const descargasCompartidas = pgTable(
  "descargas_compartidas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ejecucionReporteId: uuid("ejecucion_reporte_id")
      .notNull()
      .references(() => ejecucionesReportes.id, { onDelete: "cascade" }),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, {
      onDelete: "cascade",
    }),
    alcance: text("alcance").notNull(),
    creadoPorUsuarioId: uuid("creado_por_usuario_id").references(
      () => usuarios.id,
      { onDelete: "set null" },
    ),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
  },
  (t) => ({
    idxEjecucion: index("idx_descargas_compartidas_ejecucion").on(
      t.ejecucionReporteId,
    ),
    ckAlcance: check(
      "descargas_compartidas_alcance_check",
      sql`${t.alcance} IN ('usuario', 'organizacion')`,
    ),
    ckDestinatario: check(
      "descargas_compartidas_destinatario_check",
      sql`(${t.alcance} = 'usuario' AND ${t.usuarioId} IS NOT NULL) OR (${t.alcance} = 'organizacion' AND ${t.usuarioId} IS NULL)`,
    ),
  }),
);

export const reportesCompartidos = pgTable(
  "reportes_compartidos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    tenantQlikId: uuid("tenant_qlik_id")
      .notNull()
      .references(() => tenantsQlik.id, { onDelete: "cascade" }),
    flujoIdQlik: text("flujo_id_qlik").notNull(),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, {
      onDelete: "cascade",
    }),
    alcance: text("alcance").notNull(),
    creadoPorUsuarioId: uuid("creado_por_usuario_id").references(
      () => usuarios.id,
      { onDelete: "set null" },
    ),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
  },
  (t) => ({
    idxFlujo: index("idx_reportes_compartidos_flujo").on(
      t.organizacionId,
      t.tenantQlikId,
      t.flujoIdQlik,
    ),
    ckAlcance: check(
      "reportes_compartidos_alcance_check",
      sql`${t.alcance} IN ('usuario', 'organizacion')`,
    ),
    ckDestinatario: check(
      "reportes_compartidos_destinatario_check",
      sql`(${t.alcance} = 'usuario' AND ${t.usuarioId} IS NOT NULL) OR (${t.alcance} = 'organizacion' AND ${t.usuarioId} IS NULL)`,
    ),
  }),
);

export const auditoriaEventos = pgTable(
  "auditoria_eventos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id").references(
      () => organizaciones.id,
      { onDelete: "set null" },
    ),
    tenantQlikId: uuid("tenant_qlik_id").references(() => tenantsQlik.id, {
      onDelete: "set null",
    }),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    accion: text("accion").notNull(),
    entidadTipo: text("entidad_tipo"),
    entidadId: text("entidad_id"),
    resultado: text("resultado").notNull(),
    datosAnteriores: jsonb("datos_anteriores"),
    datosNuevos: jsonb("datos_nuevos"),
    codigoError: text("codigo_error"),
    mensajeError: text("mensaje_error"),
    ip: text("ip"),
    agenteUsuario: text("agente_usuario"),
    idSolicitud: text("id_solicitud"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
  },
  (t) => ({
    idxOrgFecha: index("idx_auditoria_org_fecha").on(
      t.organizacionId,
      t.creadoEn,
    ),
    idxTenantFecha: index("idx_auditoria_tenant_fecha").on(
      t.tenantQlikId,
      t.creadoEn,
    ),
    idxUsuarioFecha: index("idx_auditoria_usuario_fecha").on(
      t.usuarioId,
      t.creadoEn,
    ),
    ckResultado: check(
      "auditoria_resultado_check",
      sql`${t.resultado} IN ('exito', 'error', 'denegado')`,
    ),
  }),
);

export const appConfig = pgTable("app_config", {
  id: uuid("id").primaryKey().defaultRandom(),
  clave: text("clave").notNull().unique(),
  valor: jsonb("valor").notNull(),
  actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
});

export const solicitudesIdempotentes = pgTable(
  "solicitudes_idempotentes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    alcance: text("alcance").notNull(),
    clave: text("clave").notNull(),
    hashSolicitud: text("hash_solicitud").notNull(),
    estado: text("estado").notNull().default("procesando"),
    estadoHttp: integer("estado_http"),
    respuesta: jsonb("respuesta"),
    expiraEn: timestamp("expira_en").notNull(),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    uqClave: unique("solicitudes_idempotentes_unique").on(
      t.organizacionId,
      t.alcance,
      t.clave,
    ),
    idxExpira: index("idx_solicitudes_idempotentes_expira").on(t.expiraEn),
    ckEstado: check(
      "solicitudes_idempotentes_estado_check",
      sql`${t.estado} IN ('procesando', 'completada', 'fallida')`,
    ),
  }),
);

export const conexionesDestino = pgTable(
  "conexiones_destino",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    tenantQlikId: uuid("tenant_qlik_id").references(() => tenantsQlik.id, {
      onDelete: "set null",
    }),
    tipo: text("tipo").notNull(),
    nombre: text("nombre").notNull(),
    config: jsonb("config").notNull().default({}),
    secretoRefs: jsonb("secreto_refs").notNull().default({}),
    estado: text("estado").notNull().default("activo"),
    esPredeterminada: boolean("es_predeterminada").notNull().default(false),
    mensajeError: text("mensaje_error"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    uqNombrePorOrg: unique("uq_conexion_por_org_nombre").on(
      t.organizacionId,
      t.tipo,
      t.nombre,
    ),
    idxTipo: index("idx_conexiones_tipo").on(t.tipo),
    idxEstado: index("idx_conexiones_estado").on(t.estado),
    idxTenant: index("idx_conexiones_tenant")
      .on(t.tenantQlikId)
      .where(sql`${t.tenantQlikId} IS NOT NULL`),
    uqPredeterminadaPorTenant: uniqueIndex(
      "uq_conexion_bigquery_predeterminada_tenant",
    )
      .on(t.tenantQlikId, t.tipo)
      .where(
        sql`${t.esPredeterminada} = true AND ${t.tenantQlikId} IS NOT NULL`,
      ),
    ckTipo: check("conexiones_destino_tipo_check", sql`${t.tipo} = 'bigquery'`),
    ckEstado: check(
      "conexiones_destino_estado_check",
      sql`${t.estado} IN ('activo', 'error', 'desconectado')`,
    ),
  }),
);

export const jobsBigQueryEjecucion = pgTable(
  "jobs_bigquery_ejecucion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ejecucionReporteId: uuid("ejecucion_reporte_id")
      .notNull()
      .references(() => ejecucionesReportes.id, { onDelete: "cascade" }),
    jobId: text("job_id").notNull(),
    parentJobId: text("parent_job_id"),
    projectId: text("project_id").notNull(),
    location: text("location").default("US"),
    tipo: text("tipo").notNull(),
    estado: text("estado").notNull(),
    creationTime: timestamp("creation_time"),
    startTime: timestamp("start_time"),
    endTime: timestamp("end_time"),
    duracionMs: integer("duracion_ms"),
    totalBytesProcessed: text("total_bytes_processed"),
    totalBytesBilled: text("total_bytes_billed"),
    totalSlotMs: text("total_slot_ms"),
    cacheHit: boolean("cache_hit"),
    statementType: text("statement_type"),
    errorReason: text("error_reason"),
    errorMessage: text("error_message"),
    metadataJson: jsonb("metadata_json"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    uqJobProjectLocation: unique("uq_job_project_location").on(
      t.projectId,
      t.location,
      t.jobId,
    ),
    idxEjecucion: index("idx_jobs_ejecucion_reportes").on(t.ejecucionReporteId),
    idxJobId: index("idx_jobs_job_id").on(t.jobId),
    idxEstado: index("idx_jobs_estado").on(t.estado),
    ckTipo: check(
      "jobs_bigquery_tipo_check",
      sql`${t.tipo} IN ('principal', 'script', 'query', 'export', 'conteo', 'child', 'desconocido')`,
    ),
    ckEstado: check(
      "jobs_bigquery_estado_check",
      sql`${t.estado} IN ('pendiente', 'running', 'done', 'error')`,
    ),
  }),
);

export const trabajosEjecucion = pgTable(
  "trabajos_ejecucion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    tenantQlikId: uuid("tenant_qlik_id")
      .notNull()
      .references(() => tenantsQlik.id, { onDelete: "cascade" }),
    ejecucionReporteId: uuid("ejecucion_reporte_id")
      .notNull()
      .references(() => ejecucionesReportes.id, { onDelete: "cascade" }),
    tipo: text("tipo").notNull(),
    estado: text("estado").notNull().default("pendiente"),
    intentos: integer("intentos").notNull().default(0),
    maxIntentos: integer("max_intentos").notNull().default(5),
    disponibleEn: timestamp("disponible_en").notNull().defaultNow(),
    leaseHasta: timestamp("lease_hasta"),
    leasePropietario: text("lease_propietario"),
    versionReserva: integer("version_reserva").notNull().default(0),
    ultimoErrorCodigo: text("ultimo_error_codigo"),
    ultimoErrorMensaje: text("ultimo_error_mensaje"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
    finalizadoEn: timestamp("finalizado_en"),
  },
  (t) => ({
    uqTrabajoPorEjecucion: unique("uq_trabajo_ejecucion_tipo").on(
      t.ejecucionReporteId,
      t.tipo,
    ),
    idxPendientes: index("idx_trabajos_ejecucion_pendientes").on(
      t.estado,
      t.disponibleEn,
    ),
    idxTenant: index("idx_trabajos_ejecucion_tenant").on(
      t.organizacionId,
      t.tenantQlikId,
      t.estado,
    ),
    ckTipo: check(
      "trabajos_ejecucion_tipo_check",
      sql`${t.tipo} IN ('despacho', 'reconciliacion', 'cancelacion')`,
    ),
    ckEstado: check(
      "trabajos_ejecucion_estado_check",
      sql`${t.estado} IN ('pendiente', 'reservado', 'finalizado', 'fallido', 'bloqueado')`,
    ),
    ckIntentos: check(
      "trabajos_ejecucion_intentos_check",
      sql`${t.intentos} >= 0 AND ${t.maxIntentos} > 0`,
    ),
  }),
);

export const incidentesOperativos = pgTable(
  "incidentes_operativos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referenciaPublica: text("referencia_publica").notNull().unique(),
    organizacionId: uuid("organizacion_id").references(
      () => organizaciones.id,
      { onDelete: "set null" },
    ),
    tenantQlikId: uuid("tenant_qlik_id").references(() => tenantsQlik.id, {
      onDelete: "set null",
    }),
    servicio: text("servicio").notNull(),
    operacion: text("operacion").notNull(),
    etapa: text("etapa"),
    codigo: text("codigo").notNull(),
    categoria: text("categoria").notNull(),
    severidad: text("severidad").notNull(),
    estado: text("estado").notNull().default("abierto"),
    entidadTipo: text("entidad_tipo"),
    entidadId: text("entidad_id"),
    ejecucionId: uuid("ejecucion_id").references(() => ejecucionesReportes.id, {
      onDelete: "set null",
    }),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    huellaAgrupacion: text("huella_agrupacion").notNull().unique(),
    cantidadOcurrencias: integer("cantidad_ocurrencias").notNull().default(1),
    primeraOcurrenciaEn: timestamp("primera_ocurrencia_en")
      .notNull()
      .defaultNow(),
    ultimaOcurrenciaEn: timestamp("ultima_ocurrencia_en")
      .notNull()
      .defaultNow(),
    ultimoDiagnostico: jsonb("ultimo_diagnostico"),
    reconocidoPor: uuid("reconocido_por").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    reconocidoEn: timestamp("reconocido_en"),
    resueltoPor: uuid("resuelto_por").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    resueltoEn: timestamp("resuelto_en"),
    motivoResolucion: text("motivo_resolucion"),
    cierreTipo: text("cierre_tipo"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    idxScopeFecha: index("idx_incidentes_scope_fecha").on(
      t.organizacionId,
      t.tenantQlikId,
      t.creadoEn,
    ),
    idxEstadoSeveridad: index("idx_incidentes_estado_severidad").on(
      t.estado,
      t.severidad,
      t.ultimaOcurrenciaEn,
    ),
    idxReferencia: index("idx_incidentes_referencia").on(t.referenciaPublica),
    idxEjecucion: index("idx_incidentes_ejecucion").on(t.ejecucionId),
    ckServicio: check(
      "incidentes_servicio_check",
      sql`${t.servicio} IN ('autenticacion', 'qlik_oauth', 'qlik_automate', 'talend', 'bigquery', 'almacenamiento', 'motor_ejecuciones', 'aplicacion')`,
    ),
    ckCategoria: check(
      "incidentes_categoria_check",
      sql`${t.categoria} IN ('autenticacion', 'autorizacion', 'configuracion', 'conectividad', 'limite_solicitudes', 'incompatibilidad', 'validacion', 'concurrencia', 'persistencia', 'procesamiento', 'almacenamiento', 'resultado_desconocido')`,
    ),
    ckSeveridad: check(
      "incidentes_severidad_check",
      sql`${t.severidad} IN ('advertencia', 'error', 'critica')`,
    ),
    ckEstado: check(
      "incidentes_estado_check",
      sql`${t.estado} IN ('abierto', 'reconocido', 'en_recuperacion', 'requiere_revision', 'resuelto')`,
    ),
    ckCierre: check(
      "incidentes_cierre_check",
      sql`${t.cierreTipo} IS NULL OR ${t.cierreTipo} IN ('recuperacion', 'administrativo')`,
    ),
  }),
);

export const eventosIncidente = pgTable(
  "eventos_incidente",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    incidenteId: uuid("incidente_id")
      .notNull()
      .references(() => incidentesOperativos.id, { onDelete: "cascade" }),
    tipo: text("tipo").notNull(),
    codigo: text("codigo"),
    resultado: text("resultado"),
    etapa: text("etapa"),
    estadoHttpProveedor: integer("estado_http_proveedor"),
    idSolicitud: text("id_solicitud"),
    idSolicitudProveedor: text("id_solicitud_proveedor"),
    actorTipo: text("actor_tipo").notNull().default("sistema"),
    actorId: uuid("actor_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    intento: integer("intento"),
    duracionMs: integer("duracion_ms"),
    detalleSanitizado: jsonb("detalle_sanitizado"),
    creadoEn: timestamp("creado_en").notNull().defaultNow(),
  },
  (t) => ({
    idxIncidenteFecha: index("idx_eventos_incidente_fecha").on(
      t.incidenteId,
      t.creadoEn,
    ),
    ckTipo: check(
      "eventos_incidente_tipo_check",
      sql`${t.tipo} IN ('ocurrencia', 'reconocimiento', 'accion', 'cierre', 'reapertura')`,
    ),
    ckActor: check(
      "eventos_incidente_actor_check",
      sql`${t.actorTipo} IN ('sistema', 'usuario', 'administrador')`,
    ),
    ckDuracion: check(
      "eventos_incidente_duracion_check",
      sql`${t.duracionMs} IS NULL OR ${t.duracionMs} >= 0`,
    ),
  }),
);

export const intentosAutenticacion = pgTable(
  "intentos_autenticacion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referenciaPublica: text("referencia_publica").notNull().unique(),
    organizacionId: uuid("organizacion_id").references(
      () => organizaciones.id,
      { onDelete: "set null" },
    ),
    tenantQlikId: uuid("tenant_qlik_id").references(() => tenantsQlik.id, {
      onDelete: "set null",
    }),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    correoDeclarado: text("correo_declarado"),
    metodo: text("metodo").notNull(),
    proposito: text("proposito").notNull().default("login"),
    resultado: text("resultado").notNull().default("pendiente"),
    etapaFallo: text("etapa_fallo"),
    codigoError: text("codigo_error"),
    estadoHttpProveedor: integer("estado_http_proveedor"),
    idSolicitud: text("id_solicitud"),
    iniciadoEn: timestamp("iniciado_en").notNull().defaultNow(),
    finalizadoEn: timestamp("finalizado_en"),
    duracionMs: integer("duracion_ms"),
  },
  (t) => ({
    idxScopeFecha: index("idx_intentos_auth_scope_fecha").on(
      t.organizacionId,
      t.tenantQlikId,
      t.iniciadoEn,
    ),
    idxResultado: index("idx_intentos_auth_resultado").on(
      t.resultado,
      t.iniciadoEn,
    ),
    idxReferencia: index("idx_intentos_auth_referencia").on(
      t.referenciaPublica,
    ),
    ckResultado: check(
      "intentos_auth_resultado_check",
      sql`${t.resultado} IN ('pendiente', 'exitoso', 'fallido', 'denegado', 'cancelado', 'expirado', 'abandonado')`,
    ),
    ckDuracion: check(
      "intentos_auth_duracion_check",
      sql`${t.duracionMs} IS NULL OR ${t.duracionMs} >= 0`,
    ),
  }),
);

export const estadoIntegraciones = pgTable(
  "estado_integraciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizacionId: uuid("organizacion_id")
      .notNull()
      .references(() => organizaciones.id, { onDelete: "cascade" }),
    tenantQlikId: uuid("tenant_qlik_id")
      .notNull()
      .references(() => tenantsQlik.id, { onDelete: "cascade" }),
    integracion: text("integracion").notNull(),
    configuracionId: text("configuracion_id"),
    versionConfiguracion: text("version_configuracion"),
    nivel: integer("nivel").notNull().default(2),
    alcance: text("alcance").notNull(),
    estado: text("estado").notNull(),
    resultadoJson: jsonb("resultado_json")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    capacidadesVerificadas: text("capacidades_verificadas")
      .array()
      .notNull()
      .default([]),
    capacidadesNoVerificadas: text("capacidades_no_verificadas")
      .array()
      .notNull()
      .default([]),
    codigoError: text("codigo_error"),
    incidenteId: uuid("incidente_id"),
    duracionMs: integer("duracion_ms").notNull().default(0),
    verificadoEn: timestamp("verificado_en").notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
  },
  (t) => ({
    uqIntegracionTenant: unique("uq_estado_integracion_tenant").on(
      t.tenantQlikId,
      t.integracion,
    ),
    idxTenant: index("idx_estado_integraciones_tenant").on(
      t.organizacionId,
      t.tenantQlikId,
    ),
    ckIntegracion: check(
      "estado_integraciones_integracion_check",
      sql`${t.integracion} IN ('postgres', 'qlik', 'qlik_automate', 'talend_pat', 'talend_service_account', 'bigquery', 'gcs', 'motor')`,
    ),
    ckNivel: check(
      "estado_integraciones_nivel_check",
      sql`${t.nivel} IN (1, 2, 3)`,
    ),
  }),
);

export const motorInstancias = pgTable("motor_instancias", {
  id: text("id").primaryKey(),
  version: text("version").notNull().default("1"),
  iniciadoEn: timestamp("iniciado_en").notNull().defaultNow(),
  ultimoLatido: timestamp("ultimo_latido").notNull().defaultNow(),
  actualizadoEn: timestamp("actualizado_en").notNull().defaultNow(),
});
