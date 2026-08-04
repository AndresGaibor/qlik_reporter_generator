import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nombre: text("nombre").notNull().unique(),
    creadoEn: timestamp("creado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    rolValido: check(
      "roles_nombre_check",
      sql`${t.nombre} IN ('admin', 'usuario')`,
    ),
  }),
);

export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rolId: uuid("rol_id")
      .notNull()
      .references(() => roles.id),
    nombre: text("nombre").notNull(),
    correo: text("correo").notNull().unique(),
    contrasenaHash: text("contrasena_hash").notNull(),
    activo: boolean("activo").notNull().default(true),
    limiteDolaresDiariosMicros: bigint("limite_dolares_diarios_micros", {
      mode: "bigint",
    }),
    ultimoAccesoEn: timestamp("ultimo_acceso_en", { withTimezone: true }),
    creadoEn: timestamp("creado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    correoNormalizado: uniqueIndex("usuarios_correo_lower_unique").on(
      sql`lower(${t.correo})`,
    ),
  }),
);

export const configuracion = pgTable(
  "configuracion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    singleton: boolean("singleton").notNull().default(true).unique(),
    proyectoId: text("proyecto_id").notNull(),
    dataset: text("dataset").notNull(),
    bucket: text("bucket").notNull(),
    googleJsonCifrado: text("google_json_cifrado").notNull(),
    googleJsonIv: text("google_json_iv").notNull(),
    googleJsonTag: text("google_json_tag").notNull(),
    smtpHost: text("smtp_host").notNull(),
    smtpPuerto: integer("smtp_puerto").notNull(),
    smtpTls: boolean("smtp_tls").notNull().default(true),
    smtpUsuario: text("smtp_usuario").notNull(),
    smtpContrasenaCifrada: text("smtp_contrasena_cifrada").notNull(),
    smtpContrasenaIv: text("smtp_contrasena_iv").notNull(),
    smtpContrasenaTag: text("smtp_contrasena_tag").notNull(),
    smtpRemitente: text("smtp_remitente").notNull(),
    limiteEjecucionMicros: bigint("limite_ejecucion_micros", { mode: "bigint" })
      .notNull()
      .default(sql`5000000`),
    limiteMensualMicros: bigint("limite_mensual_micros", { mode: "bigint" })
      .notNull()
      .default(sql`100000000`),
    creadoEn: timestamp("creado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    soloSingleton: check(
      "configuracion_singleton_check",
      sql`${t.singleton} = true`,
    ),
  }),
);

export const estadoWorker = pgTable("estado_worker", {
  id: integer("id").primaryKey(),
  estado: text("estado").notNull().default("activo"),
  ultimoLatido: timestamp("ultimo_latido", { withTimezone: true }),
  error: text("error"),
});

export const datasetsDatos = pgTable(
  "datasets_datos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proyectoId: text("proyecto_id").notNull(),
    dataset: text("dataset").notNull(),
    nombreVisible: text("nombre_visible").notNull(),
    ubicacion: text("ubicacion"),
    activo: boolean("activo").notNull().default(true),
    predeterminado: boolean("predeterminado").notNull().default(false),
    ultimaValidacion: timestamp("ultima_validacion", { withTimezone: true }),
    creadoEn: timestamp("creado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    origenUnico: unique("datasets_datos_proyecto_dataset_unique").on(
      t.proyectoId,
      t.dataset,
    ),
    unPredeterminado: uniqueIndex("datasets_datos_predeterminado_unique")
      .on(t.predeterminado)
      .where(sql`${t.predeterminado} = true`),
    activos: index("datasets_datos_activo_idx").on(t.activo),
  }),
);

export const tokensContrasena = pgTable(
  "tokens_contrasena",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    tipo: text("tipo").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
    usadoEn: timestamp("usado_en", { withTimezone: true }),
    creadoEn: timestamp("creado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    tipoValido: check(
      "tokens_contrasena_tipo_check",
      sql`${t.tipo} IN ('activacion', 'restablecimiento')`,
    ),
    porUsuario: index("tokens_contrasena_usuario_idx").on(t.usuarioId),
  }),
);

export const sesiones = pgTable(
  "sesiones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
    revocadaEn: timestamp("revocada_en", { withTimezone: true }),
    ip: text("ip"),
    agenteUsuario: text("agente_usuario"),
    creadaEn: timestamp("creada_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    porUsuario: index("sesiones_usuario_idx").on(t.usuarioId),
    porExpiracion: index("sesiones_expira_idx").on(t.expiraEn),
  }),
);

export const auditoria = pgTable(
  "auditoria",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    accion: text("accion").notNull(),
    entidad: text("entidad").notNull(),
    entidadId: text("entidad_id"),
    datos: jsonb("datos").notNull().default({}),
    ip: text("ip"),
    creadaEn: timestamp("creada_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    porEntidad: index("auditoria_entidad_idx").on(t.entidad, t.entidadId),
    porFecha: index("auditoria_fecha_idx").on(t.creadaEn),
  }),
);

export const tablasCatalogo = pgTable("tablas_catalogo", {
  id: uuid("id").primaryKey().defaultRandom(),
  datasetDatosId: uuid("dataset_datos_id").references(() => datasetsDatos.id, {
    onDelete: "restrict",
  }),
  identificador: text("identificador").notNull().unique(),
  proyectoId: text("proyecto_id").notNull(),
  dataset: text("dataset").notNull(),
  tabla: text("tabla").notNull(),
  alias: text("alias").notNull(),
  descripcion: text("descripcion"),
  campoFecha: text("campo_fecha"),
  columnasObligatorias: jsonb("columnas_obligatorias")
    .$type<string[]>()
    .notNull()
    .default([]),
  publicada: boolean("publicada").notNull().default(false),
  sincronizadaEn: timestamp("sincronizada_en", { withTimezone: true })
    .notNull()
    .defaultNow(),
  actualizadaEn: timestamp("actualizada_en", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const columnasCatalogo = pgTable(
  "columnas_catalogo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tablaId: uuid("tabla_id")
      .notNull()
      .references(() => tablasCatalogo.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    tipo: text("tipo").notNull(),
    modo: text("modo").notNull(),
    descripcion: text("descripcion"),
    ordinal: integer("ordinal").notNull(),
  },
  (t) => ({
    unica: unique("columnas_catalogo_tabla_nombre_unique").on(
      t.tablaId,
      t.nombre,
    ),
    porTabla: index("columnas_catalogo_tabla_idx").on(t.tablaId),
  }),
);

export const universos = pgTable("universos", {
  id: uuid("id").primaryKey().defaultRandom(),
  nombre: text("nombre").notNull().unique(),
  descripcion: text("descripcion"),
  activo: boolean("activo").notNull().default(true),
  creadoEn: timestamp("creado_en", { withTimezone: true })
    .notNull()
    .defaultNow(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const universoTablas = pgTable(
  "universo_tablas",
  {
    universoId: uuid("universo_id")
      .notNull()
      .references(() => universos.id, { onDelete: "cascade" }),
    tablaId: uuid("tabla_id")
      .notNull()
      .references(() => tablasCatalogo.id, { onDelete: "cascade" }),
    granularidad: text("granularidad").notNull(),
    orden: integer("orden").notNull().default(0),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.universoId, t.tablaId] }),
  }),
);

export const universoColumnas = pgTable(
  "universo_columnas",
  {
    universoId: uuid("universo_id")
      .notNull()
      .references(() => universos.id, { onDelete: "cascade" }),
    nombreColumna: text("nombre_columna").notNull(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.universoId, t.nombreColumna] }) }),
);

export const permisosUsuarioTablas = pgTable(
  "permisos_usuario_tablas",
  {
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    tablaId: uuid("tabla_id")
      .notNull()
      .references(() => tablasCatalogo.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.usuarioId, t.tablaId] }) }),
);

export const permisosUsuarioUniversos = pgTable(
  "permisos_usuario_universos",
  {
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    universoId: uuid("universo_id")
      .notNull()
      .references(() => universos.id, { onDelete: "cascade" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.usuarioId, t.universoId] }) }),
);

export const reportes = pgTable(
  "reportes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    propietarioId: uuid("propietario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    descripcion: text("descripcion"),
    origenTipo: text("origen_tipo").notNull(),
    tablaId: uuid("tabla_id").references(() => tablasCatalogo.id, {
      onDelete: "restrict",
    }),
    universoId: uuid("universo_id").references(() => universos.id, {
      onDelete: "restrict",
    }),
    granularidad: text("granularidad"),
    columnas: jsonb("columnas").$type<string[]>().notNull(),
    rangoDesde: timestamp("rango_desde", { withTimezone: true }).notNull(),
    rangoHasta: timestamp("rango_hasta", { withTimezone: true }).notNull(),
    activo: boolean("activo").notNull().default(true),
    creadoEn: timestamp("creado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    porPropietario: index("reportes_propietario_idx").on(t.propietarioId),
    origenValido: check(
      "reportes_origen_check",
      sql`(${t.origenTipo} = 'tabla' AND ${t.tablaId} IS NOT NULL AND ${t.universoId} IS NULL) OR (${t.origenTipo} = 'universo' AND ${t.universoId} IS NOT NULL AND ${t.tablaId} IS NULL)`,
    ),
  }),
);

export const ejecuciones = pgTable(
  "ejecuciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporteId: uuid("reporte_id")
      .notNull()
      .references(() => reportes.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    estado: text("estado").notNull().default("pendiente"),
    bytesEstimados: bigint("bytes_estimados", { mode: "bigint" }).notNull(),
    costoMicros: bigint("costo_micros", { mode: "bigint" }).notNull(),
    reservaMicros: bigint("reserva_micros", { mode: "bigint" }).notNull(),
    consultaHash: text("consulta_hash").notNull(),
    trabajoBigqueryId: text("trabajo_bigquery_id"),
    trabajoBigqueryUbicacion: text("trabajo_bigquery_ubicacion"),
    scriptSql: text("script_sql"),
    tablaTemporal: text("tabla_temporal"),
    filas: bigint("filas", { mode: "bigint" }),
    intentos: integer("intentos").notNull().default(0),
    reclamadaEn: timestamp("reclamada_en", { withTimezone: true }),
    error: text("error"),
    creadaEn: timestamp("creada_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
    iniciadaEn: timestamp("iniciada_en", { withTimezone: true }),
    completadaEn: timestamp("completada_en", { withTimezone: true }),
  },
  (t) => ({
    pendientes: index("ejecuciones_pendientes_idx").on(t.estado, t.creadaEn),
    porUsuarioFecha: index("ejecuciones_usuario_fecha_idx").on(
      t.usuarioId,
      t.creadaEn,
    ),
    estadoValido: check(
      "ejecuciones_estado_check",
      sql`${t.estado} IN ('pendiente', 'procesando', 'cancelando', 'cancelada', 'completada', 'fallida')`,
    ),
  }),
);

export const archivosEjecucion = pgTable(
  "archivos_ejecucion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ejecucionId: uuid("ejecucion_id")
      .notNull()
      .references(() => ejecuciones.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    objeto: text("objeto").notNull().unique(),
    bytes: bigint("bytes", { mode: "bigint" }).notNull(),
    filas: bigint("filas", { mode: "bigint" }).notNull(),
    expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
    creadoEn: timestamp("creado_en", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({ porEjecucion: index("archivos_ejecucion_idx").on(t.ejecucionId) }),
);
