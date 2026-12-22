import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { platformTrackerApi } from "../api/platformTracker";
import type { PlatformTrackerListFilter } from "../types/platformTracker";

export const platformTrackerKeys = {
  all: ["platform", "tracker"] as const,
  lists: () => [...platformTrackerKeys.all, "list"] as const,
  list: (filter: PlatformTrackerListFilter) =>
    [...platformTrackerKeys.lists(), filter] as const,
  record: (id: string) => [...platformTrackerKeys.all, "record", id] as const,
  tree: (id: string, depth: number) =>
    [...platformTrackerKeys.all, "tree", id, depth] as const,
};

/**
 * Global commitments list for /platform/executive-tracker. Uses keepPreviousData so
 * paging feels seamless (previous page stays painted while the next loads).
 */
export const useEoTrackerList = (filter: PlatformTrackerListFilter) =>
  useQuery({
    queryKey: platformTrackerKeys.list(filter),
    queryFn: () => platformTrackerApi.list(filter),
    placeholderData: keepPreviousData,
  });

export const useEoRecordTracker = (recordId: string | undefined) =>
  useQuery({
    queryKey: platformTrackerKeys.record(recordId ?? ""),
    queryFn: () => platformTrackerApi.getForRecord(recordId as string),
    enabled: !!recordId,
  });

export const useEoRecordTree = (recordId: string | undefined, depth = 6) =>
  useQuery({
    queryKey: platformTrackerKeys.tree(recordId ?? "", depth),
    queryFn: () => platformTrackerApi.getTree(recordId as string, depth),
    enabled: !!recordId,
  });
