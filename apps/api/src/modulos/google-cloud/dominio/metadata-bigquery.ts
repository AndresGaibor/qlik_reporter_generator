export type ModoCampoBigQuery = "NULLABLE" | "REQUIRED" | "REPEATED";

export interface MetadataCampoBigQuery {
  type: string;
  mode: ModoCampoBigQuery;
  precision?: number;
  scale?: number;
  maxLength?: number;
  fields?: Readonly<Record<string, MetadataCampoBigQuery>>;
}

export interface MetadataParticionTiempoBigQuery {
  type?: string;
  field?: string;
  expirationMs?: number;
  requirePartitionFilter?: boolean;
}

export interface MetadataParticionRangoBigQuery {
  field: string;
  range?: {
    start?: number;
    end?: number;
    interval?: number;
  };
}

export interface MetadataTablaBigQuery {
  tableId: string;
  fields: Readonly<Record<string, MetadataCampoBigQuery>>;
  numBytes?: number;
  timePartitioning?: MetadataParticionTiempoBigQuery;
  rangePartitioning?: MetadataParticionRangoBigQuery;
  clusteringFields?: readonly string[];
}

export type CatalogoMetadataBigQuery = Readonly<
  Record<string, MetadataTablaBigQuery>
>;

/** Ordered output of a successful GoogleSQL dry-run; not a physical table. */
export interface EsquemaConsultaBigQuery {
  columns: readonly string[];
  fields: Readonly<Record<string, MetadataCampoBigQuery>>;
  sourceRefs: readonly string[];
}

export interface EstimacionConsultaBigQuery {
  bytesProcesados: number;
  costoEstimadoUsd: number;
  esquema?: EsquemaConsultaBigQuery;
}
