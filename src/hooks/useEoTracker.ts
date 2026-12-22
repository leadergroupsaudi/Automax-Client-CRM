import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { eoTrackerApi } from "../api/eoTracker";
import type { EoTrackerListFilter } from "../types/eoTracker";

export const eoTrackerKeys = {
  all: ["eo", "tracker"] as const,
  lists: () => [...eoTrackerKeys.all, "list"] as const,
  list: (filter: EoTrackerListFilter) =>
    [...eoTrackerKeys.lists(), filter] as const,
  record: (id: string) => [...eoTrackerKeys.all, "record", id] as const,
  tree: (id: string, depth: number) =>
    [...eoTrackerKeys.all, "tree", id, depth] as const,
};

/**
 * Global commitments list for /eo/executive-tracker. Uses keepPreviousData so
 * paging feels seamless (previous page stays painted while the next loads).
 */
export const useEoTrackerList = (filter: EoTrackerListFilter) =>
  useQuery({
    queryKey: eoTrackerKeys.list(filter),
    queryFn: () => eoTrackerApi.list(filter),
    placeholderData: keepPreviousData,
  });

export const useEoRecordTracker = (recordId: string | undefined) =>
  useQuery({
    queryKey: eoTrackerKeys.record(recordId ?? ""),
    queryFn: () => eoTrackerApi.getForRecord(recordId as string),
    enabled: !!recordId,
  });

export const useEoRecordTree = (recordId: string | undefined, depth = 6) =>
  useQuery({
    queryKey: eoTrackerKeys.tree(recordId ?? "", depth),
    queryFn: () => eoTrackerApi.getTree(recordId as string, depth),
    enabled: !!recordId,
  });
