import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { reportApi } from "../api/admin";
import { useAuthStore } from "../stores/authStore";
import type {
  ReportFieldDefinition,
  ServerDataSource,
  ServerDataSourceField,
} from "../types";

// Stable empty values so consumers' memo deps don't change while loading.
const EMPTY_SOURCES: ServerDataSource[] = [];
const EMPTY_FIELDS: ReportFieldDefinition[] = [];

/**
 * The server's data source catalogue: the hand-written sources and every
 * record type the signed-in user may report on.
 *
 * The record types exist only here. The client used to carry its own closed
 * list of sixteen sources and a 2,900-line file of their fields, which meant a
 * type configured in the designer could be queried by anyone who knew its key
 * and chosen by nobody. Keyed by the signed-in user because the catalogue is
 * filtered by their permissions - a different login must not see the previous
 * one's list.
 */
export function useReportDataSources() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id);

  const query = useQuery({
    queryKey: ["reports", "data-sources", userId],
    queryFn: async () => {
      const response = await reportApi.getDataSources();
      return response.data || [];
    },
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  const sources = query.data ?? EMPTY_SOURCES;
  const byName = useMemo(() => {
    const map: Record<string, ServerDataSource> = {};
    for (const source of sources) map[source.name] = source;
    return map;
  }, [sources]);

  return {
    sources,
    byName,
    isLoading: query.isLoading,
    error: query.error,
  };
}

/** The four types the server reports map onto the builder's filter types. */
const FIELD_TYPES: Record<string, ReportFieldDefinition["type"]> = {
  string: "string",
  number: "number",
  date: "date",
  boolean: "boolean",
  uuid: "string",
};

/**
 * Describes a server field the way the builder's column and filter pickers
 * read fields. Everything the server does not say is left at the builder's
 * default, and every field lands in "Other" rather than being sorted into a
 * grouping the server never described.
 */
export function toReportField(
  field: ServerDataSourceField,
): ReportFieldDefinition {
  return {
    field: field.field,
    label: field.label,
    label_ar: field.label_ar || field.label,
    type: FIELD_TYPES[field.type] || "string",
    category: "Other",
    canBeColumn: true,
    filterable: field.filterable,
    sortable: field.sortable,
  };
}

/**
 * The fields of one data source as the builder reads them, or an empty list
 * when the catalogue does not describe it - which is the right answer for a
 * legacy source, whose fields the client still carries itself.
 */
export function useServerFields(
  dataSource: string | null | undefined,
): ReportFieldDefinition[] {
  const { byName } = useReportDataSources();
  return useMemo(() => {
    if (!dataSource) return EMPTY_FIELDS;
    const source = byName[dataSource];
    if (!source) return EMPTY_FIELDS;
    return source.fields.map(toReportField);
  }, [byName, dataSource]);
}
