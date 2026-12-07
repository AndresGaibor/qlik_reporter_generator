import type { MetadataTablaBigQuery } from "../dominio/metadata-bigquery.js";

type RawPhysical = {
  etag?: unknown;
  lastModifiedTime?: unknown;
  type?: unknown;
  requirePartitionFilter?: unknown;
  tableConstraints?: {
    primaryKey?: { columns?: unknown };
    foreignKeys?: {
      referencedTable?: {
        projectId?: string;
        datasetId?: string;
        tableId?: string;
      };
      columnReferences?: {
        referencingColumn?: string;
        referencedColumn?: string;
      }[];
    }[];
  };
};

/** Only copy operational metadata; never descriptions, labels or sample data. */
export function extraerPropiedadesFisicas(
  raw: unknown,
): Partial<MetadataTablaBigQuery> {
  const data = raw as RawPhysical;
  const primary = data.tableConstraints?.primaryKey?.columns;
  const foreignKeys = (data.tableConstraints?.foreignKeys ?? []).flatMap(
    (fk) => {
      const ref = fk.referencedTable;
      const columns = fk.columnReferences ?? [];
      if (!ref?.projectId || !ref.datasetId || !ref.tableId || !columns.length)
        return [];
      if (columns.some((c) => !c.referencingColumn || !c.referencedColumn))
        return [];
      return [
        {
          referencedTable: `${ref.projectId}.${ref.datasetId}.${ref.tableId}`,
          columns: columns.map((c) => ({
            referencingColumn: c.referencingColumn as string,
            referencedColumn: c.referencedColumn as string,
          })),
        },
      ];
    },
  );
  return {
    ...(typeof data.etag === "string" ? { etag: data.etag } : {}),
    ...(typeof data.lastModifiedTime === "string"
      ? { lastModifiedTime: data.lastModifiedTime }
      : {}),
    ...(typeof data.type === "string" ? { tableType: data.type } : {}),
    ...(typeof data.requirePartitionFilter === "boolean"
      ? { requirePartitionFilter: data.requirePartitionFilter }
      : {}),
    ...(Array.isArray(primary) &&
    primary.every((v) => typeof v === "string") &&
    primary.length
      ? { primaryKeyColumns: primary }
      : {}),
    ...(foreignKeys.length ? { foreignKeys } : {}),
  };
}
